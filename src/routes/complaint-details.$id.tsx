import { createFileRoute } from "@tanstack/react-router";
import { ComplaintDetailsScreen } from "@/components/cyber-sentinel/screen-pages";
import { getScreenDefinition } from "@/lib/cyber-sentinel-data";

export const Route = createFileRoute("/complaint-details/$id")({
  head: ({ params }) => {
    const screen = getScreenDefinition("complaint-details");
    const title = `${screen?.title ?? "Complaint Details"} · ${params.id} | Cyber Sentinel AI`;
    const description =
      screen?.description ??
      "Review a fictional cybercrime complaint and linked sample indicators.";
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
  component: ComplaintDetailsRoute,
});

function ComplaintDetailsRoute() {
  const { id } = Route.useParams();
  return <ComplaintDetailsScreen complaintId={id} />;
}
