import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  getStoredToken,
  setStoredToken,
  removeStoredToken,
  resolveUrl,
  fetchCurrentUserApi,
  loginApi,
  registerApi,
  sendChatMessageApi,
  warmUpBackendApi,
  searchKnowledgeApi,
  fetchFolderTreeApi,
  connectResourceApi,
  disconnectResourceApi,
  moveResourceApi,
  moveFolderApi,
  bulkOrganizeApi,
  uploadResumeApi,
  uploadDocumentApi,
  DEFAULT_UPLOAD_TIMEOUT_MS,
  fetchResumeAnalysis,
  regenerateDocumentIntelligenceApi,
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

  it('translates browser Failed to fetch TypeError into an accurate network/outage message on POST without retrying', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendChatMessageApi({ prompt: 'Hi' })).rejects.toThrow(
      /Unable to reach the server right now.*offline, deploying, blocked by CORS, or starting up/i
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

  it('warmUpBackendApi resolves safely to false without throwing when server is unreachable', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    const promise = warmUpBackendApi();
    await vi.advanceTimersByTimeAsync(10000);
    const result = await promise;

    expect(result).toBe(false);
  });

  it('loginApi waits past default 60s mutation window for waking servers before timing out', async () => {
    const fetchMock = vi.fn().mockImplementation(
      (_url, options) =>
        new Promise((_, reject) => {
          options.signal.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    );
    vi.stubGlobal('fetch', fetchMock);

    let settled = false;
    const loginPromise = loginApi('scholar@test.edu', 'Pass1234!').catch((err) => {
      settled = true;
      return err;
    });

    await vi.advanceTimersByTimeAsync(65000);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(35000);
    const err = await loginPromise;
    expect(settled).toBe(true);
    expect(err.message).toMatch(/timed out/i);
  });

  it('registerApi respects DEFAULT_AUTH_TIMEOUT_MS and does not retry failed POST requests', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      headers: { get: () => 'application/json' },
      json: async () => ({ message: 'Service starting' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(registerApi('Alice', 'alice@test.edu', 'Pass1234!')).rejects.toThrow(/waking up/i);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('loginApi fails cleanly on 401 without treating failure as success or retrying', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: { get: () => 'application/json' },
      json: async () => ({ message: 'Invalid email or password.' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(loginApi('scholar@test.edu', 'WrongPass!')).rejects.toThrow('Invalid email or password.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Knowledge Hub, Career & Document API Contracts', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('searchKnowledgeApi sends ?query= param, parses KnowledgeSearchResponse, and rejects on failure', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: { get: () => 'application/json' },
        json: async () => ({ resources: [{ id: 1, resourceType: 'NOTE', title: 'Raft Notes' }], totalCount: 1 }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
        headers: { get: () => 'application/json' },
        json: async () => ({ message: 'Search backend error' }),
      });

    vi.stubGlobal('fetch', fetchMock);

    const res = await searchKnowledgeApi({ query: 'Raft', type: 'NOTE' });
    expect(res.resources).toHaveLength(1);
    const calledUrl = fetchMock.mock.calls[0][0];
    expect(calledUrl).toContain('/api/knowledge/search?');
    expect(calledUrl).toContain('query=Raft');
    expect(calledUrl).not.toContain('q=Raft');

    await expect(searchKnowledgeApi({ query: 'Fail' })).rejects.toThrow('Search backend error');
  });

  it('fetchFolderTreeApi requests /api/knowledge/folders?tree=true', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => [],
    });
    vi.stubGlobal('fetch', fetchMock);

    await fetchFolderTreeApi();
    expect(fetchMock.mock.calls[0][0]).toBe('/api/knowledge/folders?tree=true');
  });

  it('connectResourceApi and disconnectResourceApi call parameterized backend paths', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({ id: 9, targetType: 'NOTE', targetId: 12 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await connectResourceApi('DOCUMENT', 5, 'NOTE', 12, 'PREREQUISITE', 'Core concept');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/knowledge/resources/DOCUMENT/5/connect');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      targetType: 'NOTE',
      targetId: 12,
      relationType: 'PREREQUISITE',
      reason: 'Core concept',
    });

    await disconnectResourceApi('DOCUMENT', 5, 'NOTE', 12);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/knowledge/resources/DOCUMENT/5/connect/NOTE/12');
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE');
  });

  it('moveResourceApi, moveFolderApi, and bulkOrganizeApi match backend HTTP methods, paths, and DTOs', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({}),
    });
    vi.stubGlobal('fetch', fetchMock);

    await moveResourceApi('NOTE', 7, 3);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/knowledge/resources/NOTE/7/move?targetFolderId=3');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');

    await moveFolderApi(3, 1);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/knowledge/folders/3/move');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ targetParentId: 1 });

    await bulkOrganizeApi([10, 11], 'ACCEPT');
    expect(fetchMock.mock.calls[2][0]).toBe('/api/knowledge/organize');
    expect(fetchMock.mock.calls[2][1].method).toBe('POST');
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({ suggestionIds: [10, 11], action: 'ACCEPT' });
  });

  it('fetchResumeAnalysis and regenerateDocumentIntelligenceApi use canonical backend routes', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({}),
    });
    vi.stubGlobal('fetch', fetchMock);

    await fetchResumeAnalysis(42);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/career/resumes/42/analysis');

    await regenerateDocumentIntelligenceApi(9);
    expect(fetchMock.mock.calls[1][0]).toBe('/api/documents/9/regenerate-intelligence');
    expect(fetchMock.mock.calls[1][1].method).toBe('POST');
  });

  it('uploadResumeApi resolves relative XHR URL locally and prefixes VITE_API_BASE_URL in production', async () => {
    setStoredToken('jwt_test_abc');
    const xhrRecords = [];
    class MockXHR {
      constructor() {
        this.headers = {};
        this.upload = {};
        xhrRecords.push(this);
      }
      open(method, url) {
        this.method = method;
        this.url = url;
      }
      setRequestHeader(k, v) {
        this.headers[k] = v;
      }
      send() {
        if (this.upload.onprogress) {
          this.upload.onprogress({ lengthComputable: true, loaded: 50, total: 100 });
        }
        this.status = 201;
        this.responseText = JSON.stringify({ resume: { id: 1 } });
        this.onload();
      }
    }
    vi.stubGlobal('XMLHttpRequest', MockXHR);

    const progressValues = [];
    const fakeFile = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    await uploadResumeApi(fakeFile, 'QA Resume', (pct) => progressValues.push(pct));

    expect(xhrRecords[0].method).toBe('POST');
    expect(xhrRecords[0].url).toBe('/api/career/resumes');
    expect(xhrRecords[0].headers.Authorization).toBe('Bearer jwt_test_abc');
    expect(progressValues).toEqual([50]);

    vi.stubEnv('VITE_API_BASE_URL', 'https://backend.scholartwin.test/');
    vi.resetModules();
    const prodApi = await import('./api');
    await prodApi.uploadResumeApi(fakeFile, 'Prod Resume', () => {});
    expect(xhrRecords[1].url).toBe('https://backend.scholartwin.test/api/career/resumes');
  });

  it('uploadDocumentApi configures extended upload timeout (>= 300s) for large 40MB+ PDFs and translates network failure cleanly', async () => {
    expect(DEFAULT_UPLOAD_TIMEOUT_MS).toBeGreaterThanOrEqual(300000);
    setStoredToken('jwt_doc_token');
    const xhrRecords = [];
    class MockDocXHR {
      constructor() {
        this.headers = {};
        this.upload = {};
        xhrRecords.push(this);
      }
      open(method, url) {
        this.method = method;
        this.url = url;
      }
      setRequestHeader(k, v) {
        this.headers[k] = v;
      }
      send() {
        this.onerror();
      }
    }
    vi.stubGlobal('XMLHttpRequest', MockDocXHR);

    const fakePdf = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
    await expect(
      uploadDocumentApi(fakePdf, () => {})
    ).rejects.toThrow(/Unable to reach the server right now.*offline, deploying, blocked by CORS, or starting up/i);

    expect(xhrRecords[0].timeout).toBe(DEFAULT_UPLOAD_TIMEOUT_MS);
    expect(xhrRecords[0].method).toBe('POST');
    expect(xhrRecords[0].url).toBe('/api/documents');
  });
});

