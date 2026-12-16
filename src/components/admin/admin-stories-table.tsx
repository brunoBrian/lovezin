"use client";

import {
  ArrowDownUp,
  CheckCircle2,
  ExternalLink,
  Mail,
  Pencil,
  QrCode,
  Search,
} from "lucide-react";
import Link from "next/link";
import { startTransition, useMemo, useState } from "react";
import { adminResendStoryEmailAction } from "@/actions/admin";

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
}

type StatusFilter = "ALL" | "PAID" | "AWAITING_PAYMENT" | "DRAFT";
type SortOrder = "newest" | "oldest";

type ResendFeedback = {
  state: "sending" | "sent" | "error";
  message?: string;
};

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

export function AdminStoriesTable({ stories }: { stories: AdminStoryRow[] }) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortOrder, setSortOrder] = useState<SortOrder>("newest");
  const [query, setQuery] = useState("");
  const [resendStatus, setResendStatus] = useState<
    Record<string, ResendFeedback>
  >({});

  const filteredStories = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = stories.filter((story) => {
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
  }, [stories, statusFilter, sortOrder, query]);

  async function handleResendEmail(storyId: string) {
    startTransition(() => {
      setResendStatus((prev) => ({
        ...prev,
        [storyId]: { state: "sending" },
      }));
    });

    const result = await adminResendStoryEmailAction(storyId);

    startTransition(() => {
      setResendStatus((prev) => ({
        ...prev,
        [storyId]: result.ok
          ? { state: "sent", message: result.message }
          : { state: "error", message: result.message },
      }));
    });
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
                setSortOrder((prev) => (prev === "newest" ? "oldest" : "newest"))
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
        <strong>{stories.length}</strong> histórias (ordenadas por data de
        criação).
      </p>

      {filteredStories.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#E5D9C8] p-8 text-center text-sm text-[#5C4D42]">
          Nenhuma história encontrada com os filtros atuais.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5D9C8] text-[11px] font-semibold uppercase tracking-wider text-[#5C4D42]">
                <th className="py-2.5 pr-4">Código</th>
                <th className="py-2.5 pr-4">Status / Plano</th>
                <th className="py-2.5 pr-4">Para quem / Criador</th>
                <th className="py-2.5 pr-4">E-mail cadastrado</th>
                <th className="py-2.5 pr-4">Ocasião / Tema</th>
                <th className="py-2.5 pr-4">Datas</th>
                <th className="py-2.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0E8DC]">
              {filteredStories.map((story) => {
                const feedback = resendStatus[story.id];
                const isSending = feedback?.state === "sending";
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
                        <div className="flex flex-col items-start gap-1.5">
                          <span className="font-medium text-[#231B15]">
                            {story.creatorEmail}
                          </span>
                          <button
                            type="button"
                            disabled={isSending}
                            onClick={() => handleResendEmail(story.id)}
                            aria-label={`Reenviar e-mail para ${story.creatorEmail}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C8] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-semibold text-[#8B2635] transition hover:border-[#8B2635]/40 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Mail className="h-3 w-3" aria-hidden="true" />
                            {isSending ? "Enviando..." : "Reenviar e-mail"}
                          </button>
                          {feedback?.state === "sent" ? (
                            <span
                              role="status"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700"
                            >
                              <CheckCircle2
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              Reenviado!
                            </span>
                          ) : feedback?.state === "error" ? (
                            <span
                              role="alert"
                              className="text-[11px] font-medium text-red-700"
                            >
                              {feedback.message}
                            </span>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-[11px] text-neutral-400">
                          Sem e-mail cadastrado
                        </span>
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
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {story.status === "PAID" ? (
                          <>
                            <Link
                              href={`/h/${story.shortCode}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Abrir história ${story.shortCode}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#8B2635] transition hover:border-[#8B2635]/40"
                            >
                              Ver
                              <ExternalLink
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            </Link>
                            <Link
                              href={`/q/${story.shortCode}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Baixar QR Code ${story.shortCode}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C8] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-medium text-[#5C4D42] transition hover:text-[#231B15]"
                            >
                              <QrCode className="h-3 w-3" aria-hidden="true" />
                              QR
                            </Link>
                          </>
                        ) : null}
                        <a
                          href={`/admin/open/${story.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={
                            story.status === "PAID"
                              ? `Editar história ${story.shortCode}`
                              : `Abrir rascunho ${story.shortCode}`
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#231B15] transition hover:border-[#8B2635]/40 hover:text-[#8B2635]"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          {story.status === "PAID"
                            ? "Editar"
                            : "Abrir rascunho"}
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
