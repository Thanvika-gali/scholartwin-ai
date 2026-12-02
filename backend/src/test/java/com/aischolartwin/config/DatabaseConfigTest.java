package com.aischolartwin.config;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.env.MockEnvironment;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class DatabaseConfigTest {

    private MockEnvironment mockEnv;

    @BeforeEach
    void setUp() {
        mockEnv = new MockEnvironment();
        clearSystemProperties();
    }

    @AfterEach
    void tearDown() {
        clearSystemProperties();
    }

    private void clearSystemProperties() {
        System.clearProperty("DB_HOST");
        System.clearProperty("DB_PORT");
        System.clearProperty("DB_NAME");
        System.clearProperty("DB_USERNAME");
        System.clearProperty("DB_PASSWORD");
        System.clearProperty("DB_SSL_MODE");
        System.clearProperty("DB_CA_PATH");
        System.clearProperty("SPRING_DATASOURCE_URL");
        System.clearProperty("SPRING_DATASOURCE_USERNAME");
        System.clearProperty("SPRING_DATASOURCE_PASSWORD");
        System.clearProperty("STAGING_DB_HOST");
        System.clearProperty("STAGING_DB_PORT");
        System.clearProperty("STAGING_DB_NAME");
        System.clearProperty("STAGING_DB_USERNAME");
        System.clearProperty("STAGING_DB_PASSWORD");
        System.clearProperty("STAGING_DB_SSL_MODE");
        System.clearProperty("STAGING_DB_CA_PATH");
        System.clearProperty("STAGING_SPRING_DATASOURCE_URL");
        System.clearProperty("STAGING_SPRING_DATASOURCE_USERNAME");
        System.clearProperty("STAGING_SPRING_DATASOURCE_PASSWORD");
        System.clearProperty("verify.tidb.prod.live");
    }

    @Test
    @DisplayName("Local development defaults when no DB_HOST is configured")
    void shouldDefaultToLocalDevelopment() {
        DatabaseConfig.ConnectionDetails details = DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of());

        assertNotNull(details);
        assertFalse(details.isCloud());
        assertTrue(details.jdbcUrl().contains("localhost:3306"));
        assertTrue(details.jdbcUrl().contains("ai_scholartwin"));
        assertEquals("scholartwin_user", details.username());
    }

    @Test
    @DisplayName("Fail fast when cloud host is provided but DB_USERNAME is missing")
    void shouldFailFastWhenCloudUsernameMissing() {
        mockEnv.setProperty("DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        mockEnv.setProperty("DB_PASSWORD", "secret_pass_123");

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of()));

        assertTrue(ex.getMessage().contains("Missing required TiDB Cloud credential: DB_USERNAME"));
    }

    @Test
    @DisplayName("Fail fast when cloud host is provided but DB_PASSWORD is missing")
    void shouldFailFastWhenCloudPasswordMissing() {
        mockEnv.setProperty("DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        mockEnv.setProperty("DB_USERNAME", "tidb_user_123");

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of()));

        assertTrue(ex.getMessage().contains("Missing required TiDB Cloud credential: DB_PASSWORD"));
    }

    @Test
    @DisplayName("Fail fast when cloud host uses default local placeholder credentials")
    void shouldFailFastWhenDefaultPlaceholderCredentialsUsedOnCloud() {
        mockEnv.setProperty("DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        mockEnv.setProperty("DB_USERNAME", "scholartwin_user");
        mockEnv.setProperty("DB_PASSWORD", "scholartwin_password");

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of()));

        assertTrue(ex.getMessage().contains("Missing required TiDB Cloud credential"));
    }

    @Test
    @DisplayName("Fail fast when target database is 'test'")
    void shouldRejectTestDatabase() {
        mockEnv.setProperty("DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        mockEnv.setProperty("DB_NAME", "test");
        mockEnv.setProperty("DB_USERNAME", "tidb_user_123");
        mockEnv.setProperty("DB_PASSWORD", "secret_pass_123");

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of()));

        assertTrue(ex.getMessage().contains("Target database cannot be 'test'"));
    }

    @Test
    @DisplayName("Fail fast when insecure SSL mode PREFERRED or DISABLED is configured for cloud")
    void shouldRejectInsecureSslMode() {
        mockEnv.setProperty("DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        mockEnv.setProperty("DB_USERNAME", "tidb_user_123");
        mockEnv.setProperty("DB_PASSWORD", "secret_pass_123");
        mockEnv.setProperty("DB_SSL_MODE", "PREFERRED");

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of()));

        assertTrue(ex.getMessage().contains("Insecure SSL Mode"));
    }

    @Test
    @DisplayName("Successfully build strict TLS URL with VERIFY_IDENTITY and TiDB parameters")
    void shouldBuildStrictTlsUrlForTiDB() {
        mockEnv.setProperty("DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        mockEnv.setProperty("DB_PORT", "4000");
        mockEnv.setProperty("DB_NAME", "ai_scholartwin");
        mockEnv.setProperty("DB_USERNAME", "2X7abc.root");
        mockEnv.setProperty("DB_PASSWORD", "ActualCloudPassword123!");
        mockEnv.setProperty("DB_SSL_MODE", "VERIFY_IDENTITY");

        DatabaseConfig.ConnectionDetails details = DatabaseConfig.resolveConnectionDetails(mockEnv, Map.of());

        assertNotNull(details);
        assertTrue(details.isCloud());
        assertEquals("2X7abc.root", details.username());
        assertEquals("ActualCloudPassword123!", details.password());
        assertEquals("VERIFY_IDENTITY", details.sslMode());

        String url = details.jdbcUrl();
        assertTrue(url.startsWith("jdbc:mysql://gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/ai_scholartwin"));
        assertTrue(url.contains("sslMode=VERIFY_IDENTITY"));
        assertTrue(url.contains("enabledTLSProtocols=TLSv1.2,TLSv1.3"));
        assertTrue(url.contains("serverTimezone=UTC"));
        assertTrue(url.contains("connectTimeout=10000"));
        assertTrue(url.contains("socketTimeout=25000"));
        assertTrue(url.contains("cachePrepStmts=true"));
    }

    @Test
    @DisplayName("Validate application-prod.yml YAML structure and Spring property nesting")
    void shouldParseProductionYamlWithProperNesting() throws Exception {
        YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
        List<PropertySource<?>> sources = loader.load("prod", new ClassPathResource("application-prod.yml"));
        assertFalse(sources.isEmpty());

        MockEnvironment prodEnv = new MockEnvironment();
        sources.forEach(ps -> prodEnv.getPropertySources().addLast(ps));

        assertEquals("none", prodEnv.getProperty("spring.jpa.hibernate.ddl-auto"));
        assertEquals("org.hibernate.dialect.MySQLDialect", prodEnv.getProperty("spring.jpa.properties.hibernate.dialect"));
        assertEquals("100MB", prodEnv.getProperty("spring.servlet.multipart.max-file-size"));
        assertEquals("4000", prodEnv.getProperty("db.port"));
        assertEquals("ai_scholartwin", prodEnv.getProperty("db.name"));
        assertEquals("VERIFY_IDENTITY", prodEnv.getProperty("db.ssl-mode"));
        assertNull(prodEnv.getProperty("db.jpa.hibernate.ddl-auto"));
        assertNull(prodEnv.getProperty("db.servlet.multipart.max-file-size"));
    }

    @Test
    @DisplayName("Staging fails closed and never falls back to production DB_* or SPRING_DATASOURCE_* from dotEnv")
    void shouldRejectProductionCredentialFallbackInStaging() throws Exception {
        YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
        List<PropertySource<?>> sources = loader.load("staging", new ClassPathResource("application-staging.yml"));
        assertFalse(sources.isEmpty());

        MockEnvironment stagingEnv = new MockEnvironment();
        stagingEnv.setActiveProfiles("staging");
        sources.forEach(ps -> stagingEnv.getPropertySources().addLast(ps));

        assertEquals("none", stagingEnv.getProperty("spring.jpa.hibernate.ddl-auto"));
        assertEquals("ai_scholartwin_staging", stagingEnv.getProperty("db.name"));
        assertEquals("VERIFY_IDENTITY", stagingEnv.getProperty("db.ssl-mode"));

        Map<String, String> prodOnlyDotEnv = Map.of(
                "DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com",
                "DB_PORT", "4000",
                "DB_NAME", "ai_scholartwin",
                "DB_USERNAME", "prod_user",
                "DB_PASSWORD", "prod_pass",
                "SPRING_DATASOURCE_URL", "jdbc:mysql://gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/ai_scholartwin",
                "SPRING_DATASOURCE_USERNAME", "prod_user",
                "SPRING_DATASOURCE_PASSWORD", "prod_pass"
        );

        IllegalStateException missingHostEx = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(stagingEnv, prodOnlyDotEnv));
        assertTrue(missingHostEx.getMessage().contains("SAFETY ABORT"));

        // Even with STAGING_DB_HOST set, missing STAGING_DB_USERNAME must fail closed rather than reading DB_USERNAME
        Map<String, String> hostWithoutStagingCreds = Map.of(
                "STAGING_DB_HOST", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com",
                "DB_USERNAME", "prod_user",
                "DB_PASSWORD", "prod_pass",
                "SPRING_DATASOURCE_USERNAME", "prod_user",
                "SPRING_DATASOURCE_PASSWORD", "prod_pass"
        );
        IllegalStateException missingCredEx = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(stagingEnv, hostWithoutStagingCreds));
        assertTrue(missingCredEx.getMessage().contains("STAGING_DB_USERNAME"));
    }

    @Test
    @DisplayName("Staging strictly uses STAGING_DB_* credentials and targets ai_scholartwin_staging")
    void shouldUseDedicatedStagingCredentialsAndIsolateFromProdDotEnv() throws Exception {
        YamlPropertySourceLoader loader = new YamlPropertySourceLoader();
        List<PropertySource<?>> sources = loader.load("staging", new ClassPathResource("application-staging.yml"));
        assertFalse(sources.isEmpty());

        MockEnvironment stagingEnv = new MockEnvironment();
        stagingEnv.setActiveProfiles("staging");
        sources.forEach(ps -> stagingEnv.getPropertySources().addLast(ps));

        Map<String, String> mixedDotEnv = Map.ofEntries(
                Map.entry("DB_HOST", "prod-host.tidbcloud.com"),
                Map.entry("DB_NAME", "ai_scholartwin"),
                Map.entry("DB_USERNAME", "prod_user"),
                Map.entry("DB_PASSWORD", "prod_pass"),
                Map.entry("STAGING_DB_HOST", "staging-host.tidbcloud.com"),
                Map.entry("STAGING_DB_PORT", "4000"),
                Map.entry("STAGING_DB_USERNAME", "staging_user"),
                Map.entry("STAGING_DB_PASSWORD", "staging_pass"),
                Map.entry("STAGING_DB_SSL_MODE", "VERIFY_IDENTITY")
        );

        DatabaseConfig.ConnectionDetails details = DatabaseConfig.resolveConnectionDetails(stagingEnv, mixedDotEnv);
        assertTrue(details.isCloud());
        assertEquals("staging_user", details.username());
        assertEquals("staging_pass", details.password());
        assertTrue(details.jdbcUrl().startsWith("jdbc:mysql://staging-host.tidbcloud.com:4000/ai_scholartwin_staging?"));
        assertFalse(details.jdbcUrl().contains("/ai_scholartwin?"));
        assertEquals("VERIFY_IDENTITY", details.sslMode());
    }

    @Test
    @DisplayName("Staging fail-fast guard aborts if resolved database is production ai_scholartwin")
    void shouldAbortStagingWhenResolvedDatabaseIsProduction() {
        MockEnvironment stagingEnv = new MockEnvironment();
        stagingEnv.setActiveProfiles("staging");
        stagingEnv.setProperty("db.host", "gateway01.ap-southeast-1.prod.aws.tidbcloud.com");
        stagingEnv.setProperty("db.name", "ai_scholartwin");
        stagingEnv.setProperty("db.username", "staging_user");
        stagingEnv.setProperty("db.password", "staging_pass");

        IllegalStateException ex = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.resolveConnectionDetails(stagingEnv, Map.of()));

        assertTrue(ex.getMessage().contains("SAFETY ABORT"));
        assertTrue(ex.getMessage().contains("ai_scholartwin_staging"));
    }

    @Test
    @DisplayName("Automated tests fail closed when resolving default/production ai_scholartwin or cloud hosts without staging")
    void shouldFailClosedInTestModeForProductionTargets() {
        MockEnvironment defaultEnv = new MockEnvironment();
        DatabaseConfig.ConnectionDetails localProdDetails = new DatabaseConfig.ConnectionDetails(
                "jdbc:mysql://localhost:3306/ai_scholartwin?useSSL=false",
                "scholartwin_user",
                "scholartwin_password",
                "com.mysql.cj.jdbc.Driver",
                false,
                "DISABLED"
        );
        IllegalStateException localEx = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.validateTargetForRuntime(defaultEnv, localProdDetails, true));
        assertTrue(localEx.getMessage().contains("SAFETY ABORT"));

        DatabaseConfig.ConnectionDetails cloudDetails = new DatabaseConfig.ConnectionDetails(
                "jdbc:mysql://gateway01.ap-southeast-1.prod.aws.tidbcloud.com:4000/ai_scholartwin?sslMode=VERIFY_IDENTITY",
                "user",
                "pass",
                "com.mysql.cj.jdbc.Driver",
                true,
                "VERIFY_IDENTITY"
        );
        IllegalStateException cloudEx = assertThrows(IllegalStateException.class, () ->
                DatabaseConfig.validateTargetForRuntime(defaultEnv, cloudDetails, true));
        assertTrue(cloudEx.getMessage().contains("SAFETY ABORT"));

        DatabaseConfig.ConnectionDetails isolatedLocalTestDb = new DatabaseConfig.ConnectionDetails(
                "jdbc:mysql://localhost:3306/ai_scholartwin_test?useSSL=false",
                "test_user",
                "test_pass",
                "com.mysql.cj.jdbc.Driver",
                false,
                "DISABLED"
        );
        assertDoesNotThrow(() -> DatabaseConfig.validateTargetForRuntime(defaultEnv, isolatedLocalTestDb, true));
    }

    @Test
    @DisplayName("TiDBCloudLiveConnectionTest is quarantined behind explicit verify.tidb.prod.live opt-in")
    void shouldQuarantineTiDBCloudLiveConnectionTest() {
        org.junit.jupiter.api.condition.EnabledIfSystemProperty annotation =
                TiDBCloudLiveConnectionTest.class.getAnnotation(org.junit.jupiter.api.condition.EnabledIfSystemProperty.class);
        assertNotNull(annotation);
        assertEquals("verify.tidb.prod.live", annotation.named());
        assertEquals("true", annotation.matches());
    }
}
