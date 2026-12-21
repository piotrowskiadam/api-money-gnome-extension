export type AlertSeverity = 'ok' | 'warning' | 'critical';
export type MetricUnit = 'usd' | 'credits' | 'tokens';
export type MetricKind = 'balance' | 'spend';

export interface CredentialField {
  key: string;
  label: string;
  secret: boolean;
  placeholder?: string;
}

export interface AccountConfig {
  id: string;
  providerId: string;
  label: string;
  enabled: boolean;
  warningThresholdUsd: number | null;
  criticalThresholdUsd: number | null;
}

export interface BalanceSnapshot {
  balanceUsd: number;
  fetchedAt: number;
  unit?: MetricUnit;
  note?: string;
}

export interface AccountRuntimeState {
  account: AccountConfig;
  snapshot: BalanceSnapshot | null;
  isLoading: boolean;
  error: string | null;
  isStale: boolean;
  severity: AlertSeverity;
}

export interface HttpRequest {
  url: string;
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
}

export interface HttpResponse {
  status: number;
  body: string;
}

export interface HttpClient {
  request(req: HttpRequest): Promise<HttpResponse>;
}

export interface ProviderBalanceResult {
  balanceUsd: number;
  unit?: MetricUnit;
  note?: string;
}

export interface ProviderDefinition {
  id: string;
  displayName: string;
  domain: string;
  iconFile: string;
  billingUrl: string;
  unit?: MetricUnit;
  metricKind?: MetricKind;
  credentialFields: CredentialField[];
  credentialHint: string;
  fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult>;
}
