import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ResendEditLinkForm } from "@/components/creator/resend-edit-link-form";
import type { CreatorReactionItem } from "@/components/creator/reactions-inbox";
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

export const metadata: Metadata = {
  title: "Editar história — Recordarme",
  robots: { index: false, follow: false },
};

function isPlanId(value: string | null | undefined): value is PlanId {
  return (
    typeof value === "string" &&
    (PLAN_ORDER as readonly string[]).includes(value)
  );
}

function ExpiredOrUnauthorizedView() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-cream px-4 py-12">
      <div className="flex w-full max-w-md flex-col gap-5 rounded-2xl border border-line bg-white p-6 shadow-xs">
        <div>
          <h1 className="text-xl font-bold text-ink">
            Link expirado ou inválido
          </h1>
          <p className="mt-2 text-sm text-ink-soft">
            Não foi possível validar sua sessão para editar esta história. Você
            pode solicitar um novo link de edição abaixo.
          </p>
        </div>

        <ResendEditLinkForm />

        <div className="border-t border-line pt-4 text-center">
          <Link
            href="/"
            className="text-sm font-medium text-ink-soft underline hover:text-ink"
          >
            Voltar para a página inicial
          </Link>
        </div>
      </div>
    </main>
  );
}

export default async function EditStoryPage({
  params,
}: {
  params: Promise<{ storyId: string }>;
}) {
  const { storyId } = await params;

  const store = await cookies();
  const token = store.get(DRAFT_SESSION_COOKIE)?.value;
  const sessionStoryId = token ? verifyDraftToken(token) : null;

  if (!sessionStoryId || sessionStoryId !== storyId) {
    return <ExpiredOrUnauthorizedView />;
  }

  const story = await prisma.story.findUnique({
    where: { id: storyId },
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
      reactions: {
        orderBy: { createdAt: "desc" },
        include: {
          media: {
            select: {
              id: true,
              storageKey: true,
              durationSec: true,
            },
          },
        },
      },
    },
  });

  if (!story) {
    notFound();
  }

  const occasion = getOccasion(story.occasionId);
  if (!occasion) {
    notFound();
  }

  const storage = getStorage();
  const parsedTheme = ThemeIdSchema.safeParse(story.themeId);
  const galleryMedia = story.media.filter(
    (m) => m.role === "GALLERY" && m.kind === "PHOTO"
  );
  const galleryVideoMedia =
    story.media
      .filter((m) => m.role === "GALLERY_VIDEO" && m.kind === "VIDEO")
      .at(-1) ?? null;
  const narrationMedia =
    story.media
      .filter((m) => m.role === "NARRATION" && m.kind === "AUDIO")
      .at(-1) ?? null;

  const reactions: CreatorReactionItem[] = await Promise.all(
    story.reactions.map(async (reaction) => ({
      id: reaction.id,
      kind: reaction.kind,
      text: reaction.text,
      audioUrl:
        reaction.kind === "AUDIO" && reaction.media
          ? await storage.getSignedReadUrl(reaction.media.storageKey, 3600)
          : null,
      durationSec: reaction.media?.durationSec ?? null,
      createdAt: reaction.createdAt.toISOString(),
    }))
  );

  const initialStory: CreatorStoryData = {
    id: story.id,
    shortCode: story.shortCode,
    status: story.status,
    planId: isPlanId(story.planId) ? story.planId : null,
    editUntil: story.editUntil ? story.editUntil.toISOString() : null,
    themeId: parsedTheme.success ? parsedTheme.data : occasion.defaultTheme,
    backgroundAnimation: parseBackgroundAnimation(story.backgroundAnimation),
    recipientNames: story.recipientNames,
    creatorName: story.creatorName,
    dedication: story.dedication,
    intro: story.intro,
    epilogue: story.epilogue,
    counterStartAt: story.counterStartAt
      ? story.counterStartAt.toISOString()
      : null,
    openAt: story.openAt ? story.openAt.toISOString() : null,
    hasSurprisePin: Boolean(story.surprisePinHash),
    musicUrl: story.musicUrl,
    creatorEmail: story.creatorEmail,
    marketingConsent: story.marketingConsent,
    discountPercent: story.discountPercent ?? null,
    discountExpiresAt: story.discountExpiresAt
      ? story.discountExpiresAt.toISOString()
      : null,
    moments: await Promise.all(
      story.moments.map(async (m) => {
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
            avMedia && (avMedia.kind === "AUDIO" || avMedia.kind === "VIDEO")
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
          url: await storage.getSignedReadUrl(narrationMedia.storageKey, 3600),
          durationSec: narrationMedia.durationSec,
          transcript: narrationMedia.transcript,
        }
      : null,
    reactions,
  };

  return (
    <main className="min-h-screen bg-cream">
      <StoryCreatorShell
        key={initialStory.id}
        mode={story.status === "PAID" ? "edit" : "create"}
        occasion={occasion}
        initialStory={initialStory}
        defaultShowAllFields
      />
    </main>
  );
}
