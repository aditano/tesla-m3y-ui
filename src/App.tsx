import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  CENTER_DISPLAY_HEIGHT,
  CENTER_DISPLAY_WIDTH,
  isSmallViewport,
  readViewport,
  useCenterDisplayFrame,
} from "./chrome/displayFrame";
import { VIZ_RATIO_MAX, VIZ_RATIO_MIN, WORK_PLACE } from "./geo/constants";
import { indexFor, interpolate } from "./geo/polyline";
import { useVehicle } from "./state/store";
import { StatusBar } from "./chrome/StatusBar";
import { DriveStrip } from "./chrome/DriveStrip";
import { BottomDock } from "./chrome/BottomDock";
import { ControlsOverlay } from "./chrome/ControlsOverlay";
import { ClimatePanel } from "./chrome/ClimatePanel";
import { ClimateFull } from "./chrome/ClimateFull";
import { MediaPanel } from "./chrome/MediaPanel";
import { AppLauncher } from "./chrome/AppLauncher";
import { CameraPanel } from "./chrome/CameraPanel";
import { markQaReady } from "./qa/applyScene";
import { DriveOverlay } from "./chrome/DriveOverlay";
import { NavSearch } from "./chrome/NavSearch";
import { ParkedMedia } from "./chrome/ParkedMedia";
import { PortraitHotspots } from "./chrome/PortraitHotspots";
import { RouteCard } from "./chrome/RouteCard";
import { isParkedFullscreen, isRearView, showsNavigationMap, useMiniMap, vizRatioForKey } from "./viz/layout";

const TeslaMap = lazy(() =>
  import("./map/TeslaMap").then((m) => ({ default: m.TeslaMap })),
);
const FsdCanvas = lazy(() =>
  import("./viz/FsdCanvas").then((m) => ({ default: m.FsdCanvas })),
);

function DriveLoop() {
  const tick = useVehicle((s) => s.tickDrive);
  useEffect(() => {
    let id = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      tick(dt);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [tick]);
  return null;
}

function VizDivider() {
  const ratio = useVehicle((s) => s.ui.vizRatio);
  const setVizRatio = useVehicle((s) => s.setVizRatio);
  const dragging = useRef(false);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!dragging.current) return;
      const stage = document.querySelector(".stage");
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      setVizRatio((e.clientX - rect.left) / rect.width);
    };
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [setVizRatio]);

  const percent = Math.round(ratio * 100);

  return (
    <div
      className="viz-handle"
      role="separator"
      aria-orientation="vertical"
      aria-label="Visualization width"
      aria-valuemin={Math.round(VIZ_RATIO_MIN * 100)}
      aria-valuemax={Math.round(VIZ_RATIO_MAX * 100)}
      aria-valuenow={percent}
      aria-valuetext={`${percent} percent visualization`}
      tabIndex={0}
      onPointerDown={() => {
        dragging.current = true;
      }}
      onKeyDown={(event) => {
        const next = vizRatioForKey(ratio, event.key, event.shiftKey);
        if (next == null) return;
        event.preventDefault();
        setVizRatio(next);
      }}
      title="Drag to expand visualization"
    >
      <span aria-hidden="true" />
    </div>
  );
}

function Disclaimer() {
  const dismissed = useVehicle((s) => s.ui.disclaimerDismissed);
  const patchUi = useVehicle((s) => s.patchUi);
  if (dismissed) return null;
  return (
    <div className="disclaimer">
      <div>
        Fan / educational recreation. <b>Not affiliated with Tesla, Inc.</b> Visualization is simulated
        along public map data — not real Autopilot or FSD.
      </div>
      <button type="button" aria-label="Dismiss disclaimer" onClick={() => patchUi({ disclaimerDismissed: true })}>
        OK
      </button>
    </div>
  );
}

/**
 * Full-viewport overlay when the scaled 1920×1200 display would be too small.
 * Lives outside `.bezel` so the message stays readable on phones.
 */
function SmallViewportNotice() {
  const dismissed = useVehicle((s) => s.ui.smallViewportDismissed);
  const patchUi = useVehicle((s) => s.patchUi);
  const [small, setSmall] = useState(() => isSmallViewport(readViewport()));

  useEffect(() => {
    const apply = () => setSmall(isSmallViewport(readViewport()));
    apply();
    window.addEventListener("resize", apply);
    window.visualViewport?.addEventListener("resize", apply);
    return () => {
      window.removeEventListener("resize", apply);
      window.visualViewport?.removeEventListener("resize", apply);
    };
  }, []);

  if (!small || dismissed) return null;

  return (
    <div
      className="viewport-notice"
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewport-notice-title"
      aria-describedby="viewport-notice-body"
    >
      <div className="viewport-notice-card">
        <h2 id="viewport-notice-title">Best on a larger screen</h2>
        <p id="viewport-notice-body">
          This fan recreation is designed for a desktop, laptop, or large tablet in landscape. On a
          narrow phone screen the center display shrinks too far to use comfortably.
        </p>
        <button
          type="button"
          aria-label="Continue anyway on this screen size"
          onClick={() => patchUi({ smallViewportDismissed: true })}
        >
          Continue anyway
        </button>
      </div>
    </div>
  );
}

function QaReady() {
  const scene = useVehicle((s) => s.qa.scene);
  useEffect(() => {
    if (!scene) return;
    let cancelled = false;
    const done = () => {
      if (!cancelled) markQaReady();
    };
    const onMap = () => done();
    window.addEventListener("tesla-qa-map-idle", onMap, { once: true });
    const id = window.setTimeout(done, 4500);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
      window.removeEventListener("tesla-qa-map-idle", onMap);
    };
  }, [scene]);
  return null;
}

/** `?demo=work&at=400` boots the Pittsburgh → CMU route and optionally skips ahead along the polyline. */
function DemoBoot() {
  const booted = useRef(false);
  useEffect(() => {
    if (booted.current) return;
    if (useVehicle.getState().qa.frozen) return;
    const q = new URLSearchParams(window.location.search);
    if (q.get("demo") !== "work") return;
    booted.current = true;
    const at = Number(q.get("at") || "0");
    void (async () => {
      const api = useVehicle.getState();
      api.patchUi({ disclaimerDismissed: true, smallViewportDismissed: true });
      await api.navigateTo(WORK_PLACE);
      api.startFsd();
      if (!(at > 0)) return;
      const route = useVehicle.getState().route;
      if (!route) return;
      const sample = interpolate(indexFor(route.coords), at);
      useVehicle.setState({
        pose: {
          ...useVehicle.getState().pose,
          lng: sample.position[0],
          lat: sample.position[1],
          heading: sample.heading,
          traveledM: sample.traveledM,
          remainingM: sample.remainingM,
          speedMph: Math.max(22, useVehicle.getState().pose.speedMph),
        },
      });
    })();
  }, []);
  return null;
}

export default function App() {
  const vizRatio = useVehicle((s) => s.ui.vizRatio);
  const scene = useVehicle((s) => s.qa.scene);
  const gear = useVehicle((s) => s.gear);
  const phase = useVehicle((s) => s.phase);
  const flags = useVehicle((s) => s.flags);
  const controlsOpen = useVehicle((s) => s.ui.controlsOpen);
  const parked = isParkedFullscreen(gear, phase);
  const rear = isRearView(gear);
  const showMap = showsNavigationMap(gear);
  const mini = showMap && useMiniMap(parked, vizRatio);
  const appearance = flags.appearance === "light" ? "theme-light" : "theme-dark";
  const frame = useCenterDisplayFrame();

  return (
    <div
      className={`shell ${appearance} ${flags.textSize === "large" ? "text-lg" : ""} ${flags.screenClean ? "screen-clean" : ""} ${flags.reduceBlueLight ? "warm" : ""} ${controlsOpen ? "controls-open" : ""}`}
      data-qa-scene={scene ?? undefined}
      data-gear={gear}
      data-map={showMap ? "on" : "off"}
      data-rear={rear ? "true" : "false"}
      style={{ ["--viz-ratio" as string]: String(vizRatio) }}
    >
      <QaReady />
      <SmallViewportNotice />
      <div className="display-frame" style={{ width: frame.width, height: frame.height, left: frame.left, top: frame.top }}>
      <div
        className={`bezel ${parked ? "parked" : "driving"} ${rear ? "rear" : ""}`}
        style={{
          width: CENTER_DISPLAY_WIDTH,
          height: CENTER_DISPLAY_HEIGHT,
          transform: `scale(${frame.scale})`,
          transformOrigin: "top left",
          filter: `brightness(${0.72 + flags.brightness / 280})`,
        }}
      >
        <StatusBar />
        <div className="display-main">
          <DriveStrip />
          <div className="stage">
            <div className="viz-pane" style={{ width: rear || mini ? "100%" : `${vizRatio * 100}%` }}>
              <Suspense fallback={<div className="busy">Loading visualization…</div>}>
                <FsdCanvas />
              </Suspense>
              {parked || rear ? null : <DriveOverlay expanded={mini} />}
              {parked || rear ? null : <VizDivider />}
              {mini ? (
                <div className={`map-pane mini ${parked ? "parked" : ""}`}>
                  <Suspense fallback={<div className="busy">Loading map…</div>}>
                    <TeslaMap compact={parked} bare={!parked} />
                  </Suspense>
                </div>
              ) : null}
            </div>
            {showMap && !mini ? (
              <div className="map-pane" style={{ width: `${(1 - vizRatio) * 100}%` }}>
                <Suspense fallback={<div className="busy">Loading map…</div>}>
                  <TeslaMap />
                </Suspense>
              </div>
            ) : null}
            {parked ? (
              <div className="stage-bottom-chrome">
                <PortraitHotspots />
                <ParkedMedia />
                <NavSearch variant="parked" />
                <RouteCard />
              </div>
            ) : null}
          </div>
          <div className="chrome-layer">
            <ControlsOverlay />
            <ClimatePanel />
            <ClimateFull />
            <MediaPanel />
            <CameraPanel />
            <AppLauncher />
            <Disclaimer />
          </div>
        </div>
        <BottomDock />
        <DriveLoop />
        <DemoBoot />
      </div>
      </div>
    </div>
  );
}
