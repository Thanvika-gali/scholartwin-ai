package com.aischolartwin.service;

import com.aischolartwin.exception.InvalidPayloadException;
import com.aischolartwin.service.extraction.ExtractedPage;
import com.aischolartwin.service.extraction.ExtractionResult;
import com.aischolartwin.service.extraction.PdfExtractionService;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;

import static org.junit.jupiter.api.Assertions.*;

class PdfExtractionServiceTest {

    private PdfExtractionService pdfExtractionService;
    private File tempPdfFile;

    @BeforeEach
    void setUp() {
        pdfExtractionService = new PdfExtractionService(100);
    }

    @AfterEach
    void tearDown() {
        if (tempPdfFile != null && tempPdfFile.exists()) {
            tempPdfFile.delete();
        }
    }

    @Test
    void extract_validMultiPagePdf_extractsPageTextSuccessfully() throws IOException {
        tempPdfFile = File.createTempFile("test_valid_", ".pdf");

        try (PDDocument doc = new PDDocument()) {
            // Page 1
            PDPage page1 = new PDPage();
            doc.addPage(page1);
            try (PDPageContentStream stream = new PDPageContentStream(doc, page1)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(50, 700);
                stream.showText("Page 1: Introduction to Distributed Systems and Fault Tolerance");
                stream.endText();
            }

            // Page 2
            PDPage page2 = new PDPage();
            doc.addPage(page2);
            try (PDPageContentStream stream = new PDPageContentStream(doc, page2)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(50, 700);
                stream.showText("Page 2: Raft Consensus Algorithm and Quorum Mechanics");
                stream.endText();
            }

            doc.save(tempPdfFile);
        }

        ExtractionResult result = pdfExtractionService.extract(tempPdfFile);

        assertNotNull(result);
        assertEquals(2, result.getTotalPages());
        assertTrue(result.getTotalCharacters() > 50);
        assertFalse(result.isOcrRequired());
        assertEquals(2, result.getPages().size());

        ExtractedPage p1 = result.getPages().get(0);
        assertEquals(1, p1.getPageNumber());
        assertTrue(p1.getText().contains("Distributed Systems"));

        ExtractedPage p2 = result.getPages().get(1);
        assertEquals(2, p2.getPageNumber());
        assertTrue(p2.getText().contains("Raft Consensus"));
    }

    @Test
    void extract_emptyPagePdf_flagsOcrRequired() throws IOException {
        tempPdfFile = File.createTempFile("test_empty_", ".pdf");

        try (PDDocument doc = new PDDocument()) {
            PDPage emptyPage = new PDPage();
            doc.addPage(emptyPage);
            doc.save(tempPdfFile);
        }

        ExtractionResult result = pdfExtractionService.extract(tempPdfFile);

        assertNotNull(result);
        assertEquals(1, result.getTotalPages());
        assertEquals(0, result.getTotalCharacters());
        assertTrue(result.isOcrRequired());
    }

    @Test
    void extract_corruptedOrNonPdf_throwsInvalidPayloadException() throws IOException {
        tempPdfFile = File.createTempFile("test_corrupt_", ".pdf");
        try (FileOutputStream fos = new FileOutputStream(tempPdfFile)) {
            fos.write("This is not a real PDF document content.".getBytes());
        }

        assertThrows(InvalidPayloadException.class, () -> pdfExtractionService.extract(tempPdfFile));
    }

    @Test
    void extract_largeMultiPagePdf_keepsHeapGrowthBoundedAndRespectsSingleWorkerExecutor() throws IOException {
        tempPdfFile = File.createTempFile("test_large_", ".pdf");

        try (PDDocument doc = new PDDocument()) {
            PDType1Font font = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            for (int i = 1; i <= 50; i++) {
                PDPage page = new PDPage();
                doc.addPage(page);
                try (PDPageContentStream stream = new PDPageContentStream(doc, page)) {
                    stream.beginText();
                    stream.setFont(font, 11);
                    stream.newLineAtOffset(50, 720);
                    stream.showText("Page " + i + ": Advanced Java Concurrency, Virtual Threads, Streams, and Memory Optimization Notes");
                    stream.endText();
                }
            }
            doc.save(tempPdfFile);
        }

        Runtime runtime = Runtime.getRuntime();
        System.gc();
        long beforeBytes = runtime.totalMemory() - runtime.freeMemory();

        ExtractionResult result = pdfExtractionService.extract(tempPdfFile);

        System.gc();
        long afterBytes = runtime.totalMemory() - runtime.freeMemory();
        long retainedDeltaMb = Math.max(0L, (afterBytes - beforeBytes) / (1024 * 1024));

        assertEquals(50, result.getTotalPages());
        assertFalse(result.isOcrRequired());
        assertTrue(result.getPages().get(49).getText().contains("Page 50:"));
        assertTrue(retainedDeltaMb < 40, "Expected bounded retained heap (<40 MB), saw " + retainedDeltaMb + " MB");

        // Verify AsyncConfig bounds heavy background processing to a single sequential worker
        var asyncConfig = new com.aischolartwin.config.AsyncConfig();
        var executor = assertInstanceOf(
                org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor.class,
                asyncConfig.documentProcessingExecutor()
        );
        try {
            assertEquals(1, executor.getCorePoolSize());
            assertEquals(1, executor.getMaxPoolSize());
        } finally {
            executor.shutdown();
        }
    }
}

