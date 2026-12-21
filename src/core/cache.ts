import type { AccountConfig, BalanceSnapshot } from './types.js';

function isFiniteNumberOrNull(val: unknown): val is number | null {
  return val === null || (typeof val === 'number' && Number.isFinite(val));
}

export function parseAccountsJson(raw: string): AccountConfig[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const result: AccountConfig[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      if (
        typeof obj.id !== 'string' ||
        !obj.id.trim() ||
        typeof obj.providerId !== 'string' ||
        !obj.providerId.trim() ||
        typeof obj.label !== 'string'
      ) {
        continue;
      }
      result.push({
        id: obj.id,
        providerId: obj.providerId,
        label: obj.label.trim() || obj.providerId,
        enabled: typeof obj.enabled === 'boolean' ? obj.enabled : true,
        warningThresholdUsd: isFiniteNumberOrNull(obj.warningThresholdUsd)
          ? obj.warningThresholdUsd
          : null,
        criticalThresholdUsd: isFiniteNumberOrNull(obj.criticalThresholdUsd)
          ? obj.criticalThresholdUsd
          : null,
      });
    }
    return result;
  } catch {
    return [];
  }
}

export function serializeAccountsJson(accounts: AccountConfig[]): string {
  return JSON.stringify(accounts);
}

export function moveAccount(
  accounts: readonly AccountConfig[],
  accountId: string,
  direction: 'up' | 'down',
): AccountConfig[] {
  const index = accounts.findIndex((a) => a.id === accountId);
  if (index === -1) return [...accounts];
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= accounts.length) {
    return [...accounts];
  }
  const next = [...accounts];
  const current = next[index]!;
  const target = next[targetIndex]!;
  next[index] = target;
  next[targetIndex] = current;
  return next;
}

export function toggleAccountEnabled(
  accounts: readonly AccountConfig[],
  accountId: string,
  enabled: boolean,
): AccountConfig[] {
  return accounts.map((acc) =>
    acc.id === accountId ? { ...acc, enabled } : acc,
  );
}

export function parseBalanceCache(raw: string): Record<string, BalanceSnapshot> {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, BalanceSnapshot> = {};
    for (const [id, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (!val || typeof val !== 'object') continue;
      const obj = val as Record<string, unknown>;
      if (
        typeof obj.balanceUsd === 'number' &&
        Number.isFinite(obj.balanceUsd) &&
        typeof obj.fetchedAt === 'number' &&
        Number.isFinite(obj.fetchedAt)
      ) {
        const unit =
          obj.unit === 'usd' || obj.unit === 'credits' || obj.unit === 'tokens'
            ? obj.unit
            : undefined;
        result[id] = {
          balanceUsd: obj.balanceUsd,
          fetchedAt: obj.fetchedAt,
          ...(unit ? { unit } : {}),
          ...(typeof obj.note === 'string' && obj.note ? { note: obj.note } : {}),
        };
      }
    }
    return result;
  } catch {
    return {};
  }
}

export function serializeBalanceCache(
  cache: Record<string, BalanceSnapshot>,
): string {
  return JSON.stringify(cache);
}
