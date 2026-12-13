"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import * as THREE from "three";
import { monogramToSvgPath } from "@/brand/monogram";
import type { ThemeId } from "@/themes";
import {
  applyEnvelopeAnimationState,
  createEnvelopeModel,
  getEnvelopePalette,
  type EnvelopeModelHandle,
} from "./create-envelope-model";

export interface Envelope3DCanvasProps {
  themeId: ThemeId;
  /** Set true to trigger the 3D wax-seal break -> flap open -> letter emerge animation. */
  isOpening?: boolean;
  /** Duration of the full 3D opening choreography in milliseconds. */
  durationMs?: number;
  /** Called once the opening animation completes. */
  onOpenComplete?: () => void;
  /** Optional click handler on the 3D envelope itself. */
  onEnvelopeClick?: () => void;
  /** Accessible label when clickable. */
  ariaLabel?: string;
  /** Visual size preset. */
  size?: "hero" | "compact";
  className?: string;
}

function canUseWebGL(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const ctx =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: false }) ??
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: false });
    return Boolean(ctx);
  } catch {
    return false;
  }
}

/**
 * Fallback crisp vector envelope when WebGL is unavailable (SSR, JSDOM tests,
 * or devices without WebGL). Matches the reference silhouette and theme palette.
 */
function EnvelopeSvgFallback({
  themeId,
  isOpening,
}: {
  themeId: ThemeId;
  isOpening: boolean;
}) {
  const palette = getEnvelopePalette(themeId);
  return (
    <svg
      viewBox="0 0 320 210"
      className={`h-full w-full max-w-[280px] drop-shadow-md transition-transform duration-700 motion-reduce:transition-none ${
        isOpening ? "-translate-y-2 scale-105" : ""
      }`}
      aria-hidden="true"
    >
      {/* Envelope body */}
      <rect
        x="16"
        y="24"
        width="288"
        height="172"
        rx="8"
        fill={palette.paper}
        stroke={palette.paperShadow}
        strokeWidth="2"
      />
      {/* Bottom & side fold seams */}
      <path
        d="M18 194 L160 106 L302 194"
        fill={palette.paperShadow}
        fillOpacity="0.45"
        stroke={palette.paperShadow}
        strokeWidth="1.5"
      />
      <path
        d="M18 28 L160 116 L302 28"
        fill={palette.paper}
        stroke={palette.paperShadow}
        strokeWidth="1.5"
        style={{
          transformOrigin: "160px 28px",
          transition: "transform 0.6s ease-out",
          transform: isOpening ? "scaleY(-0.65)" : "scaleY(1)",
        }}
      />
      {/* Wax seal */}
      <g
        style={{
          transformOrigin: "160px 116px",
          transition: "opacity 0.35s ease-out, transform 0.35s ease-out",
          opacity: isOpening ? 0 : 1,
          transform: isOpening ? "scale(1.2)" : "scale(1)",
        }}
      >
        <circle cx="160" cy="116" r="24" fill={palette.wax} />
        <circle
          cx="160"
          cy="116"
          r="17"
          fill="none"
          stroke={palette.waxHighlight}
          strokeWidth="2.5"
        />
        <path
          data-testid="envelope-seal-monogram"
          d={monogramToSvgPath()}
          fillRule="evenodd"
          fill={palette.waxHighlight}
          transform="translate(146.25 102.25) scale(0.275)"
        />
      </g>
    </svg>
  );
}

export function Envelope3DCanvas({
  themeId,
  isOpening = false,
  durationMs = 1250,
  onOpenComplete,
  onEnvelopeClick,
  ariaLabel = "Abrir envelope da história",
  size = "hero",
  className,
}: Envelope3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Mutable animation refs to avoid React re-renders inside requestAnimationFrame
  const isOpeningRef = useRef(isOpening);
  const openStartRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const onOpenCompleteRef = useRef(onOpenComplete);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const pointerCurrentRef = useRef({ x: 0, y: 0 });
  const isVisibleRef = useRef(true);

  useEffect(() => {
    onOpenCompleteRef.current = onOpenComplete;
  }, [onOpenComplete]);

  useEffect(() => {
    isOpeningRef.current = isOpening;
    if (!isOpening) {
      openStartRef.current = null;
      completedRef.current = false;
    }
  }, [isOpening]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    startTransition(() => {
      setReducedMotion(mq.matches);
    });
    const listener = (e: MediaQueryListEvent) => {
      startTransition(() => {
        setReducedMotion(e.matches);
      });
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);

  // Fallback timer when WebGL is unavailable or reducedMotion is active
  useEffect(() => {
    if (!isOpening) return;
    if (!webglFailed && !reducedMotion) return;

    const fallbackDelay = reducedMotion ? 180 : Math.min(durationMs, 650);
    const timer = window.setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onOpenCompleteRef.current?.();
      }
    }, fallbackDelay);

    return () => window.clearTimeout(timer);
  }, [isOpening, webglFailed, reducedMotion, durationMs]);

  // Mount Three.js scene
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (!canUseWebGL()) {
      startTransition(() => {
        setWebglFailed(true);
      });
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    let model: EnvelopeModelHandle | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      startTransition(() => {
        setWebglFailed(true);
      });
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const width = Math.max(container.clientWidth, 240);
    const height = Math.max(container.clientHeight, 160);
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.18, 5.2);
    camera.lookAt(0, 0, 0);
    renderer.setSize(width, height, false);

    // Three-point warm studio lighting matching the reference image
    const hemiLight = new THREE.HemisphereLight(0xfffaf2, 0xd8cfc2, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff6e8, 1.65);
    keyLight.position.set(-2.6, 3.8, 4.2);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(512, 512);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xeef4ff, 0.65);
    fillLight.position.set(3.2, 1.2, 3.0);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffe8cc, 0.55);
    rimLight.position.set(0.4, 2.8, -2.6);
    scene.add(rimLight);

    model = createEnvelopeModel({ themeId });
    scene.add(model.root);

    const resizeObserver =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            if (disposed || !renderer) return;
            const entry = entries[0];
            if (!entry) return;
            const w = Math.max(Math.floor(entry.contentRect.width), 120);
            const h = Math.max(Math.floor(entry.contentRect.height), 120);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
          })
        : null;
    resizeObserver?.observe(container);

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            ([entry]) => {
              isVisibleRef.current = entry ? entry.isIntersecting : true;
            },
            { threshold: 0.05 }
          )
        : null;
    intersectionObserver?.observe(container);

    const handleVisibility = () => {
      isVisibleRef.current = document.visibilityState === "visible";
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const startTime = performance.now();

    const tick = (now: number) => {
      if (disposed || !renderer || !model) return;
      rafId = window.requestAnimationFrame(tick);

      if (!isVisibleRef.current) return;

      const elapsedSec = (now - startTime) * 0.001;

      // Smooth pointer parallax interpolation
      pointerCurrentRef.current.x +=
        (pointerTargetRef.current.x - pointerCurrentRef.current.x) * 0.08;
      pointerCurrentRef.current.y +=
        (pointerTargetRef.current.y - pointerCurrentRef.current.y) * 0.08;

      let openProgress = 0;
      if (isOpeningRef.current) {
        if (openStartRef.current === null) {
          openStartRef.current = now;
        }
        const elapsedOpen = now - openStartRef.current;
        const effectiveDuration = reducedMotion ? 160 : durationMs;
        openProgress = Math.min(1, elapsedOpen / effectiveDuration);

        if (openProgress >= 1 && !completedRef.current) {
          completedRef.current = true;
          onOpenCompleteRef.current?.();
        }
      }

      applyEnvelopeAnimationState(model, {
        openProgress,
        elapsedSec,
        pointerX: pointerCurrentRef.current.x,
        pointerY: pointerCurrentRef.current.y,
        reducedMotion,
      });

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener("visibilitychange", handleVisibility);
      if (model) {
        scene.remove(model.root);
        model.dispose();
      }
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [themeId, durationMs, reducedMotion]);

  const handlePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (reducedMotion || isOpening) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerTargetRef.current = { x: nx, y: ny };
    },
    [reducedMotion, isOpening]
  );

  const handlePointerLeave = useCallback(() => {
    pointerTargetRef.current = { x: 0, y: 0 };
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (!onEnvelopeClick || isOpening) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onEnvelopeClick();
      }
    },
    [onEnvelopeClick, isOpening]
  );

  const heightClass =
    size === "compact" ? "h-40 sm:h-44" : "h-56 sm:h-64";
  const isInteractive = Boolean(onEnvelopeClick);

  return (
    <div
      ref={containerRef}
      role={isInteractive ? "button" : undefined}
      tabIndex={isInteractive && !isOpening ? 0 : undefined}
      aria-label={isInteractive ? ariaLabel : undefined}
      aria-hidden={isInteractive ? undefined : true}
      aria-disabled={isInteractive && isOpening ? true : undefined}
      onClick={isInteractive && !isOpening ? onEnvelopeClick : undefined}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      data-testid="envelope-3d-canvas"
      className={`relative flex w-full items-center justify-center overflow-visible select-none ${heightClass} ${
        isInteractive && !isOpening
          ? "cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] rounded-[var(--radius)]"
          : ""
      } ${className ?? ""}`}
    >
      {webglFailed ? (
        <EnvelopeSvgFallback themeId={themeId} isOpening={isOpening} />
      ) : null}
    </div>
  );
}
