"use client";

import { HeartHandshake } from "lucide-react";
import Link from "next/link";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF6F0] px-4 text-center">
      <HeartHandshake
        className="h-12 w-12 text-[#8B2635]"
        aria-hidden="true"
      />
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-[#231B15] sm:text-4xl">
        Algo deu errado
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#5C4D42] sm:text-base">
        Pedimos desculpa pelo inconveniente. Tente novamente ou volte para a
        página inicial.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center rounded-xl bg-[#8B2635] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#731E2B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
        >
          Tentar novamente
        </button>
        <Link
          href="/"
          className="inline-flex items-center rounded-xl border border-[#E5D9C8] bg-white px-5 py-2.5 text-sm font-semibold text-[#231B15] transition hover:border-[#8B2635]/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8B2635]"
        >
          Voltar para o início
        </Link>
      </div>
    </div>
  );
}
