import { createFileRoute } from "@tanstack/react-router";
import { ScreenPage } from "@/components/cyber-sentinel/screen-pages";
import { getScreenDefinition } from "@/lib/cyber-sentinel-data";

export const Route = createFileRoute("/$screen")({
  head: ({ params }) => {
    const screen = getScreenDefinition(params.screen);
    const title = screen
      ? `${screen.title} | Cyber Sentinel AI`
      : "Page Not Found | Cyber Sentinel AI";
    const description =
      screen?.description ?? "This Cyber Sentinel AI demonstration screen could not be found.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: ScreenRoute,
});

function ScreenRoute() {
  const { screen } = Route.useParams();
  return <ScreenPage screenId={screen} />;
}
