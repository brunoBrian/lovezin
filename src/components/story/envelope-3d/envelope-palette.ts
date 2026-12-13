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
