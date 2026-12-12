"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import { ExpandableImage } from "@/components/ui/expandable-image";
import {
  Bookmark,
  CalendarClock,
  Check,
  ExternalLink,
  Eye,
  Gift,
  KeyRound,
  Lock,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import {
  generateNarrativeArcAction,
  spellCheckStoryAction,
  type NarrativeArcActionState,
} from "@/actions/ai";
import {
  sendResumeLinkAction,
  type MagicLinkFormState,
} from "@/actions/magic-link";
import { addMomentAction } from "@/actions/moments";
import {
  createOrGetDraftAction,
  deleteMediaAction,
  deleteStoryAction,
  updateDraftFieldsAction,
  type UpdateStoryPatch,
} from "@/actions/story";
import {
  StoryView,
  type StoryViewMoment,
  type StoryViewPhoto,
} from "@/components/story/story-view";
import { SurpriseExperience } from "@/components/story/surprise-experience";
import { trackFunnelEvent } from "@/lib/analytics/events";
import {
  getUpgradePriceCents,
  PLAN_ORDER,
  PLANS,
  type PlanId,
} from "@/lib/plans";
import type { OccasionConfig, Question } from "@/occasions";
import type { BackgroundAnimation, ThemeId } from "@/themes";
import { parseYoutubeVideoId } from "@/lib/youtube";
import { AnimationPicker } from "./animation-picker";
import { CheckoutPanel } from "./checkout-panel";
import { ConversationalInterview } from "./conversational-interview";
import {
  MagicDraftModal,
  type MagicDraftResultPayload,
} from "./magic-draft-modal";
import { MomentsEditor, type CreatorMoment } from "./moments-editor";
import {
  GalleryVideoUploader,
  type GalleryVideoInfo,
} from "./gallery-video-uploader";
import { PhotoUploader, type UploadedPhoto } from "./photo-uploader";
import {
  ReactionsInbox,
  type CreatorReactionItem,
} from "./reactions-inbox";
import {
  TellByAudioPanel,
  type NarrationAudioInfo,
} from "./tell-by-audio-panel";
import { formatReaisCompact, ThemePicker } from "./theme-picker";

export type CreatorStepId =
  | "plano"
  | "para-quem"
  | "momentos"
  | "aparencia"
  | "revisao";

const STEPS: { id: CreatorStepId; label: string }[] = [
  { id: "plano", label: "Plano" },
  { id: "para-quem", label: "Para quem" },
  { id: "momentos", label: "Momentos" },
  { id: "aparencia", label: "Aparência" },
  { id: "revisao", label: "Revisão" },
];

export interface CreatorStoryData {
  id: string;
  shortCode: string;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  planId: PlanId | null;
  editUntil: string | null;
  themeId: ThemeId;
  backgroundAnimation?: BackgroundAnimation | null;
  recipientNames: string[];
  creatorName: string | null;
  dedication: string;
  intro: string | null;
  epilogue: string | null;
  counterStartAt: string | null;
  openAt?: string | null;
  hasSurprisePin?: boolean;
  musicUrl: string | null;
  creatorEmail: string | null;
  moments: CreatorMoment[];
  galleryPhotos: StoryViewPhoto[];
  galleryVideo?: { mediaId: string; url: string } | null;
  narrationAudio?: NarrationAudioInfo | null;
  reactions?: CreatorReactionItem[];
}

function DeleteStorySection({ storyId }: { storyId: string }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    const result = await deleteStoryAction(storyId);
    if (result.ok) {
      window.location.href = "/";
    } else {
      setError(result.error);
      setDeleting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-red-200 bg-red-50 p-5 sm:p-6">
      <div className="flex items-start gap-2.5">
        <Trash2
          className="mt-0.5 h-5 w-5 shrink-0 text-red-700"
          aria-hidden="true"
        />
        <div>
          <h2 className="text-sm font-semibold text-red-900">
            Apagar minha história (LGPD)
          </h2>
          <p className="mt-0.5 text-xs text-red-800">
            Remove permanentemente todos os dados: textos, fotos, áudios,
            pagamentos e o link publicado. Esta ação não pode ser desfeita.
          </p>
        </div>
      </div>

      {!confirmOpen ? (
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="mt-3 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
        >
          Quero apagar minha história
        </button>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <p className="text-xs font-semibold text-red-900">
            Tem certeza? Todos os dados serão apagados permanentemente.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
            >
              {deleting ? "Apagando..." : "Confirmar exclusão"}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => setConfirmOpen(false)}
              className="rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}

export interface StoryCreatorShellProps {
  mode: "create" | "edit";
  occasion: OccasionConfig;
  initialStory: CreatorStoryData | null;
  promoCode?: string | null;
  initialPlanId?: PlanId | null;
}

const INITIAL_MAGIC_STATE: MagicLinkFormState = { status: "idle", message: "" };
const INITIAL_NARRATIVE_ARC_STATE: NarrativeArcActionState = { status: "idle" };

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatIsoDateToDisplay(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function isValidUtcCalendarDate(year: number, month: number, day: number): boolean {
  const candidate = new Date(Date.UTC(year, month - 1, day));
  return (
    candidate.getUTCFullYear() === year &&
    candidate.getUTCMonth() === month - 1 &&
    candidate.getUTCDate() === day
  );
}

function parseInterviewDateToIsoDate(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    const year = Number(brMatch[3]);
    if (!isValidUtcCalendarDate(year, month, day)) return null;
    return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  }

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (!isValidUtcCalendarDate(year, month, day)) return null;
    return trimmed;
  }

  return null;
}

function parseInterviewNames(
  raw: string,
  minCount: number,
  maxCount: number
): string[] {
  const parts =
    maxCount > 1
      ? raw
          .split(/\s+(?:e|&)\s+|,\s*/i)
          .map((s) => s.trim())
          .filter(Boolean)
      : [raw.trim()].filter(Boolean);

  const bounded = parts.slice(0, Math.max(1, maxCount));
  while (bounded.length < minCount) {
    bounded.push("");
  }
  return bounded;
}

function buildInterviewAnswersFromStoryFields(
  questions: Question[],
  fields: {
    recipientNames: string[];
    counterStartAt: string;
    intro: string;
    epilogue: string;
    dedication: string;
    creatorName: string;
  }
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const question of questions) {
    switch (question.field) {
      case "recipientNames":
        result[question.id] = fields.recipientNames
          .map((n) => n.trim())
          .filter(Boolean)
          .join(" e ");
        break;
      case "counterStartAt":
        result[question.id] = formatIsoDateToDisplay(fields.counterStartAt);
        break;
      case "intro":
        result[question.id] = fields.intro;
        break;
      case "epilogue":
        result[question.id] = fields.epilogue;
        break;
      case "dedication":
        result[question.id] = fields.dedication;
        break;
      case "creatorName":
        result[question.id] = fields.creatorName;
        break;
      default:
        break;
    }
  }
  return result;
}

export function StoryCreatorShell({
  mode,
  occasion,
  initialStory,
  promoCode,
  initialPlanId: initialPlanIdProp,
}: StoryCreatorShellProps) {
  const resumeEmailId = useId();
  const creatorNameId = useId();
  const counterDateId = useId();
  const dedicationId = useId();
  const introId = useId();
  const epilogueId = useId();
  const musicUrlId = useId();
  const arcToneId = useId();
  const openAtId = useId();
  const surprisePinId = useId();

  const [storyId, setStoryId] = useState<string | null>(
    initialStory?.id ?? null
  );
  const [shortCode, setShortCode] = useState<string>(
    initialStory?.shortCode ?? ""
  );
  const [paidPlanId, setPaidPlanId] = useState<PlanId | null>(
    initialStory?.status === "PAID" ? initialStory.planId : null
  );
  const [editUntil, setEditUntil] = useState<string | null>(
    initialStory?.editUntil ?? null
  );

  const [step, setStep] = useState<CreatorStepId>(
    mode === "create" && !initialStory ? "plano" : "para-quem"
  );
  const [showAllFields, setShowAllFields] = useState<boolean>(mode === "edit");
  const [magicDraftOpen, setMagicDraftOpen] = useState<boolean>(false);
  const [giftPreviewOpen, setGiftPreviewOpen] = useState<boolean>(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState<boolean>(false);
  const [checkoutTargetPlan, setCheckoutTargetPlan] =
    useState<PlanId>(initialPlanIdProp ?? "completo");
  const [showResumeForm, setShowResumeForm] = useState(false);
  const [spellCheckStatus, setSpellCheckStatus] = useState<
    "idle" | "running" | "done" | "error"
  >("idle");

  const minRecipientNames = Math.max(1, occasion.fields.recipientNames.min);
  const maxRecipientNames = Math.max(
    minRecipientNames,
    occasion.fields.recipientNames.max
  );

  const [recipientNames, setRecipientNames] = useState<string[]>(() => {
    const existing = (initialStory?.recipientNames ?? []).slice(
      0,
      maxRecipientNames
    );
    if (existing.length >= minRecipientNames) return existing;
    return [
      ...existing,
      ...Array.from({ length: minRecipientNames - existing.length }, () => ""),
    ];
  });
  const [creatorName, setCreatorName] = useState(
    initialStory?.creatorName ?? ""
  );
  const [counterStartAt, setCounterStartAt] = useState(
    toDateInputValue(initialStory?.counterStartAt ?? null)
  );
  const [dedication, setDedication] = useState(initialStory?.dedication ?? "");
  const [intro, setIntro] = useState(initialStory?.intro ?? "");
  const [epilogue, setEpilogue] = useState(initialStory?.epilogue ?? "");
  const [interviewAnswers, setInterviewAnswers] = useState<
    Record<string, string>
  >(() =>
    buildInterviewAnswersFromStoryFields(occasion.interview, {
      recipientNames: initialStory?.recipientNames ?? [],
      counterStartAt: toDateInputValue(initialStory?.counterStartAt ?? null),
      intro: initialStory?.intro ?? "",
      epilogue: initialStory?.epilogue ?? "",
      dedication: initialStory?.dedication ?? "",
      creatorName: initialStory?.creatorName ?? "",
    })
  );
  const [themeId, setThemeId] = useState<ThemeId>(
    initialStory?.themeId ?? occasion.defaultTheme
  );
  const [backgroundAnimation, setBackgroundAnimation] =
    useState<BackgroundAnimation | null>(
      initialStory?.backgroundAnimation ?? null
    );
  const [musicUrl, setMusicUrl] = useState(initialStory?.musicUrl ?? "");
  const [openAtInput, setOpenAtInput] = useState(() =>
    toDateTimeLocalValue(initialStory?.openAt)
  );
  const [openAtError, setOpenAtError] = useState<string | null>(null);
  const [counterDateError, setCounterDateError] = useState<string | null>(null);
  const [pinInput, setPinInput] = useState("");
  const [hasSurprisePin, setHasSurprisePin] = useState<boolean>(
    Boolean(initialStory?.hasSurprisePin)
  );
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinStatus, setPinStatus] = useState<string | null>(null);
  const [moments, setMoments] = useState<CreatorMoment[]>(
    initialStory?.moments ?? []
  );
  const [galleryPhotos, setGalleryPhotos] = useState<StoryViewPhoto[]>(
    initialStory?.galleryPhotos ?? []
  );
  const [galleryVideo, setGalleryVideo] = useState<GalleryVideoInfo | null>(
    initialStory?.galleryVideo
      ? {
          mediaId: initialStory.galleryVideo.mediaId,
          url: initialStory.galleryVideo.url,
          storageKey: "",
        }
      : null
  );
  const [narrationAudio, setNarrationAudio] =
    useState<NarrationAudioInfo | null>(initialStory?.narrationAudio ?? null);

  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(!initialStory);

  const [resumeState, resumeDispatch, isSendingResume] = useActionState<
    MagicLinkFormState,
    FormData
  >(sendResumeLinkAction, INITIAL_MAGIC_STATE);

  const [arcTone, setArcTone] = useState<string>(
    occasion.ai.tones[0]?.id ?? ""
  );

  const [arcState, arcDispatch, isGeneratingArc] = useActionState<
    NarrativeArcActionState,
    FormData
  >(async (prevState, formData) => {
    const result = await generateNarrativeArcAction(prevState, formData);
    if (result.status === "success") {
      const transitionById = new Map(
        result.transitions.map((t) => [t.momentId, t.transition])
      );
      startTransition(() => {
        applyGeneratedNarrative(result.intro, result.epilogue);
        setMoments((prev) =>
          prev.map((m) => {
            const nextTransition = transitionById.get(m.id);
            return nextTransition !== undefined
              ? { ...m, transition: nextTransition }
              : m;
          })
        );
      });
    }
    return result;
  }, INITIAL_NARRATIVE_ARC_STATE);

  // Bootstrap a draft via Server Action when visiting /criar/[occasion] without a session cookie
  useEffect(() => {
    if (storyId || mode !== "create") return;
    let cancelled = false;

    void createOrGetDraftAction(occasion.id).then((res) => {
      if (cancelled) return;
      startTransition(() => {
        if (res.ok) {
          setStoryId(res.data.storyId);
          setShortCode(res.data.shortCode);
          trackFunnelEvent("creation_started", { occasionId: occasion.id });
        } else {
          setSaveError(res.error);
        }
        setBootstrapping(false);
      });
    });

    return () => {
      cancelled = true;
    };
  }, [storyId, mode, occasion.id]);

  const [mountNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (step === "revisao") {
      trackFunnelEvent("checkout_started", { occasionId: occasion.id });
    }
  }, [step, occasion.id]);

  const isEditExpired =
    mode === "edit" &&
    editUntil !== null &&
    new Date(editUntil).getTime() <= mountNowMs;

  const isFormDisabled = bootstrapping || !storyId || isEditExpired;

  function persistPatch(patch: UpdateStoryPatch) {
    if (!storyId || isEditExpired) return;
    startTransition(() => {
      setSaveStatus("saving");
      setSaveError(null);
    });
    void updateDraftFieldsAction(storyId, patch).then((res) => {
      startTransition(() => {
        if (res.ok) {
          setSaveStatus("saved");
        } else {
          setSaveStatus("error");
          setSaveError(res.error);
        }
      });
    });
  }

  function handleRecipientChange(index: number, value: string) {
    const targetLength = Math.min(
      maxRecipientNames,
      Math.max(recipientNames.length, index + 1)
    );
    const next = Array.from(
      { length: targetLength },
      (_, i) => recipientNames[i] ?? ""
    );
    if (index < maxRecipientNames) {
      next[index] = value;
    }
    setRecipientNames(next);
  }

  function handleRecipientBlur() {
    const cleaned = recipientNames
      .slice(0, maxRecipientNames)
      .map((n) => n.trim())
      .filter(Boolean);
    persistPatch({ recipientNames: cleaned });
  }

  function handleThemeSelect(nextTheme: ThemeId) {
    startTransition(() => {
      setThemeId(nextTheme);
    });
    persistPatch({ themeId: nextTheme });
  }

  function handleRequestUpgrade(targetPlan: PlanId) {
    startTransition(() => {
      setCheckoutTargetPlan(targetPlan);
      if (mode === "edit") {
        setStep("revisao");
      }
    });
  }

  function handleGalleryUploaded(photo: UploadedPhoto) {
    startTransition(() => {
      setGalleryPhotos((prev) => [
        ...prev,
        { id: photo.mediaId, url: photo.url, alt: "Foto da galeria" },
      ]);
    });
  }

  function handleRemoveGalleryPhoto(mediaId: string) {
    if (!storyId || isFormDisabled) return;
    startTransition(() => {
      setSaveError(null);
      setGalleryPhotos((prev) => prev.filter((photo) => photo.id !== mediaId));
    });

    void deleteMediaAction(storyId, mediaId).then((res) => {
      if (!res.ok) {
        startTransition(() => setSaveError(res.error));
      }
    });
  }

  function handleGalleryVideoUploaded(video: GalleryVideoInfo) {
    startTransition(() => setGalleryVideo(video));
  }

  function handleRemoveGalleryVideo(mediaId: string) {
    if (!storyId || isFormDisabled) return;
    startTransition(() => {
      setSaveError(null);
      setGalleryVideo(null);
    });

    void deleteMediaAction(storyId, mediaId).then((res) => {
      if (!res.ok) {
        startTransition(() => setSaveError(res.error));
      }
    });
  }

  async function handleAddMomentFromNarration(text: string) {
    if (!storyId || isFormDisabled) return;
    const trimmed = text.trim();
    if (!trimmed) return;

    const res = await addMomentAction(storyId, {
      title: "História contada por voz",
      text: trimmed,
      kind: "STANDARD",
    });

    if (res.ok) {
      startTransition(() => {
        setSaveError(null);
        setMoments((prev) => [
          ...prev,
          {
            id: res.data.momentId,
            position: res.data.position,
            kind: "STANDARD",
            title: "História contada por voz",
            text: trimmed,
            date: null,
            transition: null,
            photoUrl: null,
            photoMediaId: null,
          },
        ]);
      });
    } else {
      startTransition(() => setSaveError(res.error));
    }
  }

  function handlePaymentApproved(newPlanId: PlanId) {
    startTransition(() => {
      setPaidPlanId(newPlanId);
      if (PLANS[newPlanId].editWindowDays === null) {
        setEditUntil(null);
      }
    });
  }

  function handleOpenAtChange(value: string) {
    startTransition(() => {
      setOpenAtInput(value);
      setOpenAtError(null);
    });

    if (!value.trim()) {
      persistPatch({ openAt: null });
      return;
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
      startTransition(() => {
        setOpenAtError("Escolha uma data e hora no futuro.");
      });
      return;
    }

    persistPatch({ openAt: parsed.toISOString() });
  }

  function handleClearOpenAt() {
    startTransition(() => {
      setOpenAtInput("");
      setOpenAtError(null);
    });
    persistPatch({ openAt: null });
  }

  function handleSavePin() {
    if (!storyId || isFormDisabled) return;
    const trimmed = pinInput.trim();
    if (!/^\d{4,6}$/.test(trimmed)) {
      startTransition(() => {
        setPinError("O PIN deve ter entre 4 e 6 dígitos numéricos.");
        setPinStatus(null);
      });
      return;
    }

    startTransition(() => {
      setPinError(null);
      setPinStatus("Salvando PIN...");
    });

    void updateDraftFieldsAction(storyId, { surprisePin: trimmed }).then(
      (res) => {
        startTransition(() => {
          if (res.ok) {
            setHasSurprisePin(true);
            setPinInput("");
            setPinStatus("PIN salvo com segurança.");
          } else {
            setPinError(res.error);
            setPinStatus(null);
          }
        });
      }
    );
  }

  function handleClearPin() {
    if (!storyId || isFormDisabled) return;
    startTransition(() => {
      setPinError(null);
      setPinStatus("Removendo PIN...");
    });

    void updateDraftFieldsAction(storyId, { surprisePin: null }).then((res) => {
      startTransition(() => {
        if (res.ok) {
          setHasSurprisePin(false);
          setPinInput("");
          setPinStatus("PIN removido.");
        } else {
          setPinError(res.error);
          setPinStatus(null);
        }
      });
    });
  }

  function applyGeneratedNarrative(nextIntro: string, nextEpilogue: string) {
    setIntro(nextIntro);
    setEpilogue(nextEpilogue);
    setInterviewAnswers((prev) => {
      const next = { ...prev };
      for (const question of occasion.interview) {
        if (question.field === "intro") {
          next[question.id] = nextIntro;
        } else if (question.field === "epilogue") {
          next[question.id] = nextEpilogue;
        }
      }
      return next;
    });
  }

  function handleMagicDraftGenerated(payload: MagicDraftResultPayload) {
    startTransition(() => {
      applyGeneratedNarrative(payload.intro, payload.epilogue);
      setMoments((prev) => [
        ...prev,
        ...payload.moments.map((m) => ({
          id: m.id,
          position: m.position,
          title: m.title,
          text: m.text,
          date: m.date ?? null,
          transition: null,
          photoUrl: null,
          photoMediaId: null,
        })),
      ]);
      if (step === "para-quem") {
        setStep("momentos");
      }
    });
  }

  function handleToggleAllFields(nextShowAll: boolean) {
    startTransition(() => {
      if (!nextShowAll) {
        setInterviewAnswers(
          buildInterviewAnswersFromStoryFields(occasion.interview, {
            recipientNames,
            counterStartAt,
            intro,
            epilogue,
            dedication,
            creatorName,
          })
        );
      }
      setShowAllFields(nextShowAll);
    });
  }

  function handleInterviewAnswerChange(questionId: string, value: string) {
    setInterviewAnswers((prev) => ({ ...prev, [questionId]: value }));
    const field = occasion.interview.find((q) => q.id === questionId)?.field;

    startTransition(() => {
      switch (field) {
        case "recipientNames":
          setRecipientNames(
            parseInterviewNames(value, minRecipientNames, maxRecipientNames)
          );
          break;
        case "counterStartAt": {
          const parsed = parseInterviewDateToIsoDate(value);
          if (parsed !== null) {
            setCounterStartAt(parsed);
          }
          break;
        }
        case "intro":
          setIntro(value);
          break;
        case "epilogue":
          setEpilogue(value);
          break;
        case "dedication":
          setDedication(value);
          break;
        case "creatorName":
          setCreatorName(value);
          break;
        default:
          break;
      }
    });
  }

  function handleInterviewAnswerCommit(questionId: string, value: string) {
    const field = occasion.interview.find((q) => q.id === questionId)?.field;

    switch (field) {
      case "recipientNames": {
        const cleaned = parseInterviewNames(value, 0, maxRecipientNames)
          .map((n) => n.trim())
          .filter(Boolean);
        persistPatch({ recipientNames: cleaned });
        break;
      }
      case "counterStartAt": {
        const parsed = parseInterviewDateToIsoDate(value);
        if (parsed !== null) {
          persistPatch({
            counterStartAt: parsed
              ? new Date(`${parsed}T00:00:00Z`).toISOString()
              : null,
          });
        }
        break;
      }
      case "intro":
        persistPatch({ intro: value.trim() || null });
        break;
      case "epilogue":
        persistPatch({ epilogue: value.trim() || null });
        break;
      case "dedication":
        persistPatch({ dedication: value });
        break;
      case "creatorName":
        persistPatch({ creatorName: value.trim() || null });
        break;
      default:
        break;
    }
  }

  const counterDateRequired = occasion.counter.kind !== "none";

  // Plan used for feature gating: paid plan in edit mode, selected plan in create mode
  const effectivePlanId: PlanId = paidPlanId ?? checkoutTargetPlan;
  const effectivePlan = PLANS[effectivePlanId];

  const upgradeDiffCents =
    paidPlanId === "essencial"
      ? getUpgradePriceCents("essencial", "completo")
      : null;

  const musicLocked = !effectivePlan.allowMusic;
  const surpriseLocked = !effectivePlan.allowSurpriseMode;
  const arcLocked = effectivePlanId === "essencial";
  const tellByAudioLocked = !effectivePlan.allowTellByAudio;
  const audioVideoLocked = !effectivePlan.allowAudioOrVideoMoments;
  const sealedLocked = !effectivePlan.allowSealedMoments;
  const maxPhotos = effectivePlan.maxPhotos;
  const maxMoments = effectivePlan.maxMoments;
  const photosAtLimit = galleryPhotos.length >= maxPhotos;
  const momentsAtLimit = maxMoments !== null && moments.length >= maxMoments;

  const cleanRecipientNames = recipientNames
    .map((n) => n.trim())
    .filter(Boolean);

  const previewMoments: StoryViewMoment[] = moments.map((m) => {
    const isSealedLocked =
      m.kind === "SEALED" &&
      Boolean(m.unlockAt) &&
      new Date(m.unlockAt!).getTime() > mountNowMs;
    return {
      id: m.id,
      position: m.position,
      kind: m.kind ?? "STANDARD",
      isSealedLocked,
      unlockAtIso: m.unlockAt ?? null,
      date: m.date ?? null,
      title: m.title,
      text: isSealedLocked ? "" : m.text,
      transition: isSealedLocked ? null : (m.transition ?? null),
      photoUrl: isSealedLocked ? null : (m.photoUrl ?? null),
      photoAlt: isSealedLocked ? null : m.title,
      mediaKind: isSealedLocked ? null : (m.mediaKind ?? null),
      mediaUrl: isSealedLocked ? null : (m.mediaUrl ?? null),
    };
  });

  const previewCounterStartAt =
    occasion.counter.kind !== "none" && counterStartAt
      ? new Date(`${counterStartAt}T00:00:00Z`).toISOString()
      : null;

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
            {mode === "edit" ? "Editor da sua história" : `Criar história · ${occasion.label}`}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">
            {mode === "edit"
              ? "Editar sua história"
              : occasion.copy.recipientLabel}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {saveStatus === "saving" ? (
            <span
              role="status"
              className="text-xs font-medium text-neutral-500"
            >
              Salvando...
            </span>
          ) : saveStatus === "saved" ? (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Salvo
            </span>
          ) : null}

          <button
            type="button"
            onClick={() => {
              trackFunnelEvent("preview_opened", { occasionId: occasion.id });
              startTransition(() => setGiftPreviewOpen(true));
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
          >
            <Gift className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
            Ver como presente
          </button>

          {mode === "create" ? (
            <button
              type="button"
              onClick={() =>
                startTransition(() => setShowResumeForm((v) => !v))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              Salvar e continuar depois
            </button>
          ) : shortCode ? (
            <Link
              href={`/h/${shortCode}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-neutral-800 hover:bg-neutral-100"
            >
              Ver página publicada
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </header>

      {mode === "create" ? (
        <section
          aria-label="Salvar e continuar depois"
          hidden={!showResumeForm}
          className="rounded-xl border border-neutral-200 bg-neutral-50 p-4"
        >
          <form
            action={resumeDispatch}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <input type="hidden" name="storyId" value={storyId ?? ""} />
            <div className="flex flex-1 flex-col gap-1">
              <label
                htmlFor={resumeEmailId}
                className="text-xs font-medium text-neutral-700"
              >
                Envie o link deste rascunho para o seu e-mail
              </label>
              <input
                id={resumeEmailId}
                type="email"
                name="email"
                required
                defaultValue={initialStory?.creatorEmail ?? ""}
                placeholder="voce@exemplo.com"
                className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15"
              />
            </div>
            <button
              type="submit"
              disabled={isSendingResume || !storyId}
              className="rounded-lg bg-neutral-900 px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
            >
              {isSendingResume ? "Enviando..." : "Enviar link por e-mail"}
            </button>
          </form>
          {resumeState.status !== "idle" ? (
            <p
              role={resumeState.status === "error" ? "alert" : "status"}
              className={`mt-2 text-xs font-medium ${
                resumeState.status === "error"
                  ? "text-red-700"
                  : "text-emerald-700"
              }`}
            >
              {resumeState.message}
            </p>
          ) : null}
        </section>
      ) : null}

      {isEditExpired ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2">
            <Lock
              className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                O prazo de edição de 30 dias do plano Essencial encerrou.
              </p>
              <p className="text-xs text-amber-900">
                Sua história continua no ar normalmente. Faça upgrade para o
                Completo
                {upgradeDiffCents !== null
                  ? ` (+${formatReaisCompact(upgradeDiffCents)})`
                  : ""}{" "}
                para editar para sempre.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleRequestUpgrade("completo")}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Desbloquear edição eterna
            {upgradeDiffCents !== null
              ? ` (+${formatReaisCompact(upgradeDiffCents)})`
              : ""}
          </button>
        </div>
      ) : null}

      {mode === "edit" &&
      storyId &&
      (paidPlanId === "inesquecivel" ||
        (initialStory?.reactions?.length ?? 0) > 0) ? (
        <ReactionsInbox
          storyId={storyId}
          initialReactions={initialStory?.reactions ?? []}
        />
      ) : null}

      {saveError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
        >
          {saveError}
        </p>
      ) : null}

      <nav
        aria-label="Etapas da criação"
        className="flex flex-wrap items-center gap-2"
      >
        {STEPS.map((s, idx) => {
          const isCurrent = step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={isCurrent ? "step" : undefined}
              onClick={() => startTransition(() => setStep(s.id))}
              className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 ${
                isCurrent
                  ? "bg-neutral-900 text-white"
                  : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              {idx + 1}. {s.label}
            </button>
          );
        })}
      </nav>

      <div className="grid grid-cols-1 gap-8 pb-24 lg:grid-cols-12 lg:pb-0">
        <div className="flex flex-col gap-6 lg:col-span-7">
          {step === "plano" ? (
            <section
              aria-label="Escolha seu plano"
              className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div>
                <h2 className="text-base font-semibold text-neutral-900">
                  Escolha seu plano
                </h2>
                <p className="mt-1 text-xs text-neutral-600">
                  Pagamento único via Pix. Crie sua história primeiro, pague
                  apenas quando estiver pronto para publicar.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {PLAN_ORDER.map((planId) => {
                  const plan = PLANS[planId];
                  const isSelected = checkoutTargetPlan === planId;
                  return (
                    <button
                      key={planId}
                      type="button"
                      onClick={() => {
                        trackFunnelEvent("plan_selected", { planId });
                        startTransition(() => setCheckoutTargetPlan(planId));
                      }}
                      className={`flex flex-col gap-2.5 rounded-xl border p-4 text-left transition ${
                        isSelected
                          ? "border-neutral-900 bg-neutral-50 ring-2 ring-neutral-900"
                          : "border-neutral-200 bg-white hover:border-neutral-400"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-neutral-900">
                          {plan.name}
                        </span>
                        {plan.highlighted ? (
                          <span className="rounded-full bg-neutral-900 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                            Mais escolhido
                          </span>
                        ) : null}
                      </div>

                      <p className="text-lg font-bold text-neutral-900">
                        {formatReaisCompact(plan.priceCents)}
                      </p>

                      <ul className="flex flex-col gap-1 text-xs text-neutral-600">
                        <li className="flex items-start gap-1.5">
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                            aria-hidden="true"
                          />
                          {plan.maxMoments === null
                            ? "Momentos ilimitados"
                            : `Até ${plan.maxMoments} momentos`}
                        </li>
                        <li className="flex items-start gap-1.5">
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                            aria-hidden="true"
                          />
                          Até {plan.maxPhotos} fotos
                        </li>
                        <li className="flex items-start gap-1.5">
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                            aria-hidden="true"
                          />
                          {plan.maxThemes === null
                            ? "Todos os temas"
                            : `${plan.maxThemes} temas`}
                        </li>
                        {plan.allowMusic ? (
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                              aria-hidden="true"
                            />
                            Música de fundo
                          </li>
                        ) : null}
                        {plan.allowSurpriseMode ? (
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                              aria-hidden="true"
                            />
                            Modo Surpresa
                          </li>
                        ) : null}
                        <li className="flex items-start gap-1.5">
                          <Check
                            className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                            aria-hidden="true"
                          />
                          {plan.editWindowDays === null
                            ? "Edição para sempre"
                            : `Edição por ${plan.editWindowDays} dias`}
                        </li>
                        {plan.allowAudioOrVideoMoments ? (
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                              aria-hidden="true"
                            />
                            Áudio e vídeo nos momentos
                          </li>
                        ) : null}
                        {plan.allowSealedMoments ? (
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                              aria-hidden="true"
                            />
                            Cartas lacradas
                          </li>
                        ) : null}
                        {plan.allowReaction ? (
                          <li className="flex items-start gap-1.5">
                            <Check
                              className="mt-0.5 h-3 w-3 shrink-0 text-neutral-500"
                              aria-hidden="true"
                            />
                            Reações de quem recebeu
                          </li>
                        ) : null}
                      </ul>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => startTransition(() => setStep("para-quem"))}
                className="rounded-lg bg-neutral-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-neutral-800"
              >
                Continuar com {PLANS[checkoutTargetPlan].name}
              </button>
            </section>
          ) : null}

          {step === "para-quem" ? (
            !showAllFields ? (
              <ConversationalInterview
                questions={occasion.interview}
                answers={interviewAnswers}
                disabled={isFormDisabled}
                onAnswerChange={handleInterviewAnswerChange}
                onAnswerCommit={handleInterviewAnswerCommit}
                onComplete={() => {
                  if (counterDateRequired && !counterStartAt) {
                    setCounterDateError("Preencha a data para continuar.");
                    handleToggleAllFields(true);
                    return;
                  }
                  setCounterDateError(null);
                  startTransition(() => setStep("momentos"));
                }}
                onOpenMagicDraft={() =>
                  startTransition(() => setMagicDraftOpen(true))
                }
                onShowAllFields={() => handleToggleAllFields(true)}
              />
            ) : (
              <section
                aria-label="Para quem"
                className="flex flex-col gap-5 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-neutral-900">
                    {occasion.fields.recipientNames.label}
                  </h2>
                  {mode === "create" ? (
                    <button
                      type="button"
                      onClick={() => handleToggleAllFields(false)}
                      className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-medium text-neutral-700 transition hover:bg-neutral-100"
                    >
                      Voltar para perguntas guiadas
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-col gap-3">
                  <div
                    className={`grid grid-cols-1 gap-3 ${
                      maxRecipientNames > 1 ? "sm:grid-cols-2" : ""
                    }`}
                  >
                    {Array.from(
                      { length: maxRecipientNames },
                      (_, idx) => recipientNames[idx] ?? ""
                    ).map((name, idx) => (
                      <div key={idx} className="flex flex-col gap-1">
                        <label
                          htmlFor={`recipient-name-${idx}`}
                          className="text-xs font-medium text-neutral-700"
                        >
                          {maxRecipientNames === 1
                            ? occasion.fields.recipientNames.label
                            : `Nome ${idx + 1}`}
                        </label>
                        <input
                          id={`recipient-name-${idx}`}
                          type="text"
                          disabled={isFormDisabled}
                          value={name}
                          onChange={(e) =>
                            handleRecipientChange(idx, e.target.value)
                          }
                          onBlur={handleRecipientBlur}
                          placeholder={
                            maxRecipientNames === 1
                              ? (occasion.interview.find(
                                  (q) => q.field === "recipientNames"
                                )?.placeholder ?? "Ex.: Maria")
                              : idx === 0
                                ? "Ex.: Ana"
                                : "Ex.: Lucas"
                          }
                          className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                        />
                      </div>
                    ))}
                  </div>
                </div>

              {occasion.fields.creatorName ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={creatorNameId}
                    className="text-xs font-medium text-neutral-700"
                  >
                    {occasion.copy.creatorLabel}
                  </label>
                  <input
                    id={creatorNameId}
                    type="text"
                    disabled={isFormDisabled}
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    onBlur={() =>
                      persistPatch({
                        creatorName: creatorName.trim() || null,
                      })
                    }
                    placeholder="Seu nome"
                    className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                  />
                </div>
              ) : null}

              {occasion.counter.kind !== "none" ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={counterDateId}
                    className="text-xs font-medium text-neutral-700"
                  >
                    {occasion.fields.counterDateLabel ?? occasion.counter.label}
                  </label>
                  <input
                    id={counterDateId}
                    type="date"
                    required
                    disabled={isFormDisabled}
                    value={counterStartAt}
                    aria-invalid={counterDateError ? true : undefined}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCounterStartAt(val);
                      if (val) setCounterDateError(null);
                      persistPatch({
                        counterStartAt: val
                          ? new Date(`${val}T00:00:00Z`).toISOString()
                          : null,
                      });
                    }}
                    className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                  />
                  {counterDateError ? (
                    <p role="alert" className="text-xs font-medium text-red-700">
                      {counterDateError}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={dedicationId}
                  className="text-xs font-medium text-neutral-700"
                >
                  Dedicatória
                </label>
                <textarea
                  id={dedicationId}
                  rows={4}
                  disabled={isFormDisabled}
                  value={dedication}
                  onChange={(e) => setDedication(e.target.value)}
                  onBlur={() => persistPatch({ dedication })}
                  placeholder={occasion.copy.dedicationPlaceholder}
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={introId}
                    className="text-xs font-medium text-neutral-700"
                  >
                    Introdução (opcional)
                  </label>
                  <textarea
                    id={introId}
                    rows={2}
                    disabled={isFormDisabled}
                    value={intro}
                    onChange={(e) => setIntro(e.target.value)}
                    onBlur={() =>
                      persistPatch({ intro: intro.trim() || null })
                    }
                    className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={epilogueId}
                    className="text-xs font-medium text-neutral-700"
                  >
                    Epílogo (opcional)
                  </label>
                  <textarea
                    id={epilogueId}
                    rows={2}
                    disabled={isFormDisabled}
                    value={epilogue}
                    onChange={(e) => setEpilogue(e.target.value)}
                    onBlur={() =>
                      persistPatch({ epilogue: epilogue.trim() || null })
                    }
                    className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                  />
                </div>
              </div>

                <div className="flex items-center justify-between">
                  {mode === "create" ? (
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(() => setStep("plano"))
                      }
                      className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                    >
                      Voltar
                    </button>
                  ) : (
                    <span />
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (counterDateRequired && !counterStartAt) {
                        setCounterDateError("Preencha a data para continuar.");
                        return;
                      }
                      setCounterDateError(null);
                      startTransition(() => setStep("momentos"));
                    }}
                    className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
                  >
                    Continuar para Momentos
                  </button>
                </div>
              </section>
            )
          ) : null}

          {step === "momentos" ? (
            <section
              aria-label="Momentos"
              className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-neutral-900">
                    Linha do tempo
                  </h2>
                  <p className="mt-1 text-xs text-neutral-600">
                    Adicione lembranças, fotos e reorganize na ordem que preferir.
                  </p>
                  {maxMoments !== null ? (
                    <p className={`mt-0.5 text-xs font-medium ${momentsAtLimit ? "text-amber-700" : "text-neutral-500"}`}>
                      {moments.length}/{maxMoments} momentos
                    </p>
                  ) : null}
                </div>
                {storyId && !isFormDisabled ? (
                  <button
                    type="button"
                    disabled={isFormDisabled}
                    onClick={() => startTransition(() => setMagicDraftOpen(true))}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-950 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                    Rascunho mágico em 60s
                  </button>
                ) : null}
              </div>

              {storyId ? (
                <MomentsEditor
                  storyId={storyId}
                  moments={moments}
                  suggestions={occasion.momentSuggestions}
                  tones={occasion.ai.tones}
                  mode={mode}
                  paidPlanId={effectivePlanId}
                  maxMoments={maxMoments}
                  disabled={isFormDisabled}
                  onMomentsChange={(next) =>
                    startTransition(() => setMoments(next))
                  }
                  onRequestUpgrade={handleRequestUpgrade}
                />
              ) : null}

              {storyId && tellByAudioLocked ? (
                <section
                  aria-label="Conte por áudio"
                  className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4"
                >
                  <div className="flex items-start gap-2">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-semibold text-amber-950">Conte por Áudio</h3>
                      <p className="mt-0.5 text-xs text-amber-900">
                        Disponível nos planos Completo e Inesquecível.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRequestUpgrade("completo")}
                    className="self-start inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
                  </button>
                </section>
              ) : storyId ? (
                <TellByAudioPanel
                  storyId={storyId}
                  tones={occasion.ai.tones}
                  mode={mode}
                  paidPlanId={effectivePlanId}
                  initialAudio={narrationAudio}
                  disabled={isFormDisabled}
                  onAudioChange={(next) =>
                    startTransition(() => setNarrationAudio(next))
                  }
                  onAddMomentFromText={handleAddMomentFromNarration}
                  onRequestUpgrade={handleRequestUpgrade}
                />
              ) : null}

              {storyId && !isFormDisabled && arcLocked ? (
                <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4">
                  <div className="flex items-start gap-2">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-semibold text-amber-950">Arco narrativo com IA</h3>
                      <p className="mt-0.5 text-xs text-amber-900">
                        Disponível nos planos Completo e Inesquecível.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRequestUpgrade("completo")}
                    className="self-start inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
                  </button>
                </div>
              ) : storyId && !isFormDisabled ? (
                <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
                  <div>
                    <h3 className="text-sm font-semibold text-neutral-900">
                      Arco narrativo com IA
                    </h3>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      Gere abertura, frases de transição entre os momentos e
                      fecho para conectar toda a sua história.
                    </p>
                  </div>

                  <form
                    action={arcDispatch}
                    className="flex flex-wrap items-end justify-between gap-3"
                  >
                    <input type="hidden" name="storyId" value={storyId} />
                    {occasion.ai.tones.length > 0 ? (
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={arcToneId}
                          className="text-xs font-medium text-neutral-700"
                        >
                          Tom do arco narrativo
                        </label>
                        <select
                          id={arcToneId}
                          name="toneId"
                          disabled={isFormDisabled || isGeneratingArc}
                          value={arcTone}
                          onChange={(e) => setArcTone(e.target.value)}
                          className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                        >
                          {occasion.ai.tones.map((tone) => (
                            <option key={tone.id} value={tone.id}>
                              {tone.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      disabled={
                        isFormDisabled || isGeneratingArc || moments.length < 2
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      {isGeneratingArc
                        ? "Gerando arco narrativo..."
                        : "Gerar abertura, transições e fecho"}
                    </button>
                  </form>

                  {moments.length < 2 ? (
                    <p className="text-xs text-neutral-500">
                      Adicione pelo menos 2 momentos para gerar o arco
                      narrativo.
                    </p>
                  ) : null}

                  <div aria-live="polite">
                    {arcState.status === "success" ? (
                      <p
                        role="status"
                        className="text-xs font-medium text-emerald-700"
                      >
                        Abertura, transições e fecho atualizados na sua
                        história.
                      </p>
                    ) : arcState.status === "unavailable" ? (
                      <p
                        role="status"
                        className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900"
                      >
                        {arcState.message}
                      </p>
                    ) : arcState.status === "quota_exceeded" ||
                      arcState.status === "error" ? (
                      <p
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-medium text-red-800"
                      >
                        {arcState.message}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {storyId && (!isFormDisabled || galleryPhotos.length > 0) ? (
                <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
                  <div className="flex items-baseline justify-between">
                    <h3 className="text-sm font-semibold text-neutral-900">
                      Galeria de fotos (opcional)
                    </h3>
                    <span className={`text-xs font-medium ${photosAtLimit ? "text-amber-700" : "text-neutral-500"}`}>
                      {galleryPhotos.length}/{maxPhotos}
                    </span>
                  </div>
                  {galleryPhotos.length > 0 ? (
                    <ul
                      aria-label="Fotos da galeria"
                      className="grid grid-cols-2 gap-3 sm:grid-cols-3"
                    >
                      {galleryPhotos.map((photo, idx) => (
                        <li
                          key={photo.id}
                          className="relative aspect-[4/3] overflow-hidden rounded-lg border border-neutral-200 bg-neutral-100"
                        >
                          <ExpandableImage
                            src={photo.url}
                            alt={photo.alt ?? `Foto da galeria ${idx + 1}`}
                            unoptimized={
                              photo.url.startsWith("blob:") ||
                              photo.url.startsWith("data:")
                            }
                            sizes="(max-width: 640px) 50vw, 200px"
                          />
                          {!isFormDisabled ? (
                            <button
                              type="button"
                              aria-label={`Remover foto ${idx + 1} da galeria`}
                              onClick={() => handleRemoveGalleryPhoto(photo.id)}
                              className="absolute right-1.5 top-1.5 inline-flex h-10 w-10 items-center justify-center rounded-md bg-white/90 text-red-700 shadow-xs transition hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1"
                            >
                              <Trash2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span className="sr-only">Remover foto</span>
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {!isFormDisabled && !photosAtLimit ? (
                    <PhotoUploader
                      storyId={storyId}
                      role="GALLERY"
                      multiple
                      maxFiles={maxPhotos - galleryPhotos.length}
                      label="Adicionar fotos à galeria"
                      onUploaded={handleGalleryUploaded}
                    />
                  ) : !isFormDisabled && photosAtLimit ? (
                    <p className="text-xs text-amber-700">
                      Limite de {maxPhotos} fotos atingido para o plano {effectivePlan.name}.
                    </p>
                  ) : null}
                </div>
              ) : null}

              {storyId && audioVideoLocked ? (
                <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
                  <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                    <div>
                      <h3 className="text-sm font-semibold text-amber-950">Vídeo</h3>
                      <p className="mt-0.5 text-xs text-amber-900">
                        Disponível nos planos Completo e Inesquecível.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRequestUpgrade("completo")}
                    className="self-start inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 text-xs font-semibold text-white hover:bg-amber-800"
                  >
                    {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
                  </button>
                </div>
              ) : storyId && (!isFormDisabled || galleryVideo) ? (
                <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Vídeo (opcional)
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Adicione 1 vídeo de até 1 minuto à sua história.
                  </p>
                  <GalleryVideoUploader
                    storyId={storyId}
                    currentVideo={galleryVideo}
                    disabled={isFormDisabled}
                    onUploaded={handleGalleryVideoUploaded}
                    onRemoved={handleRemoveGalleryVideo}
                  />
                </div>
              ) : null}

              {/* Carta final guiada */}
              <div className="flex flex-col gap-3 border-t border-neutral-200 pt-4">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Carta final
                  </h3>
                  <p className="mt-1 text-xs text-neutral-500">
                    Escreva a mensagem que fecha a história. Pense no que você
                    gostaria que a pessoa sentisse ao terminar de ler.
                  </p>
                </div>
                <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                  <p className="text-xs font-medium text-neutral-600">
                    Inspiração para sua carta:
                  </p>
                  <ul className="flex flex-col gap-1 text-xs text-neutral-500">
                    <li>• O que você mais quer que essa pessoa saiba?</li>
                    <li>• O que vocês viveram que mais marcou você?</li>
                    <li>• Como você imagina o futuro de vocês?</li>
                  </ul>
                </div>
                <textarea
                  rows={5}
                  disabled={isFormDisabled}
                  value={epilogue}
                  onChange={(e) => setEpilogue(e.target.value)}
                  onBlur={() =>
                    persistPatch({ epilogue: epilogue.trim() || null })
                  }
                  placeholder="Escreva sua carta final aqui..."
                  className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                />
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => startTransition(() => setStep("para-quem"))}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => setStep("aparencia"))}
                  className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
                >
                  Continuar para Aparência
                </button>
              </div>
            </section>
          ) : null}

          {step === "aparencia" ? (
            <section
              aria-label="Aparência"
              className="flex flex-col gap-6 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div>
                <h2 className="text-base font-semibold text-neutral-900">
                  Tema visual
                </h2>
                <p className="mt-1 text-xs text-neutral-600">
                  Veja o resultado instantaneamente na pré-visualização ao lado.
                </p>
              </div>

              <ThemePicker
                occasionId={occasion.id}
                themes={occasion.themes}
                selectedThemeId={themeId}
                mode={mode}
                paidPlanId={effectivePlanId}
                disabled={isFormDisabled}
                onSelectTheme={handleThemeSelect}
                onRequestUpgrade={handleRequestUpgrade}
              />

              <div className="flex flex-col gap-3 border-t border-neutral-200 pt-5">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-900">
                    Animação de fundo
                  </h3>
                  <p className="mt-0.5 text-xs text-neutral-600">
                    Escolha o efeito que vai dar movimento ao fundo da sua
                    história.
                  </p>
                </div>

                <AnimationPicker
                  selectedThemeId={themeId}
                  selectedAnimation={backgroundAnimation}
                  disabled={isFormDisabled}
                  onSelectAnimation={(nextAnim) => {
                    startTransition(() => setBackgroundAnimation(nextAnim));
                    persistPatch({ backgroundAnimation: nextAnim });
                  }}
                />
              </div>

              <div className="flex flex-col gap-1.5 border-t border-neutral-200 pt-4">
                <label
                  htmlFor={musicUrlId}
                  className="text-xs font-medium text-neutral-700"
                >
                  Música de fundo (link do YouTube, opcional)
                </label>
                {musicLocked ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <span>
                      Música disponível nos planos Completo e Inesquecível.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRequestUpgrade("completo")}
                      className="inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 font-semibold text-white hover:bg-amber-800"
                    >
                      {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      id={musicUrlId}
                      type="url"
                      disabled={isFormDisabled}
                      value={musicUrl}
                      onChange={(e) => setMusicUrl(e.target.value)}
                      onBlur={() =>
                        persistPatch({ musicUrl: musicUrl.trim() || null })
                      }
                      placeholder="https://www.youtube.com/watch?v=..."
                      className={`rounded-lg border px-3 py-2 text-sm text-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100 ${
                        musicUrl.trim() && !parseYoutubeVideoId(musicUrl)
                          ? "border-red-400 focus:border-red-500"
                          : "border-neutral-300 focus:border-neutral-900"
                      }`}
                    />
                    {musicUrl.trim() && !parseYoutubeVideoId(musicUrl) ? (
                      <p className="text-xs text-red-600">
                        Link inválido. Cole um link do YouTube (ex: youtube.com/watch?v=... ou youtu.be/...).
                      </p>
                    ) : musicUrl.trim() && parseYoutubeVideoId(musicUrl) ? (
                      <p className="text-xs text-emerald-700">
                        Link do YouTube válido.
                      </p>
                    ) : null}
                  </>
                )}
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => startTransition(() => setStep("momentos"))}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => startTransition(() => setStep("revisao"))}
                  className="rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white hover:bg-neutral-800"
                >
                  Ir para Revisão
                </button>
              </div>
            </section>
          ) : null}

          {step === "revisao" ? (
            <div className="flex flex-col gap-5">
              {(() => {
                const checks = [
                  {
                    label: "Dedicatória",
                    done: Boolean(dedication.trim()),
                    step: "para-quem" as CreatorStepId,
                  },
                  {
                    label: "Pelo menos 1 momento",
                    done: moments.length > 0,
                    step: "momentos" as CreatorStepId,
                  },
                  {
                    label: "Fotos nos momentos",
                    done:
                      moments.length === 0 ||
                      moments.some((m) => m.photoUrl),
                    step: "momentos" as CreatorStepId,
                  },
                  {
                    label: "Fotos na galeria",
                    done: galleryPhotos.length > 0,
                    step: "momentos" as CreatorStepId,
                  },
                ];
                const incomplete = checks.filter((c) => !c.done);
                if (incomplete.length === 0) return null;
                return (
                  <section
                    aria-label="Checklist de conteúdo"
                    className="rounded-2xl border border-amber-300 bg-amber-50 p-5 shadow-xs sm:p-6"
                  >
                    <h2 className="text-sm font-semibold text-amber-900">
                      Sua história pode ficar ainda melhor
                    </h2>
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {checks.map((item) => (
                        <li
                          key={item.label}
                          className="flex items-center gap-2 text-xs"
                        >
                          {item.done ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          ) : (
                            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border border-amber-400 text-[10px] text-amber-600">!</span>
                          )}
                          <span className={item.done ? "text-neutral-500 line-through" : "text-amber-900 font-medium"}>
                            {item.label}
                          </span>
                          {!item.done ? (
                            <button
                              type="button"
                              onClick={() => startTransition(() => setStep(item.step))}
                              className="ml-auto text-[11px] font-medium text-amber-800 underline underline-offset-2 hover:text-amber-700"
                            >
                              Completar
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })()}

              {storyId ? (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={spellCheckStatus === "running" || isFormDisabled}
                    onClick={() => {
                      setSpellCheckStatus("running");
                      startTransition(async () => {
                        try {
                          const result = await spellCheckStoryAction(storyId);
                          if (result.status === "success") {
                            setDedication(result.dedication);
                            setIntro(result.intro);
                            setEpilogue(result.epilogue);
                            setMoments((prev) =>
                              prev.map((m) => {
                                const corrected = result.moments.find(
                                  (c) => c.id === m.id
                                );
                                return corrected
                                  ? { ...m, title: corrected.title, text: corrected.text }
                                  : m;
                              })
                            );
                            setSpellCheckStatus("done");
                          } else {
                            setSpellCheckStatus("error");
                          }
                        } catch {
                          setSpellCheckStatus("error");
                        }
                      });
                    }}
                    className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-100 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    {spellCheckStatus === "running"
                      ? "Corrigindo..."
                      : spellCheckStatus === "done"
                        ? "Ortografia corrigida"
                        : "Corrigir ortografia"}
                  </button>
                  {spellCheckStatus === "done" ? (
                    <span className="text-xs text-emerald-700">Pronto!</span>
                  ) : spellCheckStatus === "error" ? (
                    <span className="text-xs text-red-700">Indisponível</span>
                  ) : null}
                </div>
              ) : null}

              <section
                aria-label="Entrega agendada"
                className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex items-start gap-2.5">
                  <CalendarClock
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-base font-semibold text-neutral-900">
                      Agendar abertura (opcional)
                    </h2>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      Escolha uma data e hora futura para liberar a história.
                      Até lá, quem abrir o link verá uma contagem regressiva — e
                      enviaremos um lembrete por e-mail para você na hora da
                      abertura.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="flex flex-1 flex-col gap-1">
                    <label
                      htmlFor={openAtId}
                      className="text-xs font-medium text-neutral-700"
                    >
                      Data e hora de abertura
                    </label>
                    <input
                      id={openAtId}
                      type="datetime-local"
                      disabled={isFormDisabled}
                      value={openAtInput}
                      onChange={(e) => handleOpenAtChange(e.target.value)}
                      aria-invalid={openAtError ? true : undefined}
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                    />
                  </div>
                  {openAtInput ? (
                    <button
                      type="button"
                      disabled={isFormDisabled}
                      onClick={handleClearOpenAt}
                      className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                    >
                      Remover agendamento
                    </button>
                  ) : null}
                </div>

                {openAtError ? (
                  <p role="alert" className="text-xs font-medium text-red-700">
                    {openAtError}
                  </p>
                ) : null}
              </section>

              <section
                aria-label="Proteção por PIN"
                className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs sm:p-6"
              >
                <div className="flex items-start gap-2.5">
                  <KeyRound
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-base font-semibold text-neutral-900">
                      Proteger com PIN (opcional)
                    </h2>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      Defina um código numérico de 4 a 6 dígitos para abrir o
                      presente. Apenas quem tiver o PIN poderá ver a história.
                    </p>
                  </div>
                </div>

                {surpriseLocked ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <span>
                      Modo Surpresa e proteção por PIN disponíveis nos planos Completo e Inesquecível.
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRequestUpgrade("completo")}
                      className="inline-flex min-h-10 items-center rounded-md bg-amber-900 px-4 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-1 font-semibold text-white hover:bg-amber-800"
                    >
                      {mode === "edit" ? "Fazer upgrade" : "Trocar para Completo"}
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {hasSurprisePin ? (
                      <p className="text-xs font-medium text-emerald-700">
                        Esta história está protegida por PIN. Digite um novo
                        código abaixo para alterar ou remova o PIN atual.
                      </p>
                    ) : null}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <div className="flex flex-1 flex-col gap-1">
                        <label
                          htmlFor={surprisePinId}
                          className="text-xs font-medium text-neutral-700"
                        >
                          PIN numérico (4 a 6 dígitos)
                        </label>
                        <input
                          id={surprisePinId}
                          type="password"
                          inputMode="numeric"
                          pattern="\d{4,6}"
                          maxLength={6}
                          autoComplete="off"
                          disabled={isFormDisabled}
                          value={pinInput}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, "").slice(0, 6);
                            setPinInput(digits);
                            setPinError(null);
                          }}
                          placeholder="Ex.: 1406"
                          aria-invalid={pinError ? true : undefined}
                          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15 disabled:bg-neutral-100"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isFormDisabled || !pinInput.trim()}
                        onClick={handleSavePin}
                        className="rounded-lg bg-neutral-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 disabled:opacity-50"
                      >
                        Salvar PIN
                      </button>
                      {hasSurprisePin ? (
                        <button
                          type="button"
                          disabled={isFormDisabled}
                          onClick={handleClearPin}
                          className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-50"
                        >
                          Remover PIN
                        </button>
                      ) : null}
                    </div>
                    {pinError ? (
                      <p role="alert" className="text-xs font-medium text-red-700">
                        {pinError}
                      </p>
                    ) : null}
                    {pinStatus ? (
                      <p role="status" className="text-xs font-medium text-emerald-700">
                        {pinStatus}
                      </p>
                    ) : null}
                  </div>
                )}
              </section>

              {storyId && (mode === "create" || paidPlanId !== "inesquecivel") ? (
                <CheckoutPanel
                  storyId={storyId}
                  shortCode={shortCode}
                  initialEmail={initialStory?.creatorEmail ?? ""}
                  initialPlanId={checkoutTargetPlan}
                  currentPaidPlanId={mode === "edit" ? paidPlanId : null}
                  promoCode={promoCode}
                  onChangePlan={
                    mode === "create"
                      ? () => startTransition(() => setStep("plano"))
                      : undefined
                  }
                  onRemoveExcessItems={() =>
                    startTransition(() => setStep("momentos"))
                  }
                  onPaymentApproved={handlePaymentApproved}
                />
              ) : (
                <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm text-emerald-950">
                  <p className="font-semibold">
                    Sua história está no plano máximo (Inesquecível) com edição
                    eterna.
                  </p>
                  {shortCode ? (
                    <Link
                      href={`/h/${shortCode}`}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Ver página publicada
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => startTransition(() => setStep("aparencia"))}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  Voltar para Aparência
                </button>
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setShowAllFields(true);
                      setStep("para-quem");
                    });
                  }}
                  className="rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-100"
                >
                  Editar todos os campos
                </button>
              </div>

              {storyId ? (
                <DeleteStorySection storyId={storyId} />
              ) : null}
            </div>
          ) : null}
        </div>

        {storyId && !isFormDisabled ? (
          <MagicDraftModal
            storyId={storyId}
            questions={occasion.magicDraftQuestions}
            tones={occasion.ai.tones}
            existingAnswers={{
              intro,
              epilogue,
              dedication,
              recipientNames: cleanRecipientNames,
            }}
            disabled={isFormDisabled}
            open={magicDraftOpen}
            onOpenChange={(next) => startTransition(() => setMagicDraftOpen(next))}
            showTrigger={false}
            onDraftGenerated={handleMagicDraftGenerated}
          />
        ) : null}

        <aside
          aria-label="Pré-visualização ao vivo"
          className="hidden lg:col-span-5 lg:block"
        >
          <div className="sticky top-6 flex flex-col items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-neutral-500">
              Pré-visualização no celular
            </p>
            <div className="w-full max-w-[390px] overflow-hidden rounded-[2.25rem] border-[8px] border-neutral-900 bg-neutral-900 shadow-xl">
              <div className="mx-auto my-2 h-1.5 w-20 rounded-full bg-neutral-700" />
              <div className="max-h-[75vh] overflow-y-auto rounded-b-[1.75rem] bg-white">
                <StoryView
                  occasion={{
                    id: occasion.id,
                    label: occasion.label,
                    counter: occasion.counter,
                  }}
                  themeId={themeId}
                  backgroundAnimation={backgroundAnimation}
                  recipientNames={cleanRecipientNames}
                  creatorName={creatorName || null}
                  dedication={dedication}
                  intro={intro || null}
                  epilogue={epilogue || null}
                  counterStartAt={previewCounterStartAt}
                  musicUrl={musicUrl || null}
                  narrationAudioUrl={narrationAudio?.url ?? null}
                  moments={previewMoments}
                  galleryPhotos={galleryPhotos}
                  galleryVideoUrl={galleryVideo?.url ?? null}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* Mobile floating preview button */}
        <button
          type="button"
          aria-label="Ver pré-visualização"
          onClick={() => startTransition(() => setMobilePreviewOpen(true))}
          className="fixed bottom-5 right-5 z-40 flex h-12 items-center gap-2 rounded-full bg-neutral-900 px-5 text-sm font-semibold text-white shadow-lg transition hover:bg-neutral-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900 focus-visible:ring-offset-2 active:scale-95 lg:hidden"
        >
          <Eye className="h-5 w-5" aria-hidden="true" />
          <span aria-hidden="true">Prévia</span>
        </button>

        {/* Mobile preview modal */}
        <Dialog.Root
          open={mobilePreviewOpen}
          onOpenChange={(next) =>
            startTransition(() => setMobilePreviewOpen(next))
          }
        >
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-[2px] lg:hidden" />
            <Dialog.Content className="fixed inset-0 z-50 flex flex-col bg-white lg:hidden">
              <div className="flex items-center justify-between border-b border-neutral-200 px-4 py-3">
                <Dialog.Title className="text-sm font-semibold text-neutral-900">
                  Pré-visualização
                </Dialog.Title>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Fechar pré-visualização"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-neutral-600 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </Dialog.Close>
              </div>
              <div className="flex-1 overflow-y-auto">
                <StoryView
                  occasion={{
                    id: occasion.id,
                    label: occasion.label,
                    counter: occasion.counter,
                  }}
                  themeId={themeId}
                  backgroundAnimation={backgroundAnimation}
                  recipientNames={cleanRecipientNames}
                  creatorName={creatorName || null}
                  dedication={dedication}
                  intro={intro || null}
                  epilogue={epilogue || null}
                  counterStartAt={previewCounterStartAt}
                  musicUrl={musicUrl || null}
                  narrationAudioUrl={narrationAudio?.url ?? null}
                  moments={previewMoments}
                  galleryPhotos={galleryPhotos}
                  galleryVideoUrl={galleryVideo?.url ?? null}
                />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      </div>

      <Dialog.Root
        open={giftPreviewOpen}
        onOpenChange={(nextOpen) =>
          startTransition(() => setGiftPreviewOpen(nextOpen))
        }
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-900/15">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3">
              <div>
                <Dialog.Title className="text-sm font-semibold text-neutral-900">
                  Simulação do Modo Surpresa
                </Dialog.Title>
                <Dialog.Description className="text-xs text-neutral-600">
                  Veja exatamente como quem receber vai abrir o presente em 4
                  atos.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Fechar pré-visualização como presente"
                  className="rounded-md p-1.5 text-neutral-500 transition hover:bg-neutral-100 hover:text-neutral-900"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </Dialog.Close>
            </div>
            <div className="overflow-y-auto">
              <SurpriseExperience
                occasion={{
                  id: occasion.id,
                  label: occasion.label,
                  counter: occasion.counter,
                  surprise: occasion.surprise,
                }}
                themeId={themeId}
                backgroundAnimation={backgroundAnimation}
                recipientNames={cleanRecipientNames}
                creatorName={creatorName || null}
                dedication={dedication}
                intro={intro || null}
                epilogue={epilogue || null}
                counterStartAt={previewCounterStartAt}
                musicUrl={musicUrl || null}
                narrationAudioUrl={narrationAudio?.url ?? null}
                moments={previewMoments}
                galleryPhotos={galleryPhotos}
                galleryVideoUrl={galleryVideo?.url ?? null}
                className="min-h-[60vh]"
              />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
