import { describe, expect, it } from "vitest";
import { createMarkerBodySchema } from "../src/schemas";

describe("marker validation", () => {
  it("accepts valid marker payload", () => {
    const parsed = createMarkerBodySchema.parse({
      title: "Introducao",
      time_ms: 15000
    });

    expect(parsed.title).toBe("Introducao");
    expect(parsed.time_ms).toBe(15000);
  });

  it("rejects short title", () => {
    expect(() =>
      createMarkerBodySchema.parse({
        title: "A",
        time_ms: 1000
      })
    ).toThrow();
  });

  it("rejects negative time", () => {
    expect(() =>
      createMarkerBodySchema.parse({
        title: "Capitulo valido",
        time_ms: -1
      })
    ).toThrow();
  });
});
