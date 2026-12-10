import type { Metadata } from "next";
import { unstable_cache, unstable_noStore as noStore } from "next/cache";
import dynamic from "next/dynamic";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { PinGateScreen } from "@/components/story/pin-gate-screen";
import { ReactionForm } from "@/components/story/reaction-form";
import { ScheduledWaitScreen } from "@/components/story/scheduled-wait-screen";
import {
  StoryView,
  type StoryViewMoment,
  type StoryViewPhoto,
} from "@/components/story/story-view";
import { prisma } from "@/lib/db";
import { getPinCookieName, verifyPinUnlockToken } from "@/lib/pin";
import { PLANS, type PlanId } from "@/lib/plans";
import { DRAFT_SESSION_COOKIE } from "@/lib/session";
import { getStorage } from "@/lib/storage";
import { recordFirstOpenIfVisitor } from "@/lib/story-open";
import { getOccasion, ThemeIdSchema } from "@/occasions";
import { parseBackgroundAnimation } from "@/themes";

const SurpriseExperience = dynamic(() =>
  import("@/components/story/surprise-experience").then(
    (m) => m.SurpriseExperience
  )
);

/** Dynamic stories (PIN/sealed) get short-lived URLs regenerated per request. */
const SIGNED_READ_TTL_DYNAMIC = 3600; // 1 hour
/** Cached stories use long-lived V2 signed URLs (no 7-day V4 cap). */
const SIGNED_READ_TTL_CACHED = 30 * 24 * 3600; // 30 days

interface ResolvedPaidStory {
  id: string;
  shortCode: string;
  planId: string | null;
  occasionId: string;
  themeId: string;
  backgroundAnimation: string | null;
  openAt: string | null;
  recipientNames: string[];
  creatorName: string | null;
  creatorEmail: string | null;
  firstOpenedAt: string | null;
  updatedAt: string;
  dedication: string;
  intro: string | null;
  epilogue: string | null;
  counterStartAt: string | null;
  musicUrl: string | null;
  narrationAudioUrl: string | null;
  moments: StoryViewMoment[];
  galleryPhotos: StoryViewPhoto[];
  galleryVideoUrl: string | null;
}

interface ScheduledStoryGate {
  openAtIso: string;
  occasionId: string;
  themeId: string;
}

interface PinStoryGate {
  shortCode: string;
  occasionId: string;
  themeId: string;
  backgroundAnimation: string | null;
}

type PublicStoryResolution =
  | { state: "not_found" }
  | { state: "scheduled"; gate: ScheduledStoryGate }
  | { state: "pin_locked"; gate: PinStoryGate }
  | { state: "ready"; story: ResolvedPaidStory; isDynamic: boolean };

class StoryNotPublishedError extends Error {
  constructor() {
    super("Story not published");
    this.name = "StoryNotPublishedError";
  }
}

class StoryScheduledError extends Error {
  readonly gate: ScheduledStoryGate;

  constructor(gate: ScheduledStoryGate) {
    super("Story scheduled");
    this.name = "StoryScheduledError";
    this.gate = gate;
  }
}

async function fetchPaidStoryRecord(code: string) {
  return prisma.story.findUnique({
    where: { shortCode: code },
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
}

type PaidStoryRecord = NonNullable<
  Awaited<ReturnType<typeof fetchPaidStoryRecord>>
>;

class StoryDynamicBypassError extends Error {
  readonly record: PaidStoryRecord;

  constructor(record: PaidStoryRecord) {
    super("Story requires dynamic evaluation");
    this.name = "StoryDynamicBypassError";
    this.record = record;
  }
}

function serializeMomentBase(
  moment: PaidStoryRecord["moments"][number],
  photoUrl: string | null,
  mediaKind: "AUDIO" | "VIDEO" | null = null,
  mediaUrl: string | null = null
): StoryViewMoment {
  return {
    id: moment.id,
    position: moment.position,
    kind: moment.kind,
    date: moment.date,
    title: moment.title,
    text: moment.text,
    transition: moment.transition,
    photoUrl,
    photoAlt: moment.title,
    mediaKind,
    mediaUrl,
  };
}

async function buildDynamicStoryResolution(
  story: PaidStoryRecord
): Promise<PublicStoryResolution> {
  noStore();

  const nowMs = Date.now();
  if (story.openAt && story.openAt.getTime() > nowMs) {
    return {
      state: "scheduled",
      gate: {
        openAtIso: story.openAt.toISOString(),
        occasionId: story.occasionId,
        themeId: story.themeId,
      },
    };
  }

  const hasPin = Boolean(story.surprisePinHash);
  if (hasPin) {
    const cookieStore = await cookies();
    const pinToken = cookieStore.get(getPinCookieName(story.shortCode))?.value;
    if (!verifyPinUnlockToken(pinToken, story.id, nowMs)) {
      return {
        state: "pin_locked",
        gate: {
          shortCode: story.shortCode,
          occasionId: story.occasionId,
          themeId: story.themeId,
          backgroundAnimation: story.backgroundAnimation ?? null,
        },
      };
    }
  }

  const storage = getStorage();

  const moments = await Promise.all(
    story.moments.map(async (moment): Promise<StoryViewMoment> => {
      const isSealedLocked =
        moment.kind === "SEALED" &&
        moment.unlockAt !== null &&
        moment.unlockAt.getTime() > nowMs;

      if (isSealedLocked) {
        return {
          id: moment.id,
          position: moment.position,
          kind: "SEALED",
          isSealedLocked: true,
          unlockAtIso: moment.unlockAt!.toISOString(),
          date: moment.date,
          title: moment.title,
          text: "",
          transition: null,
          photoUrl: null,
          photoAlt: null,
          mediaKind: null,
          mediaUrl: null,
        };
      }

      const photo = moment.media.find((m) => m.kind === "PHOTO" || !m.kind);
      const avMedia = moment.media.find(
        (m) => m.kind === "AUDIO" || m.kind === "VIDEO"
      );

      let photoUrl: string | null = null;
      if (photo) {
        photoUrl = await storage.getSignedReadUrl(
          photo.storageKey,
          SIGNED_READ_TTL_DYNAMIC
        );
      }

      let mediaKind: "AUDIO" | "VIDEO" | null = null;
      let mediaUrl: string | null = null;
      if (avMedia && (avMedia.kind === "AUDIO" || avMedia.kind === "VIDEO")) {
        mediaKind = avMedia.kind;
        // Always use signed URLs for audio/video — public URLs lack CORS/range
        // headers that mobile browsers require for media playback.
        mediaUrl = await storage.getSignedReadUrl(
          avMedia.storageKey,
          SIGNED_READ_TTL_DYNAMIC
        );
      }

      return serializeMomentBase(moment, photoUrl, mediaKind, mediaUrl);
    })
  );

  const galleryPhotoMedia = story.media.filter(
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

  const galleryPhotos: StoryViewPhoto[] = await Promise.all(
    galleryPhotoMedia.map(async (photo) => ({
      id: photo.id,
      url: await storage.getSignedReadUrl(
        photo.storageKey,
        SIGNED_READ_TTL_DYNAMIC
      ),
      alt: "Foto da galeria",
    }))
  );

  // Always use signed URLs for video — same CORS/range issue as audio.
  const galleryVideoUrl = galleryVideoMedia
    ? await storage.getSignedReadUrl(
        galleryVideoMedia.storageKey,
        SIGNED_READ_TTL_DYNAMIC
      )
    : null;

  // Always use signed URLs for audio — public URLs lack CORS/range headers
  // that mobile browsers require for media playback.
  const narrationAudioUrl = narrationMedia
    ? await storage.getSignedReadUrl(
        narrationMedia.storageKey,
        SIGNED_READ_TTL_DYNAMIC
      )
    : null;

  return {
    state: "ready",
    isDynamic: true,
    story: {
      id: story.id,
      shortCode: story.shortCode,
      planId: story.planId ?? null,
      occasionId: story.occasionId,
      themeId: story.themeId,
      backgroundAnimation: story.backgroundAnimation ?? null,
      openAt: story.openAt ? story.openAt.toISOString() : null,
      recipientNames: story.recipientNames,
      creatorName: story.creatorName,
      creatorEmail: story.creatorEmail,
      firstOpenedAt: story.firstOpenedAt
        ? story.firstOpenedAt.toISOString()
        : null,
      updatedAt: story.updatedAt
        ? story.updatedAt.toISOString()
        : new Date().toISOString(),
      dedication: story.dedication,
      intro: story.intro,
      epilogue: story.epilogue,
      counterStartAt: story.counterStartAt
        ? story.counterStartAt.toISOString()
        : null,
      musicUrl: story.musicUrl,
      narrationAudioUrl,
      moments,
      galleryPhotos,
      galleryVideoUrl,
    },
  };
}

async function resolvePublicStory(code: string): Promise<PublicStoryResolution> {
  const fetcher = unstable_cache(
    async (): Promise<ResolvedPaidStory> => {
      const story = await fetchPaidStoryRecord(code);

      if (!story || story.status !== "PAID") {
        // Throwing inside unstable_cache prevents negative caching of 404/drafts
        throw new StoryNotPublishedError();
      }

      if (story.openAt && story.openAt.getTime() > Date.now()) {
        // Throwing inside unstable_cache prevents caching the locked wait state
        // beyond openAt and avoids resolving any story content or media URLs.
        throw new StoryScheduledError({
          openAtIso: story.openAt.toISOString(),
          occasionId: story.occasionId,
          themeId: story.themeId,
        });
      }

      const hasSealedMoment = story.moments.some(
        (moment) => moment.kind === "SEALED"
      );
      if (story.surprisePinHash || hasSealedMoment) {
        // Never cache PIN-protected or sealed-letter stories in unstable_cache:
        // PIN cookies, sealed unlock times, and signed media URLs are dynamic.
        throw new StoryDynamicBypassError(story);
      }

      const storage = getStorage();
      const galleryPhotoMedia = story.media.filter(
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

      return {
        id: story.id,
        shortCode: story.shortCode,
        planId: story.planId ?? null,
        occasionId: story.occasionId,
        themeId: story.themeId,
        backgroundAnimation: story.backgroundAnimation ?? null,
        openAt: story.openAt ? story.openAt.toISOString() : null,
        recipientNames: story.recipientNames,
        creatorName: story.creatorName,
        creatorEmail: story.creatorEmail,
        firstOpenedAt: story.firstOpenedAt
          ? story.firstOpenedAt.toISOString()
          : null,
        updatedAt: story.updatedAt
          ? story.updatedAt.toISOString()
          : new Date().toISOString(),
        dedication: story.dedication,
        intro: story.intro,
        epilogue: story.epilogue,
        counterStartAt: story.counterStartAt
          ? story.counterStartAt.toISOString()
          : null,
        musicUrl: story.musicUrl,
        narrationAudioUrl: narrationMedia
          ? await storage.getSignedReadUrl(narrationMedia.storageKey, SIGNED_READ_TTL_CACHED)
          : null,
        moments: await Promise.all(
          story.moments.map(async (moment) => {
            const photo = moment.media.find(
              (m) => m.kind === "PHOTO" || !m.kind
            );
            const avMedia = moment.media.find(
              (m) => m.kind === "AUDIO" || m.kind === "VIDEO"
            );
            const mediaKind =
              avMedia &&
              (avMedia.kind === "AUDIO" || avMedia.kind === "VIDEO")
                ? avMedia.kind
                : null;
            const mediaUrl =
              mediaKind && avMedia
                ? await storage.getSignedReadUrl(avMedia.storageKey, SIGNED_READ_TTL_CACHED)
                : null;
            return serializeMomentBase(
              moment,
              photo
                ? await storage.getSignedReadUrl(photo.storageKey, SIGNED_READ_TTL_CACHED)
                : null,
              mediaKind,
              mediaUrl
            );
          })
        ),
        galleryPhotos: await Promise.all(
          galleryPhotoMedia.map(async (photo) => ({
            id: photo.id,
            url: await storage.getSignedReadUrl(photo.storageKey, SIGNED_READ_TTL_CACHED),
            alt: "Foto da galeria",
          }))
        ),
        galleryVideoUrl: galleryVideoMedia
          ? await storage.getSignedReadUrl(
              galleryVideoMedia.storageKey,
              SIGNED_READ_TTL_CACHED
            )
          : null,
      };
    },
    ["public-story", code],
    {
      tags: [`story:${code}`],
      revalidate: 3600,
    }
  );

  try {
    const story = await fetcher();
    // Defense in depth: re-check openAt even on cache hit
    if (story.openAt && new Date(story.openAt).getTime() > Date.now()) {
      return {
        state: "scheduled",
        gate: {
          openAtIso: story.openAt,
          occasionId: story.occasionId,
          themeId: story.themeId,
        },
      };
    }
    return { state: "ready", story, isDynamic: false };
  } catch (err) {
    if (err instanceof StoryNotPublishedError) {
      return { state: "not_found" };
    }
    if (err instanceof StoryScheduledError) {
      return { state: "scheduled", gate: err.gate };
    }
    if (err instanceof StoryDynamicBypassError) {
      return buildDynamicStoryResolution(err.record);
    }
    throw err;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const trimmedCode = code?.trim();

  const resolved = trimmedCode
    ? await resolvePublicStory(trimmedCode)
    : ({ state: "not_found" } as const);

  if (resolved.state === "scheduled") {
    noStore();
    return {
      title: "Presente agendado | Recordarme",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  if (resolved.state === "pin_locked") {
    noStore();
    return {
      title: "Presente protegido | Recordarme",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const names =
    resolved.state === "ready"
      ? resolved.story.recipientNames.filter(Boolean)
      : [];
  const title =
    names.length > 0
      ? `${names.join(" & ")} — Recordarme`
      : "História — Recordarme";

  return {
    title,
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function PublicStoryPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const trimmedCode = code?.trim();

  if (!trimmedCode) {
    notFound();
  }

  const resolved = await resolvePublicStory(trimmedCode);
  if (resolved.state === "not_found") {
    notFound();
  }

  if (resolved.state === "scheduled") {
    noStore();
    const occasion = getOccasion(resolved.gate.occasionId);
    if (!occasion) {
      notFound();
    }
    const parsedTheme = ThemeIdSchema.safeParse(resolved.gate.themeId);
    const themeId = parsedTheme.success
      ? parsedTheme.data
      : occasion.defaultTheme;

    return (
      <main>
        <ScheduledWaitScreen
          openAtIso={resolved.gate.openAtIso}
          occasionLabel={occasion.label}
          themeId={themeId}
        />
      </main>
    );
  }

  if (resolved.state === "pin_locked") {
    noStore();
    const occasion = getOccasion(resolved.gate.occasionId);
    if (!occasion) {
      notFound();
    }
    const parsedTheme = ThemeIdSchema.safeParse(resolved.gate.themeId);
    const themeId = parsedTheme.success
      ? parsedTheme.data
      : occasion.defaultTheme;

    return (
      <main>
        <PinGateScreen
          shortCode={resolved.gate.shortCode}
          occasionLabel={occasion.label}
          themeId={themeId}
          backgroundAnimation={parseBackgroundAnimation(
            resolved.gate.backgroundAnimation
          )}
        />
      </main>
    );
  }

  const { story } = resolved;
  const occasion = getOccasion(story.occasionId);
  if (!occasion) {
    notFound();
  }

  const parsedTheme = ThemeIdSchema.safeParse(story.themeId);
  const themeId = parsedTheme.success
    ? parsedTheme.data
    : occasion.defaultTheme;
  const backgroundAnimation = parseBackgroundAnimation(
    story.backgroundAnimation
  );

  const cookieStore = await cookies();
  const creatorCookieValue = cookieStore.get(DRAFT_SESSION_COOKIE)?.value;

  await recordFirstOpenIfVisitor(
    {
      id: story.id,
      shortCode: story.shortCode,
      recipientNames: story.recipientNames,
      creatorEmail: story.creatorEmail,
      firstOpenedAt: story.firstOpenedAt,
      updatedAt: story.updatedAt,
    },
    { creatorCookieValue }
  );

  const plan =
    story.planId && story.planId in PLANS
      ? PLANS[story.planId as PlanId]
      : null;
  const useSurpriseMode = Boolean(plan?.allowSurpriseMode);
  const allowReaction = Boolean(plan?.allowReaction);

  if (useSurpriseMode) {
    return (
      <main>
        <SurpriseExperience
          occasion={{
            id: occasion.id,
            label: occasion.label,
            counter: occasion.counter,
            surprise: occasion.surprise,
          }}
          themeId={themeId}
          backgroundAnimation={backgroundAnimation}
          recipientNames={story.recipientNames}
          creatorName={story.creatorName}
          dedication={story.dedication}
          intro={story.intro}
          epilogue={story.epilogue}
          counterStartAt={story.counterStartAt}
          musicUrl={story.musicUrl}
          narrationAudioUrl={story.narrationAudioUrl}
          moments={story.moments}
          galleryPhotos={story.galleryPhotos}
          galleryVideoUrl={story.galleryVideoUrl}
          firstOpenedAt={story.firstOpenedAt}
          footerSlot={
            allowReaction ? (
              <ReactionForm
                shortCode={story.shortCode}
                creatorName={story.creatorName}
              />
            ) : undefined
          }
        />
      </main>
    );
  }

  return (
    <main>
      <StoryView
        occasion={{
          id: occasion.id,
          label: occasion.label,
          counter: occasion.counter,
        }}
        themeId={themeId}
        backgroundAnimation={backgroundAnimation}
        recipientNames={story.recipientNames}
        creatorName={story.creatorName}
        dedication={story.dedication}
        intro={story.intro}
        epilogue={story.epilogue}
        counterStartAt={story.counterStartAt}
        musicUrl={story.musicUrl}
        narrationAudioUrl={story.narrationAudioUrl}
        moments={story.moments}
        galleryPhotos={story.galleryPhotos}
      />
      {allowReaction ? (
        <div className="mx-auto max-w-2xl px-5 pb-12 sm:px-8">
          <ReactionForm
            shortCode={story.shortCode}
            creatorName={story.creatorName}
          />
        </div>
      ) : null}
    </main>
  );
}
