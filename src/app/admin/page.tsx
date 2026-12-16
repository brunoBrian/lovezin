import { Download, HeartHandshake, LogOut } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { adminLogoutAction } from "@/actions/admin";
import {
  AdminDashboard,
  type AdminApprovedPayment,
} from "@/components/admin/admin-dashboard";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import type { AdminStoryRow } from "@/components/admin/admin-stories-table";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";

export const metadata: Metadata = {
  title: "Admin — Recordarme",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function getCurrentTimeMs(): number {
  return Date.now();
}

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return <AdminLoginForm />;
  }

  const renderedAtMs = getCurrentTimeMs();

  const [stories, approvedPaymentsRaw, aiUsageCount, marketingLeadsCount] =
    await Promise.all([
      prisma.story.findMany({
        orderBy: { createdAt: "desc" },
        take: 300,
        select: {
          id: true,
          shortCode: true,
          status: true,
          occasionId: true,
          themeId: true,
          backgroundAnimation: true,
          planId: true,
          recipientNames: true,
          creatorName: true,
          creatorEmail: true,
          createdAt: true,
          paidAt: true,
          firstOpenedAt: true,
          openAt: true,
          surprisePinHash: true,
          discountPercent: true,
          discountExpiresAt: true,
          reminderSentAt: true,
          payments: {
            orderBy: { createdAt: "desc" },
            take: 10,
            select: {
              id: true,
              kind: true,
              planId: true,
              amountCents: true,
              status: true,
              createdAt: true,
            },
          },
          _count: {
            select: {
              moments: true,
              media: true,
              reactions: true,
            },
          },
        },
      }),
      prisma.payment.findMany({
        where: { status: "APPROVED" },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          storyId: true,
          planId: true,
          amountCents: true,
          createdAt: true,
          story: {
            select: { occasionId: true },
          },
        },
      }),
      prisma.aiUsage.count(),
      prisma.story.count({
        where: {
          marketingConsent: true,
          creatorEmail: { not: null },
        },
      }),
    ]);

  const rows: AdminStoryRow[] = stories.map((s) => ({
    id: s.id,
    shortCode: s.shortCode,
    status: s.status,
    occasionId: s.occasionId,
    themeId: s.themeId,
    backgroundAnimation: s.backgroundAnimation ?? null,
    planId: s.planId ?? null,
    recipientNames: s.recipientNames,
    creatorName: s.creatorName ?? null,
    creatorEmail: s.creatorEmail ?? null,
    momentsCount: s._count.moments,
    mediaCount: s._count.media,
    reactionsCount: s._count.reactions,
    createdAtIso: s.createdAt.toISOString(),
    paidAtIso: s.paidAt ? s.paidAt.toISOString() : null,
    firstOpenedAtIso: s.firstOpenedAt ? s.firstOpenedAt.toISOString() : null,
    openAtIso: s.openAt ? s.openAt.toISOString() : null,
    hasPin: Boolean(s.surprisePinHash),
    discountPercent: s.discountPercent ?? null,
    discountExpiresAtIso: s.discountExpiresAt
      ? s.discountExpiresAt.toISOString()
      : null,
    reminderSentAtIso: s.reminderSentAt
      ? s.reminderSentAt.toISOString()
      : null,
    payments: s.payments.map((p) => ({
      id: p.id,
      kind: p.kind,
      planId: p.planId,
      amountCents: p.amountCents,
      status: p.status,
      createdAtIso: p.createdAt.toISOString(),
    })),
  }));

  const approvedPayments: AdminApprovedPayment[] = approvedPaymentsRaw.map(
    (p) => ({
      id: p.id,
      storyId: p.storyId,
      occasionId: p.story.occasionId,
      planId: p.planId,
      amountCents: p.amountCents,
      createdAtIso: p.createdAt.toISOString(),
    })
  );

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-[#231B15]">
      <header className="sticky top-0 z-20 border-b border-[#E5D9C8] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-[#231B15]"
            >
              <HeartHandshake
                className="h-5 w-5 text-[#8B2635]"
                aria-hidden="true"
              />
              <span>Recordarme</span>
            </Link>
            <span className="rounded-full bg-[#8B2635]/10 px-2.5 py-0.5 text-xs font-semibold text-[#8B2635]">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/admin/export-leads"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9C8] bg-[#FAF6F0] px-3 py-1.5 text-xs font-semibold text-[#231B15] transition hover:border-[#8B2635]/40 hover:bg-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Exportar leads (CSV)
            </a>

            <form action={adminLogoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5D9C8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C4D42] transition hover:border-[#8B2635]/40 hover:text-[#231B15]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sair
              </button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#231B15]">
            Painel de Gestão & Vendas
          </h1>
          <p className="mt-1 text-sm text-[#5C4D42]">
            Acompanhe faturamento, funil de conversão, recupere vendas
            abandonadas e gerencie todas as histórias.
          </p>
        </div>

        <AdminDashboard
          stories={rows}
          approvedPayments={approvedPayments}
          aiUsageCount={aiUsageCount}
          marketingLeadsCount={marketingLeadsCount}
          renderedAtMs={renderedAtMs}
        />
      </main>
    </div>
  );
}
