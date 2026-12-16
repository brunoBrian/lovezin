import { ArrowLeft, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SurpriseExperience } from "@/components/story/surprise-experience";
import { getDemoStory } from "@/lib/demo-stories";
import { OCCASION_SEO, SITE_URL } from "@/lib/seo";
import { getOccasion } from "@/occasions";

interface ExemploPageProps {
  params: Promise<{ occasion: string }>;
}

export async function generateMetadata({
  params,
}: ExemploPageProps): Promise<Metadata> {
  const { occasion: occasionId } = await params;
  const occasion = getOccasion(occasionId);

  if (!occasion) {
    return {
      title: "Exemplo não encontrado · Recordarme",
    };
  }

  const seo = OCCASION_SEO[occasion.id];
  const canonicalPath = `/exemplo/${occasion.id}`;

  return {
    title: `Exemplo interativo: ${occasion.label}`,
    description: `Veja na prática um exemplo interativo de ${seo.title.toLowerCase()} com envelope 3D, fotos, linha do tempo e música no Recordarme.`,
    keywords: seo.keywords,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `Exemplo interativo: ${occasion.label} · Recordarme`,
      description: seo.description,
      url: `${SITE_URL}${canonicalPath}`,
      type: "website",
      locale: "pt_BR",
      siteName: "Recordarme",
    },
  };
}

export default async function ExemploPage({ params }: ExemploPageProps) {
  const { occasion: occasionId } = await params;
  const occasion = getOccasion(occasionId);
  const demo = getDemoStory(occasionId);

  if (!occasion || !demo) {
    notFound();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header
        aria-label="Barra de exemplo interativo"
        className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur"
      >
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Voltar
            </Link>
            <p className="text-xs font-medium text-stone-600 sm:text-sm">
              <span className="font-semibold text-stone-900">
                Exemplo interativo
              </span>{" "}
              <span className="hidden sm:inline">
                — Navegue pelos 4 atos · Gostou? Crie o seu
              </span>
            </p>
          </div>

          <Link
            href={`/criar/${occasion.id}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-rose-700 px-4 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-800 sm:text-sm"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Criar a minha história
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <SurpriseExperience
          occasion={occasion}
          themeId={demo.themeId}
          recipientNames={demo.recipientNames}
          creatorName={demo.creatorName}
          intro={demo.intro}
          dedication={demo.dedication}
          epilogue={demo.epilogue}
          counterStartAt={demo.counterStartAt}
          musicUrl={demo.musicUrl}
          moments={demo.moments}
          galleryPhotos={demo.galleryPhotos}
        />
      </main>
    </div>
  );
}
