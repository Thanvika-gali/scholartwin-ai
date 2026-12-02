package com.aischolartwin.repository;

import com.aischolartwin.entity.Document;
import com.aischolartwin.entity.DocumentChunk;
import com.aischolartwin.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DocumentChunkRepository extends JpaRepository<DocumentChunk, Long> {

    List<DocumentChunk> findByDocumentOrderByChunkIndexAsc(Document document);

    Page<DocumentChunk> findByDocumentOrderByChunkIndexAsc(Document document, Pageable pageable);

    long countByDocument(Document document);

    void deleteByDocument(Document document);

    @Query("SELECT c FROM DocumentChunk c WHERE c.document.user = :user AND LOWER(c.chunkText) LIKE LOWER(CONCAT('%', :keyword, '%')) ORDER BY c.id ASC")
    List<DocumentChunk> findByUserAndKeyword(@Param("user") User user, @Param("keyword") String keyword, Pageable pageable);

    @Query("SELECT c FROM DocumentChunk c WHERE c.document.id = :documentId AND c.document.user = :user AND LOWER(c.chunkText) LIKE LOWER(CONCAT('%', :keyword, '%')) ORDER BY c.chunkIndex ASC")
    List<DocumentChunk> findByDocumentIdAndUserAndKeyword(@Param("documentId") Long documentId, @Param("user") User user, @Param("keyword") String keyword, Pageable pageable);

    @Query("SELECT c FROM DocumentChunk c WHERE c.document.user = :user ORDER BY c.document.updatedAt DESC, c.chunkIndex ASC")
    List<DocumentChunk> findRecentByUser(@Param("user") User user, Pageable pageable);
}


