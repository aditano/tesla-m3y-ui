import { describe, expect, it } from "vitest";
import {
  FRUNK_CALLOUT_FACING_MIN,
  HOTSPOT_PINS,
  hotspotCalloutVisible,
  hotspotPin,
} from "./hotspots";
import { PARKED_STUDIO } from "./parkedStudio";

describe("HOTSPOT_PINS", () => {
  it("pins FRUNK on the hood centerline and CHARGE on the driver door", () => {
    expect(hotspotPin("frunk").position[0]).toBe(0);
    expect(hotspotPin("frunk").position[2]).toBeGreaterThan(1.5);
    expect(hotspotPin("frunk").position[1]).toBeLessThan(1.2);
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

  it("exports one pin per Open card", () => {
    expect(HOTSPOT_PINS.map((p) => p.kicker)).toEqual(["FRUNK", "TRUNK", "CHARGE"]);
  });
});

describe("hotspotCalloutVisible", () => {
  it("hides FRUNK from the default parked rear camera and keeps TRUNK and CHARGE", () => {
    const cam = PARKED_STUDIO.camera.position;
    const yaw = PARKED_STUDIO.car.rotationY;
    expect(hotspotCalloutVisible("frunk", cam, yaw)).toBe(false);
    expect(hotspotCalloutVisible("trunk", cam, yaw)).toBe(true);
    expect(hotspotCalloutVisible("charge", cam, yaw)).toBe(true);
  });

  it("shows FRUNK once the camera faces the nose", () => {
    expect(hotspotCalloutVisible("frunk", [0.2, 2.2, 7.5], 0)).toBe(true);
    expect(FRUNK_CALLOUT_FACING_MIN).toBeGreaterThan(0);
  });
});
