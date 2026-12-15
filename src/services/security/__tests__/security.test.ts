import crypto from 'crypto';

import {
  getRelockThresholdMs,
  shouldRequireUnlock,
  shouldReturnToGameDisguise,
} from '../lockPolicy';
import { hashPin, isValidPinFormat } from '../pin';

describe('PIN helpers', () => {
  const nodeSha256 = async (input: string) =>
    crypto.createHash('sha256').update(input).digest('hex');

  it('validates exactly 4 ASCII digits', () => {
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('0000')).toBe(true);
    expect(isValidPinFormat('123')).toBe(false);
    expect(isValidPinFormat('12345')).toBe(false);
    expect(isValidPinFormat('12a4')).toBe(false);
  });

  it('hashes deterministically with salt and rejects mismatched PIN/salt', async () => {
    const h1 = await hashPin('2468', 'salt-a', nodeSha256);
    const h2 = await hashPin('2468', 'salt-a', nodeSha256);
    const hDiffPin = await hashPin('2469', 'salt-a', nodeSha256);
    const hDiffSalt = await hashPin('2468', 'salt-b', nodeSha256);

    expect(h1).toBe(h2);
    expect(h1).not.toBe(hDiffPin);
    expect(h1).not.toBe(hDiffSalt);
  });
});

describe('lockPolicy', () => {
  it('returns correct thresholds in milliseconds', () => {
    expect(getRelockThresholdMs('immediate')).toBe(0);
    expect(getRelockThresholdMs('30s')).toBe(30_000);
    expect(getRelockThresholdMs('2m')).toBe(120_000);
  });

  it('evaluates shouldRequireUnlock accurately', () => {
    expect(
      shouldRequireUnlock({
        lockEnabled: false,
        lastBackgroundAt: null,
        now: 1000,
        timeout: 'immediate',
      }),
    ).toBe(false);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: null,
        now: 1000,
        timeout: '2m',
      }),
    ).toBe(false);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: null,
        now: 1000,
        timeout: 'immediate',
      }),
    ).toBe(false);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: 10_000,
        now: 10_000,
        timeout: 'immediate',
      }),
    ).toBe(true);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: 10_000,
        now: 39_999,
        timeout: '30s',
      }),
    ).toBe(false);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: 10_000,
        now: 40_000,
        timeout: '30s',
      }),
    ).toBe(true);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: 10_000,
        now: 129_999,
        timeout: '2m',
      }),
    ).toBe(false);

    expect(
      shouldRequireUnlock({
        lockEnabled: true,
        lastBackgroundAt: 10_000,
        now: 130_000,
        timeout: '2m',
      }),
    ).toBe(true);
  });

  it('evaluates shouldReturnToGameDisguise accurately', () => {
    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: false,
        lastBackgroundAt: 10_000,
        now: 500_000,
        timeout: 'immediate',
      }),
    ).toBe(false);

    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: true,
        lastBackgroundAt: null,
        now: 10_000,
        timeout: 'immediate',
      }),
    ).toBe(false);

    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: true,
        lastBackgroundAt: 10_000,
        now: 10_000,
        timeout: 'immediate',
      }),
    ).toBe(true);

    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: true,
        lastBackgroundAt: 10_000,
        now: 39_999,
        timeout: '30s',
      }),
    ).toBe(false);

    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: true,
        lastBackgroundAt: 10_000,
        now: 40_000,
        timeout: '30s',
      }),
    ).toBe(true);

    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: true,
        lastBackgroundAt: 10_000,
        now: 129_999,
        timeout: '2m',
      }),
    ).toBe(false);

    expect(
      shouldReturnToGameDisguise({
        gameDisguiseEnabled: true,
        lastBackgroundAt: 10_000,
        now: 130_000,
        timeout: '2m',
      }),
    ).toBe(true);
  });
});
