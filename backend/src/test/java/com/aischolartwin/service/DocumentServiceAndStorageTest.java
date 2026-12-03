package com.aischolartwin.service;

import com.aischolartwin.dto.DocumentResponse;
import com.aischolartwin.entity.Document;
import com.aischolartwin.entity.DocumentFormat;
import com.aischolartwin.entity.DocumentStatus;
import com.aischolartwin.entity.User;
import com.aischolartwin.exception.InvalidPayloadException;
import com.aischolartwin.exception.ResourceNotFoundException;
import com.aischolartwin.repository.DocumentChunkRepository;
import com.aischolartwin.repository.DocumentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.List;
import java.util.concurrent.Executor;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class DocumentServiceAndStorageTest {

    @TempDir
    Path tempDir;

    @Mock
    private DocumentRepository documentRepository;

    @Mock
    private DocumentChunkRepository chunkRepository;

    @Mock
    private FileStorageService mockStorageService;

    @Mock
    private DocumentProcessingService processingService;

    private User testUser;
    private DocumentService documentService;

    @BeforeEach
    void setUp() {
        testUser = new User("Doc Tester", "doc@test.edu", "hashed");
        Executor directExecutor = Runnable::run;
        documentService = new DocumentService(
                documentRepository,
                chunkRepository,
                mockStorageService,
                processingService,
                null,
                null,
                directExecutor,
                10 * 1024 * 1024L
        );
    }

    @Test
    @DisplayName("FileStorageService throws ResourceNotFoundException (404) when file is missing on disk")
    void loadAsResource_throwsResourceNotFoundWhenMissing() {
        FileStorageService realStorage = new FileStorageService(tempDir.toString());
        assertThrows(ResourceNotFoundException.class, () -> realStorage.loadAsResource("missing-avatar.png"));
    }

    @Test
    @DisplayName("uploadDocument rejects duplicate content when allowDuplicate is false")
    void uploadDocument_rejectsDuplicateWhenOverrideDisabled() {
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile("file", "notes.pdf", "application/pdf", pdfBytes);

        Document existing = new Document();
        existing.setId(42L);
        existing.setOriginalFilename("notes.pdf");
        when(documentRepository.findByUserAndFileHash(eq(testUser), anyString())).thenReturn(List.of(existing));

        InvalidPayloadException ex = assertThrows(
                InvalidPayloadException.class,
                () -> documentService.uploadDocument(testUser, file, null, null, false, true)
        );
        assertTrue(ex.getMessage().contains("identical content already exists"));
        verify(documentRepository, never()).save(any());
    }

    @Test
    @DisplayName("runBackgroundProcessing persists FAILED status if processing throws unexpectedly")
    void uploadDocument_asyncFailureMarksDocumentFailed() {
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile("file", "lecture.pdf", "application/pdf", pdfBytes);

        when(documentRepository.findByUserAndFileHash(eq(testUser), anyString())).thenReturn(List.of());
        when(mockStorageService.store(any(), anyString())).thenReturn("stored-lecture.pdf");
        when(documentRepository.save(any(Document.class))).thenAnswer(inv -> {
            Document doc = inv.getArgument(0);
            doc.setId(99L);
            doc.setFormat(DocumentFormat.PDF);
            doc.setStatus(DocumentStatus.UPLOADED);
            return doc;
        });
        when(processingService.processDocument(99L)).thenThrow(new RuntimeException("Simulated transaction rollback"));

        DocumentResponse response = documentService.uploadDocument(testUser, file, null, null, false, true);
        assertEquals(99L, response.getId());
        verify(processingService).markProcessingFailed(99L, "Simulated transaction rollback");
    }

    @Test
    @DisplayName("uploadDocument deletes stored file on disk if database metadata persistence fails")
    void uploadDocument_cleansUpStoredFileWhenDbSaveFails() {
        byte[] pdfBytes = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\n".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile file = new MockMultipartFile("file", "big-notes.pdf", "application/pdf", pdfBytes);

        when(documentRepository.findByUserAndFileHash(eq(testUser), anyString())).thenReturn(List.of());
        when(mockStorageService.store(any(), anyString())).thenReturn("orphaned-big-notes.pdf");
        when(documentRepository.save(any(Document.class))).thenThrow(new RuntimeException("Simulated DB write failure"));

        RuntimeException ex = assertThrows(
                RuntimeException.class,
                () -> documentService.uploadDocument(testUser, file, null, null, false, true)
        );
        assertEquals("Simulated DB write failure", ex.getMessage());
        verify(mockStorageService).delete("orphaned-big-notes.pdf");
    }

    @Test
    @DisplayName("retryProcessing dispatches asynchronously when async=true")
    void retryProcessing_asyncDispatchesInBackground() {
        Document failedDoc = new Document();
        failedDoc.setId(77L);
        failedDoc.setUser(testUser);
        failedDoc.setOriginalFilename("failed-notes.pdf");
        failedDoc.setFileExtension("pdf");
        failedDoc.setFormat(DocumentFormat.PDF);
        failedDoc.setStatus(DocumentStatus.FAILED);
        failedDoc.setErrorMessage("Previous failure");

        when(documentRepository.findByIdAndUser(77L, testUser)).thenReturn(java.util.Optional.of(failedDoc));
        when(documentRepository.save(any(Document.class))).thenAnswer(inv -> inv.getArgument(0));
        when(processingService.processDocument(77L)).thenReturn(failedDoc);

        DocumentResponse resp = documentService.retryProcessing(77L, testUser, true);
        assertEquals(DocumentStatus.UPLOADED, resp.getStatus());
        assertNull(resp.getErrorMessage());
        verify(processingService).processDocument(77L);
    }
}
