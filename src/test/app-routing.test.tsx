import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { screenDefinitions } from "@/lib/cyber-sentinel-data";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  for (const screen of screenDefinitions) {
    if (screen.id === "dashboard") continue;

    it(`matches the ${screen.title} screen`, () => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
      const path =
        screen.id === "complaint-details" ? "/complaint-details/DEMO-CC-0481" : `/${screen.id}`;
      const matches = router.matchRoutes(path);

      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    });
  }
});
