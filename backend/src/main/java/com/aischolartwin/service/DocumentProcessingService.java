package com.aischolartwin.service;

import com.aischolartwin.entity.Document;
import com.aischolartwin.entity.DocumentChunk;
import com.aischolartwin.entity.DocumentFormat;
import com.aischolartwin.entity.DocumentStatus;
import com.aischolartwin.repository.DocumentChunkRepository;
import com.aischolartwin.repository.DocumentRepository;
import com.aischolartwin.service.extraction.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.File;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Supplier;

@Service
public class DocumentProcessingService {

    private static final Logger log = LoggerFactory.getLogger(DocumentProcessingService.class);

    private final DocumentRepository documentRepository;
    private final DocumentChunkRepository chunkRepository;
    private final FileStorageService storageService;
    private final PdfExtractionService pdfExtractionService;
    private final DocxExtractionService docxExtractionService;
    private final OcrService ocrService;
    private final TextPreprocessingService preprocessingService;
    private final ChunkingService chunkingService;
    private PlatformTransactionManager transactionManager;

    @Autowired(required = false)
    public void setTransactionManager(PlatformTransactionManager transactionManager) {
        this.transactionManager = transactionManager;
    }

    public DocumentProcessingService(
            DocumentRepository documentRepository,
            DocumentChunkRepository chunkRepository,
            FileStorageService storageService,
            PdfExtractionService pdfExtractionService,
            DocxExtractionService docxExtractionService,
            OcrService ocrService,
            TextPreprocessingService preprocessingService,
            ChunkingService chunkingService
    ) {
        this.documentRepository = documentRepository;
        this.chunkRepository = chunkRepository;
        this.storageService = storageService;
        this.pdfExtractionService = pdfExtractionService;
        this.docxExtractionService = docxExtractionService;
        this.ocrService = ocrService;
        this.preprocessingService = preprocessingService;
        this.chunkingService = chunkingService;
    }

    private <T> T executeInTransaction(Supplier<T> work) {
        if (transactionManager != null) {
            return new TransactionTemplate(transactionManager).execute(status -> work.get());
        }
        return work.get();
    }

    private record ProcessingTarget(String storagePath, DocumentFormat format) {}

    public Document processDocument(Long documentId) {
        ProcessingTarget target = executeInTransaction(() -> {
            Document doc = documentRepository.findById(documentId)
                    .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));
            doc.setStatus(DocumentStatus.PROCESSING);
            doc.setErrorMessage(null);
            documentRepository.save(doc);
            return new ProcessingTarget(doc.getStoragePath(), doc.getFormat());
        });

        try {
            Path filePath = storageService.resolve(target.storagePath());
            File file = filePath.toFile();

            ExtractionResult extractionResult;
            if (target.format() == DocumentFormat.PDF) {
                extractionResult = pdfExtractionService.extract(file);

                // Determine if OCR is required/needed
                boolean hasLowTextPages = extractionResult.getPages().stream().anyMatch(ExtractedPage::isLowText);

                if (hasLowTextPages || extractionResult.isOcrRequired()) {
                    if (ocrService.isAvailable()) {
                        log.info("Running OCR for scanned/low-text PDF document ID {}", documentId);
                        boolean anyOcrApplied = false;
                        int ocrPageCount = 0;
                        int maxOcrPages = extractionResult.getTotalCharacters() == 0 ? 10 : 5;

                        for (ExtractedPage page : extractionResult.getPages()) {
                            if (page.isLowText()) {
                                if (ocrPageCount >= maxOcrPages) {
                                    log.info("Reached maximum OCR page evaluation limit ({}) for document ID {}", maxOcrPages, documentId);
                                    break;
                                }
                                ocrPageCount++;
                                String ocrText = ocrService.recognizePage(file, page.getPageNumber());
                                if (ocrText != null && !ocrText.isBlank()) {
                                    page.setText(ocrText);
                                    page.setOcrApplied(true);
                                    page.setLowText(false);
                                    anyOcrApplied = true;
                                    log.info("OCR successfully extracted {} characters for page {} of document ID {}",
                                            ocrText.length(), page.getPageNumber(), documentId);
                                } else {
                                    log.warn("OCR produced empty output for page {} of document ID {}",
                                            page.getPageNumber(), documentId);
                                }
                            }
                        }

                        if (anyOcrApplied) {
                            extractionResult.setOcrUsed(true);
                        }

                        // Check if any low-text pages still remain unextracted
                        boolean remainingLowText = extractionResult.getPages().stream().anyMatch(p -> p.isLowText() || p.getText() == null || p.getText().isBlank());
                        extractionResult.setOcrRequired(remainingLowText);
                    } else {
                        log.info("OCR is required for document ID {} but Tesseract is not available.", documentId);
                        extractionResult.setOcrRequired(true);
                        extractionResult.setOcrUsed(false);
                    }
                } else {
                    extractionResult.setOcrRequired(false);
                    extractionResult.setOcrUsed(false);
                }
            } else if (target.format() == DocumentFormat.DOCX) {
                extractionResult = docxExtractionService.extract(file);
                extractionResult.setOcrRequired(false);
                extractionResult.setOcrUsed(false);
            } else {
                throw new UnsupportedOperationException("Unsupported document format: " + target.format());
            }

            // Preprocess extracted text page by page outside DB transaction
            List<ExtractedPage> preprocessedPages = new ArrayList<>();
            int totalCharacters = 0;
            for (ExtractedPage page : extractionResult.getPages()) {
                String cleaned = preprocessingService.preprocess(page.getText());
                ExtractedPage cleanPage = new ExtractedPage(page.getPageNumber(), cleaned, page.isLowText(), page.isOcrApplied());
                preprocessedPages.add(cleanPage);
                totalCharacters += cleaned.length();
            }

            final int finalTotalChars = totalCharacters;
            final boolean finalOcrUsed = extractionResult.isOcrUsed();
            final boolean finalOcrRequired = extractionResult.isOcrRequired();
            final int finalPageCount = extractionResult.getTotalPages();

            // Check if any readable content exists
            if (finalTotalChars == 0) {
                return executeInTransaction(() -> {
                    Document document = documentRepository.findById(documentId)
                            .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));
                    document.setStatus(DocumentStatus.FAILED);
                    document.setOcrRequired(finalOcrRequired);
                    document.setOcrUsed(finalOcrUsed);
                    document.setErrorMessage("No readable text could be extracted from this document (OCR may be required if this is an image-only scan).");
                    return documentRepository.save(document);
                });
            }

            // Generate sequential, paragraph-aware chunks outside DB transaction
            List<GeneratedChunk> generatedChunks = chunkingService.chunkPages(preprocessedPages);

            return executeInTransaction(() -> {
                Document document = documentRepository.findById(documentId)
                        .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));

                // Clean any old chunks if retrying
                chunkRepository.deleteByDocument(document);

                List<DocumentChunk> entityChunks = new ArrayList<>(generatedChunks.size());
                for (GeneratedChunk gc : generatedChunks) {
                    entityChunks.add(new DocumentChunk(
                            document,
                            gc.getChunkIndex(),
                            gc.getText(),
                            gc.getStartPage(),
                            gc.getEndPage(),
                            gc.getCharacterCount()
                    ));
                }
                chunkRepository.saveAll(entityChunks);

                // Update document metrics and completion status
                document.setPageCount(finalPageCount);
                document.setCharacterCount(finalTotalChars);
                document.setChunkCount(entityChunks.size());
                document.setOcrUsed(finalOcrUsed);
                document.setOcrRequired(finalOcrRequired);
                document.setStatus(DocumentStatus.COMPLETED);
                document.setCompletedAt(Instant.now());
                document.setErrorMessage(null);

                return documentRepository.save(document);
            });

        } catch (Exception e) {
            log.error("Failed processing document ID {}: {}", documentId, e.getMessage(), e);
            final String errMessage = e.getMessage() != null ? e.getMessage() : "Document processing failed.";
            return executeInTransaction(() -> {
                Document document = documentRepository.findById(documentId)
                        .orElseThrow(() -> new IllegalArgumentException("Document not found: " + documentId));
                document.setStatus(DocumentStatus.FAILED);
                document.setErrorMessage(errMessage);
                return documentRepository.save(document);
            });
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markProcessingFailed(Long documentId, String errorMessage) {
        if (documentId == null) {
            return;
        }
        documentRepository.findById(documentId).ifPresent(doc -> {
            if (doc.getStatus() != DocumentStatus.COMPLETED && doc.getStatus() != DocumentStatus.FAILED) {
                doc.setStatus(DocumentStatus.FAILED);
                String safeMsg = (errorMessage != null && !errorMessage.isBlank())
                        ? (errorMessage.length() > 900 ? errorMessage.substring(0, 900) : errorMessage)
                        : "Background document processing failed.";
                doc.setErrorMessage(safeMsg);
                documentRepository.save(doc);
            }
        });
    }
}
