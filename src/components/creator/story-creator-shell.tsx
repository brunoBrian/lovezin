"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import {
  AlertTriangle,
  Bookmark,
  Check,
  ExternalLink,
  Gift,
  Lock,
  Sparkles,
  X,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  generateNarrativeArcAction,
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
  updateDraftFieldsAction,
  type UpdateStoryPatch,
} from "@/actions/story";
import {
  StoryView,
  type StoryViewMoment,
  type StoryViewPhoto,
} from "@/components/story/story-view";
import { BrandSeal } from "@/components/brand/brand-seal";
import { SurpriseExperience } from "@/components/story/surprise-experience";
import { trackFunnelEvent } from "@/lib/analytics/events";
import {
  getUpgradePriceCents,
  PLANS,
  validateStoryAgainstPlan,
  type PlanExcess,
  type PlanId,
} from "@/lib/plans";
import type { OccasionConfig, Question } from "@/occasions";
import type { BackgroundAnimation, ThemeId } from "@/themes";
import {
  STEPS,
  getStepLabel,
  getStepStatuses,
  type CreatorStepId,
  type MomentosSubStep,
} from "./creator-steps";
import { CreatorStepNav } from "./creator-step-nav";
import {
  MagicDraftModal,
  type MagicDraftResultPayload,
} from "./magic-draft-modal";
import {
  type CreatorMoment,
  type UnsavedMomentHandle,
} from "./moments-editor";
import { type GalleryVideoInfo } from "./gallery-video-uploader";
import { type UploadedPhoto } from "./photo-uploader";
import {
  ReactionsInbox,
  type CreatorReactionItem,
} from "./reactions-inbox";
import {
  adjustTargetFor,
  buildPlanCheckInput,
  countStoryPhotos,
  galleryOverLimitFrom,
  momentsOverLimitFrom,
} from "./plan-choice";
import { type NarrationAudioInfo } from "./tell-by-audio-panel";
import { formatReaisCompact } from "./theme-picker";
import {
  MobileActionBar,
  type MobileActionBarProps,
} from "./mobile-action-bar";
import { AparenciaStep, getAparenciaNavigation } from "./steps/aparencia-step";
import { getMomentosNavigation, MomentosStep } from "./steps/momentos-step";
import {
  CONTINUE_TO_MOMENTOS_LABEL,
  continueToMomentos,
  ParaQuemStep,
} from "./steps/para-quem-step";
import { RevisaoStep } from "./steps/revisao-step";
import { revealStepSection } from "./reveal-step-section";
import { Button } from "@/components/ui/button";

export type { CreatorStepId } from "./creator-steps";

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
  marketingConsent?: boolean;
  discountPercent?: number | null;
  discountExpiresAt?: string | null;
  moments: CreatorMoment[];
  galleryPhotos: StoryViewPhoto[];
  galleryVideo?: { mediaId: string; url: string } | null;
  narrationAudio?: NarrationAudioInfo | null;
  reactions?: CreatorReactionItem[];
}

export interface StoryCreatorShellProps {
  mode: "create" | "edit";
  occasion: OccasionConfig;
  initialStory: CreatorStoryData | null;
  promoCode?: string | null;
  initialPlanId?: PlanId | null;
  defaultShowAllFields?: boolean;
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
        result[question.id] =
          question.inputType === "date"
            ? fields.counterStartAt
            : formatIsoDateToDisplay(fields.counterStartAt);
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
  defaultShowAllFields,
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

  const [step, setStep] = useState<CreatorStepId>("para-quem");
  // Última sub-etapa visitada em Momentos (reabre nela ao voltar).
  const [momentosSubStep, setMomentosSubStep] =
    useState<MomentosSubStep>("linha-do-tempo");
  const [visited, setVisited] = useState<ReadonlySet<CreatorStepId>>(() => {
    const seed = new Set<CreatorStepId>(["para-quem"]);
    if ((initialStory?.moments.length ?? 0) > 0) seed.add("momentos");
    return seed;
  });
  // A etapa atual sempre conta como visitada (ajuste de estado durante o render).
  if (!visited.has(step)) {
    setVisited(new Set(visited).add(step));
  }
  // Depois de aberta, Momentos fica montada (oculta com `hidden` nas outras
  // etapas) para não descartar o rascunho de novo momento nem uploads em
  // andamento. Não usa `visited`: ele já nasce com "momentos" quando a
  // história tem momentos, sem que a etapa tenha sido aberta.
  const [momentosMounted, setMomentosMounted] = useState(false);
  if (step === "momentos" && !momentosMounted) {
    setMomentosMounted(true);
  }

  const momentDraftRef = useRef<UnsavedMomentHandle | null>(null);
  const [pendingLeave, setPendingLeave] = useState<{
    proceed: () => void;
    hasTitle: boolean;
  } | null>(null);
  const [pendingMomentSaving, setPendingMomentSaving] = useState(false);
  const [pendingMomentError, setPendingMomentError] = useState<string | null>(
    null
  );

  function guardUnsavedMoment(proceed: () => void) {
    if (
      step === "momentos" &&
      momentosSubStep === "linha-do-tempo" &&
      momentDraftRef.current?.hasUnsavedDraft()
    ) {
      setPendingMomentError(null);
      setPendingLeave({
        proceed,
        hasTitle: momentDraftRef.current.hasTitle(),
      });
      return;
    }
    proceed();
  }

  function handleSelectStepGuarded(nextStep: CreatorStepId) {
    if (nextStep === step) return;
    guardUnsavedMoment(() => {
      startTransition(() => setStep(nextStep));
    });
  }

  function handleMomentosSubStepGuarded(nextSubStep: MomentosSubStep) {
    if (nextSubStep === momentosSubStep) return;
    guardUnsavedMoment(() => {
      startTransition(() => setMomentosSubStep(nextSubStep));
    });
  }

  function goToStep(target: CreatorStepId, subStep?: MomentosSubStep) {
    guardUnsavedMoment(() => {
      startTransition(() => {
        if (subStep) setMomentosSubStep(subStep);
        setStep(target);
      });
    });
  }

  // Pedido de rolagem até #planos: incrementado por goToPlans e atendido num
  // efeito depois que a etapa "revisao" (e a âncora) já foi commitada.
  const [plansScrollRequest, setPlansScrollRequest] = useState(0);
  const handledPlansScrollRef = useRef(0);
  function goToPlans() {
    startTransition(() => {
      setStep("revisao");
      setPlansScrollRequest((n) => n + 1);
    });
  }
  // Troca de etapa (não a primeira montagem): rola até a etapa ativa e leva
  // o foco ao título dela, como numa troca de página.
  const stepsColumnRef = useRef<HTMLDivElement>(null);
  const focusedStepRef = useRef<CreatorStepId>(step);
  useEffect(() => {
    if (focusedStepRef.current === step) return;
    focusedStepRef.current = step;
    const container = stepsColumnRef.current?.querySelector<HTMLElement>(
      `[data-creator-step="${step}"]`
    );
    if (!container) return;
    // Um pedido de rolagem até #planos tem prioridade (efeito abaixo).
    const plansScrollPending =
      plansScrollRequest !== handledPlansScrollRef.current;
    revealStepSection(container, { scroll: !plansScrollPending });
  }, [step, plansScrollRequest]);

  useEffect(() => {
    if (plansScrollRequest === handledPlansScrollRef.current) return;
    if (step !== "revisao") return;
    const anchor = document.getElementById("planos");
    if (!anchor) return;
    handledPlansScrollRef.current = plansScrollRequest;
    anchor.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [step, plansScrollRequest]);
  const [showAllFields, setShowAllFields] = useState<boolean>(
    defaultShowAllFields ?? mode === "edit"
  );
  const [magicDraftOpen, setMagicDraftOpen] = useState<boolean>(false);
  const [giftPreviewOpen, setGiftPreviewOpen] = useState<boolean>(false);
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState<boolean>(false);
  const [checkoutTargetPlan, setCheckoutTargetPlan] = useState<PlanId>(
    initialPlanIdProp ?? initialStory?.planId ?? "completo"
  );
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
  const [creatorEmail, setCreatorEmail] = useState(
    initialStory?.creatorEmail ?? ""
  );
  const [marketingConsent, setMarketingConsent] = useState(
    Boolean(initialStory?.marketingConsent)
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
        setMomentosSubStep("linha-do-tempo");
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

  // Ações da barra mobile: as mesmas funções dos botões no fim de cada etapa.
  function getStepActions(): MobileActionBarProps {
    const onPreview = () => startTransition(() => setMobilePreviewOpen(true));
    switch (step) {
      case "para-quem":
        // Entrevista guiada tem seu próprio "Próxima": sem ação principal.
        return {
          onPreview,
          primary: showAllFields
            ? {
                label: CONTINUE_TO_MOMENTOS_LABEL,
                onClick: () =>
                  continueToMomentos({
                    counterDateRequired,
                    counterStartAt,
                    setCounterDateError,
                    setStep,
                  }),
              }
            : undefined,
        };
      case "momentos": {
        const nav = getMomentosNavigation(momentosSubStep, {
          onSubStepChange: handleMomentosSubStepGuarded,
          setStep: handleSelectStepGuarded,
        });
        return {
          onBack: nav.back,
          onPreview,
          primary: { label: nav.nextLabel, onClick: nav.next },
        };
      }
      case "aparencia": {
        const nav = getAparenciaNavigation(setStep);
        return {
          onBack: nav.back,
          onPreview,
          primary: { label: nav.nextLabel, onClick: nav.next },
        };
      }
      case "revisao":
        // O Pix tem seu próprio botão.
        return {
          onBack: () => startTransition(() => setStep("aparencia")),
          onPreview,
        };
    }
  }
  const mobileActions = getStepActions();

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

  // Mesmo cálculo que o servidor faz no checkout (Media PHOTO = fotos de
  // momentos + galeria; ver plan-choice.ts).
  const storyPhotoCount = countStoryPhotos(moments, galleryPhotos.length);
  const momentPhotoCount = storyPhotoCount - galleryPhotos.length;
  const planCheckInput = buildPlanCheckInput({
    moments,
    photoCount: storyPhotoCount,
    themeId,
    occasionThemes: occasion.themes,
    musicUrl,
  });
  // Contador, limite e upload da galeria usam a mesma contagem que bloqueia o Pix.
  const photosAtLimit = planCheckInput.photoCount >= maxPhotos;

  // Mesma fonte que o CheckoutPanel usa para bloquear o Pix.
  const planExcesses = validateStoryAgainstPlan(planCheckInput, effectivePlanId);
  const momentsOverLimit = momentsOverLimitFrom(moments.length, maxMoments);
  const galleryOverLimit = galleryOverLimitFrom(
    moments,
    galleryPhotos.length,
    maxPhotos
  );

  function handleAdjustPlan(excesses: PlanExcess[]) {
    const target = adjustTargetFor(excesses);
    goToStep(target.step, target.subStep);
  }
  const momentsAtLimit = maxMoments !== null && moments.length >= maxMoments;

  const cleanRecipientNames = recipientNames
    .map((n) => n.trim())
    .filter(Boolean);

  const isPaid = paidPlanId !== null;
  const stepStatuses = getStepStatuses({
    current: step,
    visited,
    mode,
    recipientNamesOk: cleanRecipientNames.length >= minRecipientNames,
    dedicationOk: dedication.trim().length > 0,
    counterDateOk: !counterDateRequired || Boolean(counterStartAt),
    momentCount: moments.length,
    paid: isPaid,
  });
  const stepLabels = Object.fromEntries(
    STEPS.map((s) => [s.id, getStepLabel(s.id, isPaid)])
  ) as Record<CreatorStepId, string>;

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
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <Link
            href="/"
            className="mb-2 inline-flex items-center gap-2 font-[family-name:var(--font-brand)] text-base font-semibold text-ink"
          >
            <BrandSeal
              color="var(--color-brand)"
              letterColor="var(--color-cream)"
              size={20}
            />
            Recordarme
          </Link>
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">
            {mode === "edit" ? "Editor da sua história" : `Criar história · ${occasion.label}`}
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-brand)] text-2xl font-semibold text-ink">
            {mode === "edit"
              ? "Editar sua história"
              : occasion.copy.recipientLabel}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {saveStatus === "saving" ? (
            <span
              role="status"
              className="text-sm font-medium text-ink-soft"
            >
              Salvando...
            </span>
          ) : saveStatus === "saved" ? (
            <span
              role="status"
              className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-brand/30 bg-brand/5 px-3 py-1.5 text-sm font-semibold text-brand hover:bg-brand/10"
          >
            <Gift className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            Ver como presente
          </button>

          {mode === "create" ? (
            <button
              type="button"
              onClick={() =>
                startTransition(() => setShowResumeForm((v) => !v))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold text-ink hover:bg-cream"
            >
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              Salvar e continuar depois
            </button>
          ) : shortCode ? (
            <Link
              href={`/h/${shortCode}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-semibold text-ink hover:bg-cream"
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
          className="rounded-xl border border-line bg-cream p-4"
        >
          <form
            action={resumeDispatch}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <input type="hidden" name="storyId" value={storyId ?? ""} />
            <div className="flex flex-1 flex-col gap-1">
              <label
                htmlFor={resumeEmailId}
                className="text-sm font-medium text-ink-soft"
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
                className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
              />
            </div>
            <Button variant="primary"
              type="submit"
              disabled={isSendingResume || !storyId}

            >
              {isSendingResume ? "Enviando..." : "Enviar link por e-mail"}
            </Button>
          </form>
          {resumeState.status !== "idle" ? (
            <p
              role={resumeState.status === "error" ? "alert" : "status"}
              className={`mt-2 text-sm font-medium ${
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
              <p className="text-sm text-amber-900">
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
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-800"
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
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
        >
          {saveError}
        </p>
      ) : null}

      <CreatorStepNav
        steps={STEPS.map((s) => s.id)}
        statuses={stepStatuses}
        labels={stepLabels}
        onSelect={handleSelectStepGuarded}
      />

      <div className="grid grid-cols-1 gap-8 pb-28 lg:grid-cols-12 lg:pb-0">
        <div
          ref={stepsColumnRef}
          className="flex flex-col gap-6 lg:col-span-7"
        >
          {step === "para-quem" ? (
            <div data-creator-step="para-quem">
            <ParaQuemStep
              showAllFields={showAllFields}
              occasion={occasion}
              interviewAnswers={interviewAnswers}
              isFormDisabled={isFormDisabled}
              handleInterviewAnswerChange={handleInterviewAnswerChange}
              handleInterviewAnswerCommit={handleInterviewAnswerCommit}
              counterDateRequired={counterDateRequired}
              counterStartAt={counterStartAt}
              setCounterDateError={setCounterDateError}
              handleToggleAllFields={handleToggleAllFields}
              setStep={(next) => {
                if (typeof next === "function") {
                  guardUnsavedMoment(() =>
                    startTransition(() => setStep(next))
                  );
                } else {
                  handleSelectStepGuarded(next);
                }
              }}
              setMagicDraftOpen={setMagicDraftOpen}
              mode={mode}
              maxRecipientNames={maxRecipientNames}
              recipientNames={recipientNames}
              handleRecipientChange={handleRecipientChange}
              handleRecipientBlur={handleRecipientBlur}
              creatorNameId={creatorNameId}
              creatorName={creatorName}
              setCreatorName={setCreatorName}
              creatorEmail={creatorEmail}
              setCreatorEmail={setCreatorEmail}
              marketingConsent={marketingConsent}
              setMarketingConsent={setMarketingConsent}
              persistPatch={persistPatch}
              counterDateId={counterDateId}
              setCounterStartAt={setCounterStartAt}
              counterDateError={counterDateError}
              dedicationId={dedicationId}
              dedication={dedication}
              setDedication={setDedication}
              introId={introId}
              intro={intro}
              setIntro={setIntro}
              epilogueId={epilogueId}
              epilogue={epilogue}
              setEpilogue={setEpilogue}
            />
            </div>
          ) : null}

          {momentosMounted ? (
            <div data-creator-step="momentos" hidden={step !== "momentos"}>
            <MomentosStep
              active={step === "momentos"}
              subStep={momentosSubStep}
              isPreparingDraft={bootstrapping}
              onSubStepChange={handleMomentosSubStepGuarded}
              momentDraftRef={momentDraftRef}
              maxMoments={maxMoments}
              momentsAtLimit={momentsAtLimit}
              moments={moments}
              storyId={storyId}
              isFormDisabled={isFormDisabled}
              setMagicDraftOpen={setMagicDraftOpen}
              occasion={occasion}
              mode={mode}
              effectivePlanId={effectivePlanId}
              isPaid={isPaid}
              setMoments={setMoments}
              handleRequestUpgrade={handleRequestUpgrade}
              tellByAudioLocked={tellByAudioLocked}
              narrationAudio={narrationAudio}
              setNarrationAudio={setNarrationAudio}
              handleAddMomentFromNarration={handleAddMomentFromNarration}
              arcLocked={arcLocked}
              arcDispatch={arcDispatch}
              arcToneId={arcToneId}
              isGeneratingArc={isGeneratingArc}
              arcTone={arcTone}
              setArcTone={setArcTone}
              arcState={arcState}
              galleryPhotos={galleryPhotos}
              photosAtLimit={photosAtLimit}
              storyPhotoCount={storyPhotoCount}
              momentPhotoCount={momentPhotoCount}
              maxPhotos={maxPhotos}
              handleRemoveGalleryPhoto={handleRemoveGalleryPhoto}
              handleGalleryUploaded={handleGalleryUploaded}
              effectivePlan={effectivePlan}
              audioVideoLocked={audioVideoLocked}
              galleryVideo={galleryVideo}
              handleGalleryVideoUploaded={handleGalleryVideoUploaded}
              handleRemoveGalleryVideo={handleRemoveGalleryVideo}
              epilogue={epilogue}
              setEpilogue={setEpilogue}
              persistPatch={persistPatch}
              setStep={(next) => {
                if (typeof next === "function") {
                  guardUnsavedMoment(() =>
                    startTransition(() => setStep(next))
                  );
                } else {
                  handleSelectStepGuarded(next);
                }
              }}
              goToPlans={goToPlans}
              planExcesses={planExcesses}
              momentsOverLimitFrom={momentsOverLimit}
              galleryOverLimitFrom={galleryOverLimit}
            />
            </div>
          ) : null}

          {step === "aparencia" ? (
            <div data-creator-step="aparencia">
            <AparenciaStep
              occasion={occasion}
              themeId={themeId}
              mode={mode}
              effectivePlanId={effectivePlanId}
              isPaid={isPaid}
              isFormDisabled={isFormDisabled}
              handleThemeSelect={handleThemeSelect}
              handleRequestUpgrade={handleRequestUpgrade}
              backgroundAnimation={backgroundAnimation}
              setBackgroundAnimation={setBackgroundAnimation}
              persistPatch={persistPatch}
              musicUrlId={musicUrlId}
              musicLocked={musicLocked}
              musicUrl={musicUrl}
              setMusicUrl={setMusicUrl}
              setStep={(next) => {
                if (typeof next === "function") {
                  guardUnsavedMoment(() =>
                    startTransition(() => setStep(next))
                  );
                } else {
                  handleSelectStepGuarded(next);
                }
              }}
              goToPlans={goToPlans}
              planExcesses={planExcesses}
            />
            </div>
          ) : null}

          {step === "revisao" ? (
            <div data-creator-step="revisao">
            <RevisaoStep
              dedication={dedication}
              moments={moments}
              galleryPhotos={galleryPhotos}
              setStep={(next) => {
                if (typeof next === "function") {
                  guardUnsavedMoment(() =>
                    startTransition(() => setStep(next))
                  );
                } else {
                  handleSelectStepGuarded(next);
                }
              }}
              goToPlans={goToPlans}
              storyId={storyId}
              spellCheckStatus={spellCheckStatus}
              setSpellCheckStatus={setSpellCheckStatus}
              isFormDisabled={isFormDisabled}
              setDedication={setDedication}
              setIntro={setIntro}
              setEpilogue={setEpilogue}
              setMoments={setMoments}
              openAtId={openAtId}
              openAtInput={openAtInput}
              handleOpenAtChange={handleOpenAtChange}
              openAtError={openAtError}
              handleClearOpenAt={handleClearOpenAt}
              surprisePinId={surprisePinId}
              surpriseLocked={surpriseLocked}
              handleRequestUpgrade={handleRequestUpgrade}
              mode={mode}
              hasSurprisePin={hasSurprisePin}
              pinInput={pinInput}
              setPinInput={setPinInput}
              setPinError={setPinError}
              pinError={pinError}
              handleSavePin={handleSavePin}
              handleClearPin={handleClearPin}
              pinStatus={pinStatus}
              paidPlanId={paidPlanId}
              shortCode={shortCode}
              creatorEmail={creatorEmail}
              initialStory={initialStory}
              checkoutTargetPlan={checkoutTargetPlan}
              promoCode={promoCode}
              handlePaymentApproved={handlePaymentApproved}
              setShowAllFields={setShowAllFields}
              goToStep={goToStep}
              planCheckInput={planCheckInput}
              onPlanApplied={setCheckoutTargetPlan}
              onAdjust={handleAdjustPlan}
              effectivePlanId={effectivePlanId}
              planExcesses={planExcesses}
            />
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
            <p className="text-xs font-semibold uppercase tracking-widest text-ink-soft">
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

        {/* Mobile: Voltar, Prévia e ação principal da etapa */}
        <MobileActionBar {...mobileActions} />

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
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <Dialog.Title className="text-sm font-semibold text-ink">
                  Pré-visualização
                </Dialog.Title>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Fechar pré-visualização"
                    className="flex h-11 w-11 items-center justify-center rounded-full text-ink-soft hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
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
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
              <div>
                <Dialog.Title className="text-sm font-semibold text-ink">
                  Simulação do Modo Surpresa
                </Dialog.Title>
                <Dialog.Description className="text-sm text-ink-soft">
                  Veja exatamente como quem receber vai abrir o presente em 4
                  atos.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Fechar pré-visualização como presente"
                  className="rounded-md p-1.5 text-ink-soft transition hover:bg-cream hover:text-ink"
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
      <Dialog.Root
        open={pendingLeave !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !pendingMomentSaving) {
            setPendingLeave(null);
            setPendingMomentError(null);
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-white p-5 shadow-2xl focus:outline-none sm:p-6">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="flex-1">
                <Dialog.Title className="text-base font-semibold text-ink">
                  Você tem um momento não salvo
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-ink-soft">
                  {pendingLeave?.hasTitle
                    ? 'Você preencheu um novo momento, mas ainda não clicou em "Adicionar momento". O que deseja fazer?'
                    : 'Você começou a preencher um novo momento (foto ou texto), mas ainda falta informar o título e clicar em "Adicionar momento".'}
                </Dialog.Description>
              </div>
            </div>

            {pendingMomentError ? (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
              >
                {pendingMomentError}
              </p>
            ) : null}

            <div className="mt-5 flex flex-col gap-2">
              {pendingLeave?.hasTitle ? (
                <Button
                  variant="primary"
                  type="button"
                  disabled={pendingMomentSaving}
                  onClick={() => {
                    const action = pendingLeave.proceed;
                    setPendingMomentSaving(true);
                    setPendingMomentError(null);
                    void momentDraftRef.current
                      ?.savePendingDraft()
                      .then((res) => {
                        setPendingMomentSaving(false);
                        if (res && res.ok) {
                          setPendingLeave(null);
                          action();
                        } else {
                          setPendingMomentError(
                            res && !res.ok
                              ? res.error
                              : "Não foi possível salvar o momento."
                          );
                        }
                      });
                  }}
                >
                  {pendingMomentSaving
                    ? "Salvando momento..."
                    : "Salvar momento e continuar"}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  type="button"
                  onClick={() => {
                    setPendingLeave(null);
                    setPendingMomentError(null);
                    momentDraftRef.current?.focusTitle();
                  }}
                >
                  Voltar e completar título
                </Button>
              )}

              <button
                type="button"
                disabled={pendingMomentSaving}
                onClick={() => {
                  const action = pendingLeave?.proceed;
                  setPendingLeave(null);
                  setPendingMomentError(null);
                  action?.();
                }}
                className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-sm font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
              >
                Continuar sem salvar
              </button>

              {pendingLeave?.hasTitle ? (
                <button
                  type="button"
                  disabled={pendingMomentSaving}
                  onClick={() => {
                    setPendingLeave(null);
                    setPendingMomentError(null);
                  }}
                  className="rounded-xl border border-line bg-white px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-cream disabled:opacity-50"
                >
                  Voltar para editar
                </button>
              ) : null}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
