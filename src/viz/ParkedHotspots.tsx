import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useState, type ReactNode } from "react";
import { IconChargePort, IconFrunk, IconTrunk } from "../chrome/Icons";
import { useVehicle } from "../state/store";
import { HOTSPOT_PINS, hotspotCalloutVisible, type HotspotId } from "./hotspots";
import { PARKED_STUDIO } from "./parkedStudio";

function hotspotIcon(id: HotspotId): ReactNode {
  switch (id) {
    case "frunk":
      return <IconFrunk />;
    case "trunk":
      return <IconTrunk />;
    case "charge":
      return <IconChargePort />;
    default: {
      const _exhaustive: never = id;
      throw new Error(`Unhandled hotspot: ${String(_exhaustive)}`);
    }
  }
}

export function ParkedHotspots(): ReactNode {
  const flags = useVehicle((s) => s.flags);
  const toggleClosure = useVehicle((s) => s.toggleClosure);
  // Full climate covers the car. Callout z-index stays under the dock and Controls.
  const covered = useVehicle((s) => s.ui.climateOpen && s.ui.climateFull);
  const camera = useThree((s) => s.camera);
  const [camPos, setCamPos] = useState(() => {
    const p = PARKED_STUDIO.camera.position;
    return [p[0], p[1], p[2]] as [number, number, number];
  });

  useFrame(() => {
    const next: [number, number, number] = [camera.position.x, camera.position.y, camera.position.z];
    setCamPos((prev) => {
      const dx = Math.abs(prev[0] - next[0]);
      const dy = Math.abs(prev[1] - next[1]);
      const dz = Math.abs(prev[2] - next[2]);
      return dx + dy + dz > 0.04 ? next : prev;
    });
  });

  const open = {
    frunk: flags.frunkOpen,
    trunk: flags.trunkOpen,
    charge: flags.chargePortOpen,
  };
  const toggle = {
    frunk: () => toggleClosure("frunk"),
    trunk: () => toggleClosure("trunk"),
    charge: () => toggleClosure("charge"),
  };
  const yaw = PARKED_STUDIO.car.rotationY;

  if (covered) return null;

  return (
    <group name="parked-hotspots">
      {HOTSPOT_PINS.filter((pin) => hotspotCalloutVisible(pin.id, camPos, yaw)).map((pin) => (
        <Html
          key={pin.id}
          position={[pin.position[0], pin.position[1], pin.position[2]]}
          occlude={false}
          transform={false}
          zIndexRange={[8, 5]}
          style={{ pointerEvents: "none" }}
          wrapperClass="parked-hotspot-html"
        >
          <div className={`parked-callout ${pin.id} ${open[pin.id] ? "on" : ""}`} data-hotspot={pin.id}>
            <div className="parked-callout-head">
              <span className="parked-callout-kicker">{pin.kicker}</span>
              <button type="button" className="parked-callout-card" onClick={toggle[pin.id]}>
                {hotspotIcon(pin.id)}
                <span>{open[pin.id] ? "Close" : "Open"}</span>
              </button>
            </div>
            <span className="parked-callout-stem" aria-hidden="true" />
            <span className="parked-callout-dot" aria-hidden="true" />
          </div>
        </Html>
      ))}
    </group>
  );
}
