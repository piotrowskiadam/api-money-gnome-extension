import { describe, expect, it } from 'vitest';
import {
  moveAccount,
  parseAccountsJson,
  parseBalanceCache,
  serializeAccountsJson,
  serializeBalanceCache,
  toggleAccountEnabled,
} from '../src/core/cache.js';

describe('accounts JSON serialization', () => {
  it('round-trips valid accounts and skips invalid entries', () => {
    const raw = JSON.stringify([
      {
        id: 'acc-1',
        providerId: 'openrouter',
        label: 'OpenRouter Personal',
        enabled: true,
        warningThresholdUsd: 10,
        criticalThresholdUsd: 2,
      },
      { bad: true },
    ]);

    const parsed = parseAccountsJson(raw);
    expect(parsed).toHaveLength(1);
    expect(parsed[0]?.label).toBe('OpenRouter Personal');
    expect(parseAccountsJson(serializeAccountsJson(parsed))).toEqual(parsed);
  });

  it('returns empty array on invalid JSON', () => {
    expect(parseAccountsJson('not-json')).toEqual([]);
  });

  it('reorders accounts up and down safely', () => {
    const accounts = [
      {
        id: 'a',
        providerId: 'openrouter',
        label: 'A',
        enabled: true,
        warningThresholdUsd: null,
        criticalThresholdUsd: null,
      },
      {
        id: 'b',
        providerId: 'dataforseo',
        label: 'B',
        enabled: true,
        warningThresholdUsd: null,
        criticalThresholdUsd: null,
      },
      {
        id: 'c',
        providerId: 'openai',
        label: 'C',
        enabled: true,
        warningThresholdUsd: null,
        criticalThresholdUsd: null,
      },
    ];

    expect(moveAccount(accounts, 'b', 'up').map((a) => a.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(moveAccount(accounts, 'b', 'down').map((a) => a.id)).toEqual([
      'a',
      'c',
      'b',
    ]);
    expect(moveAccount(accounts, 'a', 'up').map((a) => a.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(moveAccount(accounts, 'c', 'down').map((a) => a.id)).toEqual([
      'a',
      'b',
      'c',
    ]);

    const toggled = toggleAccountEnabled(accounts, 'b', false);
    expect(toggled.map((a) => a.enabled)).toEqual([true, false, true]);
  });
});

describe('balance cache serialization', () => {
  it('round-trips valid snapshots and ignores corrupted values', () => {
    const cache = {
      'acc-1': { balanceUsd: 69.42, fetchedAt: 1700000000000 },
      'acc-2': { balanceUsd: 12, fetchedAt: 1700000001000, note: 'Key limit' },
    };
    const serialized = serializeBalanceCache(cache);
    expect(parseBalanceCache(serialized)).toEqual(cache);
    expect(parseBalanceCache('{"bad": {"balanceUsd": "nope"}}')).toEqual({});
  });
});
