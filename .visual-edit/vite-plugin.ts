/* eslint-disable */
/**
 * Editor support. Development only (`vite dev`): a production build never includes it.
 *
 * - Tags each JSX element with where it is written (data-editor-loc="src/routes/index.tsx:20:5"),
 *   so the editor can point a direct edit or the AI at the exact line.
 * - Loads the editor bridge (bridge.js) in the browser. It only does anything inside the editor's
 *   preview frame.
 * - While the AI changes the site, holds back live updates, so the preview never shows
 *   half-written files or their errors; it shows the result when the AI is done. Errors show as
 *   a calm note in the editor, never as Vite's red overlay.
 * - Compresses the code the dev server sends (Vite sends it raw: megabytes per page, which a
 *   remote preview feels as seconds of a page that shows but doesn't respond yet).
 *
 * Managed by the platform: this folder is rewritten automatically. Keep `editor()` in vite.config.ts.
 */
import { readFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join, relative, sep } from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants, gzip } from "node:zlib";
import { parseSync, type Plugin } from "vite";

const BRIDGE_ID = "virtual:editor-bridge";
/** The platform keeps an end time (epoch seconds) here while the AI works on the site. */
const HOLD_FILE = "/tmp/editor-hold";
/** Messages that would change what an open page shows. */
const HELD = new Set(["update", "full-reload", "prune"]);
const RESOLVED_BRIDGE_ID = "\0" + BRIDGE_ID;
/** Elements that can't take attributes. */
const SKIP = new Set(["Fragment", "React.Fragment"]);

type AstNode = { type: string; start: number; end: number; [key: string]: unknown };

function walk(value: unknown, visit: (node: AstNode) => void): void {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
    return;
  }
  const node = value as AstNode;
  if (typeof node.type === "string") visit(node);
  for (const key of Object.keys(node)) {
    if (key !== "parent") walk(node[key], visit);
  }
}

function nameOf(node: AstNode | undefined): string {
  if (!node) return "";
  if (node.type === "JSXIdentifier") return String(node["name"]);
  if (node.type === "JSXMemberExpression") {
    return `${nameOf(node["object"] as AstNode)}.${nameOf(node["property"] as AstNode)}`;
  }
  return "";
}

function holding(): boolean {
  try {
    return Number(readFileSync(HOLD_FILE, "utf8").trim()) * 1000 > Date.now();
  } catch {
    return false;
  }
}

const brotli = promisify(brotliCompress);
const gzipped = promisify(gzip);
/** Text worth compressing. Page HTML streams, so it is left alone. */
const COMPRESSIBLE = /javascript|css|json|svg|wasm/;
/** Compressed bodies by encoding and ETag: Vite's prebundled packages are the same every time. */
const zipped = new Map<string, Buffer>();
let zippedBytes = 0;
const ZIPPED_MAX = 64 * 1024 * 1024;

type End = (chunk?: unknown, encoding?: unknown, cb?: unknown) => ServerResponse;

/** Wraps `res.end` for one request: a whole JS/CSS body sent at once goes out compressed. */
function compress(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const accepts = String(req.headers["accept-encoding"] ?? "");
  const encoding = /\bbr\b/.test(accepts) ? "br" : /\bgzip\b/.test(accepts) ? "gzip" : null;
  if (!encoding || req.method !== "GET") return next();
  const end = res.end.bind(res) as End;
  (res as unknown as { end: End }).end = (chunk, enc, cb) => {
    const type = String(res.getHeader("content-type") ?? "");
    if (
      res.headersSent ||
      res.statusCode !== 200 ||
      res.getHeader("content-encoding") !== undefined ||
      !COMPRESSIBLE.test(type) ||
      (typeof chunk !== "string" && !Buffer.isBuffer(chunk))
    ) {
      return end(chunk, enc, cb);
    }
    const body = Buffer.isBuffer(chunk)
      ? chunk
      : Buffer.from(chunk, typeof enc === "string" ? (enc as BufferEncoding) : "utf8");
    if (body.length < 1024) return end(chunk, enc, cb);
    const etag = res.getHeader("etag");
    const key = etag ? `${encoding}:${String(etag)}` : null;
    const done = (out: Buffer) => {
      res.setHeader("Content-Encoding", encoding);
      res.setHeader("Content-Length", out.length);
      res.setHeader("Vary", "Accept-Encoding");
      end(out, typeof enc === "function" ? enc : cb);
    };
    const cached = key ? zipped.get(key) : undefined;
    if (cached) {
      done(cached);
      return res;
    }
    const work =
      encoding === "br"
        ? brotli(body, {
            params: {
              [constants.BROTLI_PARAM_QUALITY]: 5,
              [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
            },
          })
        : gzipped(body, { level: 6 });
    work.then(
      (out) => {
        if (key && out.length < ZIPPED_MAX / 8) {
          if (zippedBytes + out.length > ZIPPED_MAX) {
            zipped.clear();
            zippedBytes = 0;
          }
          zipped.set(key, out);
          zippedBytes += out.length;
        }
        done(out);
      },
      () => end(body, cb),
    );
    return res;
  };
  next();
}

/** 1-based line and column of each offset. */
function positions(code: string) {
  const starts = [0];
  for (let i = 0; i < code.length; i++) if (code.charCodeAt(i) === 10) starts.push(i + 1);
  return (offset: number) => {
    let low = 0;
    let high = starts.length - 1;
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if ((starts[mid] ?? 0) <= offset) low = mid;
      else high = mid - 1;
    }
    return { line: low + 1, column: offset - (starts[low] ?? 0) + 1 };
  };
}

export function editor(): Plugin {
  let root = process.cwd();
  return {
    name: "editor",
    apply: (_config, env) => env.command === "serve" && process.env["VITEST"] === undefined,
    enforce: "pre",
    config(config) {
      if (config.server?.hmr === false) return undefined;
      return { server: { hmr: { overlay: false } } };
    },
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      server.middlewares.use(compress);
      const hot = (server.environments?.client?.hot ?? server.ws) as unknown as {
        send: (...args: Array<unknown>) => void;
      };
      const send = hot.send.bind(hot);
      let waiting: ReturnType<typeof setInterval> | undefined;
      hot.send = (...args) => {
        const type = (args[0] as { type?: unknown } | null)?.type;
        if (typeof type === "string" && HELD.has(type) && holding()) {
          // Once the AI is done, pages opened outside the editor reload (the editor reloads its
          // own preview).
          waiting ??= setInterval(() => {
            if (holding()) return;
            clearInterval(waiting);
            waiting = undefined;
            send({ type: "custom", event: "editor:resync", data: {} });
          }, 1000);
          return;
        }
        send(...args);
      };
    },
    resolveId(id) {
      return id === BRIDGE_ID ? RESOLVED_BRIDGE_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_BRIDGE_ID) return undefined;
      const file = join(root, ".visual-edit", "bridge.js");
      this.addWatchFile(file);
      return readFileSync(file, "utf8");
    },
    transform(code, id, options) {
      const file = id.split("?")[0] ?? id;
      if (!/\.[jt]sx$/.test(file) || file.includes(`${sep}node_modules${sep}`)) return undefined;
      const rel = relative(root, file).split(sep).join("/");
      if (rel.startsWith("..")) return undefined;
      let program: unknown;
      try {
        program = parseSync(file, code).program;
      } catch {
        return undefined;
      }
      const at = positions(code);
      const inserts: Array<{ offset: number; text: string }> = [];
      walk(program, (node) => {
        if (node.type !== "JSXOpeningElement") return;
        const name = node["name"] as AstNode | undefined;
        if (!name || SKIP.has(nameOf(name))) return;
        const { line, column } = at(node.start);
        // An expression, so no file name character can break (or be decoded in) the attribute.
        inserts.push({ offset: name.end, text: ` data-editor-loc={${JSON.stringify(`${rel}:${line}:${column}`)}}` });
      });
      const client = this.environment
        ? this.environment.config.consumer === "client"
        : !options?.ssr;
      const loadBridge = client && rel === "src/routes/__root.tsx";
      if (inserts.length === 0 && !loadBridge) return undefined;
      let out = code;
      for (const { offset, text } of inserts.sort((a, b) => b.offset - a.offset)) {
        out = out.slice(0, offset) + text + out.slice(offset);
      }
      // Imports are hoisted, so appending keeps every line number unchanged. The insertions
      // only shift columns within lines, so no source map is needed for useful stack traces.
      if (loadBridge) out += `\nimport "${BRIDGE_ID}";\n`;
      return { code: out, map: null };
    },
  };
}
