import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  StoryCreatorShell,
  type CreatorStoryData,
} from "@/components/creator/story-creator-shell";
import { prisma } from "@/lib/db";
import { PLAN_ORDER, type PlanId } from "@/lib/plans";
import { DRAFT_SESSION_COOKIE, verifyDraftToken } from "@/lib/session";
import { getStorage } from "@/lib/storage";
import { getOccasion, ThemeIdSchema } from "@/occasions";
import { parseBackgroundAnimation } from "@/themes";

function isPlanId(value: string | null | undefined): value is PlanId {
  return (
    typeof value === "string" &&
    (PLAN_ORDER as readonly string[]).includes(value)
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ occasion: string }>;
}): Promise<Metadata> {
  const { occasion: occasionParam } = await params;
  const occasion = getOccasion(occasionParam);
  if (!occasion) {
    return { title: "Criar história — Recordarme" };
  }
  return {
    title: `Criar história (${occasion.label}) — Recordarme`,
    description: occasion.copy.heroSubtitle,
  };
}

export default async function CreateStoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ occasion: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { occasion: occasionParam } = await params;
  const query = await searchParams;
  const promoCode = typeof query.promo === "string" ? query.promo : null;
  const planFromUrl = typeof query.plano === "string" && isPlanId(query.plano) ? query.plano : null;
  const occasion = getOccasion(occasionParam);

  if (!occasion) {
    notFound();
  }

  let initialStory: CreatorStoryData | null = null;
  // Key do criador: segue a história da sessão em qualquer status. Quando o
  // pagamento é aprovado a história vira PAID e deixa de ser um rascunho
  // editável (`initialStory` fica null), mas a key não pode mudar: senão o
  // re-render da rota remonta o criador e apaga a tela de sucesso.
  let shellKey: string = occasion.id;

  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const existingStoryId = token ? verifyDraftToken(token) : null;

  if (existingStoryId) {
    const existing = await prisma.story.findUnique({
      where: { id: existingStoryId },
      include: {
        moments: {
          orderBy: { position: "asc" },
          include: {
            media: {
              orderBy: { createdAt: "desc" },
            },
          },
        },
        media: {
          where: {
            OR: [
              { role: "GALLERY", kind: "PHOTO" },
              { role: "GALLERY_VIDEO", kind: "VIDEO" },
              { role: "NARRATION", kind: "AUDIO" },
            ],
          },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (existing && existing.occasionId === occasion.id) {
      shellKey = existing.id;
    }

    if (
      existing &&
      existing.occasionId === occasion.id &&
      (existing.status === "DRAFT" || existing.status === "AWAITING_PAYMENT")
    ) {
      const storage = getStorage();
      const parsedTheme = ThemeIdSchema.safeParse(existing.themeId);
      const galleryMedia = existing.media.filter(
        (m) => m.role === "GALLERY" && m.kind === "PHOTO"
      );
      const galleryVideoMedia =
        existing.media
          .filter((m) => m.role === "GALLERY_VIDEO" && m.kind === "VIDEO")
          .at(-1) ?? null;
      const narrationMedia =
        existing.media
          .filter((m) => m.role === "NARRATION" && m.kind === "AUDIO")
          .at(-1) ?? null;

      initialStory = {
        id: existing.id,
        shortCode: existing.shortCode,
        status: existing.status,
        planId: isPlanId(existing.planId) ? existing.planId : null,
        editUntil: existing.editUntil ? existing.editUntil.toISOString() : null,
        themeId: parsedTheme.success ? parsedTheme.data : occasion.defaultTheme,
        backgroundAnimation: parseBackgroundAnimation(
          existing.backgroundAnimation
        ),
        recipientNames: existing.recipientNames,
        creatorName: existing.creatorName,
        dedication: existing.dedication,
        intro: existing.intro,
        epilogue: existing.epilogue,
        counterStartAt: existing.counterStartAt
          ? existing.counterStartAt.toISOString()
          : null,
        openAt: existing.openAt ? existing.openAt.toISOString() : null,
        hasSurprisePin: Boolean(existing.surprisePinHash),
        musicUrl: existing.musicUrl,
        creatorEmail: existing.creatorEmail,
        marketingConsent: existing.marketingConsent,
        discountPercent: existing.discountPercent ?? null,
        discountExpiresAt: existing.discountExpiresAt
          ? existing.discountExpiresAt.toISOString()
          : null,
        moments: await Promise.all(
          existing.moments.map(async (m) => {
            const photo = m.media.find((item) => item.kind === "PHOTO");
            const avMedia = m.media.find(
              (item) => item.kind === "AUDIO" || item.kind === "VIDEO"
            );
            return {
              id: m.id,
              position: m.position,
              kind: m.kind,
              unlockAt: m.unlockAt ? m.unlockAt.toISOString() : null,
              title: m.title,
              text: m.text,
              date: m.date,
              transition: m.transition,
              photoUrl: photo
                ? await storage.getSignedReadUrl(photo.storageKey, 3600)
                : null,
              photoMediaId: photo?.id ?? null,
              mediaKind:
                avMedia &&
                (avMedia.kind === "AUDIO" || avMedia.kind === "VIDEO")
                  ? avMedia.kind
                  : null,
              mediaUrl: avMedia
                ? await storage.getSignedReadUrl(avMedia.storageKey, 3600)
                : null,
              mediaId: avMedia?.id ?? null,
              mediaDurationSec: avMedia?.durationSec ?? null,
            };
          })
        ),
        galleryPhotos: await Promise.all(
          galleryMedia.map(async (photo) => ({
            id: photo.id,
            url: await storage.getSignedReadUrl(photo.storageKey, 3600),
            alt: "Foto da galeria",
          }))
        ),
        galleryVideo: galleryVideoMedia
          ? {
              mediaId: galleryVideoMedia.id,
              url: await storage.getSignedReadUrl(
                galleryVideoMedia.storageKey,
                3600
              ),
            }
          : null,
        narrationAudio: narrationMedia
          ? {
              mediaId: narrationMedia.id,
              url: await storage.getSignedReadUrl(
                narrationMedia.storageKey,
                3600
              ),
              durationSec: narrationMedia.durationSec,
              transcript: narrationMedia.transcript,
            }
          : null,
      };
    }
  }

  return (
    <main className="min-h-screen bg-cream">
      <StoryCreatorShell
        key={shellKey}
        mode="create"
        occasion={occasion}
        initialStory={initialStory}
        promoCode={promoCode}
        initialPlanId={planFromUrl}
      />
    </main>
  );
}
