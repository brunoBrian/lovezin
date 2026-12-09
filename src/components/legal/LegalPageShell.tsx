import { ArrowLeft, HeartHandshake } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

interface LegalPageShellProps {
  title: string;
  subtitle: string;
  updatedAt: string;
  siblingHref: "/termos" | "/privacidade";
  siblingLabel: string;
  children: ReactNode;
}

export function LegalPageShell({
  title,
  subtitle,
  updatedAt,
  siblingHref,
  siblingLabel,
  children,
}: LegalPageShellProps) {
  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#231B15]">
      <header className="border-b border-[#E5D9C8] bg-white/80 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-tight text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
          >
            <HeartHandshake
              className="h-5 w-5 text-[#8B2635]"
              aria-hidden="true"
            />
            <span>Recordarme</span>
          </Link>

          <nav aria-label="Navegação legal" className="flex items-center gap-4">
            <Link
              href={siblingHref}
              className="text-xs font-medium text-[#5C4D42] underline-offset-4 transition hover:text-[#231B15] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              {siblingLabel}
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9C8] bg-white px-3 py-1.5 text-xs font-medium text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar ao início</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <article className="rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-xs sm:p-10">
          <header className="border-b border-[#E5D9C8] pb-6">
            <p className="text-xs font-medium uppercase tracking-wider text-[#8B2635]">
              Documentos Legais · Recordarme
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#231B15] sm:text-4xl">
              {title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5C4D42] sm:text-base">
              {subtitle}
            </p>
            <p className="mt-2 text-xs text-[#5C4D42]/80">
              Última atualização: {updatedAt}
            </p>
          </header>

          <div className="mt-8 flex flex-col gap-8 text-sm leading-relaxed text-[#231B15]/90 sm:text-base">
            {children}
          </div>
        </article>
      </main>
    </div>
  );
}
