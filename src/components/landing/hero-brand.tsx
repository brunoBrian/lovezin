import { EnvelopeArt } from "@/components/story/envelope-3d/envelope-art";
import { getTheme, THEME_IDS, type ThemeId } from "@/themes";

const BRAND_FONT = "font-[family-name:var(--font-brand)]";

const ENVELOPES: ReadonlyArray<{
  themeId: ThemeId;
  recipient: string;
  tilt: string;
}> = [
  { themeId: "oceano", recipient: "Feliz aniversário, Duda", tilt: "-rotate-3" },
  { themeId: "noite-estrelada", recipient: "Para o meu pai", tilt: "rotate-0" },
  { themeId: "classico", recipient: "Marina & Rafael", tilt: "rotate-2" },
];

export function HeroBrand() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-12"
    >
      <div className="flex flex-col items-start gap-6">
        <h1
          id="hero-heading"
          className={`${BRAND_FONT} text-4xl leading-tight font-semibold tracking-tight text-ink sm:text-5xl`}
        >
          Cada história com a cara de quem recebe.
        </h1>
        <p className="max-w-xl text-base leading-relaxed text-ink-soft sm:text-lg">
          {`Escolha entre ${THEME_IDS.length} temas. Por fora, um envelope lacrado. Por dentro, fotos, música e a carta que você escreveu.`}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href="#ocasioes"
            className="rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Criar a minha história
          </a>
          <a
            href="#ocasioes"
            className="rounded-lg border border-line px-6 py-3 text-sm font-semibold text-ink transition hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Ver os temas
          </a>
        </div>
        <p className="text-xs text-ink-soft">A partir de R$ 19,90, pago por Pix.</p>
      </div>

      <ul className="grid grid-cols-3 items-start gap-2 sm:gap-4">
        {ENVELOPES.map(({ themeId, recipient, tilt }) => (
          <li
            key={themeId}
            className="flex min-w-0 flex-col items-center gap-2"
          >
            <EnvelopeArt themeId={themeId} className={`h-auto w-full ${tilt}`} />
            <span
              className={`${BRAND_FONT} block min-h-[2.75em] text-center text-xs leading-snug text-ink sm:text-sm`}
            >
              {recipient}
            </span>
            <span className="text-center text-[11px] text-ink-soft sm:text-xs">
              {`Tema ${getTheme(themeId).name}`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
