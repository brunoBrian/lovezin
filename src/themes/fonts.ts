import {
  Amatic_SC,
  Caveat,
  Cinzel,
  Cormorant_Garamond,
  DM_Sans,
  Exo_2,
  Fraunces,
  Inter,
  Josefin_Sans,
  Libre_Franklin,
  Lora,
  Merriweather_Sans,
  Nunito,
  Nunito_Sans,
  Orbitron,
  Outfit,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Quicksand,
  Raleway,
  Source_Sans_3,
  Space_Grotesk,
} from "next/font/google";
import type { ThemeId } from "./tokens";

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-classico",
});

const sourceSans3 = Source_Sans_3({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-classico",
});

const caveat = Caveat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-polaroid",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-polaroid",
});

const cinzel = Cinzel({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-cinema",
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-cinema",
});

const cormorantGaramond = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  variable: "--font-display-noite-estrelada",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-noite-estrelada",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-natalino",
});

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-natalino",
});

const lora = Lora({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-jardim",
});

const raleway = Raleway({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-jardim",
});

const quicksand = Quicksand({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-lavanda",
});

const nunito = Nunito({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-lavanda",
});

const outfit = Outfit({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-aurora",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-aurora",
});

const josefinSans = Josefin_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-oceano",
});

const libreFranklin = Libre_Franklin({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-oceano",
});

const amaticSC = Amatic_SC({
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
  variable: "--font-display-rustico",
});

const merriweatherSans = Merriweather_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-rustico",
});

const orbitron = Orbitron({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display-galaxia",
});

const exo2 = Exo_2({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-galaxia",
});

export const THEME_FONT_CLASSES: Record<ThemeId, string> = {
  classico: `${playfairDisplay.variable} ${sourceSans3.variable}`,
  polaroid: `${caveat.variable} ${plusJakartaSans.variable}`,
  cinema: `${cinzel.variable} ${inter.variable}`,
  "noite-estrelada": `${cormorantGaramond.variable} ${dmSans.variable}`,
  natalino: `${fraunces.variable} ${nunitoSans.variable}`,
  jardim: `${lora.variable} ${raleway.variable}`,
  lavanda: `${quicksand.variable} ${nunito.variable}`,
  aurora: `${outfit.variable} ${spaceGrotesk.variable}`,
  oceano: `${josefinSans.variable} ${libreFranklin.variable}`,
  rustico: `${amaticSC.variable} ${merriweatherSans.variable}`,
  galaxia: `${orbitron.variable} ${exo2.variable}`,
};

export const ALL_THEME_FONT_CLASSES = Object.values(THEME_FONT_CLASSES).join(" ");

/**
 * Returns the `next/font/google` CSS variable class names for a single theme
 * so story pages can load only the active theme's font variables.
 */
export function getThemeFontClassName(themeId: ThemeId): string {
  return THEME_FONT_CLASSES[themeId];
}
