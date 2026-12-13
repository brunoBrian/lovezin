import { Newsreader } from "next/font/google";

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-brand",
});

export const BRAND_FONT_CLASS = newsreader.variable;
