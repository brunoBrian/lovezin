import type { Prisma } from "@prisma/client";

/**
 * Fotos que contam no limite do plano: as que a pessoa vê no criador —
 * galeria e fotos de momentos salvos. Ficam de fora fotos de reação e fotos
 * enviadas para um momento que nunca foi salvo (ou foi apagado), que não
 * aparecem em lugar nenhum e não podem ser removidas pela pessoa.
 * Mantém o servidor alinhado com `countStoryPhotos` do criador.
 */
export function isPlanCountedPhoto(media: {
  kind: string;
  role: string;
  momentId: string | null;
}): boolean {
  if (media.kind !== "PHOTO") return false;
  if (media.role === "GALLERY") return true;
  return media.role === "MOMENT" && media.momentId !== null;
}

/** Mesmo critério de `isPlanCountedPhoto`, como filtro Prisma. */
export const PLAN_COUNTED_PHOTO_WHERE = {
  kind: "PHOTO",
  OR: [{ role: "GALLERY" }, { role: "MOMENT", momentId: { not: null } }],
} satisfies Prisma.MediaWhereInput;
