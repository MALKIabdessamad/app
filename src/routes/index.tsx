import { createFileRoute } from "@tanstack/react-router";

const title = "New project";
const description = "A new web app, ready to build.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="grid min-h-svh place-items-center bg-background px-6">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Your app starts here.
        </h1>
        <p className="mt-3 text-base text-muted-foreground">
          Describe what you want and watch it appear.
        </p>
      </div>
    </main>
  );
}
