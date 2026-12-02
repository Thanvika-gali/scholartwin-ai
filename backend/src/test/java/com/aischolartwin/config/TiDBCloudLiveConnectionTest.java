package com.aischolartwin.config;

import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mock.env.MockEnvironment;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Quarantined read-only verification test for the live production TiDB Cloud database.
 * Must NEVER run as part of the normal test suite; executes ONLY when explicitly
 * opted in via -Dverify.tidb.prod.live=true.
 */
@Tag("live-prod")
@EnabledIfSystemProperty(named = "verify.tidb.prod.live", matches = "true")
class TiDBCloudLiveConnectionTest {

    private static final Logger log = LoggerFactory.getLogger(TiDBCloudLiveConnectionTest.class);

    @Test
    @DisplayName("Verify live connection to TiDB Cloud Starter instance with strict TLS and verified CA")
    void testLiveTiDBConnectionIfConfigured() {
        MockEnvironment env = new MockEnvironment();

        DatabaseConfig.ConnectionDetails details;
        try {
            details = DatabaseConfig.resolveConnectionDetails(env);
        } catch (Exception e) {
            log.info("Live TiDB connection test skipped: {}", e.getMessage());
            Assumptions.assumeTrue(false, "TiDB credentials not fully configured in environment or .env: " + e.getMessage());
            return;
        }

        Assumptions.assumeTrue(details.isCloud(), "DB_HOST is not pointing to a cloud instance; skipping live cloud test.");

        log.info("Attempting live TLS connection to TiDB Cloud: {}", details.jdbcUrl());

        try (Connection conn = DriverManager.getConnection(details.jdbcUrl(), details.username(), details.password());
             Statement stmt = conn.createStatement()) {

            assertNotNull(conn, "Connection to TiDB Cloud should not be null");

            try (ResultSet rs = stmt.executeQuery("SELECT VERSION()")) {
                assertTrue(rs.next(), "Expected VERSION() result row");
                String version = rs.getString(1);
                log.info("Connected to TiDB Cloud successfully. Server version: {}", version);
                assertNotNull(version);
            }

            try (ResultSet rs = stmt.executeQuery("SELECT DATABASE()")) {
                assertTrue(rs.next(), "Expected DATABASE() result row");
                String currentDb = rs.getString(1);
                log.info("Connected to target database: {}", currentDb);
                assertEquals("ai_scholartwin", currentDb, "Current database must be ai_scholartwin");
            }

            log.info("TiDB Cloud live connection test PASSED with strict TLS and hostname verification.");
        } catch (Exception e) {
            log.error("Failed to connect to TiDB Cloud: {}", e.getMessage(), e);
            fail("Live TiDB Cloud connection failed: " + e.getMessage());
        }
    }
}
