import { describe, expect, it } from "vitest";
import { HOTSPOT_PINS, hotspotPin } from "./hotspots";

describe("HOTSPOT_PINS", () => {
  it("pins FRUNK above the forward hood and CHARGE on the driver door", () => {
    const frunk = hotspotPin("frunk").position;
    expect(frunk[1]).toBeGreaterThan(1.4);
    expect(frunk[2]).toBeGreaterThan(1.3);
    // fitHighland yaws the mesh by π, so driver (charge port) is +X in Model3 space.
    expect(hotspotPin("charge").position[0]).toBeGreaterThan(0.8);
  });

  it("puts TRUNK on the rear decklid, not the bumper or the quarter panel", () => {
    const [x, y, z] = hotspotPin("trunk").position;
    expect(Math.abs(x)).toBeLessThan(0.15);
    expect(z).toBeGreaterThan(-2.15);
    expect(z).toBeLessThan(-1.85);
    expect(y).toBeGreaterThan(0.82);
    expect(y).toBeLessThan(1.02);
  });

  it("keeps FRUNK forward of the cabin so the leader is not a rear-glass stack", () => {
    const [, , z] = hotspotPin("frunk").position;
    expect(z).toBeGreaterThan(1.3);
    expect(z).toBeLessThan(2.0);
  });

  it("exports one pin per Open card", () => {
    expect(HOTSPOT_PINS.map((p) => p.kicker)).toEqual(["FRUNK", "TRUNK", "CHARGE"]);
  });
});
