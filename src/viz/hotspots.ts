/** Local-space pins on the fitted Model 3 (meters, after `extractCar`). */
export type HotspotId = "frunk" | "trunk" | "charge";

export type HotspotPin = {
  id: HotspotId;
  kicker: "FRUNK" | "TRUNK" | "CHARGE";
  /** Surface point the leader square sits on. */
  position: readonly [number, number, number];
  /** Invisible click volume centered on the pin. */
  hit: readonly [number, number, number];
};

/**
 * Pins in Model3 space (nose +Z). `fitHighland` yaws the GLB by π inside the
 * fit group, so mesh left (driver) lands on +X here.
 *
 * FRUNK: from the parked rear three-quarter camera a centerline hood pin
 * projects through the cabin glass. The pin sits in empty studio above the
 * forward hood with a long stem, matching the nata floating-card layout.
 * CHARGE is the driver-side charge door. TRUNK is the decklid.
 */
export const HOTSPOT_PINS: readonly HotspotPin[] = [
  { id: "frunk", kicker: "FRUNK", position: [0.15, 1.72, 1.55], hit: [1.2, 0.2, 0.8] },
  { id: "trunk", kicker: "TRUNK", position: [0, 0.91, -2.02], hit: [1.2, 0.18, 0.62] },
  { id: "charge", kicker: "CHARGE", position: [0.95, 0.76, -1.72], hit: [0.16, 0.26, 0.28] },
];

export function hotspotPin(id: HotspotId): HotspotPin {
  const pin = HOTSPOT_PINS.find((p) => p.id === id);
  if (!pin) {
    throw new Error(`Unknown hotspot: ${id}`);
  }
  return pin;
}
