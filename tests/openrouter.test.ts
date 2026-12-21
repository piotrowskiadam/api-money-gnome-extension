import { describe, expect, it, vi } from 'vitest';
import { openRouterProvider } from '../src/core/providers/openrouter.js';
import type { HttpClient } from '../src/core/types.js';

describe('openRouterProvider', () => {
  it('computes remaining balance from /api/v1/credits', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          data: { total_credits: 100.5, total_usage: 31.08 },
        }),
      }),
    };

    const result = await openRouterProvider.fetchBalance(
      { apiKey: 'sk-or-v1-test' },
      http,
    );

    expect(result.balanceUsd).toBeCloseTo(69.42, 4);
    expect(result.note).toBeUndefined();
    expect(http.request).toHaveBeenCalledWith({
      url: 'https://openrouter.ai/api/v1/credits',
      method: 'GET',
      headers: {
        Authorization: 'Bearer sk-or-v1-test',
        Accept: 'application/json',
      },
    });
  });

  it('clamps negative remaining balance to 0', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({
        status: 200,
        body: JSON.stringify({
          data: { total_credits: 10, total_usage: 12.5 },
        }),
      }),
    };

    const result = await openRouterProvider.fetchBalance(
      { apiKey: 'sk-or-v1-test' },
      http,
    );

    expect(result.balanceUsd).toBe(0);
  });

  it('falls back to /api/v1/key limit_remaining on 403', async () => {
    const http: HttpClient = {
      request: vi
        .fn()
        .mockResolvedValueOnce({ status: 403, body: '{"error":"Forbidden"}' })
        .mockResolvedValueOnce({
          status: 200,
          body: JSON.stringify({ data: { limit_remaining: 15.25 } }),
        }),
    };

    const result = await openRouterProvider.fetchBalance(
      { apiKey: 'sk-or-v1-inference' },
      http,
    );

    expect(result).toEqual({ balanceUsd: 15.25, note: 'Key limit' });
  });

  it('throws helpful error when 403 and key has no credit limit', async () => {
    const http: HttpClient = {
      request: vi
        .fn()
        .mockResolvedValueOnce({ status: 403, body: '{}' })
        .mockResolvedValueOnce({
          status: 200,
          body: JSON.stringify({ data: { limit_remaining: null } }),
        }),
    };

    await expect(
      openRouterProvider.fetchBalance({ apiKey: 'sk-or-v1-inference' }, http),
    ).rejects.toThrow(/Management Key/i);
  });

  it('throws on 401 invalid API key', async () => {
    const http: HttpClient = {
      request: vi.fn().mockResolvedValue({ status: 401, body: '{}' }),
    };

    await expect(
      openRouterProvider.fetchBalance({ apiKey: 'bad' }, http),
    ).rejects.toThrow(/Invalid OpenRouter API key/i);
  });

  it('throws when API key is missing', async () => {
    const http: HttpClient = { request: vi.fn() };
    await expect(openRouterProvider.fetchBalance({}, http)).rejects.toThrow(
      /Missing OpenRouter API key/i,
    );
  });
});
