"use client";

import { ExpandableImage } from "@/components/ui/expandable-image";
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  Lock,
  Mic,
  Plus,
  Trash2,
  Video,
} from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import {
  addMomentAction,
  deleteMomentAction,
  reorderMomentsAction,
  updateMomentAction,
} from "@/actions/moments";
import { deleteMediaAction } from "@/actions/story";
import {
  getUpgradePriceCents,
  PLANS,
  type PlanId,
} from "@/lib/plans";
import type { Tone } from "@/occasions";
import { AiRewritePanel } from "./ai-rewrite-panel";
import {
  MediaMomentUploader,
  type UploadedMomentMedia,
} from "./media-moment-uploader";
import { MomentSuggestions } from "./moment-suggestions";
import { PhotoUploader, type UploadedPhoto } from "./photo-uploader";
import { formatReaisCompact } from "./theme-picker";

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
          <div className="relative aspect-[4/3] w-40 overflow-hidden rounded-lg border border-neutral-200">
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
              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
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
}: MomentsEditorProps) {
  const titleId = useId();
  const dateId = useId();
  const textId = useId();
  const transitionId = useId();
  const newSealedId = useId();
  const newUnlockAtId = useId();

  const [newTitle, setNewTitle] = useState("");
  const [newDate, setNewDate] = useState("");
  const [newText, setNewText] = useState("");
  const [newTransition, setNewTransition] = useState("");
  const [newIsSealed, setNewIsSealed] = useState(false);
  const [newUnlockAt, setNewUnlockAt] = useState("");
  const [newPhoto, setNewPhoto] = useState<UploadedPhoto | null>(null);
  const [unlockAtDrafts, setUnlockAtDrafts] = useState<Record<string, string>>(
    {}
  );
  const [activeMediaTab, setActiveMediaTab] = useState<
    Record<string, "AUDIO" | "VIDEO" | null>
  >({});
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

  const audioVideoLocked =
    paidPlanId !== null &&
    !PLANS[paidPlanId].allowAudioOrVideoMoments;
  const upgradeAudioVideoCents =
    audioVideoLocked && paidPlanId && paidPlanId !== "inesquecivel"
      ? getUpgradePriceCents(paidPlanId, "inesquecivel")
      : null;

  const momentsAtLimit = maxMoments !== null && moments.length >= maxMoments;

  const sortedMoments = [...moments].sort((a, b) => a.position - b.position);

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
      : moment.mediaKind === "AUDIO" || moment.mediaKind === "VIDEO"
        ? moment.mediaKind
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

  function handleMomentMediaUploaded(
    momentId: string,
    uploaded: UploadedMomentMedia
  ) {
    const existing = sortedMoments.find((m) => m.id === momentId);
    const oldMediaId = existing?.mediaId ?? null;
    const nextKind: CreatorMoment["kind"] =
      existing?.kind === "SEALED" ? "SEALED" : uploaded.kind;

    startTransition(() => {
      setActionError(null);
      onMomentsChange(
        sortedMoments.map((m) =>
          m.id === momentId
            ? {
                ...m,
                kind: nextKind,
                mediaKind: uploaded.kind,
                mediaUrl: uploaded.url,
                mediaId: uploaded.mediaId,
                mediaDurationSec: uploaded.durationSec,
              }
            : m
        )
      );
      setActiveMediaTab((prev) => ({ ...prev, [momentId]: null }));
    });

    if (oldMediaId && oldMediaId !== uploaded.mediaId) {
      void deleteMediaAction(storyId, oldMediaId).then((res) => {
        if (!res.ok) {
          startTransition(() => setActionError(res.error));
        }
      });
    }

    if (existing && existing.kind !== "SEALED" && existing.kind !== nextKind) {
      void updateMomentAction(storyId, momentId, { kind: nextKind }).then(
        (res) => {
          if (!res.ok) {
            startTransition(() => setActionError(res.error));
          }
        }
      );
    }
  }

  function handleRemoveMomentMedia(moment: CreatorMoment) {
    if (disabled || !moment.mediaId) return;
    const mediaIdToDelete = moment.mediaId;
    const shouldResetKind =
      moment.kind === "AUDIO" || moment.kind === "VIDEO";
    const nextKind: CreatorMoment["kind"] = shouldResetKind
      ? "STANDARD"
      : moment.kind;

    startTransition(() => {
      setActionError(null);
      onMomentsChange(
        sortedMoments.map((m) =>
          m.id === moment.id
            ? {
                ...m,
                kind: nextKind,
                mediaKind: null,
                mediaUrl: null,
                mediaId: null,
                mediaDurationSec: null,
              }
            : m
        )
      );
    });

    void deleteMediaAction(storyId, mediaIdToDelete).then((res) => {
      if (!res.ok) {
        startTransition(() => setActionError(res.error));
      }
    });

    if (shouldResetKind) {
      void updateMomentAction(storyId, moment.id, { kind: "STANDARD" }).then(
        (res) => {
          if (!res.ok) {
            startTransition(() => setActionError(res.error));
          }
        }
      );
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {actionError ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
        >
          {actionError}
        </p>
      ) : null}

      {saveStatus === "saving" ? (
        <p role="status" className="text-xs font-medium text-neutral-500">
          Salvando alterações...
        </p>
      ) : saveStatus === "saved" ? (
        <p
          role="status"
          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700"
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
              className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-neutral-500">
                  <GripVertical
                    className="h-4 w-4 cursor-grab text-neutral-400"
                    aria-hidden="true"
                  />
                  <span>Momento {index + 1}</span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={disabled || index === 0}
                    aria-label={`Mover momento ${moment.title} para cima`}
                    onClick={() => handleMove(index, -1)}
                    className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">Mover para cima</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled || index === sortedMoments.length - 1}
                    aria-label={`Mover momento ${moment.title} para baixo`}
                    onClick={() => handleMove(index, 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="sr-only">Mover para baixo</span>
                  </button>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={`Remover momento ${moment.title}`}
                    onClick={() => handleRemove(moment.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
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
                    className="text-xs font-medium text-neutral-700"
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
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={`moment-date-${moment.id}`}
                    className="text-xs font-medium text-neutral-700"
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
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor={`moment-text-${moment.id}`}
                  className="text-xs font-medium text-neutral-700"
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
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100"
                />
              </div>

              {typeof moment.transition === "string" ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={`moment-transition-${moment.id}`}
                    className="text-xs font-medium text-neutral-700"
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
                    className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs italic text-neutral-700 focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100"
                  />
                </div>
              ) : null}

              <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                {sealedLocked && upgradeToInesquecivelCents !== null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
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
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800">
                      <input
                        type="checkbox"
                        disabled={disabled}
                        checked={moment.kind === "SEALED"}
                        onChange={(e) =>
                          handleToggleMomentSealed(moment, e.target.checked)
                        }
                        className="h-4 w-4 rounded border-neutral-300 text-neutral-900"
                      />
                      <Lock className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                      Carta lacrada (abrir em data futura)
                    </label>
                    {moment.kind === "SEALED" ? (
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`moment-unlock-${moment.id}`}
                          className="text-xs font-medium text-neutral-700"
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
                          className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100"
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

              {moment.mediaUrl && moment.mediaKind === "AUDIO" ? (
                <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                  <audio
                    controls
                    preload="metadata"
                    src={moment.mediaUrl}
                    aria-label={`Áudio do momento ${moment.title}`}
                    className="w-full"
                  />
                  {!disabled && moment.mediaId ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        aria-label={`Remover áudio do momento ${moment.title}`}
                        onClick={() => handleRemoveMomentMedia(moment)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remover áudio
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {moment.mediaUrl && moment.mediaKind === "VIDEO" ? (
                <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={moment.mediaUrl}
                    aria-label={`Vídeo do momento ${moment.title}`}
                    className="max-h-64 w-full rounded-md bg-black"
                  />
                  {!disabled && moment.mediaId ? (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        aria-label={`Remover vídeo do momento ${moment.title}`}
                        onClick={() => handleRemoveMomentMedia(moment)}
                        className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remover vídeo
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {!disabled ? (
                audioVideoLocked && upgradeAudioVideoCents !== null ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
                      <span className="inline-flex items-center gap-1.5">
                        <Lock
                          className="h-3.5 w-3.5 text-amber-700"
                          aria-hidden="true"
                        />
                        Áudio e vídeo curto disponíveis no Inesquecível (+
                        {formatReaisCompact(upgradeAudioVideoCents)}).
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
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(() =>
                            setActiveMediaTab((prev) => ({
                              ...prev,
                              [moment.id]:
                                prev[moment.id] === "AUDIO" ? null : "AUDIO",
                            }))
                          )
                        }
                        aria-pressed={activeMediaTab[moment.id] === "AUDIO"}
                        className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      >
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                        {moment.mediaKind === "AUDIO"
                          ? "Trocar áudio"
                          : "Adicionar áudio (até 2 min)"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          startTransition(() =>
                            setActiveMediaTab((prev) => ({
                              ...prev,
                              [moment.id]:
                                prev[moment.id] === "VIDEO" ? null : "VIDEO",
                            }))
                          )
                        }
                        aria-pressed={activeMediaTab[moment.id] === "VIDEO"}
                        className="inline-flex items-center gap-1.5 rounded-md border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100"
                      >
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                        {moment.mediaKind === "VIDEO"
                          ? "Trocar vídeo"
                          : "Adicionar vídeo curto (até 30 s)"}
                      </button>
                    </div>

                    {activeMediaTab[moment.id] ? (
                      <MediaMomentUploader
                        storyId={storyId}
                        momentId={moment.id}
                        kind={activeMediaTab[moment.id]!}
                        disabled={disabled}
                        onUploaded={(media) =>
                          handleMomentMediaUploaded(moment.id, media)
                        }
                      />
                    ) : null}
                  </div>
                )
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl border border-dashed border-neutral-300 p-5 text-center text-sm text-neutral-500">
          Nenhum momento adicionado ainda. Comece contando uma lembrança especial
          abaixo.
        </p>
      )}

      {momentsAtLimit ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-center">
          <p className="text-xs font-medium text-amber-700">
            Limite de {maxMoments} momentos atingido para o seu plano.
          </p>
        </div>
      ) : (
      <form
        action={addDispatch}
        className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4"
      >
        <h3 className="text-sm font-semibold text-neutral-900">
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
              className="text-xs font-medium text-neutral-700"
            >
              Título do momento
            </label>
            <input
              id={titleId}
              name="title"
              type="text"
              required
              disabled={disabled || isAdding}
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Ex.: O primeiro encontro"
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label
              htmlFor={dateId}
              className="text-xs font-medium text-neutral-700"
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
              className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={textId}
            className="text-xs font-medium text-neutral-700"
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
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor={transitionId}
            className="text-xs font-medium text-neutral-700"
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
            className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-900 focus:outline-none"
          />
        </div>

        <MomentPhotoField
          storyId={storyId}
          photoUrl={newPhoto?.url}
          momentTitle={newTitle.trim() || "novo momento"}
          disabled={disabled || isAdding}
          onUploaded={(photo) => {
            const prevMediaId = newPhoto?.mediaId;
            startTransition(() => setNewPhoto(photo));
            if (prevMediaId && prevMediaId !== photo.mediaId) {
              void deleteMediaAction(storyId, prevMediaId);
            }
          }}
          onRemove={
            newPhoto
              ? () => {
                  const mediaId = newPhoto.mediaId;
                  startTransition(() => setNewPhoto(null));
                  void deleteMediaAction(storyId, mediaId);
                }
              : undefined
          }
        />

        <div className="rounded-lg border border-neutral-200 bg-white p-3">
          {sealedLocked && upgradeToInesquecivelCents !== null ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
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
                className="inline-flex items-center gap-2 text-xs font-medium text-neutral-800"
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
                  className="h-4 w-4 rounded border-neutral-300 text-neutral-900"
                />
                <Lock className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                Carta lacrada (abrir em data futura)
              </label>
              {newIsSealed ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor={newUnlockAtId}
                    className="text-xs font-medium text-neutral-700"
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
                    className="rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none disabled:bg-neutral-100"
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>

        {addState.status === "error" ? (
          <p role="alert" className="text-xs font-medium text-red-700">
            {addState.message}
          </p>
        ) : null}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={disabled || isAdding}
            className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {isAdding ? "Adicionando..." : "Adicionar momento"}
          </button>
        </div>
      </form>
      )}
    </div>
  );
}
