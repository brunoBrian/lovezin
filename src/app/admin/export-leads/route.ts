import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { prisma } from "@/lib/db";

function escapeCsvCell(value: string | null | undefined): string {
  const str = (value ?? "").replace(/\r?\n/g, " ").trim();
  if (str.includes(",") || str.includes('"') || str.includes(";")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Admin-only CSV export of opted-in leads (`marketingConsent = true` + `creatorEmail != null`).
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  const authenticated = await isAdminAuthenticated();
  if (!authenticated) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  const stories = await prisma.story.findMany({
    where: {
      marketingConsent: true,
      creatorEmail: { not: null },
    },
    orderBy: { createdAt: "desc" },
    select: {
      creatorEmail: true,
      creatorName: true,
      recipientNames: true,
      occasionId: true,
      status: true,
      planId: true,
      createdAt: true,
      paidAt: true,
    },
  });

  // Deduplicate by email keeping the most recent story
  const seen = new Set<string>();
  const lines: string[] = [
    "email,nome_criador,destinatarios,ocasiao,status,plano,criada_em,paga_em",
  ];

  for (const s of stories) {
    const email = s.creatorEmail?.trim().toLowerCase();
    if (!email || seen.has(email)) continue;
    seen.add(email);

    lines.push(
      [
        escapeCsvCell(email),
        escapeCsvCell(s.creatorName),
        escapeCsvCell(s.recipientNames.join(" & ")),
        escapeCsvCell(s.occasionId),
        escapeCsvCell(s.status),
        escapeCsvCell(s.planId),
        escapeCsvCell(s.createdAt.toISOString()),
        escapeCsvCell(s.paidAt ? s.paidAt.toISOString() : ""),
      ].join(",")
    );
  }

  const today = new Date().toISOString().slice(0, 10);
  // UTF-8 BOM so Excel opens Portuguese accents cleanly
  const csvBody = `\uFEFF${lines.join("\n")}\n`;

  return new NextResponse(csvBody, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="recordarme-leads-${today}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
