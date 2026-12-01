import { createFileRoute } from "@tanstack/react-router";
import { DashboardScreen } from "@/components/cyber-sentinel/dashboard";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard | Cyber Sentinel AI" },
      {
        name: "description",
        content:
          "Review Tamil Nadu cybercrime complaint trends, investigation priorities, and recent alerts in the Cyber Sentinel AI demo.",
      },
      { property: "og:title", content: "Dashboard | Cyber Sentinel AI" },
      {
        property: "og:description",
        content:
          "Cybercrime complaint trends and investigative priorities for the Tamil Nadu Police demo workspace.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DashboardScreen,
});
