import type { HttpClient, ProviderBalanceResult, ProviderDefinition } from '../types.js';

const CREDITS_URL = 'https://openrouter.ai/api/v1/credits';
const KEY_URL = 'https://openrouter.ai/api/v1/key';

interface OpenRouterCreditsResponse {
  data?: {
    total_credits?: number;
    total_usage?: number;
  };
}

interface OpenRouterKeyResponse {
  data?: {
    limit_remaining?: number | null;
  };
}

export const openRouterProvider: ProviderDefinition = {
  id: 'openrouter',
  displayName: 'OpenRouter',
  domain: 'openrouter.ai',
  iconFile: 'openrouter.png',
  billingUrl: 'https://openrouter.ai/credits',
  credentialFields: [
    {
      key: 'apiKey',
      label: 'API / Management Key',
      secret: true,
      placeholder: 'sk-or-v1-...',
    },
  ],
  credentialHint:
    'Use an OpenRouter Management Key for full account balance. Standard inference keys fall back to key credit limit if set.',
  async fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult> {
    const apiKey = credentials.apiKey?.trim();
    if (!apiKey) {
      throw new Error('Missing OpenRouter API key');
    }

    const headers = {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
    };

    const creditsRes = await http.request({
      url: CREDITS_URL,
      method: 'GET',
      headers,
    });

    if (creditsRes.status === 200) {
      let parsed: OpenRouterCreditsResponse;
      try {
        parsed = JSON.parse(creditsRes.body) as OpenRouterCreditsResponse;
      } catch {
        throw new Error('Invalid JSON from OpenRouter /credits');
      }
      const totalCredits = parsed.data?.total_credits;
      const totalUsage = parsed.data?.total_usage;
      if (
        typeof totalCredits !== 'number' ||
        !Number.isFinite(totalCredits) ||
        typeof totalUsage !== 'number' ||
        !Number.isFinite(totalUsage)
      ) {
        throw new Error('Unexpected OpenRouter /credits response shape');
      }
      return {
        balanceUsd: Math.max(0, totalCredits - totalUsage),
      };
    }

    if (creditsRes.status === 401) {
      throw new Error('Invalid OpenRouter API key');
    }

    if (creditsRes.status === 403) {
      const keyRes = await http.request({
        url: KEY_URL,
        method: 'GET',
        headers,
      });
      if (keyRes.status === 200) {
        try {
          const keyParsed = JSON.parse(keyRes.body) as OpenRouterKeyResponse;
          const remaining = keyParsed.data?.limit_remaining;
          if (typeof remaining === 'number' && Number.isFinite(remaining)) {
            return {
              balanceUsd: Math.max(0, remaining),
              note: 'Key limit',
            };
          }
        } catch {
          // Fall through to helpful error below
        }
      }
      throw new Error(
        'Requires OpenRouter Management Key (or a key with a credit limit)',
      );
    }

    throw new Error(`OpenRouter HTTP ${creditsRes.status}`);
  },
};
