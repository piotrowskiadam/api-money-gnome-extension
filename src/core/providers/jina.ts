import type {
  HttpClient,
  ProviderBalanceResult,
  ProviderDefinition,
} from '../types.js';

const JINA_LOOKUP_URL = 'https://billing.jina.ai/api/v1/api_keys/lookup';

interface JinaLookupResponse {
  data?: Array<{
    wallet?: {
      total_balance?: number;
    };
  } | null>;
}

export const jinaProvider: ProviderDefinition = {
  id: 'jina',
  displayName: 'Jina.ai',
  domain: 'jina.ai',
  iconFile: 'jina.png',
  billingUrl: 'https://jina.ai/api-dashboard/key-manager',
  unit: 'tokens',
  metricKind: 'balance',
  credentialFields: [
    {
      key: 'apiKey',
      label: 'API Key',
      secret: true,
      placeholder: 'jina_...',
    },
  ],
  credentialHint:
    'Uses POST billing.jina.ai/api/v1/api_keys/lookup to read available token balance.',
  async fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult> {
    const apiKey = credentials.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Missing Jina.ai API key');
    }

    const res = await http.request({
      url: JINA_LOOKUP_URL,
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ api_keys: [apiKey] }),
    });

    if (res.status === 401 || res.status === 403) {
      throw new Error('Invalid Jina.ai API key');
    }
    if (res.status !== 200) {
      throw new Error(`Jina.ai HTTP ${res.status}`);
    }

    let parsed: JinaLookupResponse;
    try {
      parsed = JSON.parse(res.body) as JinaLookupResponse;
    } catch {
      throw new Error('Invalid JSON from Jina.ai');
    }

    const entry = parsed.data?.[0];
    if (!entry) {
      throw new Error('Invalid Jina.ai API key');
    }

    const balance = entry.wallet?.total_balance;
    if (typeof balance !== 'number' || !Number.isFinite(balance)) {
      throw new Error('Missing wallet.total_balance in Jina.ai response');
    }

    return {
      balanceUsd: Math.max(0, balance),
      unit: 'tokens',
      note: 'Tokens left',
    };
  },
};
