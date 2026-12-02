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
 * fit group, so mesh left (driver) lands on +X here. FRUNK sits on the hood.
 * CHARGE is the driver-side charge door. TRUNK is the decklid.
 */
export const HOTSPOT_PINS: readonly HotspotPin[] = [
  { id: "frunk", kicker: "FRUNK", position: [0, 0.92, 1.72], hit: [1.2, 0.18, 0.7] },
  { id: "trunk", kicker: "TRUNK", position: [0, 0.91, -2.02], hit: [1.2, 0.18, 0.62] },
  { id: "charge", kicker: "CHARGE", position: [0.95, 0.76, -1.72], hit: [0.16, 0.26, 0.28] },
];

/** How strongly the camera must face the frunk (+Z) before its callout appears. */
export const FRUNK_CALLOUT_FACING_MIN = 0.2;

export function hotspotPin(id: HotspotId): HotspotPin {
  const pin = HOTSPOT_PINS.find((p) => p.id === id);
  if (!pin) {
    throw new Error(`Unknown hotspot: ${id}`);
  }
  return pin;
}

/**
 * Frunk faces local +Z. From the default parked rear three-quarter camera the
 * hood is occluded, so the FRUNK callout stays hidden until the camera moves
 * toward the front. TRUNK and CHARGE stay visible.
 */
export function hotspotCalloutVisible(
  id: HotspotId,
  cameraPosition: readonly [number, number, number],
  carRotationY: number,
): boolean {
  if (id !== "frunk") return true;
  const forwardX = Math.sin(carRotationY);
  const forwardZ = Math.cos(carRotationY);
  const cx = cameraPosition[0];
  const cz = cameraPosition[2];
  const len = Math.hypot(cx, cz);
  if (len < 1e-6) return false;
  const facing = (cx / len) * forwardX + (cz / len) * forwardZ;
  return facing > FRUNK_CALLOUT_FACING_MIN;
}
