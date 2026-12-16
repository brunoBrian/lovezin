"use client";

import {
  BarChart3,
  BellRing,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  ListChecks,
  Percent,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { startTransition, useMemo, useState } from "react";
import {
  adminGenerateRecoveryMessagesAction,
  adminGetShareableLinkAction,
  adminSendDiscountOfferAction,
  adminSendPaymentReminderAction,
} from "@/actions/admin";
import { AdminStoriesTable, type AdminStoryRow } from "./admin-stories-table";

export interface AdminApprovedPayment {
  id: string;
  storyId: string;
  occasionId: string;
  planId: string;
  amountCents: number;
  createdAtIso: string;
}

export interface AdminDashboardProps {
  stories: AdminStoryRow[];
  approvedPayments: AdminApprovedPayment[];
  aiUsageCount: number;
  marketingLeadsCount: number;
  renderedAtMs: number;
}

type DashboardTab = "overview" | "recovery" | "stories";
type PeriodKey = "today" | "7d" | "30d" | "all";

const PERIOD_LABELS: Record<PeriodKey, string> = {
  today: "Hoje",
  "7d": "7 dias",
  "30d": "30 dias",
  all: "Tudo",
};

const DISCOUNT_PRESETS = [10, 15, 20, 30, 50] as const;

function formatReais(cents: number): string {
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
}

function formatDateTimeBr(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function getPeriodCutoffMs(period: PeriodKey, nowMs: number): number | null {
  if (period === "all") return null;
  if (period === "today") {
    const d = new Date(nowMs);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }
  const days = period === "7d" ? 7 : 30;
  return nowMs - days * 24 * 60 * 60 * 1000;
}

export function AdminDashboard({
  stories,
  approvedPayments,
  aiUsageCount,
  marketingLeadsCount,
  renderedAtMs,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [period, setPeriod] = useState<PeriodKey>("30d");
  const [recoveryOnlyPending, setRecoveryOnlyPending] = useState(true);
  const [discountInputs, setDiscountInputs] = useState<Record<string, number>>(
    {}
  );
  const [recoveryFb, setRecoveryFb] = useState<
    Record<string, { state: "loading" | "ok" | "error"; message: string }>
  >({});
  const [aiRecoveryDrafts, setAiRecoveryDrafts] = useState<
    Record<
      string,
      {
        whatsappMessage: string;
        emailSubject: string;
        emailBody: string;
        recipientEmail: string | null;
      }
    >
  >({});

  const metrics = useMemo(() => {
    const cutoff = getPeriodCutoffMs(period, renderedAtMs);

    const periodStories =
      cutoff === null
        ? stories
        : stories.filter((s) => new Date(s.createdAtIso).getTime() >= cutoff);

    const periodPayments =
      cutoff === null
        ? approvedPayments
        : approvedPayments.filter(
            (p) => new Date(p.createdAtIso).getTime() >= cutoff
          );

    const totalRevenueCents = periodPayments.reduce(
      (sum, p) => sum + p.amountCents,
      0
    );
    const avgTicketCents =
      periodPayments.length > 0
        ? Math.round(totalRevenueCents / periodPayments.length)
        : 0;

    const totalStories = periodStories.length;
    const withEmailCount = periodStories.filter((s) =>
      Boolean(s.creatorEmail)
    ).length;
    const generatedPixCount = periodStories.filter(
      (s) => s.status === "PAID" || s.status === "AWAITING_PAYMENT" || s.payments.length > 0
    ).length;
    const paidCount = periodStories.filter((s) => s.status === "PAID").length;
    const openedPaidCount = periodStories.filter(
      (s) => s.status === "PAID" && Boolean(s.firstOpenedAtIso)
    ).length;
    const totalReactions = periodStories.reduce(
      (sum, s) => sum + s.reactionsCount,
      0
    );

    const overallConversion =
      totalStories > 0 ? Math.round((paidCount / totalStories) * 100) : 0;
    const pixConversion =
      generatedPixCount > 0
        ? Math.round((paidCount / generatedPixCount) * 100)
        : 0;
    const openRate =
      paidCount > 0 ? Math.round((openedPaidCount / paidCount) * 100) : 0;

    // Breakdown by occasion (from approved payments)
    const byOccasionMap = new Map<
      string,
      { occasionId: string; count: number; revenueCents: number }
    >();
    for (const p of periodPayments) {
      const existing = byOccasionMap.get(p.occasionId) ?? {
        occasionId: p.occasionId,
        count: 0,
        revenueCents: 0,
      };
      existing.count += 1;
      existing.revenueCents += p.amountCents;
      byOccasionMap.set(p.occasionId, existing);
    }
    const byOccasion = [...byOccasionMap.values()].sort(
      (a, b) => b.revenueCents - a.revenueCents
    );

    // Breakdown by plan (from approved payments)
    const byPlanMap = new Map<
      string,
      { planId: string; count: number; revenueCents: number }
    >();
    for (const p of periodPayments) {
      const existing = byPlanMap.get(p.planId) ?? {
        planId: p.planId,
        count: 0,
        revenueCents: 0,
      };
      existing.count += 1;
      existing.revenueCents += p.amountCents;
      byPlanMap.set(p.planId, existing);
    }
    const byPlan = [...byPlanMap.values()].sort(
      (a, b) => b.revenueCents - a.revenueCents
    );

    return {
      totalRevenueCents,
      approvedCount: periodPayments.length,
      avgTicketCents,
      totalStories,
      withEmailCount,
      generatedPixCount,
      paidCount,
      overallConversion,
      pixConversion,
      openRate,
      totalReactions,
      byOccasion,
      byPlan,
    };
  }, [stories, approvedPayments, period, renderedAtMs]);

  // Hot recovery queue: unpaid stories with an email registered
  const recoveryCandidates = useMemo(() => {
    const allUnpaidWithEmail = stories.filter(
      (s) => s.status !== "PAID" && Boolean(s.creatorEmail)
    );
    const list = recoveryOnlyPending
      ? allUnpaidWithEmail.filter((s) => !s.reminderSentAtIso)
      : allUnpaidWithEmail;

    // Prioritize AWAITING_PAYMENT (generated Pix!) over DRAFT, then newest first
    return [...list].sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "AWAITING_PAYMENT" ? -1 : 1;
      }
      return (
        new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime()
      );
    });
  }, [stories, recoveryOnlyPending]);

  const pendingRecoveryCount = useMemo(
    () =>
      stories.filter(
        (s) =>
          s.status !== "PAID" &&
          Boolean(s.creatorEmail) &&
          !s.reminderSentAtIso
      ).length,
    [stories]
  );

  function setLeadFeedback(
    storyId: string,
    fb: { state: "loading" | "ok" | "error"; message: string }
  ) {
    startTransition(() => {
      setRecoveryFb((prev) => ({ ...prev, [storyId]: fb }));
    });
  }

  async function handleQuickOffer(story: AdminStoryRow) {
    const pct = discountInputs[story.id] ?? 20;
    setLeadFeedback(story.id, {
      state: "loading",
      message: "Enviando oferta...",
    });
    const res = await adminSendDiscountOfferAction(story.id, pct, 48);
    setLeadFeedback(story.id, {
      state: res.ok ? "ok" : "error",
      message: res.message,
    });
  }

  async function handleQuickReminder(story: AdminStoryRow) {
    setLeadFeedback(story.id, {
      state: "loading",
      message: "Enviando lembrete...",
    });
    const res = await adminSendPaymentReminderAction(story.id);
    setLeadFeedback(story.id, {
      state: res.ok ? "ok" : "error",
      message: res.message,
    });
  }

  async function handleCopyWhatsappMessage(story: AdminStoryRow) {
    setLeadFeedback(story.id, {
      state: "loading",
      message: "Gerando mensagem...",
    });
    const linkRes = await adminGetShareableLinkAction(story.id);
    if (!linkRes.ok || !linkRes.url) {
      setLeadFeedback(story.id, {
        state: "error",
        message: linkRes.message,
      });
      return;
    }

    const name = story.creatorName?.trim() || "olá";
    const pct = discountInputs[story.id] ?? story.discountPercent ?? 20;
    const msg =
      story.discountPercent != null
        ? `Oi ${name}! Vi que você começou a montar uma história linda no Recordarme e deixei tudo salvo para você. Liberamos ${pct}% OFF exclusivo já aplicado no seu link: ${linkRes.url}`
        : `Oi ${name}! Vi que você começou a montar sua história no Recordarme e guardamos tudo onde você parou. Se quiser continuar ou precisar de ajuda, é só abrir por aqui: ${linkRes.url}`;

    try {
      await navigator.clipboard.writeText(msg);
      setLeadFeedback(story.id, {
        state: "ok",
        message: "Mensagem para WhatsApp copiada!",
      });
    } catch {
      setLeadFeedback(story.id, {
        state: "ok",
        message: `Link: ${linkRes.url}`,
      });
    }
  }

  async function handleGenerateAiRecovery(story: AdminStoryRow) {
    const pct = discountInputs[story.id] ?? story.discountPercent ?? null;
    setLeadFeedback(story.id, {
      state: "loading",
      message: "Gerando mensagens personalizadas com IA...",
    });
    const res = await adminGenerateRecoveryMessagesAction(story.id, pct);
    if (!res.ok || !res.data) {
      setLeadFeedback(story.id, {
        state: "error",
        message: res.message,
      });
      return;
    }

    startTransition(() => {
      setAiRecoveryDrafts((prev) => ({
        ...prev,
        [story.id]: {
          whatsappMessage: res.data!.whatsappMessage,
          emailSubject: res.data!.emailSubject,
          emailBody: res.data!.emailBody,
          recipientEmail: res.data!.recipientEmail,
        },
      }));
    });
    setLeadFeedback(story.id, {
      state: "ok",
      message: "Mensagens personalizadas prontas abaixo!",
    });
  }

  async function handleCopyText(storyId: string, text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setLeadFeedback(storyId, {
        state: "ok",
        message: `${label} copiado!`,
      });
    } catch {
      setLeadFeedback(storyId, {
        state: "error",
        message: "Não foi possível copiar automaticamente.",
      });
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Top workspace tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5D9C8] pb-3">
        <div
          role="tablist"
          aria-label="Seções do painel administrativo"
          className="inline-flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            onClick={() => startTransition(() => setActiveTab("overview"))}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "overview"
                ? "bg-[#8B2635] text-white shadow-xs"
                : "border border-[#E5D9C8] bg-white text-[#5C4D42] hover:text-[#231B15]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            Visão Geral & Vendas
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "recovery"}
            onClick={() => startTransition(() => setActiveTab("recovery"))}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "recovery"
                ? "bg-[#8B2635] text-white shadow-xs"
                : "border border-[#E5D9C8] bg-white text-[#5C4D42] hover:text-[#231B15]"
            }`}
          >
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            Recuperação Quente
            {pendingRecoveryCount > 0 ? (
              <span
                className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  activeTab === "recovery"
                    ? "bg-white/20 text-white"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {pendingRecoveryCount}
              </span>
            ) : null}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "stories"}
            onClick={() => startTransition(() => setActiveTab("stories"))}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeTab === "stories"
                ? "bg-[#8B2635] text-white shadow-xs"
                : "border border-[#E5D9C8] bg-white text-[#5C4D42] hover:text-[#231B15]"
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
            Todas as Histórias ({stories.length})
          </button>
        </div>

        {activeTab === "overview" ? (
          <div
            role="group"
            aria-label="Período das métricas"
            className="inline-flex items-center gap-1 rounded-full border border-[#E5D9C8] bg-white p-1"
          >
            {(["today", "7d", "30d", "all"] as const).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={period === key}
                onClick={() => startTransition(() => setPeriod(key))}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  period === key
                    ? "bg-[#231B15] text-white"
                    : "text-[#5C4D42] hover:text-[#231B15]"
                }`}
              >
                {PERIOD_LABELS[key]}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* ============================================================
          TAB 1 — Visão Geral & Vendas
          ============================================================ */}
      {activeTab === "overview" ? (
        <div className="flex flex-col gap-6">
          {/* 4 Executive KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-medium text-emerald-800">
                <span>Faturamento ({PERIOD_LABELS[period]})</span>
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#231B15]">
                {formatReais(metrics.totalRevenueCents)}
              </p>
              <p className="mt-1 text-xs text-[#5C4D42]">
                {metrics.approvedCount} pagamento
                {metrics.approvedCount === 1 ? "" : "s"} aprovado
                {metrics.approvedCount === 1 ? "" : "s"}
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-[#5C4D42]">Ticket médio</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#231B15]">
                {formatReais(metrics.avgTicketCents)}
              </p>
              <p className="mt-1 text-xs text-[#5C4D42]">
                Taxa de abertura: {metrics.openRate}% das pagas
              </p>
            </div>

            <div className="rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs">
              <p className="text-xs font-medium text-[#5C4D42]">
                Conversão ({PERIOD_LABELS[period]})
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-[#231B15]">
                {metrics.overallConversion}%
              </p>
              <p className="mt-1 text-xs text-[#5C4D42]">
                Pix → Pago: <strong>{metrics.pixConversion}%</strong> (
                {metrics.paidCount}/{metrics.generatedPixCount})
              </p>
            </div>

            <button
              type="button"
              onClick={() => startTransition(() => setActiveTab("recovery"))}
              className="flex flex-col justify-between rounded-2xl border border-amber-300 bg-amber-50/70 p-5 text-left shadow-xs transition hover:border-amber-400 hover:bg-amber-50"
            >
              <div className="flex w-full items-center justify-between text-xs font-semibold text-amber-900">
                <span>Para recuperar agora</span>
                <Flame className="h-4 w-4 text-amber-700" aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-amber-950">
                {pendingRecoveryCount}
              </p>
              <p className="mt-1 text-xs font-medium text-amber-800 underline underline-offset-2">
                Abrir fila de recuperação →
              </p>
            </button>
          </div>

          {/* Conversion Funnel */}
          <section
            aria-label="Funil de conversão"
            className="rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs sm:p-6"
          >
            <h2 className="text-sm font-bold text-[#231B15]">
              Funil de conversão ({PERIOD_LABELS[period]})
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
              {[
                {
                  label: "1. Criaram rascunho",
                  count: metrics.totalStories,
                  pct: 100,
                  barColor: "bg-[#8B2635]/30",
                },
                {
                  label: "2. Deixaram e-mail",
                  count: metrics.withEmailCount,
                  pct:
                    metrics.totalStories > 0
                      ? Math.round(
                          (metrics.withEmailCount / metrics.totalStories) * 100
                        )
                      : 0,
                  barColor: "bg-[#8B2635]/55",
                },
                {
                  label: "3. Geraram Pix",
                  count: metrics.generatedPixCount,
                  pct:
                    metrics.totalStories > 0
                      ? Math.round(
                          (metrics.generatedPixCount / metrics.totalStories) *
                            100
                        )
                      : 0,
                  barColor: "bg-amber-500",
                },
                {
                  label: "4. Pagaram",
                  count: metrics.paidCount,
                  pct: metrics.overallConversion,
                  barColor: "bg-emerald-600",
                },
              ].map((stage) => (
                <div
                  key={stage.label}
                  className="flex flex-col gap-2 rounded-xl border border-[#F0E8DC] bg-[#FAF6F0]/60 p-3.5"
                >
                  <p className="text-[11px] font-semibold text-[#5C4D42]">
                    {stage.label}
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xl font-bold tabular-nums text-[#231B15]">
                      {stage.count}
                    </span>
                    <span className="text-xs font-semibold tabular-nums text-[#5C4D42]">
                      {stage.pct}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5D9C8]/70">
                    <div
                      className={`h-full rounded-full ${stage.barColor}`}
                      style={{ width: `${Math.max(stage.pct, stage.count > 0 ? 4 : 0)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Revenue Breakdown: Occasions & Plans */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section
              aria-label="Receita por ocasião"
              className="rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs sm:p-6"
            >
              <h2 className="text-sm font-bold text-[#231B15]">
                Vendas por ocasião
              </h2>
              {metrics.byOccasion.length === 0 ? (
                <p className="mt-3 text-xs text-[#5C4D42]">
                  Nenhuma venda aprovada neste período.
                </p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {metrics.byOccasion.map((row) => {
                    const share =
                      metrics.totalRevenueCents > 0
                        ? Math.round(
                            (row.revenueCents / metrics.totalRevenueCents) * 100
                          )
                        : 0;
                    return (
                      <li key={row.occasionId} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="capitalize font-semibold text-[#231B15]">
                            {row.occasionId} ({row.count})
                          </span>
                          <span className="font-semibold tabular-nums text-[#231B15]">
                            {formatReais(row.revenueCents)}{" "}
                            <span className="font-normal text-[#5C4D42]">
                              ({share}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0E8DC]">
                          <div
                            className="h-full rounded-full bg-[#8B2635]"
                            style={{ width: `${Math.max(share, 4)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section
              aria-label="Receita por plano"
              className="rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs sm:p-6"
            >
              <h2 className="text-sm font-bold text-[#231B15]">
                Vendas por plano
              </h2>
              {metrics.byPlan.length === 0 ? (
                <p className="mt-3 text-xs text-[#5C4D42]">
                  Nenhuma venda aprovada neste período.
                </p>
              ) : (
                <ul className="mt-4 flex flex-col gap-3">
                  {metrics.byPlan.map((row) => {
                    const share =
                      metrics.totalRevenueCents > 0
                        ? Math.round(
                            (row.revenueCents / metrics.totalRevenueCents) * 100
                          )
                        : 0;
                    return (
                      <li key={row.planId} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="capitalize font-semibold text-[#231B15]">
                            {row.planId} ({row.count})
                          </span>
                          <span className="font-semibold tabular-nums text-[#231B15]">
                            {formatReais(row.revenueCents)}{" "}
                            <span className="font-normal text-[#5C4D42]">
                              ({share}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#F0E8DC]">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${Math.max(share, 4)}%` }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Operational summary bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5D9C8] bg-white px-5 py-4 text-xs text-[#5C4D42] shadow-2xs">
            <div className="flex flex-wrap items-center gap-5">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-[#8B2635]" aria-hidden="true" />
                Gerações de IA (total):{" "}
                <strong className="text-[#231B15]">{aiUsageCount}</strong>
              </span>
              <span>
                Reações no período:{" "}
                <strong className="text-[#231B15]">
                  {metrics.totalReactions}
                </strong>
              </span>
              <span>
                Leads com consentimento de marketing:{" "}
                <strong className="text-[#231B15]">{marketingLeadsCount}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => startTransition(() => setActiveTab("stories"))}
              className="font-semibold text-[#8B2635] underline underline-offset-2 hover:opacity-80"
            >
              Ver tabela completa de histórias →
            </button>
          </div>
        </div>
      ) : null}

      {/* ============================================================
          TAB 2 — Fila de Recuperação Quente
          ============================================================ */}
      {activeTab === "recovery" ? (
        <section
          aria-label="Fila de recuperação de vendas"
          className="flex flex-col gap-4 rounded-2xl border border-[#E5D9C8] bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#231B15]">
                Recuperação quente (carrinhos e rascunhos com e-mail)
              </h2>
              <p className="text-xs text-[#5C4D42]">
                Prioriza quem já gerou Pix (`Aguardando Pix`) e ainda não
                recebeu oferta ou lembrete.
              </p>
            </div>

            <div className="inline-flex rounded-full border border-[#E5D9C8] bg-[#FAF6F0] p-1 text-xs">
              <button
                type="button"
                aria-pressed={recoveryOnlyPending}
                onClick={() => startTransition(() => setRecoveryOnlyPending(true))}
                className={`rounded-full px-3 py-1 font-semibold transition ${
                  recoveryOnlyPending
                    ? "bg-[#8B2635] text-white"
                    : "text-[#5C4D42]"
                }`}
              >
                Sem oferta ainda ({pendingRecoveryCount})
              </button>
              <button
                type="button"
                aria-pressed={!recoveryOnlyPending}
                onClick={() =>
                  startTransition(() => setRecoveryOnlyPending(false))
                }
                className={`rounded-full px-3 py-1 font-semibold transition ${
                  !recoveryOnlyPending
                    ? "bg-[#8B2635] text-white"
                    : "text-[#5C4D42]"
                }`}
              >
                Todos não pagos
              </button>
            </div>
          </div>

          {recoveryCandidates.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E5D9C8] p-8 text-center text-sm text-[#5C4D42]">
              Nenhum rascunho pendente nesta fila. Tudo em dia!
            </div>
          ) : (
            <ul className="flex flex-col gap-3">
              {recoveryCandidates.map((story) => {
                const fb = recoveryFb[story.id];
                const isBusy = fb?.state === "loading";
                const pct =
                  discountInputs[story.id] ?? story.discountPercent ?? 20;

                return (
                  <li
                    key={story.id}
                    className="flex flex-col gap-3 rounded-xl border border-[#E5D9C8] bg-[#FAF6F0]/50 p-4"
                  >
                    <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#231B15]">
                          {story.shortCode}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            story.status === "AWAITING_PAYMENT"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-neutral-200 text-neutral-800"
                          }`}
                        >
                          {story.status === "AWAITING_PAYMENT"
                            ? "Gerou Pix"
                            : "Rascunho"}
                        </span>
                        <span className="capitalize text-xs text-[#5C4D42]">
                          {story.occasionId}
                        </span>
                        <span className="text-[11px] text-[#5C4D42]">
                          · Criada em {formatDateTimeBr(story.createdAtIso)}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-[#231B15]">
                        {story.recipientNames.join(" & ") || "Sem destinatário"}{" "}
                        <span className="font-normal text-[#5C4D42]">
                          — {story.creatorEmail}
                        </span>
                      </p>

                      {fb ? (
                        <p
                          role={fb.state === "error" ? "alert" : "status"}
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            fb.state === "error"
                              ? "text-red-700"
                              : fb.state === "ok"
                                ? "text-emerald-700"
                                : "text-[#5C4D42]"
                          }`}
                        >
                          {fb.state === "ok" ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          ) : null}
                          {fb.message}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex items-center gap-1">
                        <select
                          aria-label={`Desconto para ${story.shortCode}`}
                          value={pct}
                          disabled={isBusy}
                          onChange={(e) =>
                            setDiscountInputs((prev) => ({
                              ...prev,
                              [story.id]: Number(e.target.value),
                            }))
                          }
                          className="rounded-lg border border-[#E5D9C8] bg-white px-2 py-1.5 text-xs font-semibold text-[#231B15]"
                        >
                          {DISCOUNT_PRESETS.map((val) => (
                            <option key={val} value={val}>
                              {val}%
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleQuickOffer(story)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                          <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                          Enviar oferta
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickReminder(story)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                      >
                        <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                        Lembrete de pagamento
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleGenerateAiRecovery(story)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#8B2635]/30 bg-[#8B2635]/5 px-3 py-1.5 text-xs font-semibold text-[#8B2635] hover:bg-[#8B2635]/15 disabled:opacity-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Msgs com IA
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleCopyWhatsappMessage(story)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C8] bg-white px-3 py-1.5 text-xs font-semibold text-[#231B15] hover:border-[#8B2635]/40 disabled:opacity-50"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar p/ WhatsApp
                      </button>

                      <a
                        href={`/admin/open/${story.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E5D9C8] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5C4D42] hover:text-[#231B15]"
                      >
                        Ver
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                    </div>

                    {aiRecoveryDrafts[story.id] ? (
                      <div className="mt-2 grid w-full grid-cols-1 gap-3 border-t border-[#EFE5D8] pt-3 lg:grid-cols-2">
                        <div className="flex flex-col gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-emerald-900">
                              WhatsApp personalizado (IA)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyText(
                                    story.id,
                                    aiRecoveryDrafts[story.id]!.whatsappMessage,
                                    "WhatsApp"
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-50"
                              >
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                Copiar
                              </button>
                              <a
                                href={`https://wa.me/?text=${encodeURIComponent(aiRecoveryDrafts[story.id]!.whatsappMessage)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800"
                              >
                                Abrir WhatsApp
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </a>
                            </div>
                          </div>
                          <p className="whitespace-pre-line text-xs leading-relaxed text-[#231B15]">
                            {aiRecoveryDrafts[story.id]!.whatsappMessage}
                          </p>
                        </div>

                        <div className="flex flex-col gap-2 rounded-xl border border-[#E5D9C8] bg-[#FAF7F2] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#231B15]">
                              E-mail personalizado (IA)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyText(
                                    story.id,
                                    `Assunto: ${aiRecoveryDrafts[story.id]!.emailSubject}\n\n${aiRecoveryDrafts[story.id]!.emailBody}`,
                                    "E-mail"
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#E5D9C8] bg-white px-2 py-1 text-[11px] font-semibold text-[#231B15] hover:bg-white/80"
                              >
                                <Copy className="h-3 w-3" aria-hidden="true" />
                                Copiar
                              </button>
                              {aiRecoveryDrafts[story.id]!.recipientEmail ? (
                                <a
                                  href={`mailto:${encodeURIComponent(aiRecoveryDrafts[story.id]!.recipientEmail!)}?subject=${encodeURIComponent(aiRecoveryDrafts[story.id]!.emailSubject)}&body=${encodeURIComponent(aiRecoveryDrafts[story.id]!.emailBody)}`}
                                  className="inline-flex items-center gap-1 rounded-md bg-[#8B2635] px-2 py-1 text-[11px] font-semibold text-white hover:opacity-90"
                                >
                                  Abrir no E-mail
                                  <ExternalLink
                                    className="h-3 w-3"
                                    aria-hidden="true"
                                  />
                                </a>
                              ) : null}
                            </div>
                          </div>
                          <p className="text-xs font-semibold text-[#231B15]">
                            Assunto: {aiRecoveryDrafts[story.id]!.emailSubject}
                          </p>
                          <p className="whitespace-pre-line text-xs leading-relaxed text-[#5C4D42]">
                            {aiRecoveryDrafts[story.id]!.emailBody}
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {/* ============================================================
          TAB 3 — Todas as Histórias
          ============================================================ */}
      {activeTab === "stories" ? <AdminStoriesTable stories={stories} /> : null}
    </div>
  );
}
