import type {
  HttpClient,
  ProviderBalanceResult,
  ProviderDefinition,
} from '../types.js';

const COST_REPORT_URL = 'https://api.anthropic.com/v1/organizations/cost_report';

interface AnthropicCostBucket {
  amount?: string | number;
  results?: Array<{
    amount?: string | number;
  }>;
}

interface AnthropicCostResponse {
  data?: AnthropicCostBucket[];
  has_more?: boolean;
  next_page?: string | null;
}

function getMonthStartIso(now = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0),
  ).toISOString();
}

function parseCentsToUsd(raw: string | number | undefined): number {
  if (raw === undefined) return 0;
  const num = typeof raw === 'number' ? raw : Number.parseFloat(raw);
  return Number.isFinite(num) ? num / 100 : 0;
}

export const anthropicProvider: ProviderDefinition = {
  id: 'anthropic',
  displayName: 'Anthropic',
  domain: 'anthropic.com',
  iconFile: 'anthropic.png',
  billingUrl: 'https://console.anthropic.com/settings/billing',
  unit: 'usd',
  metricKind: 'spend',
  credentialFields: [
    {
      key: 'apiKey',
      label: 'Admin API Key',
      secret: true,
      placeholder: 'sk-ant-admin...',
    },
  ],
  credentialHint:
    'Requires an Anthropic Admin API key (sk-ant-admin...). Shows current UTC month spend.',
  async fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult> {
    const apiKey = credentials.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Missing Anthropic Admin API key');
    }

    const startingAt = getMonthStartIso();
    let totalUsd = 0;
    let nextPage: string | null = null;

    for (let page = 0; page < 5; page++) {
      let query = `starting_at=${encodeURIComponent(startingAt)}&limit=31`;
      if (nextPage) {
        query += `&page=${encodeURIComponent(nextPage)}`;
      }

      const res = await http.request({
        url: `${COST_REPORT_URL}?${query}`,
        method: 'GET',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          Accept: 'application/json',
        },
      });

      if (res.status === 401) {
        throw new Error('Invalid Anthropic API key');
      }
      if (res.status === 403) {
        throw new Error('Requires Anthropic Admin API key (sk-ant-admin...)');
      }
      if (res.status !== 200) {
        throw new Error(`Anthropic HTTP ${res.status}`);
      }

      let parsed: AnthropicCostResponse;
      try {
        parsed = JSON.parse(res.body) as AnthropicCostResponse;
      } catch {
        throw new Error('Invalid JSON from Anthropic /cost_report');
      }

      for (const bucket of parsed.data ?? []) {
        if (Array.isArray(bucket.results) && bucket.results.length > 0) {
          for (const item of bucket.results) {
            totalUsd += parseCentsToUsd(item.amount);
          }
        } else if (bucket.amount !== undefined) {
          totalUsd += parseCentsToUsd(bucket.amount);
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
