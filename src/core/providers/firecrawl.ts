import type {
  HttpClient,
  ProviderBalanceResult,
  ProviderDefinition,
} from '../types.js';

const CREDIT_USAGE_URL = 'https://api.firecrawl.dev/v2/team/credit-usage';

interface FirecrawlCreditResponse {
  success?: boolean;
  data?: {
    remainingCredits?: number;
    remaining_credits?: number;
    planCredits?: number;
  };
  error?: string;
}

export const firecrawlProvider: ProviderDefinition = {
  id: 'firecrawl',
  displayName: 'Firecrawl',
  domain: 'firecrawl.dev',
  iconFile: 'firecrawl.png',
  billingUrl: 'https://www.firecrawl.dev/app/usage',
  unit: 'credits',
  metricKind: 'balance',
  credentialFields: [
    {
      key: 'apiKey',
      label: 'API Key',
      secret: true,
      placeholder: 'fc-...',
    },
  ],
  credentialHint:
    'Uses GET /v2/team/credit-usage to show remaining Firecrawl credits.',
  async fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult> {
    const apiKey = credentials.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Missing Firecrawl API key');
    }

    const res = await http.request({
      url: CREDIT_USAGE_URL,
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
    });

    if (res.status === 401 || res.status === 403) {
      let serverMsg: string | undefined;
      try {
        const errBody = JSON.parse(res.body) as FirecrawlCreditResponse;
        serverMsg = errBody.error;
      } catch {
        // ignore
      }
      throw new Error(serverMsg || 'Invalid Firecrawl API key');
    }
    if (res.status !== 200) {
      throw new Error(`Firecrawl HTTP ${res.status}`);
    }

    let parsed: FirecrawlCreditResponse;
    try {
      parsed = JSON.parse(res.body) as FirecrawlCreditResponse;
    } catch {
      throw new Error('Invalid JSON from Firecrawl');
    }

    const remaining =
      parsed.data?.remainingCredits ?? parsed.data?.remaining_credits;
    if (typeof remaining !== 'number' || !Number.isFinite(remaining)) {
      throw new Error(
        parsed.error || 'Missing remainingCredits in Firecrawl response',
      );
    }

    return {
      balanceUsd: Math.max(0, remaining),
      unit: 'credits',
      note: 'Credits left',
    };
  },
};
