import { timingSafeEqual } from 'node:crypto';

/**
 * Constant-time secret comparison to prevent timing side-channel attacks.
 */
export function timingSafeCompare(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
