import * as THREE from "three";
import type { ThemeId } from "@/themes";

export interface EnvelopePalette {
  paper: string;
  paperShadow: string;
  lining: string;
  letterBg: string;
  letterInk: string;
  wax: string;
  waxHighlight: string;
  sparkle: string;
}

const DEFAULT_PALETTE: EnvelopePalette = {
  paper: "#F6F0E4",
  paperShadow: "#E7DEC9",
  lining: "#EFE4D0",
  letterBg: "#FCF9F2",
  letterInk: "#8B2635",
  wax: "#8B1E2D",
  waxHighlight: "#B23244",
  sparkle: "#E8C078",
};

const THEME_PALETTES: Record<ThemeId, EnvelopePalette> = {
  classico: DEFAULT_PALETTE,
  polaroid: {
    paper: "#FBF8F3",
    paperShadow: "#EBE3D7",
    lining: "#F5E9DA",
    letterBg: "#FFFFFF",
    letterInk: "#B45309",
    wax: "#C2591A",
    waxHighlight: "#E07535",
    sparkle: "#F59E0B",
  },
  cinema: {
    paper: "#2A2520",
    paperShadow: "#1D1916",
    lining: "#3B3126",
    letterBg: "#F7F1E3",
    letterInk: "#B68938",
    wax: "#B8862D",
    waxHighlight: "#DDB159",
    sparkle: "#F3D37A",
  },
  "noite-estrelada": {
    paper: "#1E2740",
    paperShadow: "#141B2E",
    lining: "#2A3658",
    letterBg: "#F8F6F0",
    letterInk: "#C8A44D",
    wax: "#C99F3F",
    waxHighlight: "#ECC86C",
    sparkle: "#FDE68A",
  },
  natalino: {
    paper: "#F8F3EA",
    paperShadow: "#E8DDD0",
    lining: "#1F4B36",
    letterBg: "#FFFDF9",
    letterInk: "#9E2A2B",
    wax: "#9E2025",
    waxHighlight: "#C9373D",
    sparkle: "#EAB308",
  },
  jardim: {
    paper: "#F5F7F0",
    paperShadow: "#E2E8D8",
    lining: "#DCE6CF",
    letterBg: "#FCFDF9",
    letterInk: "#3F6A4A",
    wax: "#3D6B4A",
    waxHighlight: "#5C8F6A",
    sparkle: "#A3C98C",
  },
  lavanda: {
    paper: "#F7F4FB",
    paperShadow: "#E7DFF2",
    lining: "#E4D7F5",
    letterBg: "#FDFCFF",
    letterInk: "#6D4C9B",
    wax: "#7048A3",
    waxHighlight: "#936CC4",
    sparkle: "#C4B5FD",
  },
  aurora: {
    paper: "#162432",
    paperShadow: "#0F1A24",
    lining: "#1E3A4C",
    letterBg: "#F5FAFA",
    letterInk: "#14B8A6",
    wax: "#0D9488",
    waxHighlight: "#2DD4BF",
    sparkle: "#5EEAD4",
  },
  oceano: {
    paper: "#F2F8FB",
    paperShadow: "#DCEBF2",
    lining: "#CDE4EF",
    letterBg: "#FAFDFE",
    letterInk: "#1B6B93",
    wax: "#1A6B94",
    waxHighlight: "#348DB8",
    sparkle: "#7DD3FC",
  },
  rustico: {
    paper: "#EFE5D4",
    paperShadow: "#DDD0BA",
    lining: "#D9C3A3",
    letterBg: "#FAF4E8",
    letterInk: "#8C4A27",
    wax: "#8E3B23",
    waxHighlight: "#B55538",
    sparkle: "#D99B52",
  },
  galaxia: {
    paper: "#221836",
    paperShadow: "#171026",
    lining: "#342254",
    letterBg: "#FAF7FF",
    letterInk: "#A855F7",
    wax: "#9333EA",
    waxHighlight: "#C084FC",
    sparkle: "#E879F9",
  },
};

export function getEnvelopePalette(themeId: ThemeId): EnvelopePalette {
  return THEME_PALETTES[themeId] ?? DEFAULT_PALETTE;
}

export interface EnvelopeModelOptions {
  themeId?: ThemeId;
  seed?: number;
  enableCanvasTextures?: boolean;
}

export interface EnvelopePivots {
  root: THREE.Group;
  envelopeBody: THREE.Group;
  topFlap: THREE.Group;
  waxSeal: THREE.Group;
  letterCard: THREE.Group;
}

export interface EnvelopeSockets {
  sealBreakSocket: THREE.Object3D;
  letterExitSocket: THREE.Object3D;
  sparkleSocket: THREE.Object3D;
}

interface SparkleBurstData {
  points: THREE.Points;
  velocities: Float32Array;
  basePositions: Float32Array;
  material: THREE.PointsMaterial;
}

export interface EnvelopeModelHandle {
  root: THREE.Group;
  pivots: EnvelopePivots;
  sockets: EnvelopeSockets;
  sparkles: SparkleBurstData;
  waxMaterials: THREE.MeshPhysicalMaterial[];
  dispose: () => void;
}

export interface EnvelopeAnimationInput {
  /** Normalized opening progress: 0 = closed/idle, 1 = fully opened. */
  openProgress: number;
  /** Elapsed time in seconds for subtle idle bobbing and shimmer. */
  elapsedSec: number;
  /** Pointer parallax in [-1, 1] range. */
  pointerX?: number;
  pointerY?: number;
  /** Respect prefers-reduced-motion. */
  reducedMotion?: boolean;
}

// Dimensions matching the 1.62:1 cotton-paper envelope reference
const ENV_W = 3.2;
const ENV_H = 1.98;
const PAPER_DEPTH = 0.018;
const SPARKLE_COUNT = 26;

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createRoundedRectShape(
  width: number,
  height: number,
  radius: number
): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

function createSideFlapShape(side: "left" | "right"): THREE.Shape {
  const hw = ENV_W / 2;
  const hh = ENV_H / 2;
  const s = new THREE.Shape();
  if (side === "left") {
    s.moveTo(-hw, -hh + 0.03);
    s.lineTo(-hw, hh - 0.03);
    s.lineTo(0.06, 0.0);
    s.closePath();
  } else {
    s.moveTo(hw, -hh + 0.03);
    s.lineTo(-0.06, 0.0);
    s.lineTo(hw, hh - 0.03);
    s.closePath();
  }
  return s;
}

function createBottomFlapShape(): THREE.Shape {
  const hw = ENV_W / 2;
  const hh = ENV_H / 2;
  const apexY = 0.08;
  const s = new THREE.Shape();
  s.moveTo(-hw + 0.02, -hh);
  s.lineTo(hw - 0.02, -hh);
  s.lineTo(0.18, apexY - 0.04);
  s.quadraticCurveTo(0, apexY + 0.06, -0.18, apexY - 0.04);
  s.closePath();
  return s;
}

/**
 * Top triangular flap anchored at y = 0 (hinge edge) extending downward to y = -ENV_H * 0.57.
 * Includes the gentle shoulder chamfers and rounded apex tip visible in the reference photo.
 */
function createTopFlapShape(): THREE.Shape {
  const hw = ENV_W / 2;
  const shoulderDrop = 0.14;
  const apexY = -ENV_H * 0.56;
  const s = new THREE.Shape();
  s.moveTo(-hw + 0.02, 0);
  s.lineTo(hw - 0.02, 0);
  s.lineTo(hw - 0.06, -shoulderDrop);
  s.lineTo(0.14, apexY + 0.08);
  s.quadraticCurveTo(0, apexY - 0.04, -0.14, apexY + 0.08);
  s.lineTo(-hw + 0.06, -shoulderDrop);
  s.closePath();
  return s;
}

/**
 * Organic poured wax medallion silhouette using deterministic harmonic radial modulation.
 */
function createWaxMedallionShape(baseRadius: number, seed: number): THREE.Shape {
  const rand = createSeededRandom(seed);
  const phase1 = rand() * Math.PI * 2;
  const phase2 = rand() * Math.PI * 2;
  const phase3 = rand() * Math.PI * 2;
  const segments = 56;
  const shape = new THREE.Shape();

  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const r =
      baseRadius *
      (1 +
        0.055 * Math.sin(3 * theta + phase1) +
        0.038 * Math.cos(5 * theta + phase2) +
        0.02 * Math.sin(7 * theta + phase3));
    const x = Math.cos(theta) * r;
    const y = Math.sin(theta) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

/**
 * Minimalist embossed heart shape centered on the wax seal medallion.
 */
function createHeartShape(scale: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, -0.58 * scale);
  s.bezierCurveTo(
    0.06 * scale,
    -0.52 * scale,
    0.72 * scale,
    -0.1 * scale,
    0.68 * scale,
    0.34 * scale
  );
  s.bezierCurveTo(
    0.66 * scale,
    0.68 * scale,
    0.22 * scale,
    0.74 * scale,
    0,
    0.38 * scale
  );
  s.bezierCurveTo(
    -0.22 * scale,
    0.74 * scale,
    -0.66 * scale,
    0.68 * scale,
    -0.68 * scale,
    0.34 * scale
  );
  s.bezierCurveTo(
    -0.72 * scale,
    -0.1 * scale,
    -0.06 * scale,
    -0.52 * scale,
    0,
    -0.58 * scale
  );
  return s;
}

function createCottonPaperBumpTexture(seed: number): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const rand = createSeededRandom(seed);
  const imgData = ctx.createImageData(256, 256);
  const data = imgData.data;

  // Fine cotton-paper tactile grain
  for (let i = 0; i < data.length; i += 4) {
    const v = 122 + Math.floor((rand() - 0.5) * 44);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  // Subtle organic paper fibers
  ctx.strokeStyle = "rgba(255,255,255,0.14)";
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 140; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 4 + rand() * 12;
    const ang = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createLetterCardTexture(
  palette: EnvelopePalette
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Warm stationery paper background
  ctx.fillStyle = palette.letterBg;
  ctx.fillRect(0, 0, 512, 384);

  // Delicate double inner border
  ctx.strokeStyle = palette.letterInk;
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, 464, 336);
  ctx.globalAlpha = 0.14;
  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, 448, 320);

  // Small heart crest at top center
  ctx.globalAlpha = 0.65;
  ctx.fillStyle = palette.letterInk;
  ctx.beginPath();
  const cx = 256;
  const cy = 76;
  ctx.moveTo(cx, cy + 12);
  ctx.bezierCurveTo(cx - 2, cy + 8, cx - 16, cy - 2, cx - 15, cy - 10);
  ctx.bezierCurveTo(cx - 14, cy - 18, cx - 4, cy - 18, cx, cy - 10);
  ctx.bezierCurveTo(cx + 4, cy - 18, cx + 14, cy - 18, cx + 15, cy - 10);
  ctx.bezierCurveTo(cx + 16, cy - 2, cx + 2, cy + 8, cx, cy + 12);
  ctx.fill();

  // Elegant stylized stationery text lines
  ctx.globalAlpha = 0.22;
  ctx.strokeStyle = palette.letterInk;
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  const lineWidths = [240, 320, 290, 310, 220, 140];
  lineWidths.forEach((w, idx) => {
    const y = 128 + idx * 34;
    ctx.beginPath();
    ctx.moveTo(256 - w / 2, y);
    ctx.lineTo(256 + w / 2, y);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSparkleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.85)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * img2threejs action-ready procedural factory for the wax-sealed cotton-paper envelope.
 * Returns a runtime-ready THREE.Group hierarchy with named pivots, sockets, and full disposal.
 */
export function createEnvelopeModel(
  options: EnvelopeModelOptions = {}
): EnvelopeModelHandle {
  const {
    themeId = "classico",
    seed = 20260412,
    enableCanvasTextures = true,
  } = options;
  const palette = getEnvelopePalette(themeId);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture | null>(t: T): T => {
    if (t) textures.push(t);
    return t;
  };

  const paperBump = enableCanvasTextures
    ? trackTex(createCottonPaperBumpTexture(seed))
    : null;
  const letterTex = enableCanvasTextures
    ? trackTex(createLetterCardTexture(palette))
    : null;
  const sparkleTex = enableCanvasTextures
    ? trackTex(createSparkleTexture())
    : null;

  // Root container — scale MUST remain [1,1,1] per img2threejs contract
  const root = new THREE.Group();
  root.name = "envelope_root";

  const envelopeBody = new THREE.Group();
  envelopeBody.name = "envelope_body_pivot";
  root.add(envelopeBody);

  // Materials
  const paperFrontMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.paper),
      roughness: 0.9,
      metalness: 0.0,
      ...(paperBump ? { bumpMap: paperBump, bumpScale: 0.012 } : {}),
      sheen: 0.18,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color(palette.paperShadow),
    })
  );

  const paperFoldMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.paperShadow),
      roughness: 0.93,
      metalness: 0.0,
      ...(paperBump ? { bumpMap: paperBump, bumpScale: 0.014 } : {}),
    })
  );

  const liningMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.lining),
      roughness: 0.86,
      metalness: 0.04,
      ...(paperBump ? { bumpMap: paperBump, bumpScale: 0.008 } : {}),
    })
  );

  const waxBaseMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.wax),
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.88,
      clearcoatRoughness: 0.16,
      ior: 1.48,
      transparent: true,
      opacity: 1,
    })
  );

  const waxHighlightMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(palette.waxHighlight),
      roughness: 0.22,
      metalness: 0.04,
      clearcoat: 0.92,
      clearcoatRoughness: 0.14,
      ior: 1.5,
      transparent: true,
      opacity: 1,
    })
  );

  const letterFrontMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: letterTex ? 0xffffff : new THREE.Color(palette.letterBg),
      ...(letterTex ? { map: letterTex } : {}),
      roughness: 0.82,
      metalness: 0.0,
    })
  );

  const letterSideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(palette.letterBg),
      roughness: 0.88,
      metalness: 0.0,
    })
  );

  // 1. Back panel of the envelope
  const backGeo = trackGeo(
    new THREE.ExtrudeGeometry(createRoundedRectShape(ENV_W, ENV_H, 0.03), {
      depth: PAPER_DEPTH,
      bevelEnabled: true,
      bevelThickness: 0.006,
      bevelSize: 0.006,
      bevelSegments: 2,
    })
  );
  const backMesh = new THREE.Mesh(backGeo, paperFrontMat);
  backMesh.name = "envelope_back_panel";
  backMesh.position.z = -0.028;
  backMesh.castShadow = true;
  backMesh.receiveShadow = true;
  envelopeBody.add(backMesh);

  // 2. Decorative inner lining (visible once flap lifts)
  const liningGeo = trackGeo(
    new THREE.PlaneGeometry(ENV_W - 0.14, ENV_H - 0.14)
  );
  const liningMesh = new THREE.Mesh(liningGeo, liningMat);
  liningMesh.name = "envelope_inner_lining";
  liningMesh.position.z = -0.002;
  liningMesh.receiveShadow = true;
  envelopeBody.add(liningMesh);

  // 3. Left & right folded side flaps
  const sideFlapExtrude: THREE.ExtrudeGeometryOptions = {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  };

  const leftFlapGeo = trackGeo(
    new THREE.ExtrudeGeometry(createSideFlapShape("left"), sideFlapExtrude)
  );
  const leftFlapMesh = new THREE.Mesh(leftFlapGeo, paperFoldMat);
  leftFlapMesh.name = "envelope_left_flap";
  leftFlapMesh.position.z = 0.016;
  leftFlapMesh.receiveShadow = true;
  envelopeBody.add(leftFlapMesh);

  const rightFlapGeo = trackGeo(
    new THREE.ExtrudeGeometry(createSideFlapShape("right"), sideFlapExtrude)
  );
  const rightFlapMesh = new THREE.Mesh(rightFlapGeo, paperFoldMat);
  rightFlapMesh.name = "envelope_right_flap";
  rightFlapMesh.position.z = 0.018;
  rightFlapMesh.receiveShadow = true;
  envelopeBody.add(rightFlapMesh);

  // 4. Bottom triangular front flap
  const bottomFlapGeo = trackGeo(
    new THREE.ExtrudeGeometry(createBottomFlapShape(), {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    })
  );
  const bottomFlapMesh = new THREE.Mesh(bottomFlapGeo, paperFrontMat);
  bottomFlapMesh.name = "envelope_bottom_flap";
  bottomFlapMesh.position.z = 0.025;
  bottomFlapMesh.castShadow = true;
  bottomFlapMesh.receiveShadow = true;
  envelopeBody.add(bottomFlapMesh);

  // 5. Inner letter card pivot (slides upward out of the pocket)
  const letterCard = new THREE.Group();
  letterCard.name = "letter_card_pivot";
  letterCard.position.set(0, -0.04, 0.006);
  root.add(letterCard);

  const letterW = ENV_W * 0.86;
  const letterH = ENV_H * 0.84;
  const letterGeo = trackGeo(new THREE.BoxGeometry(letterW, letterH, 0.014));
  const letterMesh = new THREE.Mesh(letterGeo, [
    letterSideMat,
    letterSideMat,
    letterSideMat,
    letterSideMat,
    letterFrontMat,
    letterSideMat,
  ]);
  letterMesh.name = "letter_stationery_sheet";
  letterMesh.castShadow = true;
  letterMesh.receiveShadow = true;
  letterCard.add(letterMesh);

  // 6. Top triangular flap with hinge pivot along the top crease (y = +ENV_H / 2)
  const topFlap = new THREE.Group();
  topFlap.name = "top_flap_hinge_pivot";
  topFlap.position.set(0, ENV_H / 2, 0.038);
  root.add(topFlap);

  const topFlapGeo = trackGeo(
    new THREE.ExtrudeGeometry(createTopFlapShape(), {
      depth: 0.013,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 2,
    })
  );
  const topFlapMesh = new THREE.Mesh(topFlapGeo, paperFrontMat);
  topFlapMesh.name = "envelope_top_flap";
  topFlapMesh.castShadow = true;
  topFlapMesh.receiveShadow = true;
  topFlap.add(topFlapMesh);

  // 7. Glossy wax seal medallion + raised collar + embossed heart (centered over flap apex)
  const waxSeal = new THREE.Group();
  waxSeal.name = "wax_seal_pivot";
  waxSeal.position.set(0, -0.1, 0.064);
  root.add(waxSeal);

  const waxMedallionGeo = trackGeo(
    new THREE.ExtrudeGeometry(createWaxMedallionShape(0.32, seed + 7), {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.016,
      bevelSegments: 4,
    })
  );
  const waxMedallionMesh = new THREE.Mesh(waxMedallionGeo, waxBaseMat);
  waxMedallionMesh.name = "wax_seal_medallion";
  waxMedallionMesh.castShadow = true;
  waxMedallionMesh.receiveShadow = true;
  waxSeal.add(waxMedallionMesh);

  // Raised circular outer collar ring
  const waxRingGeo = trackGeo(new THREE.TorusGeometry(0.225, 0.028, 12, 36));
  const waxRingMesh = new THREE.Mesh(waxRingGeo, waxHighlightMat);
  waxRingMesh.name = "wax_seal_collar_ring";
  waxRingMesh.position.z = 0.044;
  waxRingMesh.castShadow = true;
  waxSeal.add(waxRingMesh);

  // Embossed minimalist heart in center of wax seal
  const heartGeo = trackGeo(
    new THREE.ExtrudeGeometry(createHeartShape(0.16), {
      depth: 0.02,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.007,
      bevelSegments: 3,
    })
  );
  const heartMesh = new THREE.Mesh(heartGeo, waxHighlightMat);
  heartMesh.name = "wax_seal_embossed_heart";
  heartMesh.position.set(0, -0.01, 0.044);
  heartMesh.castShadow = true;
  waxSeal.add(heartMesh);

  // 8. Sockets (img2threejs action-ready anchor points)
  const sealBreakSocket = new THREE.Object3D();
  sealBreakSocket.name = "socket_seal_break";
  sealBreakSocket.position.set(0, -0.1, 0.095);
  root.add(sealBreakSocket);

  const letterExitSocket = new THREE.Object3D();
  letterExitSocket.name = "socket_letter_exit";
  letterExitSocket.position.set(0, ENV_H / 2 + 0.12, 0.02);
  root.add(letterExitSocket);

  const sparkleSocket = new THREE.Object3D();
  sparkleSocket.name = "socket_sparkle_burst";
  sparkleSocket.position.copy(sealBreakSocket.position);
  root.add(sparkleSocket);

  // 9. Sparkle burst particle system attached at sealBreakSocket
  const rand = createSeededRandom(seed + 99);
  const positions = new Float32Array(SPARKLE_COUNT * 3);
  const basePositions = new Float32Array(SPARKLE_COUNT * 3);
  const velocities = new Float32Array(SPARKLE_COUNT * 3);

  for (let i = 0; i < SPARKLE_COUNT; i++) {
    const angle = (i / SPARKLE_COUNT) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const speed = 0.75 + rand() * 1.15;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed + 0.35;
    const vz = 0.35 + rand() * 0.85;

    basePositions[i * 3] = (rand() - 0.5) * 0.14;
    basePositions[i * 3 + 1] = (rand() - 0.5) * 0.14;
    basePositions[i * 3 + 2] = 0;

    positions[i * 3] = basePositions[i * 3]!;
    positions[i * 3 + 1] = basePositions[i * 3 + 1]!;
    positions[i * 3 + 2] = basePositions[i * 3 + 2]!;

    velocities[i * 3] = vx;
    velocities[i * 3 + 1] = vy;
    velocities[i * 3 + 2] = vz;
  }

  const sparkleGeo = trackGeo(new THREE.BufferGeometry());
  sparkleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const sparkleMat = trackMat(
    new THREE.PointsMaterial({
      color: new THREE.Color(palette.sparkle),
      ...(sparkleTex ? { map: sparkleTex } : {}),
      size: 0.18,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );

  const sparklePoints = new THREE.Points(sparkleGeo, sparkleMat);
  sparklePoints.name = "seal_break_sparkles";
  sparkleSocket.add(sparklePoints);

  const pivots: EnvelopePivots = {
    root,
    envelopeBody,
    topFlap,
    waxSeal,
    letterCard,
  };

  const sockets: EnvelopeSockets = {
    sealBreakSocket,
    letterExitSocket,
    sparkleSocket,
  };

  // Expose img2threejs runtime contract on root.userData.sculptRuntime
  root.userData.sculptRuntime = {
    version: "img2threejs-v2",
    themeId,
    pivots: {
      root: root.name,
      envelopeBody: envelopeBody.name,
      topFlap: topFlap.name,
      waxSeal: waxSeal.name,
      letterCard: letterCard.name,
    },
    sockets: {
      sealBreakSocket: sealBreakSocket.name,
      letterExitSocket: letterExitSocket.name,
      sparkleSocket: sparkleSocket.name,
    },
    destructionGroups: {
      waxSeal: {
        pivot: waxSeal.name,
        socket: sealBreakSocket.name,
      },
    },
  };

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) t.dispose();
  };

  return {
    root,
    pivots,
    sockets,
    sparkles: {
      points: sparklePoints,
      velocities,
      basePositions,
      material: sparkleMat,
    },
    waxMaterials: [waxBaseMat, waxHighlightMat],
    dispose,
  };
}

/**
 * Applies the deterministic idle + multi-stage opening choreography to the envelope model.
 */
export function applyEnvelopeAnimationState(
  model: EnvelopeModelHandle,
  input: EnvelopeAnimationInput
): void {
  const {
    openProgress,
    elapsedSec,
    pointerX = 0,
    pointerY = 0,
    reducedMotion = false,
  } = input;
  const p = clamp01(openProgress);
  const { root, topFlap, waxSeal, letterCard } = model.pivots;

  // Idle floating & pointer parallax (dampens out smoothly once opening starts)
  const idleFactor = reducedMotion ? 0 : 1 - easeOutCubic(clamp01(p * 3));
  const floatY = Math.sin(elapsedSec * 1.65) * 0.055 * idleFactor;
  const floatRotZ = Math.sin(elapsedSec * 0.9) * 0.018 * idleFactor;

  const targetRotY = pointerX * 0.22 * idleFactor;
  const targetRotX = -0.06 + pointerY * 0.14 * idleFactor;

  // Stage 1 (0.00 -> 0.26): Wax seal lifts, pops, and dissolves
  const sealT = easeOutCubic(clamp01(p / 0.26));
  waxSeal.position.set(0, -0.1 + sealT * 0.12, 0.064 + sealT * 0.48);
  waxSeal.rotation.set(sealT * 0.35, sealT * 0.4, sealT * 0.25);
  const sealScale = Math.max(0.001, 1 + sealT * 0.18 - sealT * sealT * 1.18);
  waxSeal.scale.setScalar(sealScale);
  waxSeal.visible = sealT < 0.99;
  for (const mat of model.waxMaterials) {
    mat.opacity = 1 - sealT;
  }

  // Stage 1b (0.04 -> 0.65): Sparkle burst radiates from sealBreakSocket
  const burstT = clamp01((p - 0.04) / 0.61);
  if (burstT > 0 && burstT < 1 && !reducedMotion) {
    const posAttr = model.sparkles.points.geometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const { basePositions, velocities } = model.sparkles;
    const easedBurst = easeOutCubic(burstT);

    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const i3 = i * 3;
      arr[i3] = basePositions[i3]! + velocities[i3]! * easedBurst * 1.1;
      arr[i3 + 1] =
        basePositions[i3 + 1]! +
        velocities[i3 + 1]! * easedBurst * 1.0 -
        burstT * burstT * 0.35;
      arr[i3 + 2] = basePositions[i3 + 2]! + velocities[i3 + 2]! * easedBurst;
    }
    posAttr.needsUpdate = true;
    model.sparkles.material.opacity = Math.sin(burstT * Math.PI) * 0.92;
  } else {
    model.sparkles.material.opacity = 0;
  }

  // Stage 2 (0.14 -> 0.56): Top triangular flap hinges smoothly open around top crease
  const flapT = easeInOutCubic(clamp01((p - 0.14) / 0.42));
  topFlap.rotation.x = -flapT * 2.82;

  // Stage 3 (0.38 -> 0.94): Letter card glides upward and forward out of the pocket
  const letterT = easeOutCubic(clamp01((p - 0.38) / 0.56));
  letterCard.position.set(
    0,
    -0.04 + letterT * 1.38,
    0.006 + letterT * 0.52
  );
  letterCard.rotation.x = -letterT * 0.1;

  // Whole-envelope subtle settle downward so the rising letter stays centered in frame
  const settleT = easeInOutCubic(clamp01((p - 0.35) / 0.65));
  root.position.set(0, floatY - settleT * 0.42, settleT * 0.18);
  root.rotation.set(
    targetRotX + settleT * 0.12,
    targetRotY,
    floatRotZ
  );
}
