import { describe, it, expect, beforeEach } from 'vitest';
import {
  getStoredToken,
  setStoredToken,
  removeStoredToken,
  resolveUrl,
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

