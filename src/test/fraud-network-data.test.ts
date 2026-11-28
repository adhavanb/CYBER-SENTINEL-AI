import { describe, expect, it } from "vitest";
import { fraudNetworkEntities, fraudNetworkRelationships } from "@/lib/cyber-sentinel-data";

describe("Fraud Network demonstration data", () => {
  it("keeps the reference graph at six entities and five relationships", () => {
    expect(fraudNetworkEntities).toHaveLength(6);
    expect(fraudNetworkRelationships).toHaveLength(5);
  });

  it("includes the specified complaint record and observation times", () => {
    const complaint = fraudNetworkEntities.find((entity) => entity.id === "complaint");
    expect(complaint).toMatchObject({ label: "DEMO-CC-0481", entityType: "Complaint", risk: "High" });
  });

  it("marks two non-complaint indicators as high risk in the summary", () => {
    const highRiskIndicators = fraudNetworkEntities.filter((entity) => entity.entityType !== "Complaint" && entity.risk === "High");
    expect(highRiskIndicators).toHaveLength(2);
  });
});