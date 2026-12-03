import React, { useState, useRef, useEffect } from 'react';
import Modal from './ui/Modal';
import Button from './ui/Button';
import Alert from './ui/Alert';
import Badge from './ui/Badge';
import {
  uploadDocumentApi,
  fetchDocumentStatus,
  retryDocumentApi,
  checkDuplicateDocumentApi,
} from '../services/api';
import { validateDocumentFile, formatFileSize } from '../utils/documentValidation';

export default function DocumentUploadModal({
  isOpen,
  onClose,
  onUploaded,
  onUploadSuccess,
  folderId = null,
  allFolders = [],
  semesterId = null,
  subjectId = null,
  topicId = null,
  allSemesters = [],
  allSubjects = [],
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [format, setFormat] = useState(null);
  const [destinationFolderId, setDestinationFolderId] = useState(folderId ? String(folderId) : '');
  const [targetSemesterId, setTargetSemesterId] = useState(semesterId ? String(semesterId) : '');
  const [targetSubjectId, setTargetSubjectId] = useState(subjectId ? String(subjectId) : '');
  const [isDragging, setIsDragging] = useState(false);

  // Upload Lifecycle: 'IDLE' | 'UPLOADING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  const [uploadPhase, setUploadPhase] = useState('IDLE');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingStep, setProcessingStep] = useState('Initiating background extraction...');
  const [uploadedDoc, setUploadedDoc] = useState(null);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);
  const cancelRef = useRef(null);

  const handleSuccess = (doc) => {
    if (typeof onUploadSuccess === 'function') {
      onUploadSuccess(doc);
    } else if (typeof onUploaded === 'function') {
      onUploaded(doc);
    }
  };

  // Sync destinationFolderId, semesterId, subjectId when props change
  useEffect(() => {
    if (folderId != null) {
      setDestinationFolderId(String(folderId));
    } else {
      setDestinationFolderId('');
    }
    if (semesterId != null) {
      setTargetSemesterId(String(semesterId));
    } else {
      setTargetSemesterId('');
    }
    if (subjectId != null) {
      setTargetSubjectId(String(subjectId));
    } else {
      setTargetSubjectId('');
    }
  }, [folderId, semesterId, subjectId, isOpen]);

  const resetState = () => {
    setSelectedFile(null);
    setFormat(null);
    setIsDragging(false);
    setUploadPhase('IDLE');
    setUploadProgress(0);
    setProcessingStep('Initiating background extraction...');
    setUploadedDoc(null);
    setDuplicateWarning(null);
    setAllowDuplicate(false);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleClose = () => {
    if (uploadPhase === 'UPLOADING') return;
    if ((uploadPhase === 'PROCESSING' || uploadPhase === 'COMPLETED') && uploadedDoc) {
      handleSuccess(uploadedDoc);
    }
    resetState();
    onClose();
  };

  const handleFileSelection = async (file) => {
    setError('');
    setDuplicateWarning(null);
    setAllowDuplicate(false);

    const validation = validateDocumentFile(file);
    if (!validation.valid) {
      setError(validation.error);
      setSelectedFile(null);
      setFormat(null);
      return;
    }

    setSelectedFile(file);
    setFormat(validation.format);

    // Pre-flight duplicate check for small files only; large files (> 5 MB) are checked
    // server-side during the main upload to avoid transferring 40+ MB over the network twice.
    if (file.size <= 5 * 1024 * 1024) {
      try {
        const dupRes = await checkDuplicateDocumentApi(file);
        if (dupRes && dupRes.duplicate) {
          setDuplicateWarning({
            existingDocId: dupRes.existingDocumentId,
            existingFilename: dupRes.existingFilename,
          });
        }
      } catch {
        // Non-fatal pre-flight check
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFileSelection(e.target.files[0]);
    }
  };

  // Background Processing Poller
  useEffect(() => {
    if (uploadPhase !== 'PROCESSING' || !uploadedDoc?.id) return;

    const MAX_POLLS = 120; // 120 * 2.5s = 5 minutes for large PDFs
    const MAX_CONSECUTIVE_ERRORS = 5;
    let pollCount = 0;
    let consecutiveErrors = 0;
    let isCancelled = false;

    const pollInterval = setInterval(async () => {
      if (isCancelled) return;
      pollCount++;
      try {
        const statusRes = await fetchDocumentStatus(uploadedDoc.id);
        if (isCancelled) return;
        consecutiveErrors = 0;

        if (statusRes.status === 'COMPLETED') {
          clearInterval(pollInterval);
          setUploadedDoc(statusRes);
          setUploadPhase('COMPLETED');
          handleSuccess(statusRes);
        } else if (statusRes.status === 'FAILED') {
          clearInterval(pollInterval);
          setUploadedDoc(statusRes);
          setUploadPhase('FAILED');
          setError(statusRes.errorMessage || 'Document processing pipeline encountered an error.');
        } else if (pollCount >= MAX_POLLS) {
          clearInterval(pollInterval);
          if (uploadedDoc) {
            handleSuccess(uploadedDoc);
          }
          onClose();
        } else {
          // Dynamic status message progression
          if (pollCount <= 2) {
            setProcessingStep('Extracting document pages and OCR text...');
          } else if (pollCount <= 6) {
            setProcessingStep('Analyzing content & generating study topics...');
          } else {
            setProcessingStep('Indexing semantic chunks & academic metadata...');
          }
        }
      } catch (err) {
        consecutiveErrors++;
        console.warn('Transient status poll warning:', err);
        if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
          clearInterval(pollInterval);
          setUploadPhase('FAILED');
          setError(err?.message || 'Lost connection while checking document status. You can retry processing below.');
        }
      }
    }, 2500);

    return () => {
      isCancelled = true;
      clearInterval(pollInterval);
    };
  }, [uploadPhase, uploadedDoc?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile || uploadPhase !== 'IDLE') return;

    setError('');
    setUploadPhase('UPLOADING');
    setUploadProgress(0);

    try {
      const uploadOptions = {
        folderId: destinationFolderId ? Number(destinationFolderId) : null,
        semesterId: targetSemesterId ? Number(targetSemesterId) : null,
        subjectId: targetSubjectId ? Number(targetSubjectId) : null,
        topicId: topicId ? Number(topicId) : null,
        allowDuplicate,
        async: true,
        onCancelRef: cancelRef,
      };

      const response = await uploadDocumentApi(
        selectedFile,
        (percent) => {
          setUploadProgress(percent);
        },
        uploadOptions
      );

      setUploadedDoc(response);

      if (response.status === 'COMPLETED') {
        setUploadPhase('COMPLETED');
        handleSuccess(response);
      } else {
        setUploadPhase('PROCESSING');
        setProcessingStep('Document saved securely. Extracting text, analyzing OCR, and indexing...');
      }
    } catch (err) {
      if (err.message && err.message.includes('cancelled')) {
        resetState();
      } else if (err.message && err.message.toLowerCase().includes('identical content already exists')) {
        setDuplicateWarning({
          existingDocId: null,
          existingFilename: selectedFile.name,
        });
        setUploadPhase('IDLE');
        setError('');
      } else {
        setUploadPhase('FAILED');
        setError(err.message || 'Failed to upload document.');
      }
    }
  };

  const handleCancelUpload = () => {
    if (cancelRef.current) {
      cancelRef.current();
    }
    resetState();
  };

  const handleContinueInBackground = () => {
    if (uploadedDoc) {
      handleSuccess(uploadedDoc);
    }
    resetState();
    onClose();
  };

  const handleRetryProcessing = async () => {
    if (!uploadedDoc?.id) return;
    setError('');
    setUploadPhase('PROCESSING');
    setProcessingStep('Retrying extraction and chunking pipeline...');
    try {
      const retryRes = await retryDocumentApi(uploadedDoc.id);
      setUploadedDoc(retryRes);
      if (retryRes.status === 'COMPLETED') {
        setUploadPhase('COMPLETED');
        handleSuccess(retryRes);
      } else if (retryRes.status === 'FAILED') {
        setUploadPhase('FAILED');
        setError(retryRes.errorMessage || 'Document processing pipeline encountered an error.');
      }
    } catch (err) {
      setError(err.message || 'Failed to restart document processing.');
      setUploadPhase('FAILED');
    }
  };

  if (!isOpen) return null;

  const isSubmitDisabled = !selectedFile || (Boolean(duplicateWarning) && !allowDuplicate);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Upload Course Document"
      subtitle="Upload textbooks, research papers, syllabus slides, or lecture notes in PDF or DOCX format."
      maxWidth="max-w-lg"
      icon={
        <div className="w-8 h-8 rounded-xl bg-brand-teal/15 text-brand-teal flex items-center justify-center border border-brand-teal/20">
          📄
        </div>
      }
      footer={
        <>
          {uploadPhase === 'IDLE' && (
            <div className="flex items-center justify-end gap-2 w-full">
              <Button type="button" variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                type="submit"
                form="document-upload-form"
                variant="primary"
                disabled={isSubmitDisabled}
              >
                Upload & Ingest
              </Button>
            </div>
          )}

          {uploadPhase === 'UPLOADING' && (
            <div className="flex items-center justify-end w-full">
              <Button type="button" variant="secondary" onClick={handleCancelUpload}>
                Cancel Upload
              </Button>
            </div>
          )}

          {uploadPhase === 'PROCESSING' && (
            <div className="flex items-center justify-end w-full">
              <Button
                type="button"
                variant="primary"
                onClick={handleContinueInBackground}
              >
                Continue in Background →
              </Button>
            </div>
          )}

          {uploadPhase === 'COMPLETED' && (
            <div className="flex items-center justify-end gap-2 w-full">
              <Button
                type="button"
                variant="secondary"
                onClick={resetState}
              >
                Upload Another
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  handleSuccess(uploadedDoc);
                  resetState();
                  onClose();
                }}
              >
                Done (View Materials)
              </Button>
            </div>
          )}

          {uploadPhase === 'FAILED' && (
            <div className="flex items-center justify-end gap-2 w-full">
              <Button type="button" variant="secondary" onClick={handleClose}>
                Close
              </Button>
              {uploadedDoc?.id && (
                <Button type="button" variant="primary" onClick={handleRetryProcessing}>
                  Retry Processing
                </Button>
              )}
            </div>
          )}
        </>
      }
    >
      <form id="document-upload-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <Alert variant="danger" onClose={() => setError('')}>
            {error}
          </Alert>
        )}

        {/* Phase 1: IDLE - Drag & Drop Zone */}
        {uploadPhase === 'IDLE' && !selectedFile && (
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-7 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-2.5 ${
              isDragging
                ? 'border-brand-teal bg-brand-teal/10 scale-[1.01]'
                : 'border-border-default hover:border-brand-teal/50 hover:bg-bg-surface-elevated/40'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileInputChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-2xl bg-brand-teal/15 text-brand-teal flex items-center justify-center text-xl shadow-xs">
              📁
            </div>
            <div>
              <p className="text-xs sm:text-sm font-semibold text-text-primary">
                Drag & drop your file here, or <span className="text-brand-teal hover:underline font-bold">browse</span>
              </p>
              <p className="text-[11px] text-text-muted mt-0.5">
                PDF (.pdf) and Word (.docx) up to 100 MB. OCR auto-extracts scanned diagrams.
              </p>
            </div>
          </div>
        )}

        {/* File Preview Card (when file selected) */}
        {selectedFile && (
          <div className="rounded-xl border border-border-default bg-bg-surface-elevated/40 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 font-bold text-xs ${
                format === 'PDF'
                  ? 'bg-red-500/15 text-red-500 border border-red-500/20'
                  : 'bg-blue-500/15 text-blue-500 border border-blue-500/20'
              }`}>
                {format}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-text-primary truncate" title={selectedFile.name}>
                  {selectedFile.name}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] text-text-muted">
                    {formatFileSize(selectedFile.size)}
                  </span>
                  <Badge variant={format === 'PDF' ? 'primary' : 'info'} size="xs">
                    {format}
                  </Badge>
                  {uploadPhase === 'PROCESSING' && (
                    <Badge variant="teal" size="xs">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-teal animate-pulse mr-1" />
                      Analyzing
                    </Badge>
                  )}
                  {uploadPhase === 'COMPLETED' && (
                    <Badge variant="success" size="xs">
                      Ready
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {uploadPhase === 'IDLE' && (
              <button
                type="button"
                onClick={() => {
                  setSelectedFile(null);
                  setFormat(null);
                  setDuplicateWarning(null);
                }}
                className="p-1 text-text-muted hover:text-red-400 rounded-lg transition-colors cursor-pointer text-xs"
                title="Remove file"
              >
                ✕
              </button>
            )}
          </div>
        )}

        {/* Duplicate Warning Guidance */}
        {uploadPhase === 'IDLE' && duplicateWarning && (
          <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-300 space-y-1.5">
            <div className="flex items-start gap-2">
              <span className="text-base shrink-0">⚠️</span>
              <div className="flex-1">
                <p className="font-semibold">Document Already Uploaded</p>
                <p className="text-[11px] opacity-90">
                  Identical content exists as <span className="font-medium underline">"{duplicateWarning.existingFilename}"</span>.
                </p>
              </div>
            </div>
            <label className="flex items-center gap-2 pt-1 font-medium cursor-pointer text-[11px]">
              <input
                type="checkbox"
                checked={allowDuplicate}
                onChange={(e) => setAllowDuplicate(e.target.checked)}
                className="rounded border-amber-400 text-brand-teal focus:ring-brand-teal"
              />
              <span>Upload anyway as an additional version / separate copy</span>
            </label>
          </div>
        )}

        {/* Academic Semester & Subject Selector (IDLE phase) */}
        {uploadPhase === 'IDLE' && allSemesters && allSemesters.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Academic Semester
              </label>
              <select
                value={targetSemesterId}
                onChange={(e) => {
                  setTargetSemesterId(e.target.value);
                  setTargetSubjectId('');
                }}
                className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-teal"
              >
                <option value="">(General / All Semesters)</option>
                {allSemesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    🎓 {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-text-secondary mb-1">
                Course / Subject
              </label>
              <select
                value={targetSubjectId}
                onChange={(e) => setTargetSubjectId(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-border-default bg-bg-surface text-text-primary focus:outline-none focus:ring-1 focus:ring-brand-teal"
              >
                <option value="">(General / No Course)</option>
                {(allSubjects || [])
                  .filter((sub) => !targetSemesterId || String(sub.semesterId) === String(targetSemesterId))
                  .map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      📖 {sub.name} {sub.code ? `(${sub.code})` : ''}
                    </option>
                  ))}
              </select>
            </div>
          </div>
        )}

        {/* Phase 2: UPLOADING State */}
        {uploadPhase === 'UPLOADING' && (
          <div className="space-y-3 pt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-text-primary">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-teal animate-ping" />
                Uploading document to secure vault...
              </span>
              <span className="font-mono text-brand-teal font-bold">{uploadProgress}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-bg-surface-elevated overflow-hidden border border-border-subtle">
              <div
                className="h-full bg-brand-teal transition-all duration-200 rounded-full"
                style={{ width: `${Math.max(uploadProgress, 5)}%` }}
              />
            </div>
            <p className="text-[11px] text-text-muted">
              Transferring encrypted file to your personal academic storage...
            </p>
          </div>
        )}

        {/* Phase 3: PROCESSING State */}
        {uploadPhase === 'PROCESSING' && (
          <div className="p-4 sm:p-5 rounded-2xl border border-brand-teal/30 bg-brand-teal/5 space-y-3.5">
            <div className="flex items-start gap-3.5">
              <div className="w-8 h-8 rounded-xl bg-brand-teal/15 text-brand-teal flex items-center justify-center shrink-0 border border-brand-teal/30">
                <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs font-bold text-text-primary">
                    Extracting Text & Generating Study Chunks
                  </h4>
                  <span className="px-2 py-0.2 rounded-full text-[10px] font-semibold bg-brand-teal/20 text-brand-teal animate-pulse">
                    Processing
                  </span>
                </div>
                <p className="text-xs text-text-secondary mt-1 font-medium">
                  {processingStep}
                </p>
                <p className="text-[11px] text-text-muted mt-2 leading-relaxed">
                  You don't have to wait. Click <strong>"Continue in Background"</strong> to keep studying. Your document will automatically appear in your materials when processing completes.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Phase 4: COMPLETED State */}
        {uploadPhase === 'COMPLETED' && uploadedDoc && (
          <div className="p-4 sm:p-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 space-y-3">
            <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-sm">
              <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-500 flex items-center justify-center text-xs font-bold">
                ✓
              </span>
              <span>Document Ready for AI Study!</span>
            </div>
            <p className="text-xs text-text-muted">
              Successfully extracted and indexed into your academic knowledge base.
            </p>
            <div className="grid grid-cols-3 gap-2 text-center pt-1">
              <div className="p-2 rounded-xl bg-bg-surface border border-emerald-500/20">
                <span className="text-[10px] uppercase font-bold text-text-muted block">Pages</span>
                <span className="text-sm font-bold text-text-primary">{uploadedDoc.pageCount || 1}</span>
              </div>
              <div className="p-2 rounded-xl bg-bg-surface border border-emerald-500/20">
                <span className="text-[10px] uppercase font-bold text-text-muted block">Study Chunks</span>
                <span className="text-sm font-bold text-text-primary">{uploadedDoc.chunkCount || 0}</span>
              </div>
              <div className="p-2 rounded-xl bg-bg-surface border border-emerald-500/20">
                <span className="text-[10px] uppercase font-bold text-text-muted block">OCR Applied</span>
                <span className="text-sm font-bold text-text-primary">{uploadedDoc.ocrUsed ? 'Yes' : 'No'}</span>
              </div>
            </div>
          </div>
        )}
      </form>
    </Modal>
  );
}
