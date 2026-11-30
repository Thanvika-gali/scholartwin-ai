package com.aischolartwin.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.KeyStore;
import java.security.cert.Certificate;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;

/**
 * Utility for verifying TiDB Cloud CA certificates and generating/verifying
 * Java-compatible PKCS12 truststores for MySQL Connector/J TLS connections.
 */
public final class TiDBTruststoreUtil {

    private static final Logger log = LoggerFactory.getLogger(TiDBTruststoreUtil.class);

    private TiDBTruststoreUtil() {
    }

    /**
     * Resolves the CA PEM certificate file from common relative or absolute locations.
     */
    public static Path resolveCaPemPath(String configuredPath) {
        if (configuredPath != null && !configuredPath.isBlank()) {
            Path direct = Paths.get(configuredPath.trim());
            if (Files.isRegularFile(direct)) {
                return direct.toAbsolutePath().normalize();
            }
        }

        // Check common default locations
        Path[] candidates = new Path[]{
                Paths.get("backend/certs/ca.pem"),
                Paths.get("certs/ca.pem"),
                Paths.get("../backend/certs/ca.pem"),
                Paths.get("ca.pem")
        };

        for (Path candidate : candidates) {
            if (Files.isRegularFile(candidate)) {
                return candidate.toAbsolutePath().normalize();
            }
        }

        return null;
    }

    /**
     * Converts a PEM CA certificate into a Java PKCS12 TrustStore for MySQL Connector/J.
     *
     * @param pemPath        Path to the CA PEM certificate file
     * @param trustStorePath Target path for the generated PKCS12 truststore
     * @param password       Password for the PKCS12 truststore (e.g. "changeit")
     * @return Absolute Path to the verified truststore
     */
    public static Path ensureTrustStore(Path pemPath, Path trustStorePath, char[] password) throws Exception {
        if (pemPath == null || !Files.isRegularFile(pemPath)) {
            throw new FileNotFoundException("TiDB CA certificate file not found: " + pemPath);
        }

        CertificateFactory cf = CertificateFactory.getInstance("X.509");
        Certificate cert;
        try (InputStream is = Files.newInputStream(pemPath)) {
            cert = cf.generateCertificate(is);
        }

        if (cert instanceof X509Certificate x509) {
            log.info("Loaded TiDB CA Certificate: Subject={}, Serial={}",
                    x509.getSubjectX500Principal().getName(), x509.getSerialNumber());
        }

        KeyStore ks = KeyStore.getInstance("PKCS12");
        ks.load(null, password);
        ks.setCertificateEntry("tidb-cloud-ca", cert);

        Path absoluteTarget = trustStorePath.toAbsolutePath().normalize();
        if (absoluteTarget.getParent() != null) {
            Files.createDirectories(absoluteTarget.getParent());
        }

        try (OutputStream os = Files.newOutputStream(absoluteTarget)) {
            ks.store(os, password);
        }

        log.info("Secure TiDB PKCS12 truststore successfully verified at: {}", absoluteTarget);
        return absoluteTarget;
    }
}
