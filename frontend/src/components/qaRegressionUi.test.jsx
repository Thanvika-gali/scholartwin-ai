import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

const apiMocks = vi.hoisted(() => ({
  fetchFolderTreeApi: vi.fn(),
  fetchFoldersApi: vi.fn(),
  fetchCollectionsApi: vi.fn(),
  fetchSuggestionsApi: vi.fn(),
  fetchKnowledgeResourcesApi: vi.fn(),
  searchKnowledgeApi: vi.fn(),
  checkDuplicateDocumentApi: vi.fn(),
  uploadDocumentApi: vi.fn(),
  createCareerAction: vi.fn(),
  updateCareerAction: vi.fn(),
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { fullName: 'QA User', email: 'qa@test.edu' },
    logout: vi.fn(),
  }),
}));

vi.mock('../context/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}));

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchFolderTreeApi: apiMocks.fetchFolderTreeApi,
    fetchFoldersApi: apiMocks.fetchFoldersApi,
    fetchCollectionsApi: apiMocks.fetchCollectionsApi,
    fetchSuggestionsApi: apiMocks.fetchSuggestionsApi,
    fetchKnowledgeResourcesApi: apiMocks.fetchKnowledgeResourcesApi,
    searchKnowledgeApi: apiMocks.searchKnowledgeApi,
    checkDuplicateDocumentApi: apiMocks.checkDuplicateDocumentApi,
    uploadDocumentApi: apiMocks.uploadDocumentApi,
    createCareerAction: apiMocks.createCareerAction,
    updateCareerAction: apiMocks.updateCareerAction,
  };
});

import Sidebar from './Sidebar';
import AddEditActionModal from './career/AddEditActionModal';
import KnowledgeHubPage from '../pages/KnowledgeHubPage';
import AiTwinChatTab from './intelligence/AiTwinChatTab';
import DocumentUploadModal from './DocumentUploadModal';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

async function flushEffects() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('QA Regression UI Components', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    vi.clearAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('Sidebar renders Knowledge Hub and Intelligence links with active-route highlighting and onClose handler', async () => {
    const onClose = vi.fn();
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/knowledge-hub']}>
          <Sidebar isOpen={true} onClose={onClose} />
        </MemoryRouter>
      );
    });

    const khLink = container.querySelector('a[href="/knowledge-hub"]');
    const intelLink = container.querySelector('a[href="/intelligence"]');

    expect(khLink).not.toBeNull();
    expect(intelLink).not.toBeNull();
    expect(khLink.textContent).toContain('Knowledge Hub');
    expect(intelLink.textContent).toContain('Intelligence');
    expect(khLink.className).toContain('bg-brand-teal');

    await act(async () => {
      intelLink.click();
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('AddEditActionModal maps relatedSkillOrRole and suggestedDeadline in both edit prefill and create submission', async () => {
    apiMocks.createCareerAction.mockResolvedValue({ id: 10, title: 'Learn Kafka' });
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <AddEditActionModal
          isOpen={true}
          onClose={onClose}
          onSuccess={onSuccess}
          initialData={null}
        />
      );
    });

    const titleInput = container.querySelector('input[placeholder*="Dynamic Programming"]');
    const skillInput = container.querySelector('input[placeholder*="SDE, Docker, Redis"]');
    const dateInput = container.querySelector('input[type="date"]');
    const form = container.querySelector('form');

    const setInputValue = (input, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setInputValue(titleInput, 'Learn Kafka');
      setInputValue(skillInput, 'Backend Systems');
      setInputValue(dateInput, '2026-12-20');
    });

    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    await flushEffects();

    expect(apiMocks.createCareerAction).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Learn Kafka',
        description: null,
        relatedSkillOrRole: 'Backend Systems',
        suggestedDeadline: '2026-12-20',
      })
    );
    const submittedPayload = apiMocks.createCareerAction.mock.calls[0][0];
    expect(submittedPayload).not.toHaveProperty('targetRoleOrSkill');
    expect(submittedPayload).not.toHaveProperty('dueDate');
  });

  it('KnowledgeHubPage renders search results, empty search state, and shows Alert (not EmptyState) on search error', async () => {
    apiMocks.fetchFolderTreeApi.mockResolvedValue([]);
    apiMocks.fetchFoldersApi.mockResolvedValue([]);
    apiMocks.fetchCollectionsApi.mockResolvedValue([]);
    apiMocks.fetchSuggestionsApi.mockResolvedValue([]);
    apiMocks.fetchKnowledgeResourcesApi.mockResolvedValue([]);
    apiMocks.searchKnowledgeApi.mockResolvedValueOnce({
      resources: [
        { id: 1, resourceType: 'NOTE', title: 'Distributed Raft Note', updatedAt: '2026-12-01T00:00:00Z' },
      ],
      totalCount: 1,
    });

    await act(async () => {
      root.render(
        <MemoryRouter>
          <KnowledgeHubPage />
        </MemoryRouter>
      );
    });
    await flushEffects();

    const searchInput = container.querySelector('input[placeholder*="Search documents"]');
    const setInputValue = (input, value) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    await act(async () => {
      setInputValue(searchInput, 'Raft');
    });
    await flushEffects();

    expect(container.textContent).toContain('Distributed Raft Note');

    // Empty search result shows empty state
    apiMocks.searchKnowledgeApi.mockResolvedValueOnce({ resources: [], totalCount: 0 });
    await act(async () => {
      setInputValue(searchInput, 'NoSuchMatch');
    });
    await flushEffects();
    expect(container.textContent).toContain('No academic resources found');

    // Search failure shows error banner and does NOT pretend to be empty results
    apiMocks.searchKnowledgeApi.mockRejectedValueOnce(new Error('Search service unavailable'));
    await act(async () => {
      setInputValue(searchInput, 'CrashQuery');
    });
    await flushEffects();
    expect(container.textContent).toContain('Search service unavailable');
    expect(container.textContent).not.toContain('No academic resources found');
  });

  it('AiTwinChatTab renders providerNotice warning and document page citations clearly', async () => {
    await act(async () => {
      root.render(
        <AiTwinChatTab
          chatHistory={[
            {
              id: 'u-1',
              sender: 'USER',
              message: 'Give me 2 most important patterns for Google interview from notes',
            },
            {
              id: 'a-1',
              sender: 'ASSISTANT',
              providerNotice: 'Live Gemini AI authentication failed (HTTP 403). Showing grounded fallback output.',
              message: '1. **Sliding Window** ([DSA_Notes.pdf, pp. 4-5])',
              citations: [
                {
                  documentTitle: 'DSA_Notes.pdf',
                  startPage: 4,
                  endPage: 5,
                  excerpt: 'Sliding Window optimizes subarray scans.',
                },
              ],
            },
          ]}
          isLoading={false}
          onSendMessage={vi.fn()}
          onClearHistory={vi.fn()}
        />
      );
    });

    expect(container.textContent).toContain('Live Gemini AI authentication failed (HTTP 403)');
    expect(container.textContent).toContain('DSA_Notes.pdf (p. 4-5)');
  });

  it('DocumentUploadModal skips duplicate-check re-upload for large PDFs (> 5 MB) while keeping pre-flight check for small files', async () => {
    apiMocks.fetchFoldersApi.mockResolvedValue([]);
    apiMocks.checkDuplicateDocumentApi.mockResolvedValue({ duplicate: false });

    await act(async () => {
      root.render(
        <DocumentUploadModal
          isOpen={true}
          onClose={vi.fn()}
          onSuccess={vi.fn()}
        />
      );
    });
    await flushEffects();

    const fileInput = container.querySelector('input[type="file"]');
    expect(fileInput).not.toBeNull();

    // Simulate selecting a 43.2 MB PDF without allocating 43MB buffer
    const largePdf = new File(['%PDF-1.4\n'], 'Advanced Java Notes (1).pdf', { type: 'application/pdf' });
    Object.defineProperty(largePdf, 'size', { value: Math.round(43.2 * 1024 * 1024) });

    await act(async () => {
      Object.defineProperty(fileInput, 'files', { value: [largePdf], configurable: true });
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flushEffects();

    expect(apiMocks.checkDuplicateDocumentApi).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Advanced Java Notes (1).pdf');

    // Clear selection and select a small 1 KB file -> pre-flight duplicate check should run
    const removeBtn = container.querySelector('button[title="Remove file"]');
    expect(removeBtn).not.toBeNull();
    await act(async () => {
      removeBtn.click();
    });
    await flushEffects();

    const smallInput = container.querySelector('input[type="file"]');
    const smallPdf = new File(['%PDF-1.4\n'], 'small_notes.pdf', { type: 'application/pdf' });
    await act(async () => {
      Object.defineProperty(smallInput, 'files', { value: [smallPdf], configurable: true });
      smallInput.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await flushEffects();

    expect(apiMocks.checkDuplicateDocumentApi).toHaveBeenCalledTimes(1);
  });
});
