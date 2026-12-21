import type { MetricUnit } from './types.js';

export function formatUsd(amount: number, compact = false): string {
  if (!Number.isFinite(amount)) {
    return '$—';
  }
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const formatted =
    compact && abs >= 1 ? Math.round(abs).toString() : abs.toFixed(2);
  return `${negative ? '-' : ''}$${formatted}`;
}

function formatCompactCount(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '')}B`;
  }
  if (abs >= 1_000_000) {
    return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 10_000) {
    return `${sign}${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return `${sign}${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatMetricValue(
  amount: number,
  unit: MetricUnit = 'usd',
  compact = false,
): string {
  if (!Number.isFinite(amount)) {
    return unit === 'usd' ? '$—' : '—';
  }
  if (unit === 'usd') {
    return formatUsd(amount, compact);
  }
  const suffix = unit === 'credits' ? 'cr' : 'tok';
  return `${formatCompactCount(amount)} ${suffix}`;
}

export function formatRelativeTime(timestampMs: number, nowMs = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function encodeBase64(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1] ?? 0;
    const b2 = bytes[i + 2] ?? 0;
    const triple = (b0 << 16) | (b1 << 8) | b2;
    out += BASE64_CHARS[(triple >> 18) & 0x3f];
    out += BASE64_CHARS[(triple >> 12) & 0x3f];
    out += i + 1 < bytes.length ? BASE64_CHARS[(triple >> 6) & 0x3f] : '=';
    out += i + 2 < bytes.length ? BASE64_CHARS[triple & 0x3f] : '=';
  }
  return out;
}
