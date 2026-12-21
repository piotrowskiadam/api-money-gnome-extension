import type {
  HttpClient,
  ProviderBalanceResult,
  ProviderDefinition,
} from '../types.js';

const COSTS_BASE_URL = 'https://api.openai.com/v1/organization/costs';

interface OpenAiCostsResponse {
  data?: Array<{
    results?: Array<{
      amount?: {
        value?: number;
        currency?: string;
      };
    }>;
  }>;
  has_more?: boolean;
  next_page?: string | null;
}

function getMonthStartUnixSeconds(now = new Date()): number {
  return Math.floor(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0) / 1000,
  );
}

export const openAiProvider: ProviderDefinition = {
  id: 'openai',
  displayName: 'OpenAI',
  domain: 'openai.com',
  iconFile: 'openai.png',
  billingUrl: 'https://platform.openai.com/settings/organization/billing/overview',
  unit: 'usd',
  metricKind: 'spend',
  credentialFields: [
    {
      key: 'apiKey',
      label: 'Admin API Key',
      secret: true,
      placeholder: 'sk-admin-...',
    },
  ],
  credentialHint:
    'Requires an OpenAI Organization Admin API key (sk-admin-...). Shows current UTC month spend.',
  async fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult> {
    const apiKey = credentials.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Missing OpenAI Admin API key');
    }

    const startTime = getMonthStartUnixSeconds();
    let totalUsd = 0;
    let nextPage: string | null = null;

    for (let page = 0; page < 5; page++) {
      let query = `start_time=${encodeURIComponent(String(startTime))}&limit=31`;
      if (nextPage) {
        query += `&page=${encodeURIComponent(nextPage)}`;
      }

      const res = await http.request({
        url: `${COSTS_BASE_URL}?${query}`,
        method: 'GET',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
      });

      if (res.status === 401) {
        throw new Error('Invalid OpenAI API key');
      }
      if (res.status === 403) {
        throw new Error('Requires OpenAI Admin API key (sk-admin-...)');
      }
      if (res.status !== 200) {
        throw new Error(`OpenAI HTTP ${res.status}`);
      }

      let parsed: OpenAiCostsResponse;
      try {
        parsed = JSON.parse(res.body) as OpenAiCostsResponse;
      } catch {
        throw new Error('Invalid JSON from OpenAI /organization/costs');
      }

      for (const bucket of parsed.data ?? []) {
        for (const item of bucket.results ?? []) {
          const val = item.amount?.value;
          if (typeof val === 'number' && Number.isFinite(val)) {
            totalUsd += val;
          }
        }
      }

      if (!parsed.has_more || !parsed.next_page) {
        break;
      }
      nextPage = parsed.next_page;
    }

    return {
      balanceUsd: totalUsd,
      unit: 'usd',
      note: 'Month spend',
    };
  },
};
