import type { PrismaClient } from '@prisma/client';

/**
 * Converts a title or label into a clean, URL-safe slug.
 */
export function slugify(input: string, maxLen = 110): string {
  const base = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
  return base || 'assessment';
}

/**
 * Generates a unique Assessment slug (e.g. `week-1-topic-1-how-the-web-works-quiz`).
 */
export async function generateUniqueAssessmentSlug(
  prisma: PrismaClient,
  title: string,
  excludeId?: string
): Promise<string> {
  const base = slugify(title, 100);
  let candidate = base;
  let counter = 2;

  while (true) {
    const existing = await prisma.assessment.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing || existing.id === excludeId) {
      return candidate;
    }
    candidate = `${base}-${counter}`;
    counter += 1;
  }
}

/**
 * Looks up an Assessment by either its database ID or its human-readable slug.
 */
export async function findAssessmentIdByIdOrSlug(
  prisma: PrismaClient,
  idOrSlug: string
): Promise<string | null> {
  const byId = await prisma.assessment.findUnique({
    where: { id: idOrSlug },
    select: { id: true },
  });
  if (byId) return byId.id;

  const bySlug = await prisma.assessment.findUnique({
    where: { slug: idOrSlug },
    select: { id: true },
  });
  return bySlug?.id ?? null;
}
