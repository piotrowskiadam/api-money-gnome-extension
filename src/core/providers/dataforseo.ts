import { encodeBase64 } from '../format.js';
import type { HttpClient, ProviderBalanceResult, ProviderDefinition } from '../types.js';

const USER_DATA_URL = 'https://api.dataforseo.com/v3/appendix/user_data';

interface DataForSeoResponse {
  status_code?: number;
  status_message?: string;
  tasks?: Array<{
    status_code?: number;
    status_message?: string;
    result?: Array<{
      money?: {
        balance?: number;
      };
    }>;
  }>;
}

export const dataForSeoProvider: ProviderDefinition = {
  id: 'dataforseo',
  displayName: 'DataForSEO',
  domain: 'dataforseo.com',
  iconFile: 'dataforseo.png',
  billingUrl: 'https://app.dataforseo.com/billing',
  credentialFields: [
    {
      key: 'login',
      label: 'API Login (Email)',
      secret: false,
      placeholder: 'you@example.com',
    },
    {
      key: 'password',
      label: 'API Password',
      secret: true,
      placeholder: 'DataForSEO API password',
    },
  ],
  credentialHint:
    'Uses the zero-cost /v3/appendix/user_data endpoint with HTTP Basic Auth.',
  async fetchBalance(
    credentials: Record<string, string>,
    http: HttpClient,
  ): Promise<ProviderBalanceResult> {
    const login = credentials.login?.trim();
    const password = credentials.password?.trim();
    if (!login || !password) {
      throw new Error('Missing DataForSEO login or API password');
    }

    const token = encodeBase64(`${login}:${password}`);
    const res = await http.request({
      url: USER_DATA_URL,
      method: 'GET',
      headers: {
        Authorization: `Basic ${token}`,
        Accept: 'application/json',
      },
    });

    if (res.status === 401 || res.status === 403) {
      throw new Error('Invalid DataForSEO credentials');
    }
    if (res.status !== 200) {
      throw new Error(`DataForSEO HTTP ${res.status}`);
    }

    let parsed: DataForSeoResponse;
    try {
      parsed = JSON.parse(res.body) as DataForSeoResponse;
    } catch {
      throw new Error('Invalid JSON from DataForSEO');
    }

    if (parsed.status_code !== 20000) {
      throw new Error(
        parsed.status_message || `DataForSEO error ${parsed.status_code ?? 'unknown'}`,
      );
    }

    const task = parsed.tasks?.[0];
    if (!task || task.status_code !== 20000) {
      throw new Error(
        task?.status_message || `DataForSEO task error ${task?.status_code ?? 'unknown'}`,
      );
    }

    const balance = task.result?.[0]?.money?.balance;
    if (typeof balance !== 'number' || !Number.isFinite(balance)) {
      throw new Error('Missing money.balance in DataForSEO response');
    }

    return { balanceUsd: balance };
  },
};
