"use client";

import { ExpandableImage } from "@/components/ui/expandable-image";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type RefObject,
} from "react";
import { generateMomentFromPhotoAction } from "@/actions/ai";
import {
  addMomentAction,
  deleteMomentAction,
  reorderMomentsAction,
  updateMomentAction,
} from "@/actions/moments";
import type { PhotoMomentSuggestion } from "@/lib/ai/narrator";
import { deleteMediaAction } from "@/actions/story";
import {
  getUpgradePriceCents,
  PLANS,
  type PlanId,
} from "@/lib/plans";
import type { Tone } from "@/occasions";
import { AiRewritePanel } from "./ai-rewrite-panel";
import { MomentSuggestions } from "./moment-suggestions";
import { OverLimitBadge } from "./plan-excess-banner";
import { PhotoUploader, type UploadedPhoto } from "./photo-uploader";
import { formatReaisCompact } from "./theme-picker";
import { Button } from "@/components/ui/button";

export interface CreatorMoment {
  id: string;
  position: number;
  kind?: "STANDARD" | "AUDIO" | "VIDEO" | "SEALED";
  unlockAt?: string | null;
  title: string;
  text: string;
  date?: string | null;
  transition?: string | null;
  photoUrl?: string | null;
  photoMediaId?: string | null;
  mediaKind?: "AUDIO" | "VIDEO" | null;
  mediaUrl?: string | null;
  mediaId?: string | null;
  mediaDurationSec?: number | null;
}

export interface UnsavedMomentHandle {
  hasUnsavedDraft: () => boolean;
  hasTitle: () => boolean;
  savePendingDraft: () => Promise<{ ok: true } | { ok: false; error: string }>;
  discardPendingDraft: () => void;
  focusTitle: () => void;
}

export interface MomentsEditorProps {
  storyId: string;
  moments: CreatorMoment[];
  suggestions?: string[];
  tones?: Tone[];
  mode?: "create" | "edit";
  paidPlanId?: PlanId | null;
  maxMoments?: number | null;
  disabled?: boolean;
  onMomentsChange: (nextMoments: CreatorMoment[]) => void;
  onRequestUpgrade?: (targetPlan: PlanId) => void;
  /** Momentos com índice (na ordem exibida) ≥ este valor estão fora do plano. */
  overLimitFrom?: number | null;
  /** Nome do plano em vigor, para o selo "Fora do {planName}". */
  planName?: string;
  /** Ref opcional para inspecionar/salvar/descartar rascunho pendente ao sair da etapa. */
  draftRef?: RefObject<UnsavedMomentHandle | null>;
}

interface AddMomentFormState {
  status: "idle" | "success" | "error";
  message: string;
}

const INITIAL_ADD_STATE: AddMomentFormState = { status: "idle", message: "" };

function normalizePositions(list: CreatorMoment[]): CreatorMoment[] {
  return list.map((m, idx) => ({ ...m, position: idx }));
}

function toDateInputValue(value?: string | null): string {
  if (!value) return "";
  const trimmed = value.trim();
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoMatch) return isoMatch[1]!;
  const brMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmed);
  if (brMatch) return `${brMatch[3]}-${brMatch[2]}-${brMatch[1]}`;
  return "";
}

function toDateTimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function defaultSealedUnlockIso(): string {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
}

function MomentPhotoField({
  storyId,
  photoUrl,
  momentTitle,
  momentId,
  disabled,
  onUploaded,
  onRemove,
}: {
  storyId: string;
  photoUrl: string | null | undefined;
  momentTitle: string;
  momentId?: string;
  disabled: boolean;
  onUploaded: (photo: UploadedPhoto) => void;
  onRemove?: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {photoUrl ? (
        <div className="flex flex-wrap items-start gap-3">
          <div className="relative aspect-[4/3] w-40 overflow-hidden rounded-lg border border-line">
            <ExpandableImage
              src={photoUrl}
              alt={momentTitle}
              unoptimized={
                photoUrl.startsWith("blob:") || photoUrl.startsWith("data:")
              }
              sizes="160px"
            />
          </div>
          {!disabled && onRemove ? (
            <button
              type="button"
              aria-label={`Remover foto do momento ${momentTitle}`}
              onClick={onRemove}
              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remover foto
            </button>
          ) : null}
        </div>
      ) : null}

      {!disabled ? (
        <PhotoUploader
          storyId={storyId}
          role="MOMENT"
          momentId={momentId}
          label={
            photoUrl ? "Trocar foto do momento" : "Adicionar foto ao momento"
          }
          onUploaded={onUploaded}
        />
      ) : null}
    </div>
  );
}

export function MomentsEditor({
  storyId,
  moments,
  suggestions = [],
  tones = [],
  mode = "create",
  paidPlanId = null,
  maxMoments = null,
  disabled = false,
  onMomentsChange,
  onRequestUpgrade,
  overLimitFrom = null,
  planName,
  draftRef,
}: MomentsEditorProps) {
  const titleId = useId();
  const dateId = useId();
  const textId = useId();
  const transitionId = useId();
  const newSealedId = useId();
  const newUnlockAtId = useId();
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newText, setNewText] = useState("");
  const [newTransition, setNewTransition] = useState("");
  const [newIsSealed, setNewIsSealed] = useState(false);
  const [newUnlockAt, setNewUnlockAt] = useState("");
  const [newPhoto, setNewPhoto] = useState<UploadedPhoto | null>(null);
  const [photoAiLoading, setPhotoAiLoading] = useState(false);
  const [photoAiError, setPhotoAiError] = useState<string | null>(null);
  const [photoAiSuggestions, setPhotoAiSuggestions] = useState<
    PhotoMomentSuggestion[]
  >([]);
  const [unlockAtDrafts, setUnlockAtDrafts] = useState<Record<string, string>>(
    {}
  );
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const sealedLocked =
    paidPlanId !== null &&
    !PLANS[paidPlanId].allowSealedMoments;
  const upgradeToInesquecivelCents =
    sealedLocked && paidPlanId && paidPlanId !== "inesquecivel"
      ? getUpgradePriceCents(paidPlanId, "inesquecivel")
      : null;

  const momentsAtLimit = maxMoments !== null && moments.length >= maxMoments;

  const sortedMoments = [...moments].sort((a, b) => a.position - b.position);

  useImperativeHandle(draftRef, () => ({
    hasUnsavedDraft: () => {
      if (disabled || momentsAtLimit) return false;
      return Boolean(
        newTitle.trim() ||
          newText.trim() ||
          newDate.trim() ||
          newTransition.trim() ||
          newPhoto !== null
      );
    },
    hasTitle: () => Boolean(newTitle.trim()),
    savePendingDraft: async () => {
      const title = newTitle.trim();
      const text = newText.trim();
      const date = newDate.trim();
      const transition = newTransition.trim();
      const isSealed = newIsSealed && !sealedLocked;
      const rawUnlockAt = newUnlockAt.trim();

      if (!title) {
        return { ok: false, error: "Informe um título para o momento." };
      }

      let unlockAtIso: string | null = null;
      if (isSealed) {
        if (!rawUnlockAt) {
          return {
            ok: false,
            error: "Informe a data e hora de abertura da carta lacrada.",
          };
        }
        const parsedDate = new Date(rawUnlockAt);
        if (Number.isNaN(parsedDate.getTime())) {
          return {
            ok: false,
            error: "Data de abertura da carta lacrada inválida.",
          };
        }
        unlockAtIso = parsedDate.toISOString();
      }

      const uploadedPhoto = newPhoto;
      const result = await addMomentAction(storyId, {
        title,
        text,
        date: date || null,
        transition: transition || null,
        kind: isSealed ? "SEALED" : "STANDARD",
        ...(isSealed ? { unlockAt: unlockAtIso } : {}),
        ...(uploadedPhoto ? { photoMediaId: uploadedPhoto.mediaId } : {}),
      });

      if (!result.ok) {
        return { ok: false, error: result.error };
      }

      const created: CreatorMoment = {
        id: result.data.momentId,
        position: result.data.position,
        kind: isSealed ? "SEALED" : "STANDARD",
        unlockAt: unlockAtIso,
        title,
        text,
        date: date || null,
        transition: transition || null,
        photoUrl: uploadedPhoto?.url ?? null,
        photoMediaId: uploadedPhoto?.mediaId ?? null,
      };

      startTransition(() => {
        onMomentsChange(normalizePositions([...sortedMoments, created]));
        setNewTitle("");
        setNewDate("");
        setNewText("");
        setNewTransition("");
        setNewIsSealed(false);
        setNewUnlockAt("");
        setNewPhoto(null);
      });

      return { ok: true };
    },
    discardPendingDraft: () => {
      const orphanedPhotoId = newPhoto?.mediaId ?? null;
      startTransition(() => {
        setNewTitle("");
        setNewDate("");
        setNewText("");
        setNewTransition("");
        setNewIsSealed(false);
        setNewUnlockAt("");
        setNewPhoto(null);
      });
      if (orphanedPhotoId) {
        void deleteMediaAction(storyId, orphanedPhotoId);
      }
    },
    focusTitle: () => {
      titleInputRef.current?.scrollIntoView?.({
        behavior: "smooth",
        block: "center",
      });
      titleInputRef.current?.focus();
    },
  }));

  const [addState, addDispatch, isAdding] = useActionState<
    AddMomentFormState,
    FormData
  >(async (_prev, formData) => {
    const title = String(formData.get("title") ?? "").trim();
    const text = String(formData.get("text") ?? "").trim();
    const date = String(formData.get("date") ?? "").trim();
    const transition = String(formData.get("transition") ?? "").trim();
    const isSealed = formData.get("isSealed") === "on" && !sealedLocked;
    const rawUnlockAt = String(formData.get("unlockAt") ?? "").trim();

    if (!title) {
      return {
        status: "error",
        message: "Informe um título para o momento.",
      };
    }

    let unlockAtIso: string | null = null;
    if (isSealed) {
      if (!rawUnlockAt) {
        return {
          status: "error",
          message: "Informe a data e hora de abertura da carta lacrada.",
        };
      }
      const parsedDate = new Date(rawUnlockAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return {
          status: "error",
          message: "Data de abertura da carta lacrada inválida.",
        };
      }
      unlockAtIso = parsedDate.toISOString();
    }

    const uploadedPhoto = newPhoto;
    const result = await addMomentAction(storyId, {
      title,
      text,
      date: date || null,
      transition: transition || null,
      kind: isSealed ? "SEALED" : "STANDARD",
      ...(isSealed ? { unlockAt: unlockAtIso } : {}),
      ...(uploadedPhoto ? { photoMediaId: uploadedPhoto.mediaId } : {}),
    });

    if (!result.ok) {
      return {
        status: "error",
        message: result.error,
      };
    }

    const created: CreatorMoment = {
      id: result.data.momentId,
      position: result.data.position,
      kind: isSealed ? "SEALED" : "STANDARD",
      unlockAt: unlockAtIso,
      title,
      text,
      date: date || null,
      transition: transition || null,
      photoUrl: uploadedPhoto?.url ?? null,
      photoMediaId: uploadedPhoto?.mediaId ?? null,
    };

    startTransition(() => {
      onMomentsChange(normalizePositions([...sortedMoments, created]));
      setNewTitle("");
      setNewDate("");
      setNewText("");
      setNewTransition("");
      setNewIsSealed(false);
      setNewUnlockAt("");
      setNewPhoto(null);
      setPhotoAiSuggestions([]);
      setPhotoAiError(null);
    });

    return {
      status: "success",
      message: "Momento adicionado.",
    };
  }, INITIAL_ADD_STATE);

  function commitReorder(nextOrder: CreatorMoment[]) {
    const normalized = normalizePositions(nextOrder);
    startTransition(() => {
      setActionError(null);
      onMomentsChange(normalized);
    });

    void reorderMomentsAction(
      storyId,
      normalized.map((m) => m.id)
    ).then((res) => {
      if (!res.ok) {
        startTransition(() => setActionError(res.error));
      }
    });
  }

  function handleMove(index: number, direction: -1 | 1) {
    if (disabled) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= sortedMoments.length) return;

    const copy = [...sortedMoments];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(targetIndex, 0, moved);
    commitReorder(copy);
  }

  function handleDropOn(targetId: string) {
    if (disabled || !draggedId || draggedId === targetId) return;
    const fromIdx = sortedMoments.findIndex((m) => m.id === draggedId);
    const toIdx = sortedMoments.findIndex((m) => m.id === targetId);
    if (fromIdx === -1 || toIdx === -1) return;

    const copy = [...sortedMoments];
    const [moved] = copy.splice(fromIdx, 1);
    if (!moved) return;
    copy.splice(toIdx, 0, moved);
    setDraggedId(null);
    commitReorder(copy);
  }

  function handleRemove(momentId: string) {
    if (disabled) return;
    const remaining = normalizePositions(
      sortedMoments.filter((m) => m.id !== momentId)
    );
    startTransition(() => {
      setActionError(null);
      onMomentsChange(remaining);
    });

    void deleteMomentAction(storyId, momentId).then((res) => {
      if (!res.ok) {
        startTransition(() => setActionError(res.error));
      }
    });
  }

  function handleMomentFieldChange(
    momentId: string,
    field: "title" | "date" | "text" | "transition",
    value: string
  ) {
    const updated = sortedMoments.map((m) =>
      m.id === momentId ? { ...m, [field]: value } : m
    );
    onMomentsChange(updated);
  }

  function handleMomentFieldBlur(
    momentId: string,
    field: "title" | "date" | "text" | "transition",
    value: string
  ) {
    if (disabled) return;
    const trimmed = value.trim();
    if (field === "title" && !trimmed) return;

    const patch =
      field === "date" || field === "transition"
        ? { [field]: trimmed || null }
        : { [field]: value };

    startTransition(() => {
      setSaveStatus("saving");
      setActionError(null);
      void updateMomentAction(storyId, momentId, patch).then((res) => {
        startTransition(() => {
          if (res.ok) {
            setSaveStatus("saved");
          } else {
            setSaveStatus("error");
            setActionError(res.error);
          }
        });
      });
    });
  }

  function handleApplyAiVersion(momentId: string, versionText: string) {
    handleMomentFieldChange(momentId, "text", versionText);
    handleMomentFieldBlur(momentId, "text", versionText);
  }

  function handleToggleMomentSealed(moment: CreatorMoment, nextSealed: boolean) {
    if (disabled || sealedLocked) return;
    const nextUnlockAt = nextSealed
      ? moment.unlockAt || defaultSealedUnlockIso()
      : null;
    const nextKind: CreatorMoment["kind"] = nextSealed
      ? "SEALED"
      : "STANDARD";

    const updated = sortedMoments.map((m) =>
      m.id === moment.id
        ? { ...m, kind: nextKind, unlockAt: nextUnlockAt }
        : m
    );

    startTransition(() => {
      setSaveStatus("saving");
      setActionError(null);
      setUnlockAtDrafts((prev) => {
        if (!(moment.id in prev)) return prev;
        const next = { ...prev };
        delete next[moment.id];
        return next;
      });
      onMomentsChange(updated);
    });

    void updateMomentAction(storyId, moment.id, {
      kind: nextKind,
      unlockAt: nextUnlockAt,
    }).then((res) => {
      startTransition(() => {
        if (res.ok) {
          setSaveStatus("saved");
        } else {
          setSaveStatus("error");
          setActionError(res.error);
        }
      });
    });
  }

  function handleMomentUnlockAtChange(momentId: string, value: string) {
    if (disabled || sealedLocked) return;
    setUnlockAtDrafts((prev) => ({ ...prev, [momentId]: value }));
  }

  function handleMomentUnlockAtBlur(moment: CreatorMoment, value: string) {
    if (disabled || sealedLocked) return;
    const trimmed = value.trim();
    const parsed = trimmed ? new Date(trimmed) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) {
      startTransition(() => {
        setActionError("Informe uma data e hora válida para a carta lacrada.");
      });
      return;
    }

    const iso = parsed.toISOString();
    const updated = sortedMoments.map((m) =>
      m.id === moment.id ? { ...m, kind: "SEALED" as const, unlockAt: iso } : m
    );

    startTransition(() => {
      setSaveStatus("saving");
      setActionError(null);
      setUnlockAtDrafts((prev) => {
        if (!(moment.id in prev)) return prev;
        const next = { ...prev };
        delete next[moment.id];
        return next;
      });
      onMomentsChange(updated);
    });

    void updateMomentAction(storyId, moment.id, {
      kind: "SEALED",
      unlockAt: iso,
    }).then((res) => {
      startTransition(() => {
        if (res.ok) {
          setSaveStatus("saved");
        } else {
          setSaveStatus("error");
          setActionError(res.error);
        }
      });
    });
  }

  function handleRemoveMomentPhoto(momentId: string, photoMediaId: string) {
    if (disabled) return;
    startTransition(() => {
      setActionError(null);
      onMomentsChange(
        sortedMoments.map((m) =>
          m.id === momentId
            ? { ...m, photoUrl: null, photoMediaId: null }
            : m
        )
      );
    });

    void deleteMediaAction(storyId, photoMediaId).then((res) => {
      if (!res.ok) {
        startTransition(() => setActionError(res.error));
      }
    });
  }

  function handleMomentPhotoUploaded(momentId: string, photo: UploadedPhoto) {
    const existing = sortedMoments.find((m) => m.id === momentId);
    const oldPhotoMediaId = existing?.photoMediaId ?? null;

    startTransition(() => {
      onMomentsChange(
        sortedMoments.map((m) =>
          m.id === momentId
            ? { ...m, photoUrl: photo.url, photoMediaId: photo.mediaId }
            : m
        )
      );
    });

    if (oldPhotoMediaId && oldPhotoMediaId !== photo.mediaId) {
      void deleteMediaAction(storyId, oldPhotoMediaId).then((res) => {
        if (!res.ok) {
          startTransition(() => setActionError(res.error));
        }
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {actionError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-700"
        >
          {actionError}
        </p>
      ) : null}

      {saveStatus === "saving" ? (
        <p role="status" className="text-sm font-medium text-ink-soft">
          Salvando alterações...
        </p>
      ) : saveStatus === "saved" ? (
        <p
          role="status"
          className="inline-flex items-center gap-1 text-sm font-medium text-emerald-700"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          Alterações salvas
        </p>
      ) : null}

      {sortedMoments.length > 0 ? (
        <ol className="flex flex-col gap-4" aria-label="Lista de momentos">
          {sortedMoments.map((moment, index) => (
            <li
              key={moment.id}
              draggable={!disabled}
              onDragStart={() => setDraggedId(moment.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropOn(moment.id)}
              className="flex flex-col gap-3 rounded-xl border border-line bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
                  <GripVertical
                    className="h-4 w-4 cursor-grab text-ink-soft"
                    aria-hidden="true"
                  />
                  <span>Momento {index + 1}</span>
                  {overLimitFrom !== null && index >= overLimitFrom ? (
                    <OverLimitBadge planName={planName} />
                  ) : null}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={disabled || index === 0}
                    aria-label={`Mover momento ${moment.title} para cima`}
                    onClick={() => handleMove(index, -1)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white text-ink-soft hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">Mover para cima</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled || index === sortedMoments.length - 1}
                    aria-label={`Mover momento ${moment.title} para baixo`}
                    onClick={() => handleMove(index, 1)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-line bg-white text-ink-soft hover:bg-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">Mover para baixo</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remover momento ${moment.title}`}
                    onClick={() => handleRemove(moment.id)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-red-200 bg-white text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">Remover</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label
                    htmlFor={`moment-title-${moment.id}`}
                    className="text-sm font-medium text-ink-soft"
                  >
                    Título
                  </label>
                  <input
                    id={`moment-title-${moment.id}`}
                    type="text"
                    disabled={disabled}
                    value={moment.title}
                    onChange={(e) =>
                      handleMomentFieldChange(moment.id, "title", e.target.value)
                    }
                    onBlur={(e) =>
                      handleMomentFieldBlur(moment.id, "title", e.target.value)
                    }
                    className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={`moment-date-${moment.id}`}
                    className="text-sm font-medium text-ink-soft"
                  >
                    Data (opcional)
                  </label>
                  <input
                    id={`moment-date-${moment.id}`}
                    type="date"
                    disabled={disabled}
                    value={toDateInputValue(moment.date)}
                    onChange={(e) =>
                      handleMomentFieldChange(moment.id, "date", e.target.value)
                    }
                    onBlur={(e) =>
                      handleMomentFieldBlur(moment.id, "date", e.target.value)
                    }
                    className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`moment-text-${moment.id}`}
                  className="text-sm font-medium text-ink-soft"
                >
                  Texto
                </label>
                <textarea
                  id={`moment-text-${moment.id}`}
                  rows={3}
                  disabled={disabled}
                  value={moment.text}
                  onChange={(e) =>
                    handleMomentFieldChange(moment.id, "text", e.target.value)
                  }
                  onBlur={(e) =>
                    handleMomentFieldBlur(moment.id, "text", e.target.value)
                  }
                  className="rounded-lg border border-line px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                />
              </div>

              {typeof moment.transition === "string" ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={`moment-transition-${moment.id}`}
                    className="text-sm font-medium text-ink-soft"
                  >
                    Frase de transição
                  </label>
                  <input
                    id={`moment-transition-${moment.id}`}
                    type="text"
                    disabled={disabled}
                    value={moment.transition}
                    onChange={(e) =>
                      handleMomentFieldChange(
                        moment.id,
                        "transition",
                        e.target.value
                      )
                    }
                    onBlur={(e) =>
                      handleMomentFieldBlur(
                        moment.id,
                        "transition",
                        e.target.value
                      )
                    }
                    className="rounded-lg border border-line px-3 py-1.5 text-sm italic text-ink-soft focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                  />
                </div>
              ) : null}

              <div className="rounded-lg border border-line bg-cream p-3">
                {sealedLocked && upgradeToInesquecivelCents !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-amber-950">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                      Carta lacrada disponível no Inesquecível (+
                      {formatReaisCompact(upgradeToInesquecivelCents)}).
                    </span>
                    {onRequestUpgrade ? (
                      <button
                        type="button"
                        onClick={() => onRequestUpgrade("inesquecivel")}
                        className="rounded-md bg-amber-900 px-2.5 py-1 font-semibold text-white hover:bg-amber-800"
                      >
                        Fazer upgrade
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <label className="inline-flex items-center gap-2 text-sm font-medium text-ink">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={moment.kind === "SEALED"}
                        onChange={(e) =>
                          handleToggleMomentSealed(moment, e.target.checked)
                        }
                        className="h-4 w-4 rounded border-line text-ink"
                      />
                      <Lock className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
                      Carta lacrada (abrir em data futura)
                    </label>
                    {moment.kind === "SEALED" ? (
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`moment-unlock-${moment.id}`}
                          className="text-sm font-medium text-ink-soft"
                        >
                          Data e hora de abertura da carta
                        </label>
                        <input
                          id={`moment-unlock-${moment.id}`}
                          type="datetime-local"
                          disabled={disabled}
                          value={
                            unlockAtDrafts[moment.id] !== undefined
                              ? unlockAtDrafts[moment.id]
                              : toDateTimeLocalValue(moment.unlockAt)
                          }
                          onChange={(e) =>
                            handleMomentUnlockAtChange(moment.id, e.target.value)
                          }
                          onBlur={(e) =>
                            handleMomentUnlockAtBlur(moment, e.target.value)
                          }
                          className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                        />
                      </div>
                    ) : null}
                  </div>
                )}
              </div>

              {!disabled && tones.length > 0 ? (
                <AiRewritePanel
                  storyId={storyId}
                  momentId={moment.id}
                  title={moment.title}
                  text={moment.text}
                  date={moment.date}
                  tones={tones}
                  disabled={disabled}
                  onApplyVersion={(versionText) =>
                    handleApplyAiVersion(moment.id, versionText)
                  }
                />
              ) : null}

              <MomentPhotoField
                storyId={storyId}
                photoUrl={moment.photoUrl}
                momentTitle={moment.title}
                momentId={moment.id}
                disabled={disabled}
                onUploaded={(photo) =>
                  handleMomentPhotoUploaded(moment.id, photo)
                }
                onRemove={
                  moment.photoMediaId
                    ? () =>
                        handleRemoveMomentPhoto(
                          moment.id,
                          moment.photoMediaId!
                        )
                    : undefined
                }
              />
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-ink-soft">
          Nenhum momento adicionado ainda. Comece contando uma lembrança especial
          abaixo.
        </p>
      )}

      {momentsAtLimit ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-center">
          <p className="text-sm font-medium text-amber-700">
            Limite de {maxMoments} momentos atingido para o seu plano.
          </p>
        </div>
      ) : (
      <form
        action={addDispatch}
        className="flex flex-col gap-3 rounded-xl border border-line bg-cream p-4"
      >
        <h3 className="text-sm font-semibold text-ink">
          Novo momento
        </h3>

        <MomentSuggestions
          suggestions={suggestions}
          disabled={disabled || isAdding}
          onSelectSuggestion={(suggestion) =>
            startTransition(() => setNewTitle(suggestion))
          }
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex flex-col gap-1 sm:col-span-2">
            <label
              htmlFor={titleId}
              className="text-sm font-medium text-ink-soft"
            >
              Título do momento
            </label>
            <input
              ref={titleInputRef}
              id={titleId}
              name="title"
              type="text"
              required
              disabled={disabled || isAdding}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ex.: O primeiro encontro"
              className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor={dateId}
              className="text-sm font-medium text-ink-soft"
            >
              Data (opcional)
            </label>
            <input
              id={dateId}
              name="date"
              type="date"
              disabled={disabled || isAdding}
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={textId}
            className="text-sm font-medium text-ink-soft"
          >
            Conte esse momento
          </label>
          <textarea
            id={textId}
            name="text"
            rows={3}
            disabled={disabled || isAdding}
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Descreva uma cena curta, um detalhe ou como vocês se sentiram..."
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={transitionId}
            className="text-sm font-medium text-ink-soft"
          >
            Frase de transição (opcional)
          </label>
          <input
            id={transitionId}
            name="transition"
            type="text"
            disabled={disabled || isAdding}
            value={newTransition}
            onChange={(e) => setNewTransition(e.target.value)}
            placeholder="Ex.: E mal sabíamos o que ainda estava por vir..."
            className="rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20"
          />
        </div>

        <MomentPhotoField
          storyId={storyId}
          photoUrl={newPhoto?.url}
          momentTitle={newTitle.trim() || "novo momento"}
          disabled={disabled || isAdding}
          onUploaded={(photo) => {
            const prevMediaId = newPhoto?.mediaId;
            startTransition(() => {
              setNewPhoto(photo);
              setPhotoAiSuggestions([]);
              setPhotoAiError(null);
            });
            if (prevMediaId && prevMediaId !== photo.mediaId) {
              void deleteMediaAction(storyId, prevMediaId);
            }
          }}
          onRemove={
            newPhoto
              ? () => {
                  const mediaId = newPhoto.mediaId;
                  startTransition(() => {
                    setNewPhoto(null);
                    setPhotoAiSuggestions([]);
                    setPhotoAiError(null);
                  });
                  void deleteMediaAction(storyId, mediaId);
                }
              : undefined
          }
        />

        {newPhoto && !disabled ? (
          <div className="flex flex-col gap-2.5 rounded-xl border border-brand/25 bg-brand/5 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink">
                Quer que a IA escreva este momento olhando a foto?
              </p>
              <button
                type="button"
                disabled={photoAiLoading || isAdding}
                onClick={() => {
                  setPhotoAiLoading(true);
                  setPhotoAiError(null);
                  void generateMomentFromPhotoAction({
                    storyId,
                    mediaId: newPhoto.mediaId,
                    toneId: tones[0]?.id,
                    hint: [newTitle.trim(), newText.trim()]
                      .filter(Boolean)
                      .join(" — "),
                  }).then((res) => {
                    startTransition(() => {
                      setPhotoAiLoading(false);
                      if (res.status === "success") {
                        setPhotoAiSuggestions(res.suggestions);
                      } else {
                        setPhotoAiError(res.message);
                      }
                    });
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {photoAiLoading
                  ? "Analisando foto..."
                  : "Criar texto a partir da foto (IA)"}
              </button>
            </div>

            {photoAiError ? (
              <p role="alert" className="text-xs font-medium text-red-700">
                {photoAiError}
              </p>
            ) : null}

            {photoAiSuggestions.length > 0 ? (
              <div className="grid grid-cols-1 gap-2">
                {photoAiSuggestions.map((sug, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col gap-1.5 rounded-lg border border-line bg-white p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-ink">
                        {sug.title}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(() => {
                            setNewTitle(sug.title);
                            setNewText(sug.text);
                            setPhotoAiSuggestions([]);
                          });
                        }}
                        className="shrink-0 rounded-md border border-brand/30 bg-brand/5 px-2.5 py-1 text-xs font-semibold text-brand transition hover:bg-brand/15"
                      >
                        Usar esta
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-ink-soft">
                      {sug.text}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="rounded-lg border border-line bg-white p-3">
          {sealedLocked && upgradeToInesquecivelCents !== null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-amber-950">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                Carta lacrada disponível no Inesquecível (+
                {formatReaisCompact(upgradeToInesquecivelCents)}).
              </span>
              {onRequestUpgrade ? (
                <button
                  type="button"
                  onClick={() => onRequestUpgrade("inesquecivel")}
                  className="rounded-md bg-amber-900 px-2.5 py-1 font-semibold text-white hover:bg-amber-800"
                >
                  Fazer upgrade
                </button>
              ) : null}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label
                htmlFor={newSealedId}
                className="inline-flex items-center gap-2 text-sm font-medium text-ink"
              >
                <input
                  id={newSealedId}
                  name="isSealed"
                  type="checkbox"
                  disabled={disabled || isAdding}
                  checked={newIsSealed}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    startTransition(() => {
                      setNewIsSealed(checked);
                      if (checked && !newUnlockAt) {
                        setNewUnlockAt(
                          toDateTimeLocalValue(defaultSealedUnlockIso())
                        );
                      }
                    });
                  }}
                  className="h-4 w-4 rounded border-line text-ink"
                />
                <Lock className="h-3.5 w-3.5 text-ink-soft" aria-hidden="true" />
                Carta lacrada (abrir em data futura)
              </label>
              {newIsSealed ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={newUnlockAtId}
                    className="text-sm font-medium text-ink-soft"
                  >
                    Data e hora de abertura da carta
                  </label>
                  <input
                    id={newUnlockAtId}
                    name="unlockAt"
                    type="datetime-local"
                    required
                    disabled={disabled || isAdding}
                    value={newUnlockAt}
                    onChange={(e) => setNewUnlockAt(e.target.value)}
                    className="rounded-lg border border-line bg-white px-3 py-1.5 text-sm text-ink focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/20 disabled:bg-cream"
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        {addState.status === "error" ? (
          <p role="alert" className="text-sm font-medium text-red-700">
            {addState.message}
          </p>
        ) : null}

        <div className="flex justify-end">
          <Button variant="primary"
            type="submit"
            disabled={disabled || isAdding}

          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {isAdding ? "Adicionando..." : "Adicionar momento"}
          </Button>
        </div>
      </form>
      )}
    </div>
  );
}
