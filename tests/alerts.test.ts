import { describe, expect, it } from 'vitest';
import {
  computeAlertSeverity,
  shouldTriggerLowBalanceNotification,
} from '../src/core/alerts.js';

describe('computeAlertSeverity', () => {
  it('returns critical when at or below critical threshold', () => {
    expect(computeAlertSeverity(2, 10, 2)).toBe('critical');
    expect(computeAlertSeverity(1.5, 10, 2)).toBe('critical');
  });

  it('returns warning when between critical and warning thresholds', () => {
    expect(computeAlertSeverity(10, 10, 2)).toBe('warning');
    expect(computeAlertSeverity(5, 10, 2)).toBe('warning');
  });

  it('returns ok above thresholds or when null', () => {
    expect(computeAlertSeverity(25, 10, 2)).toBe('ok');
    expect(computeAlertSeverity(null, 10, 2)).toBe('ok');
    expect(computeAlertSeverity(1, null, null)).toBe('ok');
  });
});

describe('shouldTriggerLowBalanceNotification', () => {
  it('triggers only on worsening transition into warning or critical', () => {
    expect(shouldTriggerLowBalanceNotification('ok', 'warning')).toBe(true);
    expect(shouldTriggerLowBalanceNotification('warning', 'critical')).toBe(true);
    expect(shouldTriggerLowBalanceNotification('warning', 'warning')).toBe(false);
    expect(shouldTriggerLowBalanceNotification('critical', 'warning')).toBe(false);
    expect(shouldTriggerLowBalanceNotification('warning', 'ok')).toBe(false);
    expect(shouldTriggerLowBalanceNotification(null, 'critical')).toBe(true);
    expect(shouldTriggerLowBalanceNotification(null, 'ok')).toBe(false);
  });
});
