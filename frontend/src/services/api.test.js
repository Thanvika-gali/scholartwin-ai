import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getStoredToken,
  setStoredToken,
  removeStoredToken,
  resolveUrl,
  fetchCurrentUserApi,
  sendChatMessageApi,
} from './api';

describe('Frontend API Token Storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('stores and retrieves token from localStorage', () => {
    expect(getStoredToken()).toBeNull();
    setStoredToken('test_jwt_token_123');
    expect(getStoredToken()).toBe('test_jwt_token_123');
  });

  it('removes token properly', () => {
    setStoredToken('token_to_remove');
    removeStoredToken();
    expect(getStoredToken()).toBeNull();
  });

  it('calling setStoredToken with null removes token', () => {
    setStoredToken('token_active');
    setStoredToken(null);
    expect(getStoredToken()).toBeNull();
  });
});

describe('Frontend API URL Resolution', () => {
  it('returns empty string for empty input', () => {
    expect(resolveUrl('')).toBe('');
    expect(resolveUrl(null)).toBe('');
  });

  it('preserves absolute URLs', () => {
    expect(resolveUrl('https://api.example.com/v1/test')).toBe('https://api.example.com/v1/test');
    expect(resolveUrl('http://localhost:8080/api/health')).toBe('http://localhost:8080/api/health');
  });

  it('resolves relative endpoint properly', () => {
    const res = resolveUrl('/api/health');
    expect(res).toContain('/api/health');
  });
});

describe('Frontend API Cold-Start Resilience & Friendly Errors', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('retries idempotent GET requests when backend returns 503 during wakeup', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        headers: { get: () => 'text/html' },
        text: async () => 'Service Unavailable',
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ id: 1, email: 'scholar@test.edu' }),
      });

    vi.stubGlobal('fetch', fetchMock);
    const promise = fetchCurrentUserApi();
    await vi.advanceTimersByTimeAsync(2000);
    const data = await promise;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data.email).toBe('scholar@test.edu');
  });

  it('translates browser Failed to fetch TypeError into a friendly message on POST without retrying', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendChatMessageApi({ prompt: 'Hi' })).rejects.toThrow(
      /Unable to reach the server right now/i
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('formats 502 gateway errors cleanly instead of dumping raw HTML', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 502,
      headers: { get: () => 'text/html' },
      text: async () => '<html><body>502 Bad Gateway</body></html>',
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendChatMessageApi({ prompt: 'Hi' })).rejects.toThrow(
      /temporarily waking up or restarting \(HTTP 502\)/i
    );
  });
});

