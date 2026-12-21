import type { AlertSeverity, MetricKind } from './types.js';

export function computeAlertSeverity(
  balanceUsd: number | null,
  warningThresholdUsd: number | null,
  criticalThresholdUsd: number | null,
  metricKind: MetricKind = 'balance',
): AlertSeverity {
  if (metricKind === 'spend' || balanceUsd === null || !Number.isFinite(balanceUsd)) {
    return 'ok';
  }
  if (
    criticalThresholdUsd !== null &&
    Number.isFinite(criticalThresholdUsd) &&
    balanceUsd <= criticalThresholdUsd
  ) {
    return 'critical';
  }
  if (
    warningThresholdUsd !== null &&
    Number.isFinite(warningThresholdUsd) &&
    balanceUsd <= warningThresholdUsd
  ) {
    return 'warning';
  }
  return 'ok';
}

const SEVERITY_RANK: Record<AlertSeverity, number> = {
  ok: 0,
  warning: 1,
  critical: 2,
};

export function shouldTriggerLowBalanceNotification(
  prevSeverity: AlertSeverity | null,
  nextSeverity: AlertSeverity,
): boolean {
  if (nextSeverity === 'ok') {
    return false;
  }
  if (prevSeverity === null) {
    return true;
  }
  return SEVERITY_RANK[nextSeverity] > SEVERITY_RANK[prevSeverity];
}
