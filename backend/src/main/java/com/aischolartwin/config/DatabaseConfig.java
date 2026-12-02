package com.aischolartwin.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

import javax.sql.DataSource;
import java.io.BufferedReader;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.HashMap;
import java.util.Map;

/**
 * Enterprise Database and DataSource Configuration.
 * Seamlessly manages connections to TiDB Cloud Starter, local MySQL, or Docker MySQL
 * with strict TLS verification (sslMode=VERIFY_IDENTITY), PKCS12 truststore integration,
 * and fail-fast credential validation.
 */
@Configuration
public class DatabaseConfig {

    private static final Logger log = LoggerFactory.getLogger(DatabaseConfig.class);

    private static final String DEFAULT_DATABASE = "ai_scholartwin";
    private static final String STAGING_DATABASE = "ai_scholartwin_staging";
    private static final String DEFAULT_PORT = "4000";
    private static final String STRICT_SSL_MODE = "VERIFY_IDENTITY";
    private static final String DEFAULT_TLS_PROTOCOLS = "TLSv1.2,TLSv1.3";

    public record ConnectionDetails(
            String jdbcUrl,
            String username,
            String password,
            String driverClassName,
            boolean isCloud,
            String sslMode
    ) {}

    @Bean
    @Primary
    public DataSource dataSource(Environment env) {
        boolean isStaging = isStagingProfile(env);
        boolean isTest = isTestExecution();
        ConnectionDetails details = resolveConnectionDetails(env);

        validateTargetForRuntime(env, details, isTest);

        HikariConfig hikariConfig = new HikariConfig();
        hikariConfig.setJdbcUrl(details.jdbcUrl());
        hikariConfig.setUsername(details.username());
        hikariConfig.setPassword(details.password());
        hikariConfig.setDriverClassName(details.driverClassName());
        hikariConfig.setMaximumPoolSize(10);
        hikariConfig.setMinimumIdle(2);
        hikariConfig.setIdleTimeout(300_000);
        hikariConfig.setMaxLifetime(1_800_000);

        if (details.isCloud()) {
            hikariConfig.setPoolName(isStaging ? "ScholarTwinTiDBStagingPool" : "ScholarTwinTiDBPool");
            hikariConfig.setConnectionTimeout(15_000);
            hikariConfig.setValidationTimeout(5_000);
            hikariConfig.setKeepaliveTime(240_000);
            hikariConfig.setConnectionTestQuery("SELECT 1");
            log.info("Initialized TiDB Cloud {} DataSource [target: {}, sslMode: {}]",
                    isStaging ? "STAGING" : "Production", sanitizeJdbcUrl(details.jdbcUrl()), details.sslMode());
        } else {
            hikariConfig.setPoolName("ScholarTwinLocalPool");
            hikariConfig.setConnectionTimeout(5_000);
            hikariConfig.setInitializationFailTimeout(-1);
            log.info("Initialized Local/Standard DataSource [target: {}]", sanitizeJdbcUrl(details.jdbcUrl()));
        }

        return new HikariDataSource(hikariConfig);
    }

    /**
     * Resolves connection details from environment variables, system properties,
     * application properties, or local .env file (blocked during default test runs).
     */
    public static ConnectionDetails resolveConnectionDetails(Environment env) {
        boolean isTest = isTestExecution();
        boolean isStaging = isStagingProfile(env);
        boolean allowProdLiveTest = Boolean.parseBoolean(System.getProperty("verify.tidb.prod.live", "false"));
        Map<String, String> dotEnv = (isTest && !isStaging && !allowProdLiveTest) ? Map.of() : loadDotEnv();
        return resolveConnectionDetails(env, dotEnv);
    }

    /**
     * Resolves connection details using an explicit .env map (allows isolated unit testing).
     */
    static ConnectionDetails resolveConnectionDetails(Environment env, Map<String, String> dotEnv) {
        Map<String, String> effectiveDotEnv = (dotEnv != null) ? dotEnv : Map.of();
        boolean isStaging = isStagingProfile(env);

        String host = isStaging
                ? getStagingProperty("STAGING_DB_HOST", "db.host", env, effectiveDotEnv)
                : getProperty("DB_HOST", "db.host", env, effectiveDotEnv);
        String port = isStaging
                ? getStagingProperty("STAGING_DB_PORT", "db.port", env, effectiveDotEnv)
                : getProperty("DB_PORT", "db.port", env, effectiveDotEnv);
        String dbName = isStaging
                ? resolveStagingDbName(env, effectiveDotEnv)
                : getProperty("DB_NAME", "db.name", env, effectiveDotEnv);
        String username = isStaging
                ? getStagingProperty("STAGING_DB_USERNAME", "db.username", env, effectiveDotEnv)
                : getProperty("DB_USERNAME", "db.username", env, effectiveDotEnv);
        String password = isStaging
                ? getStagingProperty("STAGING_DB_PASSWORD", "db.password", env, effectiveDotEnv)
                : getProperty("DB_PASSWORD", "db.password", env, effectiveDotEnv);
        String sslMode = isStaging
                ? getStagingProperty("STAGING_DB_SSL_MODE", "db.ssl-mode", env, effectiveDotEnv)
                : getProperty("DB_SSL_MODE", "db.ssl-mode", env, effectiveDotEnv);
        String caPath = isStaging
                ? getStagingProperty("STAGING_DB_CA_PATH", "db.ca-path", env, effectiveDotEnv)
                : getProperty("DB_CA_PATH", "db.ca-path", env, effectiveDotEnv);
        String springUrl = isStaging
                ? getStagingProperty("STAGING_SPRING_DATASOURCE_URL", "spring.datasource.url", env, effectiveDotEnv)
                : getProperty("SPRING_DATASOURCE_URL", "spring.datasource.url", env, effectiveDotEnv);
        String springUser = isStaging
                ? getStagingProperty("STAGING_SPRING_DATASOURCE_USERNAME", "spring.datasource.username", env, effectiveDotEnv)
                : getProperty("SPRING_DATASOURCE_USERNAME", "spring.datasource.username", env, effectiveDotEnv);
        String springPass = isStaging
                ? getStagingProperty("STAGING_SPRING_DATASOURCE_PASSWORD", "spring.datasource.password", env, effectiveDotEnv)
                : getProperty("SPRING_DATASOURCE_PASSWORD", "spring.datasource.password", env, effectiveDotEnv);

        boolean isCloudHost = isCloudHost(host, springUrl);

        if (isCloudHost) {
            return buildCloudConnectionDetails(host, port, dbName, username, password, sslMode, caPath, springUrl, springUser, springPass, isStaging);
        }

        if (isStaging) {
            throw new IllegalStateException("SAFETY ABORT: Staging profile requires a TiDB Cloud host and database '"
                    + STAGING_DATABASE + "', resolved host=" + host + ", db=" + dbName);
        }

        // Local development or custom Spring Datasource URL fallback
        if (springUrl != null && !springUrl.isBlank()) {
            String effectiveUser = (springUser != null && !springUser.isBlank()) ? springUser : "scholartwin_user";
            String effectivePass = (springPass != null && !springPass.isBlank()) ? springPass : "scholartwin_password";
            return new ConnectionDetails(springUrl, effectiveUser, effectivePass, "com.mysql.cj.jdbc.Driver", false, "DISABLED");
        }

        String defaultLocalUrl = "jdbc:mysql://localhost:3306/" + DEFAULT_DATABASE
                + "?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC";
        return new ConnectionDetails(defaultLocalUrl, "scholartwin_user", "scholartwin_password", "com.mysql.cj.jdbc.Driver", false, "DISABLED");
    }

    private static ConnectionDetails buildCloudConnectionDetails(
            String host, String port, String dbName, String username, String password,
            String sslMode, String caPath, String springUrl, String springUser, String springPass,
            boolean isStaging
    ) {
        String effectiveHost = (host != null && !host.isBlank()) ? host.trim() : extractHostFromUrl(springUrl);
        String effectivePort = (port != null && !port.isBlank()) ? port.trim() : DEFAULT_PORT;
        String defaultDbForMode = isStaging ? STAGING_DATABASE : DEFAULT_DATABASE;
        String effectiveDbName = (dbName != null && !dbName.isBlank()) ? dbName.trim() : defaultDbForMode;

        // Security Validation 1: Target database must never be test
        if ("test".equalsIgnoreCase(effectiveDbName)) {
            throw new IllegalStateException("Security Error: Target database cannot be 'test'. AI-ScholarTwin requires '" + defaultDbForMode + "'.");
        }

        // Safety Validation 1b: Staging must strictly resolve to ai_scholartwin_staging and never production ai_scholartwin
        if (isStaging && !STAGING_DATABASE.equalsIgnoreCase(effectiveDbName)) {
            throw new IllegalStateException(
                    "SAFETY ABORT: Staging profile resolved database '" + effectiveDbName
                            + "', which is forbidden. Staging must strictly target '" + STAGING_DATABASE
                            + "' and never production '" + DEFAULT_DATABASE + "'."
            );
        }

        // Determine effective credentials
        String effectiveUser = (username != null && !username.isBlank()) ? username.trim() : springUser;
        String effectivePass = (password != null && !password.isBlank()) ? password.trim() : springPass;

        String expectedUserVar = isStaging ? "STAGING_DB_USERNAME" : "DB_USERNAME";
        String expectedPassVar = isStaging ? "STAGING_DB_PASSWORD" : "DB_PASSWORD";

        // Security Validation 2: Missing or default placeholder credentials must fail fast
        if (effectiveUser == null || effectiveUser.isBlank() || isPlaceholderCredential(effectiveUser, "user")) {
            throw new IllegalStateException("Missing required TiDB Cloud credential: " + expectedUserVar + " is not configured. " +
                    "Please provide " + expectedUserVar + " in your environment" + (isStaging ? "." : " or backend/.env file."));
        }
        if (effectivePass == null || effectivePass.isBlank() || isPlaceholderCredential(effectivePass, "password")) {
            throw new IllegalStateException("Missing required TiDB Cloud credential: " + expectedPassVar + " is not configured. " +
                    "Please provide " + expectedPassVar + " in your environment" + (isStaging ? "." : " or backend/.env file."));
        }

        // Security Validation 3: Strict TLS Enforcement
        String effectiveSslMode = (sslMode != null && !sslMode.isBlank()) ? sslMode.trim() : STRICT_SSL_MODE;
        if ("DISABLED".equalsIgnoreCase(effectiveSslMode) || "PREFERRED".equalsIgnoreCase(effectiveSslMode)) {
            throw new IllegalStateException("Insecure SSL Mode: TiDB Cloud requires strict TLS ('VERIFY_IDENTITY' or 'VERIFY_CA'). Found: " + effectiveSslMode);
        }

        // Build JDBC URL with strict TLS and resilient timeout/caching defaults
        StringBuilder urlBuilder = new StringBuilder();
        urlBuilder.append("jdbc:mysql://").append(effectiveHost).append(":").append(effectivePort).append("/").append(effectiveDbName);
        urlBuilder.append("?sslMode=").append(effectiveSslMode);
        urlBuilder.append("&enabledTLSProtocols=").append(DEFAULT_TLS_PROTOCOLS);
        urlBuilder.append("&serverTimezone=UTC");
        urlBuilder.append("&characterEncoding=UTF-8");
        urlBuilder.append("&allowPublicKeyRetrieval=true");
        urlBuilder.append("&connectTimeout=10000");
        urlBuilder.append("&socketTimeout=25000");
        urlBuilder.append("&tcpKeepAlive=true");
        urlBuilder.append("&cachePrepStmts=true");
        urlBuilder.append("&prepStmtCacheSize=250");
        urlBuilder.append("&prepStmtCacheSqlLimit=2048");

        // Truststore Configuration
        Path caPemPath = TiDBTruststoreUtil.resolveCaPemPath(caPath);
        if (caPemPath != null && Files.isRegularFile(caPemPath)) {
            try {
                Path trustStorePath = (caPemPath.getParent() != null)
                        ? caPemPath.getParent().resolve("tidb-truststore.p12")
                        : Paths.get("backend/certs/tidb-truststore.p12");
                Path verifiedStore = TiDBTruststoreUtil.ensureTrustStore(caPemPath, trustStorePath, "changeit".toCharArray());
                String trustStoreUrl = verifiedStore.toUri().toString();

                urlBuilder.append("&trustCertificateKeyStoreUrl=").append(trustStoreUrl);
                urlBuilder.append("&trustCertificateKeyStoreType=PKCS12");
                urlBuilder.append("&trustCertificateKeyStorePassword=changeit");
                log.info("Configured MySQL Connector/J strict PKCS12 truststore from: {}", caPemPath);
            } catch (Exception e) {
                log.warn("Could not generate PKCS12 truststore from {}: {}. Driver will verify against JVM CA bundle.",
                        caPemPath, e.getMessage());
            }
        } else {
            log.info("No local CA PEM file found. Driver will verify server certificates against default JVM CA truststore with sslMode={}.", effectiveSslMode);
        }

        return new ConnectionDetails(
                urlBuilder.toString(),
                effectiveUser,
                effectivePass,
                "com.mysql.cj.jdbc.Driver",
                true,
                effectiveSslMode
        );
    }

    private static boolean isCloudHost(String host, String springUrl) {
        if (host != null && !host.isBlank()) {
            String h = host.trim().toLowerCase();
            return !h.equals("localhost") && !h.equals("127.0.0.1") && !h.equals("mysql");
        }
        if (springUrl != null && !springUrl.isBlank()) {
            String u = springUrl.toLowerCase();
            return u.contains("tidbcloud.com") || u.contains("sslmode=verify") || u.contains("sslmode=required");
        }
        return false;
    }

    private static boolean isPlaceholderCredential(String value, String type) {
        if (value == null) return true;
        String v = value.trim();
        if (v.startsWith("<") && v.endsWith(">")) return true;
        if ("user".equals(type) && "scholartwin_user".equals(v)) return true;
        if ("password".equals(type) && "scholartwin_password".equals(v)) return true;
        return false;
    }

    private static String extractHostFromUrl(String url) {
        if (url == null || !url.startsWith("jdbc:mysql://")) {
            return "gateway01.ap-southeast-1.prod.aws.tidbcloud.com";
        }
        try {
            String afterScheme = url.substring("jdbc:mysql://".length());
            int slashIndex = afterScheme.indexOf('/');
            int colonIndex = afterScheme.indexOf(':');
            if (colonIndex > 0 && (slashIndex < 0 || colonIndex < slashIndex)) {
                return afterScheme.substring(0, colonIndex);
            } else if (slashIndex > 0) {
                return afterScheme.substring(0, slashIndex);
            }
            return afterScheme;
        } catch (Exception e) {
            return "gateway01.ap-southeast-1.prod.aws.tidbcloud.com";
        }
    }

    private static String sanitizeJdbcUrl(String url) {
        if (url == null) return "null";
        // Hide trustCertificateKeyStorePassword if present
        return url.replaceAll("trustCertificateKeyStorePassword=[^&]+", "trustCertificateKeyStorePassword=******");
    }

    private static boolean isStagingProfile(Environment env) {
        if (env == null) return false;
        if (env.acceptsProfiles(Profiles.of("staging"))) return true;
        String active = env.getProperty("spring.profiles.active");
        if (active != null) {
            for (String p : active.split(",")) {
                if ("staging".equalsIgnoreCase(p.trim())) return true;
            }
        }
        return false;
    }

    static void validateTargetForRuntime(Environment env, ConnectionDetails details, boolean isTest) {
        boolean isStaging = isStagingProfile(env);
        String resolvedDb = extractDatabaseFromUrl(details.jdbcUrl());

        if (isStaging) {
            if (!details.isCloud() || !STAGING_DATABASE.equalsIgnoreCase(resolvedDb)) {
                throw new IllegalStateException("SAFETY ABORT: Staging profile requires cloud database '"
                        + STAGING_DATABASE + "', resolved: " + sanitizeJdbcUrl(details.jdbcUrl()));
            }
            return;
        }

        if (isTest) {
            if (details.isCloud() || DEFAULT_DATABASE.equalsIgnoreCase(resolvedDb)) {
                throw new IllegalStateException("SAFETY ABORT: Automated tests must fail closed and cannot connect to '"
                        + DEFAULT_DATABASE + "' or cloud instances without the 'staging' profile and STAGING_DB_* credentials (resolved: "
                        + sanitizeJdbcUrl(details.jdbcUrl()) + ").");
            }
        }
    }

    static String extractDatabaseFromUrl(String url) {
        if (url == null || url.isBlank()) return null;
        int schemeEnd = url.indexOf("://");
        if (schemeEnd < 0) return null;
        String afterHost = url.substring(schemeEnd + 3);
        int slashIdx = afterHost.indexOf('/');
        if (slashIdx < 0 || slashIdx + 1 >= afterHost.length()) return null;
        String dbAndQuery = afterHost.substring(slashIdx + 1);
        int queryIdx = dbAndQuery.indexOf('?');
        String db = (queryIdx >= 0) ? dbAndQuery.substring(0, queryIdx) : dbAndQuery;
        return db.trim().toLowerCase();
    }

    static boolean isTestExecution() {
        if (Boolean.parseBoolean(System.getProperty("scholartwin.test.mode", "false"))) {
            return true;
        }
        String surefireCp = System.getProperty("surefire.test.class.path");
        if (surefireCp != null && !surefireCp.isBlank()) {
            return true;
        }
        String surefireRealCp = System.getProperty("surefire.real.class.path");
        if (surefireRealCp != null && !surefireRealCp.isBlank()) {
            return true;
        }
        return StackWalker.getInstance().walk(frames -> frames.anyMatch(frame -> {
            String cls = frame.getClassName();
            return cls.startsWith("org.junit.")
                    || cls.startsWith("org.springframework.test.")
                    || cls.startsWith("org.apache.maven.surefire.");
        }));
    }

    private static String getStagingProperty(
            String stagingEnvKey, String springPropKey,
            Environment env, Map<String, String> dotEnv
    ) {
        String val = System.getProperty(stagingEnvKey);
        if (val != null && !val.isBlank()) return val.trim();

        val = System.getenv(stagingEnvKey);
        if (val != null && !val.isBlank()) return val.trim();

        if (env != null) {
            val = env.getProperty(springPropKey);
            if (val != null && !val.isBlank()) return val.trim();

            val = env.getProperty(stagingEnvKey);
            if (val != null && !val.isBlank()) return val.trim();
        }

        val = dotEnv.get(stagingEnvKey);
        if (val != null && !val.isBlank()) return val.trim();

        return null;
    }

    private static String resolveStagingDbName(Environment env, Map<String, String> dotEnv) {
        String val = System.getProperty("STAGING_DB_NAME");
        if (val != null && !val.isBlank()) return val.trim();

        val = System.getenv("STAGING_DB_NAME");
        if (val != null && !val.isBlank()) return val.trim();

        if (env != null) {
            val = env.getProperty("db.name");
            if (val != null && !val.isBlank()) return val.trim();

            val = env.getProperty("STAGING_DB_NAME");
            if (val != null && !val.isBlank()) return val.trim();
        }

        val = dotEnv.get("STAGING_DB_NAME");
        if (val != null && !val.isBlank()) return val.trim();

        return STAGING_DATABASE;
    }

    private static String getProperty(String envKey, String springPropKey, Environment env, Map<String, String> dotEnv) {
        // 1. JVM system properties
        String val = System.getProperty(envKey);
        if (val != null && !val.isBlank()) return val.trim();

        // 2. OS environment variables
        val = System.getenv(envKey);
        if (val != null && !val.isBlank()) return val.trim();

        // 3. Spring environment (application.properties / application-prod.yml)
        if (env != null) {
            val = env.getProperty(springPropKey);
            if (val != null && !val.isBlank()) return val.trim();

            val = env.getProperty(envKey);
            if (val != null && !val.isBlank()) return val.trim();
        }

        // 4. Local .env file
        val = dotEnv.get(envKey);
        if (val != null && !val.isBlank()) return val.trim();

        return null;
    }

    private static Map<String, String> loadDotEnv() {
        Map<String, String> envMap = new HashMap<>();
        Path[] candidates = new Path[]{
                Paths.get("backend/.env"),
                Paths.get(".env"),
                Paths.get("../backend/.env"),
                Paths.get("../.env")
        };

        for (Path candidate : candidates) {
            if (Files.isRegularFile(candidate)) {
                try (BufferedReader reader = Files.newBufferedReader(candidate)) {
                    String line;
                    while ((line = reader.readLine()) != null) {
                        line = line.trim();
                        if (line.isEmpty() || line.startsWith("#")) continue;
                        int idx = line.indexOf('=');
                        if (idx > 0) {
                            String key = line.substring(0, idx).trim();
                            String val = line.substring(idx + 1).trim();
                            if ((val.startsWith("\"") && val.endsWith("\"")) ||
                                    (val.startsWith("'") && val.endsWith("'"))) {
                                val = val.substring(1, val.length() - 1);
                            }
                            envMap.putIfAbsent(key, val);
                        }
                    }
                } catch (IOException e) {
                    log.debug("Could not read .env from {}: {}", candidate, e.getMessage());
                }
            }
        }
        return envMap;
    }
}
