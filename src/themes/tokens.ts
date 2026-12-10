/**
 * Design tokens for Recordarme V2 named visual themes.
 *
 * Kept free of `next/font/google` runtime calls so it runs cleanly in Vitest
 * and pure server/domain contexts. Next.js layouts/pages can bind the
 * referenced `--font-display-*` / `--font-body-*` CSS variables via `next/font`.
 */

export const THEME_IDS = [
  "classico",
  "polaroid",
  "cinema",
  "noite-estrelada",
  "natalino",
  "jardim",
  "lavanda",
  "aurora",
  "oceano",
  "rustico",
  "galaxia",
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export type TimelineStyle =
  | "editorial"
  | "polaroid"
  | "filmstrip"
  | "constellation"
  | "festive"
  | "botanical"
  | "ribbon"
  | "gradient-cards"
  | "wave-cards"
  | "woodgrain"
  | "nebula";

export const BACKGROUND_ANIMATIONS = [
  "none",
  "soft-glow",
  "floating-dust",
  "film-grain",
  "starfield",
  "snowfall",
  "floating-leaves",
  "lavender-mist",
  "aurora-waves",
  "ocean-ripple",
  "warm-flicker",
  "nebula-drift",
  "floating-hearts",
  "falling-petals",
  "golden-sparkles",
  "confetti-rain",
  "fireflies",
] as const;

export type BackgroundAnimation = (typeof BACKGROUND_ANIMATIONS)[number];

export interface BackgroundAnimationOption {
  id: BackgroundAnimation | "auto";
  label: string;
  description: string;
}

export const BACKGROUND_ANIMATION_OPTIONS: readonly BackgroundAnimationOption[] =
  [
    {
      id: "auto",
      label: "Padrão do tema",
      description: "Usa a animação original combinada com o tema escolhido.",
    },
    {
      id: "floating-hearts",
      label: "Corações flutuantes",
      description: "Corações delicados subindo suavemente pelo fundo.",
    },
    {
      id: "falling-petals",
      label: "Pétalas ao vento",
      description: "Pétalas suaves deslizando em ritmo romântico.",
    },
    {
      id: "golden-sparkles",
      label: "Brilhos dourados",
      description: "Partículas cintilantes em clima de celebração.",
    },
    {
      id: "soft-glow",
      label: "Brilho suave",
      description: "Aura luminosa pulsante no centro da página.",
    },
    {
      id: "starfield",
      label: "Céu estrelado",
      description: "Estrelas piscando suavemente ao fundo.",
    },
    {
      id: "snowfall",
      label: "Neve suave",
      description: "Flocos leves caindo devagar pela tela.",
    },
    {
      id: "confetti-rain",
      label: "Confetes festivos",
      description: "Confetes coloridos caindo em clima de comemoração.",
    },
    {
      id: "fireflies",
      label: "Vagalumes mágicos",
      description: "Pontos de luz dourados flutuando suavemente pelo fundo.",
    },
  ] as const;

export interface ThemeCssVars {
  "--bg": string;
  "--bg-elevated": string;
  "--fg": string;
  "--fg-muted": string;
  "--accent": string;
  "--accent-fg": string;
  "--border": string;
  "--font-display": string;
  "--font-body": string;
  "--radius": string;
  [key: `--${string}`]: string;
}

export interface ThemeFontMeta {
  display: string;
  body: string;
  displayCssVar: `--${string}`;
  bodyCssVar: `--${string}`;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  description: string;
  colorScheme: "light" | "dark";
  timelineStyle: TimelineStyle;
  backgroundAnimation: BackgroundAnimation;
  fonts: ThemeFontMeta;
  cssVars: ThemeCssVars;
}

export const THEMES: Record<ThemeId, ThemeConfig> = {
  classico: {
    id: "classico",
    name: "Clássico",
    description:
      "Editorial atemporal em papel creme, tipografia serifada e detalhes em vinho.",
    colorScheme: "light",
    timelineStyle: "editorial",
    backgroundAnimation: "soft-glow",
    fonts: {
      display: "Playfair Display",
      body: "Source Sans 3",
      displayCssVar: "--font-display-classico",
      bodyCssVar: "--font-body-classico",
    },
    cssVars: {
      "--bg": "#FAF6F0",
      "--bg-elevated": "#FFFFFF",
      "--fg": "#231B15",
      "--fg-muted": "#5C4D42",
      "--accent": "#8B2635",
      "--accent-fg": "#FFFFFF",
      "--border": "#E5D9C8",
      "--font-display":
        'var(--font-display-classico), "Playfair Display", Georgia, serif',
      "--font-body":
        'var(--font-body-classico), "Source Sans 3", system-ui, sans-serif',
      "--radius": "0.75rem",
    },
  },
  polaroid: {
    id: "polaroid",
    name: "Polaroid",
    description:
      "Álbum analógico com molduras brancas, textura leve de papel e toque artesanal.",
    colorScheme: "light",
    timelineStyle: "polaroid",
    backgroundAnimation: "floating-dust",
    fonts: {
      display: "Caveat",
      body: "Plus Jakarta Sans",
      displayCssVar: "--font-display-polaroid",
      bodyCssVar: "--font-body-polaroid",
    },
    cssVars: {
      "--bg": "#F4F1EA",
      "--bg-elevated": "#FFFFFF",
      "--fg": "#1F2421",
      "--fg-muted": "#4F5652",
      "--accent": "#B84A27",
      "--accent-fg": "#FFFFFF",
      "--border": "#DCD5C7",
      "--font-display":
        'var(--font-display-polaroid), "Caveat", "Brush Script MT", cursive',
      "--font-body":
        'var(--font-body-polaroid), "Plus Jakarta Sans", system-ui, sans-serif',
      "--radius": "0.375rem",
    },
  },
  cinema: {
    id: "cinema",
    name: "Cinema",
    description:
      "Clima de sala escura, moldura widescreen e dourado quente de estreia.",
    colorScheme: "dark",
    timelineStyle: "filmstrip",
    backgroundAnimation: "film-grain",
    fonts: {
      display: "Cinzel",
      body: "Inter",
      displayCssVar: "--font-display-cinema",
      bodyCssVar: "--font-body-cinema",
    },
    cssVars: {
      "--bg": "#0F0E11",
      "--bg-elevated": "#1A181F",
      "--fg": "#F5F2EB",
      "--fg-muted": "#C2B9A7",
      "--accent": "#D4A24C",
      "--accent-fg": "#12100C",
      "--border": "#2E2A36",
      "--font-display": 'var(--font-display-cinema), "Cinzel", Georgia, serif',
      "--font-body": 'var(--font-body-cinema), "Inter", system-ui, sans-serif',
      "--radius": "0.5rem",
    },
  },
  "noite-estrelada": {
    id: "noite-estrelada",
    name: "Noite Estrelada",
    description:
      "Céu noturno profundo com constelações sutis e brilho prateado.",
    colorScheme: "dark",
    timelineStyle: "constellation",
    backgroundAnimation: "starfield",
    fonts: {
      display: "Cormorant Garamond",
      body: "DM Sans",
      displayCssVar: "--font-display-noite-estrelada",
      bodyCssVar: "--font-body-noite-estrelada",
    },
    cssVars: {
      "--bg": "#0B1021",
      "--bg-elevated": "#131B36",
      "--fg": "#F1F5FF",
      "--fg-muted": "#B4C2E4",
      "--accent": "#8AB4F8",
      "--accent-fg": "#0B1021",
      "--border": "#243159",
      "--font-display":
        'var(--font-display-noite-estrelada), "Cormorant Garamond", Georgia, serif',
      "--font-body":
        'var(--font-body-noite-estrelada), "DM Sans", system-ui, sans-serif',
      "--radius": "1rem",
    },
  },
  natalino: {
    id: "natalino",
    name: "Natalino",
    description:
      "Verde pinheiro acolhedor, dourado festivo e neve suave para memórias de fim de ano.",
    colorScheme: "dark",
    timelineStyle: "festive",
    backgroundAnimation: "snowfall",
    fonts: {
      display: "Fraunces",
      body: "Nunito Sans",
      displayCssVar: "--font-display-natalino",
      bodyCssVar: "--font-body-natalino",
    },
    cssVars: {
      "--bg": "#0F2419",
      "--bg-elevated": "#173325",
      "--fg": "#FAF5EB",
      "--fg-muted": "#C9D9CE",
      "--accent": "#E5B85C",
      "--accent-fg": "#1A1408",
      "--border": "#274D3A",
      "--font-display":
        'var(--font-display-natalino), "Fraunces", Georgia, serif',
      "--font-body":
        'var(--font-body-natalino), "Nunito Sans", system-ui, sans-serif',
      "--radius": "0.875rem",
    },
  },
  jardim: {
    id: "jardim",
    name: "Jardim Botânico",
    description:
      "Verde orgânico em tom de folha, flores sutis e tipografia delicada de caderno botânico.",
    colorScheme: "light",
    timelineStyle: "botanical",
    backgroundAnimation: "floating-leaves",
    fonts: {
      display: "Lora",
      body: "Raleway",
      displayCssVar: "--font-display-jardim",
      bodyCssVar: "--font-body-jardim",
    },
    cssVars: {
      "--bg": "#F4F7F0",
      "--bg-elevated": "#FFFFFF",
      "--fg": "#1C2B1A",
      "--fg-muted": "#4A6148",
      "--accent": "#3D7C47",
      "--accent-fg": "#FFFFFF",
      "--border": "#C8DBCA",
      "--font-display": 'var(--font-display-jardim), "Lora", Georgia, serif',
      "--font-body":
        'var(--font-body-jardim), "Raleway", system-ui, sans-serif',
      "--radius": "1rem",
    },
  },
  lavanda: {
    id: "lavanda",
    name: "Lavanda",
    description:
      "Lilás suave e romântico, fitas delicadas e tipografia moderna com toque feminino.",
    colorScheme: "light",
    timelineStyle: "ribbon",
    backgroundAnimation: "lavender-mist",
    fonts: {
      display: "Quicksand",
      body: "Nunito",
      displayCssVar: "--font-display-lavanda",
      bodyCssVar: "--font-body-lavanda",
    },
    cssVars: {
      "--bg": "#F8F4FA",
      "--bg-elevated": "#FFFFFF",
      "--fg": "#2D1F3D",
      "--fg-muted": "#6B5A7D",
      "--accent": "#8B5DAF",
      "--accent-fg": "#FFFFFF",
      "--border": "#DDD0E8",
      "--font-display":
        'var(--font-display-lavanda), "Quicksand", system-ui, sans-serif',
      "--font-body":
        'var(--font-body-lavanda), "Nunito", system-ui, sans-serif',
      "--radius": "1.25rem",
    },
  },
  aurora: {
    id: "aurora",
    name: "Aurora Boreal",
    description:
      "Escuridão profunda com gradientes de teal e magenta, como luzes do norte.",
    colorScheme: "dark",
    timelineStyle: "gradient-cards",
    backgroundAnimation: "aurora-waves",
    fonts: {
      display: "Outfit",
      body: "Space Grotesk",
      displayCssVar: "--font-display-aurora",
      bodyCssVar: "--font-body-aurora",
    },
    cssVars: {
      "--bg": "#0A0E1A",
      "--bg-elevated": "#121829",
      "--fg": "#E8F0FF",
      "--fg-muted": "#9BABC4",
      "--accent": "#00D4AA",
      "--accent-fg": "#0A0E1A",
      "--border": "#1E2D45",
      "--font-display":
        'var(--font-display-aurora), "Outfit", system-ui, sans-serif',
      "--font-body":
        'var(--font-body-aurora), "Space Grotesk", system-ui, sans-serif',
      "--radius": "0.75rem",
    },
  },
  oceano: {
    id: "oceano",
    name: "Oceano",
    description:
      "Azul marinho sereno com ondas suaves, espuma branca e brisa costeira.",
    colorScheme: "light",
    timelineStyle: "wave-cards",
    backgroundAnimation: "ocean-ripple",
    fonts: {
      display: "Josefin Sans",
      body: "Libre Franklin",
      displayCssVar: "--font-display-oceano",
      bodyCssVar: "--font-body-oceano",
    },
    cssVars: {
      "--bg": "#EEF5FA",
      "--bg-elevated": "#FFFFFF",
      "--fg": "#0F2B3D",
      "--fg-muted": "#3D6B85",
      "--accent": "#1A7FAA",
      "--accent-fg": "#FFFFFF",
      "--border": "#C3DDE9",
      "--font-display":
        'var(--font-display-oceano), "Josefin Sans", system-ui, sans-serif',
      "--font-body":
        'var(--font-body-oceano), "Libre Franklin", system-ui, sans-serif',
      "--radius": "1rem",
    },
  },
  rustico: {
    id: "rustico",
    name: "Rústico",
    description:
      "Tons terrosos quentes, textura de madeira e tipografia manuscrita acolhedora.",
    colorScheme: "light",
    timelineStyle: "woodgrain",
    backgroundAnimation: "warm-flicker",
    fonts: {
      display: "Amatic SC",
      body: "Merriweather Sans",
      displayCssVar: "--font-display-rustico",
      bodyCssVar: "--font-body-rustico",
    },
    cssVars: {
      "--bg": "#F5EDE0",
      "--bg-elevated": "#FBF7F0",
      "--fg": "#2C1E10",
      "--fg-muted": "#6B5340",
      "--accent": "#A0522D",
      "--accent-fg": "#FFFFFF",
      "--border": "#D9C9B2",
      "--font-display": 'var(--font-display-rustico), "Amatic SC", cursive',
      "--font-body":
        'var(--font-body-rustico), "Merriweather Sans", system-ui, sans-serif',
      "--radius": "0.5rem",
    },
  },
  galaxia: {
    id: "galaxia",
    name: "Galáxia",
    description:
      "Púrpura cósmico profundo com nebulosas vibrantes e poeira estelar rosa.",
    colorScheme: "dark",
    timelineStyle: "nebula",
    backgroundAnimation: "nebula-drift",
    fonts: {
      display: "Orbitron",
      body: "Exo 2",
      displayCssVar: "--font-display-galaxia",
      bodyCssVar: "--font-body-galaxia",
    },
    cssVars: {
      "--bg": "#0D0A1A",
      "--bg-elevated": "#16122B",
      "--fg": "#F0E8FF",
      "--fg-muted": "#B8A8D4",
      "--accent": "#D946EF",
      "--accent-fg": "#0D0A1A",
      "--border": "#2D2254",
      "--font-display":
        'var(--font-display-galaxia), "Orbitron", system-ui, sans-serif',
      "--font-body": 'var(--font-body-galaxia), "Exo 2", system-ui, sans-serif',
      "--radius": "0.75rem",
    },
  },
};
