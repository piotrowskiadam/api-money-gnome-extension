import { describe, expect, it } from 'vitest';
import {
  encodeBase64,
  formatMetricValue,
  formatRelativeTime,
  formatUsd,
} from '../src/core/format.js';

describe('formatUsd', () => {
  it('formats standard USD with 2 decimals', () => {
    expect(formatUsd(69.42)).toBe('$69.42');
    expect(formatUsd(0)).toBe('$0.00');
    expect(formatUsd(-1.5)).toBe('-$1.50');
  });

  it('formats compact USD as whole dollars when >= 1', () => {
    expect(formatUsd(69.42, true)).toBe('$69');
    expect(formatUsd(69.6, true)).toBe('$70');
    expect(formatUsd(0.45, true)).toBe('$0.45');
  });

  it('handles non-finite numbers gracefully', () => {
    expect(formatUsd(Number.NaN)).toBe('$—');
  });
});

describe('formatMetricValue', () => {
  it('formats credits and tokens compactly', () => {
    expect(formatMetricValue(1250, 'credits')).toBe('1,250 cr');
    expect(formatMetricValue(12500, 'credits')).toBe('12.5k cr');
    expect(formatMetricValue(9_800_000, 'tokens')).toBe('9.8M tok');
    expect(formatMetricValue(14.5, 'usd')).toBe('$14.50');
  });
});

describe('formatRelativeTime', () => {
  it('formats seconds, minutes, hours, and days', () => {
    const now = 1_000_000_000;
    expect(formatRelativeTime(now - 10_000, now)).toBe('just now');
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5m ago');
    expect(formatRelativeTime(now - 3 * 3_600_000, now)).toBe('3h ago');
    expect(formatRelativeTime(now - 2 * 86_400_000, now)).toBe('2d ago');
  });
});

describe('encodeBase64', () => {
  it('matches standard base64 encoding for ASCII and UTF-8', () => {
    expect(encodeBase64('user@example.com:p@ssw0rd')).toBe(
      'dXNlckBleGFtcGxlLmNvbTpwQHNzdzByZA==',
    );
    expect(encodeBase64('zażółć:gęślą')).toBe('emHFvMOzxYLEhzpnxJnFm2zEhQ==');
  });
});
