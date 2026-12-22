import { TRACK_LABELS, type Track } from '../context/AuthContext';

export function slugifySegment(value: string): string {
  const base = value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
  return base || 'course';
}

export function getCourseSlug(trackOrName?: string | null): string {
  if (!trackOrName) return 'course';
  const label = (TRACK_LABELS as Record<string, string>)[trackOrName as Track] || trackOrName;
  return slugifySegment(label);
}

/**
 * Generates clean, world-class URLs for quizzes and tests:
 *   e.g. /quiz/frontend-development/week-1-topic-1-quiz
 *   e.g. /test/frontend-development/module-1-html-foundations-checkpoint
 */
export function buildAssessmentPath(
  assessment: { id: string; slug?: string | null; kind?: 'QUIZ' | 'TEST' | string; title?: string },
  trackOrCourseName?: string | null
): string {
  const prefix = assessment.kind === 'TEST' ? 'test' : 'quiz';
  const courseSlug = getCourseSlug(trackOrCourseName);
  const identifier = assessment.slug?.trim() || assessment.id;
  return `/${prefix}/${courseSlug}/${encodeURIComponent(identifier)}`;
}
