import { describe, expect, it, vi } from 'vitest';
import { dataForSeoProvider } from '../src/core/providers/dataforseo.js';
import type { HttpClient } from '../src/core/types.js';

describe('dataForSeoProvider', () => {
  it('fetches money.balance with Basic Auth', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          status_code: 20000,
          status_message: 'Ok.',
          tasks: [
            {
              status_code: 20000,
              result: [{ money: { balance: 42.5 } }],
            },
          ],
        }),
      }),
    };

    const result = await dataForSeoProvider.fetchBalance(
      { login: 'user@example.com', password: 'secret' },
      http,
    );

    expect(result).toEqual({ balanceUsd: 42.5 });
    expect(http.request).toHaveBeenCalledWith({
      url: 'https://api.dataforseo.com/v3/appendix/user_data',
      method: 'GET',
      headers: {
        Authorization: 'Basic dXNlckBleGFtcGxlLmNvbTpzZWNyZXQ=',
        Accept: 'application/json',
      },
    });
  });

  it('throws on 401 invalid credentials', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({ status: 401, body: '{}' }),
    };

    await expect(
      dataForSeoProvider.fetchBalance({ login: 'a', password: 'b' }, http),
    ).rejects.toThrow(/Invalid DataForSEO credentials/i);
  });

  it('throws on DataForSEO API-level error status_code', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          status_code: 40100,
          status_message: 'You are not authorized to access this resource.',
        }),
      }),
    };

    await expect(
      dataForSeoProvider.fetchBalance({ login: 'a', password: 'b' }, http),
    ).rejects.toThrow(/not authorized/i);
  });

  it('throws when credentials are incomplete', async () => {
    const http: HttpClient = { request: vi.fn() };
    await expect(
      dataForSeoProvider.fetchBalance({ login: 'user@example.com' }, http),
    ).rejects.toThrow(/Missing DataForSEO/i);
  });
});
