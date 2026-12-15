export type RelockTimeout = 'immediate' | '30s' | '2m';

export const RELOCK_TIMEOUT_OPTIONS: { value: RelockTimeout; label: string }[] = [
  { value: 'immediate', label: 'Immediate' },
  { value: '30s', label: '30 seconds' },
  { value: '2m', label: '2 minutes' },
];

export function getRelockThresholdMs(timeout: RelockTimeout): number {
  switch (timeout) {
    case '30s':
      return 30_000;
    case '2m':
      return 120_000;
    case 'immediate':
    default:
      return 0;
  }
}

export interface ShouldRequireUnlockParams {
  lockEnabled: boolean;
  lastBackgroundAt: number | null;
  now: number;
  timeout: RelockTimeout;
}

export function shouldRequireUnlock({
  lockEnabled,
  lastBackgroundAt,
  now,
  timeout,
}: ShouldRequireUnlockParams): boolean {
  if (!lockEnabled) return false;
  if (lastBackgroundAt === null) return false;
  const elapsed = Math.max(0, now - lastBackgroundAt);
  return elapsed >= getRelockThresholdMs(timeout);
}

export interface ShouldReturnToGameDisguiseParams {
  gameDisguiseEnabled: boolean;
  lastBackgroundAt: number | null;
  now: number;
  timeout: RelockTimeout;
}

export function shouldReturnToGameDisguise({
  gameDisguiseEnabled,
  lastBackgroundAt,
  now,
  timeout,
}: ShouldReturnToGameDisguiseParams): boolean {
  if (!gameDisguiseEnabled) return false;
  if (lastBackgroundAt === null) return false;
  const elapsed = Math.max(0, now - lastBackgroundAt);
  return elapsed >= getRelockThresholdMs(timeout);
}
