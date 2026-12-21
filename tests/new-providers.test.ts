import { describe, expect, it, vi } from 'vitest';
import { anthropicProvider } from '../src/core/providers/anthropic.js';
import { firecrawlProvider } from '../src/core/providers/firecrawl.js';
import { jinaProvider } from '../src/core/providers/jina.js';
import { openAiProvider } from '../src/core/providers/openai.js';
import type { HttpClient } from '../src/core/types.js';

describe('openAiProvider', () => {
  it('sums monthly spend across buckets and pages', async () => {
    const http: HttpClient = {
      request: vi
        .fn()
        .mockResolvedValueOnce({
          status: 200,
          body: JSON.stringify({
            data: [
              { results: [{ amount: { value: 4.25, currency: 'usd' } }] },
              { results: [{ amount: { value: 1.75, currency: 'usd' } }] },
            ],
            has_more: true,
            next_page: 'page_2',
          }),
        })
        .mockResolvedValueOnce({
          status: 200,
          body: JSON.stringify({
            data: [{ results: [{ amount: { value: 3.5, currency: 'usd' } }] }],
            has_more: false,
            next_page: null,
          }),
        }),
    };

    const res = await openAiProvider.fetchBalance(
      { apiKey: 'sk-admin-test' },
      http,
    );
    expect(res).toEqual({ balanceUsd: 9.5, unit: 'usd', note: 'Month spend' });
    expect(http.request).toHaveBeenCalledTimes(2);
  });

  it('throws helpful error on 403 non-admin key', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({ status: 403, body: '{}' }),
    };
    await expect(
      openAiProvider.fetchBalance({ apiKey: 'sk-regular' }, http),
    ).rejects.toThrow(/Admin API key/i);
  });
});

describe('anthropicProvider', () => {
  it('sums monthly spend converting cents to USD', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          data: [
            { results: [{ amount: '123.45' }, { amount: '76.55' }] },
            { amount: '500.00' },
          ],
          has_more: false,
          next_page: null,
        }),
      }),
    };

    const res = await anthropicProvider.fetchBalance(
      { apiKey: 'sk-ant-admin-test' },
      http,
    );
    expect(res.balanceUsd).toBeCloseTo(7.0, 4);
    expect(res.unit).toBe('usd');
    expect(res.note).toBe('Month spend');
  });

  it('throws on 401', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({ status: 401, body: '{}' }),
    };
    await expect(
      anthropicProvider.fetchBalance({ apiKey: 'bad' }, http),
    ).rejects.toThrow(/Invalid Anthropic API key/i);
  });
});

describe('firecrawlProvider', () => {
  it('reads remainingCredits from /v2/team/credit-usage', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          success: true,
          data: { remainingCredits: 12500, planCredits: 100000 },
        }),
      }),
    };

    const res = await firecrawlProvider.fetchBalance(
      { apiKey: 'fc-test' },
      http,
    );
    expect(res).toEqual({
      balanceUsd: 12500,
      unit: 'credits',
      note: 'Credits left',
    });
  });
});

describe('jinaProvider', () => {
  it('reads wallet.total_balance tokens via billing lookup POST', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          data: [{ wallet: { total_balance: 9_850_000 } }],
        }),
      }),
    };

    const res = await jinaProvider.fetchBalance(
      { apiKey: 'jina_test123' },
      http,
    );
    expect(res).toEqual({
      balanceUsd: 9_850_000,
      unit: 'tokens',
      note: 'Tokens left',
    });
    expect(http.request).toHaveBeenCalledWith({
      url: 'https://billing.jina.ai/api/v1/api_keys/lookup',
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ api_keys: ['jina_test123'] }),
    });
  });

  it('throws on null entry (invalid key)', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({ data: [null] }),
      }),
    };

    await expect(
      jinaProvider.fetchBalance({ apiKey: 'jina_bad' }, http),
    ).rejects.toThrow(/Invalid Jina\.ai API key/i);
  });
});
