package com.aischolartwin.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.test.context.ActiveProfiles;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Non-destructive staging verification test.
 * Executes ONLY when explicitly enabled via -Dverify.tidb.staging=true.
 */
@SpringBootTest
@ActiveProfiles("staging")
@EnabledIfSystemProperty(named = "verify.tidb.staging", matches = "true")
class TiDBStagingVerificationTest {

    private static final Logger log = LoggerFactory.getLogger(TiDBStagingVerificationTest.class);

    @Autowired
    private DataSource dataSource;

    @Autowired
    private Map<String, JpaRepository<?, ?>> repositories;

    @Test
    @DisplayName("Verify staging database isolation, schema tables, foreign keys, and read-only repository queries")
    void verifyStagingDatabaseAndAllRepositories() throws Exception {
        try (Connection conn = dataSource.getConnection();
             Statement stmt = conn.createStatement()) {

            // 1. Confirm strictly connected to ai_scholartwin_staging
            try (ResultSet rs = stmt.executeQuery("SELECT DATABASE()")) {
                assertTrue(rs.next());
                String activeDb = rs.getString(1);
                log.info("Verified active staging database: {}", activeDb);
                assertEquals("ai_scholartwin_staging", activeDb,
                        "Staging verification must strictly connect to ai_scholartwin_staging");
            }

            // 2. Confirm production schema has 0 tables (untouched)
            try (ResultSet rs = stmt.executeQuery(
                    "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'ai_scholartwin'")) {
                assertTrue(rs.next());
                int prodTables = rs.getInt(1);
                log.info("Production schema (ai_scholartwin) table count: {}", prodTables);
                assertEquals(0, prodTables, "Production database must remain untouched with 0 tables");
            }

            // 3. Confirm staging tables & foreign keys exist
            try (ResultSet rs = stmt.executeQuery(
                    "SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = 'ai_scholartwin_staging'")) {
                assertTrue(rs.next());
                int stagingTables = rs.getInt(1);
                log.info("Staging schema (ai_scholartwin_staging) table count: {}", stagingTables);
                assertTrue(stagingTables >= 46, "Expected at least 46 staging tables, found: " + stagingTables);
            }

            try (ResultSet rs = stmt.executeQuery(
                    "SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = 'ai_scholartwin_staging' AND CONSTRAINT_TYPE = 'FOREIGN KEY'")) {
                assertTrue(rs.next());
                int fkCount = rs.getInt(1);
                log.info("Staging schema foreign key count: {}", fkCount);
                assertTrue(fkCount >= 50, "Expected foreign keys to be created in staging, found: " + fkCount);
            }
        }

        // 4. Read-only count() verification across all 45 JPA repositories
        assertEquals(45, repositories.size(), "Expected all 45 JPA repositories to be registered");
        for (Map.Entry<String, JpaRepository<?, ?>> entry : repositories.entrySet()) {
            long count = entry.getValue().count();
            assertTrue(count >= 0, "Repository count failed for " + entry.getKey());
        }
        log.info("Successfully executed read-only count() across all {} JPA repositories on staging.", repositories.size());
    }
}
