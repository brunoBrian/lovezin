"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowDownUp,
  BellRing,
  CheckCircle2,
  Percent,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { startTransition, useMemo, useState } from "react";
import {
  adminClearPinAction,
  adminDeleteStoryAction,
  adminGetShareableLinkAction,
  adminGrantManualPaidAction,
  adminResendStoryEmailAction,
  adminSendDiscountOfferAction,
  adminSendPaymentReminderAction,
} from "@/actions/admin";
import type { PlanId } from "@/lib/plans";

export interface AdminPaymentSummary {
  id: string;
  kind: "PURCHASE" | "UPGRADE";
  planId: string;
  amountCents: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "EXPIRED";
  createdAtIso: string;
}

export interface AdminStoryRow {
  id: string;
  shortCode: string;
  status: "DRAFT" | "AWAITING_PAYMENT" | "PAID";
  occasionId: string;
  themeId: string;
  backgroundAnimation: string | null;
  planId: string | null;
  recipientNames: string[];
  creatorName: string | null;
  creatorEmail: string | null;
  momentsCount: number;
  mediaCount: number;
  reactionsCount: number;
  createdAtIso: string;
  paidAtIso: string | null;
  firstOpenedAtIso: string | null;
  openAtIso: string | null;
  hasPin: boolean;
  discountPercent: number | null;
  discountExpiresAtIso: string | null;
  reminderSentAtIso: string | null;
  payments: AdminPaymentSummary[];
}

type StatusFilter = "ALL" | "PAID" | "AWAITING_PAYMENT" | "DRAFT";
type SortOrder = "newest" | "oldest";

type RowFeedback = {
  state: "loading" | "ok" | "error";
  message: string;
};

const DISCOUNT_PRESETS = [10, 15, 20, 30, 50] as const;

const STATUS_LABELS: Record<AdminStoryRow["status"], string> = {
  PAID: "Paga",
  AWAITING_PAYMENT: "Aguardando Pix",
  DRAFT: "Rascunho",
};

const STATUS_BADGE_CLASSES: Record<AdminStoryRow["status"], string> = {
  PAID: "bg-emerald-100 text-emerald-900 border-emerald-200",
  AWAITING_PAYMENT: "bg-amber-100 text-amber-900 border-amber-200",
  DRAFT: "bg-neutral-100 text-neutral-700 border-neutral-200",
};

function formatDateTimeBr(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function formatCents(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

export function AdminStoriesTable({ stories }: { stories: AdminStoryRow[] }) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [query, setQuery] = useState("");

  const [discountInputs, setDiscountInputs] = useState<Record<string, number>>(
    {}
  );
  const [rowFeedback, setRowFeedback] = useState<Record<string, RowFeedback>>(
    {}
  );
  const [localDiscounts, setLocalDiscounts] = useState<
    Record<string, { percent: number; expiresAtIso: string }>
  >({});
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());

  // Modals
  const [detailsStory, setDetailsStory] = useState<AdminStoryRow | null>(null);
  const [grantStory, setGrantStory] = useState<AdminStoryRow | null>(null);
  const [grantPlanId, setGrantPlanId] = useState<PlanId>("completo");
  const [deleteStory, setDeleteStory] = useState<AdminStoryRow | null>(null);
  const [modalBusy, setModalBusy] = useState(false);

  const visibleBase = useMemo(
    () => stories.filter((s) => !deletedIds.has(s.id)),
    [stories, deletedIds]
  );

  const filteredStories = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = visibleBase.filter((story) => {
      if (statusFilter !== "ALL" && story.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        story.shortCode,
        story.occasionId,
        story.themeId,
        story.planId ?? "",
        story.creatorName ?? "",
        story.creatorEmail ?? "",
        ...story.recipientNames,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      const timeA = new Date(a.createdAtIso).getTime();
      const timeB = new Date(b.createdAtIso).getTime();
      return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
    });
  }, [visibleBase, statusFilter, sortOrder, query]);

  function setFeedback(storyId: string, fb: RowFeedback) {
    startTransition(() => {
      setRowFeedback((prev) => ({ ...prev, [storyId]: fb }));
    });
  }

  async function handleSendDiscountOffer(storyId: string) {
    const percent = discountInputs[storyId] ?? 20;
    setFeedback(storyId, { state: "loading", message: "Enviando oferta..." });
    const result = await adminSendDiscountOfferAction(storyId, percent, 48);
    setFeedback(storyId, {
      state: result.ok ? "ok" : "error",
      message: result.message,
    });
    if (result.ok && result.discountPercent && result.discountExpiresAtIso) {
      startTransition(() => {
        setLocalDiscounts((prev) => ({
          ...prev,
          [storyId]: {
            percent: result.discountPercent!,
            expiresAtIso: result.discountExpiresAtIso!,
          },
        }));
      });
    }
  }

  async function handleSendPaymentReminder(storyId: string) {
    setFeedback(storyId, { state: "loading", message: "Enviando lembrete..." });
    const result = await adminSendPaymentReminderAction(storyId);
    setFeedback(storyId, {
      state: result.ok ? "ok" : "error",
      message: result.message,
    });
  }

  async function handleRowActionSelect(story: AdminStoryRow, action: string) {
    if (!action) return;

    switch (action) {
      case "view": {
        const url =
          story.status === "PAID"
            ? `/h/${story.shortCode}`
            : `/admin/open/${story.id}`;
        window.open(url, "_blank", "noopener,noreferrer");
        break;
      }
      case "qr": {
        window.open(`/q/${story.shortCode}`, "_blank", "noopener,noreferrer");
        break;
      }
      case "copy-link": {
        setFeedback(story.id, { state: "loading", message: "Gerando link..." });
        const result = await adminGetShareableLinkAction(story.id);
        if (result.ok && result.url) {
          try {
            await navigator.clipboard.writeText(result.url);
            setFeedback(story.id, { state: "ok", message: result.message });
          } catch {
            setFeedback(story.id, {
              state: "ok",
              message: `Link: ${result.url}`,
            });
          }
        } else {
          setFeedback(story.id, { state: "error", message: result.message });
        }
        break;
      }
      case "resend-story": {
        setFeedback(story.id, {
          state: "loading",
          message: "Reenviando e-mail...",
        });
        const result = await adminResendStoryEmailAction(story.id);
        setFeedback(story.id, {
          state: result.ok ? "ok" : "error",
          message: result.message,
        });
        break;
      }
      case "clear-pin": {
        setFeedback(story.id, {
          state: "loading",
          message: "Removendo PIN...",
        });
        const result = await adminClearPinAction(story.id);
        setFeedback(story.id, {
          state: result.ok ? "ok" : "error",
          message: result.message,
        });
        if (result.ok) {
          startTransition(() => router.refresh());
        }
        break;
      }
      case "details": {
        startTransition(() => setDetailsStory(story));
        break;
      }
      case "grant-paid": {
        startTransition(() => {
          setGrantPlanId(
            story.planId === "essencial" ||
              story.planId === "completo" ||
              story.planId === "inesquecivel"
              ? story.planId
              : "completo"
          );
          setGrantStory(story);
        });
        break;
      }
      case "delete": {
        startTransition(() => setDeleteStory(story));
        break;
      }
    }
  }

  async function confirmGrantManualPaid() {
    if (!grantStory) return;
    setModalBusy(true);
    const targetId = grantStory.id;
    const result = await adminGrantManualPaidAction(targetId, grantPlanId);
    setModalBusy(false);
    startTransition(() => setGrantStory(null));
    setFeedback(targetId, {
      state: result.ok ? "ok" : "error",
      message: result.message,
    });
    if (result.ok) {
      startTransition(() => router.refresh());
    }
  }

  async function confirmDeleteStory() {
    if (!deleteStory) return;
    setModalBusy(true);
    const targetId = deleteStory.id;
    const result = await adminDeleteStoryAction(targetId);
    setModalBusy(false);
    startTransition(() => setDeleteStory(null));
    if (result.ok) {
      startTransition(() => {
        setDeletedIds((prev) => new Set(prev).add(targetId));
        router.refresh();
      });
    } else {
      setFeedback(targetId, { state: "error", message: result.message });
    }
  }

  return (
    <section
      aria-label="Lista de histórias"
      className="flex flex-col gap-4 rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Status filter pills */}
        <div
          role="group"
          aria-label="Filtrar histórias por status"
          className="inline-flex flex-wrap gap-1.5"
        >
          {(
            [
              { id: "ALL", label: "Todas" },
              { id: "PAID", label: "Pagas" },
              { id: "AWAITING_PAYMENT", label: "Aguardando Pix" },
              { id: "DRAFT", label: "Rascunhos" },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => startTransition(() => setStatusFilter(tab.id))}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#8B2635] text-white"
                    : "border border-[#E5D9C8] bg-[#FAF6F0] text-[#5C4D42] hover:text-[#231B15]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sort + Search */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              startTransition(() =>
                setSortOrder((prev) =>
                  prev === "newest" ? "oldest" : "newest"
                )
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5D9C8] bg-[#FAF6F0] px-3 py-2 text-xs font-medium text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15]"
          >
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
            {sortOrder === "newest" ? "Mais recentes" : "Mais antigas"}
          </button>

          <div className="relative w-full sm:w-56">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C4D42]"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Buscar histórias por código, nome ou e-mail"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar código, nome, e-mail..."
              className="w-full rounded-xl border border-[#E5D9C8] bg-[#FAF6F0]/60 py-2 pl-9 pr-3 text-xs text-[#231B15] outline-none transition focus:border-[#8B2635] focus:bg-white"
            />
          </div>
        </div>
      </div>

      <p className="text-xs text-[#5C4D42]">
        Exibindo <strong>{filteredStories.length}</strong> de{" "}
        <strong>{visibleBase.length}</strong> histórias (ordenadas por data de
        criação).
      </p>

      {filteredStories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E5D9C8] p-8 text-center text-sm text-[#5C4D42]">
          Nenhuma história encontrada com os filtros atuais.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5D9C8] text-[11px] font-semibold uppercase tracking-wider text-[#5C4D42]">
                <th className="py-2.5 pr-4">Código</th>
                <th className="py-2.5 pr-4">Status / Plano</th>
                <th className="py-2.5 pr-4">Para quem / Criador</th>
                <th className="py-2.5 pr-4">E-mail & Recuperação</th>
                <th className="py-2.5 pr-4">Ocasião / Tema</th>
                <th className="py-2.5 pr-4">Datas</th>
                <th className="py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8DC]">
              {filteredStories.map((story) => {
                const fb = rowFeedback[story.id];
                const isBusy = fb?.state === "loading";
                const selectedPct =
                  discountInputs[story.id] ?? story.discountPercent ?? 20;
                const activeDiscountPct =
                  localDiscounts[story.id]?.percent ?? story.discountPercent;
                const activeDiscountExp =
                  localDiscounts[story.id]?.expiresAtIso ??
                  story.discountExpiresAtIso;

                return (
                  <tr key={story.id} className="hover:bg-[#FAF6F0]/50">
                    <td className="py-3 pr-4 font-mono font-semibold text-[#231B15]">
                      {story.shortCode}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_BADGE_CLASSES[story.status]}`}
                        >
                          {STATUS_LABELS[story.status]}
                        </span>
                        {story.planId ? (
                          <span className="text-[11px] capitalize text-[#5C4D42]">
                            {story.planId}
                          </span>
                        ) : null}
                        {story.status !== "PAID" && activeDiscountPct ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                            <Percent className="h-2.5 w-2.5" aria-hidden="true" />
                            {activeDiscountPct}% OFF
                            {activeDiscountExp
                              ? ` até ${formatDateTimeBr(activeDiscountExp)}`
                              : ""}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-medium text-[#231B15]">
                        {story.recipientNames.length > 0
                          ? story.recipientNames.join(" & ")
                          : "Sem destinatário"}
                      </p>
                      <p className="text-[11px] text-[#5C4D42]">
                        {story.creatorName || "Anônimo"} · {story.momentsCount}{" "}
                        mom. · {story.mediaCount} mídia
                      </p>
                    </td>
                    <td className="py-3 pr-4">
                      {story.creatorEmail ? (
                        <div className="flex flex-col items-start gap-2">
                          <span className="font-medium text-[#231B15]">
                            {story.creatorEmail}
                          </span>

                          {/* Explicit primary recovery actions for unpaid drafts */}
                          {story.status !== "PAID" ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <div className="inline-flex items-center gap-1">
                                <select
                                  aria-label={`Percentual de desconto para ${story.shortCode}`}
                                  value={selectedPct}
                                  disabled={isBusy}
                                  onChange={(e) =>
                                    setDiscountInputs((prev) => ({
                                      ...prev,
                                      [story.id]: Number(e.target.value),
                                    }))
                                  }
                                  className="rounded-lg border border-[#E5D9C8] bg-white px-2 py-1 text-[11px] font-semibold text-[#231B15]"
                                >
                                  {DISCOUNT_PRESETS.map((pct) => (
                                    <option key={pct} value={pct}>
                                      {pct}%
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleSendDiscountOffer(story.id)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Percent
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                  Enviar oferta
                                </button>
                              </div>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleSendPaymentReminder(story.id)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <BellRing
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Lembrete de pagamento
                              </button>
                            </div>
                          ) : null}

                          {fb ? (
                            <span
                              role={fb.state === "error" ? "alert" : "status"}
                              className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                                fb.state === "error"
                                  ? "text-red-700"
                                  : fb.state === "ok"
                                    ? "text-emerald-700"
                                    : "text-[#5C4D42]"
                              }`}
                            >
                              {fb.state === "ok" ? (
                                <CheckCircle2
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : null}
                              {fb.message}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[11px] text-neutral-400">
                            Sem e-mail cadastrado
                          </span>
                          {fb ? (
                            <span
                              role={fb.state === "error" ? "alert" : "status"}
                              className={`text-[11px] font-medium ${
                                fb.state === "error"
                                  ? "text-red-700"
                                  : "text-emerald-700"
                              }`}
                            >
                              {fb.message}
                            </span>
                          ) : null}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="capitalize font-medium text-[#231B15]">
                        {story.occasionId}
                      </p>
                      <p className="text-[11px] text-[#5C4D42]">
                        {story.themeId}
                        {story.backgroundAnimation
                          ? ` · ${story.backgroundAnimation}`
                          : ""}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-[11px] text-[#5C4D42]">
                      <p className="font-medium text-[#231B15]">
                        Criada: {formatDateTimeBr(story.createdAtIso)}
                      </p>
                      {story.paidAtIso ? (
                        <p className="text-emerald-800">
                          Paga: {formatDateTimeBr(story.paidAtIso)}
                        </p>
                      ) : null}
                      {story.firstOpenedAtIso ? (
                        <p>Aberta: {formatDateTimeBr(story.firstOpenedAtIso)}</p>
                      ) : null}
                      {story.reminderSentAtIso ? (
                        <p className="text-amber-800">
                          Lembrete: {formatDateTimeBr(story.reminderSentAtIso)}
                        </p>
                      ) : null}
                    </td>
                    <td className="py-3 text-right">
                      <select
                        aria-label={`Ações para história ${story.shortCode}`}
                        value=""
                        disabled={isBusy}
                        onChange={(e) => {
                          const action = e.target.value;
                          e.target.value = "";
                          void handleRowActionSelect(story, action);
                        }}
                        className="rounded-lg border border-[#E5D9C8] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-semibold text-[#231B15] outline-none transition hover:border-[#8B2635]/40 focus:border-[#8B2635] disabled:opacity-50"
                      >
                        <option value="" disabled>
                          Ações...
                        </option>
                        <option value="view">
                          {story.status === "PAID"
                            ? "Ver história"
                            : "Ver rascunho"}
                        </option>
                        {story.status === "PAID" ? (
                          <option value="qr">Ver QR Code</option>
                        ) : null}
                        <option value="copy-link">
                          {story.status === "PAID"
                            ? "Copiar link público"
                            : "Copiar link de retomada"}
                        </option>
                        {story.creatorEmail ? (
                          <option value="resend-story">
                            {story.status === "PAID"
                              ? "Reenviar história (e-mail)"
                              : "Reenviar link de retomada"}
                          </option>
                        ) : null}
                        <option value="details">
                          Ver detalhes e pagamentos
                        </option>
                        {story.hasPin ? (
                          <option value="clear-pin">Remover PIN</option>
                        ) : null}
                        {story.status !== "PAID" ? (
                          <option value="grant-paid">
                            Liberar manualmente (cortesia)
                          </option>
                        ) : null}
                        <option value="delete">Excluir história</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Details & Payments Modal */}
      <Dialog.Root
        open={Boolean(detailsStory)}
        onOpenChange={(open) => {
          if (!open) startTransition(() => setDetailsStory(null));
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-2xl focus:outline-none">
            {detailsStory ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Dialog.Title className="text-lg font-bold text-[#231B15]">
                      Detalhes — {detailsStory.shortCode}
                    </Dialog.Title>
                    <Dialog.Description className="text-xs text-[#5C4D42]">
                      {detailsStory.recipientNames.join(" & ") ||
                        "Sem destinatário"}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Fechar detalhes"
                      className="rounded-lg p-1.5 text-[#5C4D42] hover:bg-[#FAF6F0]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>

                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#E5D9C8] bg-[#FAF6F0]/60 p-4 text-xs">
                  <div>
                    <dt className="text-[#5C4D42]">Status</dt>
                    <dd className="font-semibold text-[#231B15]">
                      {STATUS_LABELS[detailsStory.status]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C4D42]">Plano</dt>
                    <dd className="capitalize font-semibold text-[#231B15]">
                      {detailsStory.planId ?? "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C4D42]">Proteção por PIN</dt>
                    <dd className="font-semibold text-[#231B15]">
                      {detailsStory.hasPin ? "Ativo" : "Não"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C4D42]">Abertura agendada</dt>
                    <dd className="font-semibold text-[#231B15]">
                      {formatDateTimeBr(detailsStory.openAtIso)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C4D42]">Reações recebidas</dt>
                    <dd className="font-semibold text-[#231B15]">
                      {detailsStory.reactionsCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C4D42]">E-mail</dt>
                    <dd className="truncate font-semibold text-[#231B15]">
                      {detailsStory.creatorEmail ?? "—"}
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-col gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#5C4D42]">
                    Histórico de pagamentos ({detailsStory.payments.length})
                  </h4>
                  {detailsStory.payments.length === 0 ? (
                    <p className="text-xs text-[#5C4D42]">
                      Nenhuma tentativa de pagamento registrada.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#F0E8DC] rounded-xl border border-[#E5D9C8]">
                      {detailsStory.payments.map((p) => (
                        <li
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold capitalize text-[#231B15]">
                              {p.planId}
                            </span>{" "}
                            <span className="text-[#5C4D42]">
                              ({p.kind === "UPGRADE" ? "Upgrade" : "Compra"})
                            </span>
                            <p className="text-[11px] text-[#5C4D42]">
                              {formatDateTimeBr(p.createdAtIso)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold text-[#231B15]">
                              {formatCents(p.amountCents)}
                            </p>
                            <span className="text-[10px] font-semibold uppercase text-[#5C4D42]">
                              {p.status}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Manual Paid Grant Modal */}
      <Dialog.Root
        open={Boolean(grantStory)}
        onOpenChange={(open) => {
          if (!open && !modalBusy) startTransition(() => setGrantStory(null));
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#E5D9C8] bg-white p-6 shadow-2xl focus:outline-none">
            {grantStory ? (
              <div className="flex flex-col gap-4">
                <Dialog.Title className="text-lg font-bold text-[#231B15]">
                  Liberar história manualmente
                </Dialog.Title>
                <Dialog.Description className="text-xs text-[#5C4D42]">
                  Marcar <strong>{grantStory.shortCode}</strong> como paga
                  (cortesia ou pagamento fora do Pix). Escolha o plano:
                </Dialog.Description>

                <select
                  aria-label="Plano para liberação manual"
                  value={grantPlanId}
                  disabled={modalBusy}
                  onChange={(e) => setGrantPlanId(e.target.value as PlanId)}
                  className="rounded-xl border border-[#E5D9C8] bg-[#FAF6F0] px-3 py-2 text-sm font-medium text-[#231B15]"
                >
                  <option value="essencial">Essencial (R$ 19,90)</option>
                  <option value="completo">Completo (R$ 34,90)</option>
                  <option value="inesquecivel">Inesquecível (R$ 59,90)</option>
                </select>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={modalBusy}
                    onClick={() => startTransition(() => setGrantStory(null))}
                    className="rounded-lg border border-[#E5D9C8] bg-white px-4 py-2 text-xs font-semibold text-[#5C4D42]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={modalBusy}
                    onClick={confirmGrantManualPaid}
                    className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {modalBusy ? "Liberando..." : "Confirmar liberação"}
                  </button>
                </div>
              </div>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Delete Confirmation Modal */}
      <Dialog.Root
        open={Boolean(deleteStory)}
        onOpenChange={(open) => {
          if (!open && !modalBusy) startTransition(() => setDeleteStory(null));
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-neutral-950/50 backdrop-blur-xs" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-red-200 bg-white p-6 shadow-2xl focus:outline-none">
            {deleteStory ? (
              <div className="flex flex-col gap-4">
                <div className="flex items-center gap-2 text-red-700">
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                  <Dialog.Title className="text-lg font-bold text-red-900">
                    Excluir história {deleteStory.shortCode}?
                  </Dialog.Title>
                </div>
                <Dialog.Description className="text-xs leading-relaxed text-[#5C4D42]">
                  Esta ação apaga permanentemente a história, momentos, fotos,
                  áudios/vídeos no Storage e registros de pagamento. Não pode
                  ser desfeita.
                </Dialog.Description>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    disabled={modalBusy}
                    onClick={() => startTransition(() => setDeleteStory(null))}
                    className="rounded-lg border border-[#E5D9C8] bg-white px-4 py-2 text-xs font-semibold text-[#5C4D42]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={modalBusy}
                    onClick={confirmDeleteStory}
                    className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                  >
                    {modalBusy ? "Excluindo..." : "Sim, excluir"}
                  </button>
                </div>
              </div>
            ) : null}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
