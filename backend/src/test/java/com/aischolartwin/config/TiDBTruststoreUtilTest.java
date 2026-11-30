package com.aischolartwin.config;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyStore;
import java.security.cert.X509Certificate;

import static org.junit.jupiter.api.Assertions.*;

class TiDBTruststoreUtilTest {

    @TempDir
    Path tempDir;

    @Test
    @DisplayName("Converts PEM certificate into valid PKCS12 truststore with ISRG Root X1")
    void ensureTrustStore_convertsPemSuccessfully() throws Exception {
        Path caPem = TiDBTruststoreUtil.resolveCaPemPath(null);
        assertNotNull(caPem, "ca.pem should be resolvable in certs directory");
        assertTrue(Files.exists(caPem), "ca.pem must physically exist");

        Path targetP12 = tempDir.resolve("test-truststore.p12");
        char[] password = "testpassword123".toCharArray();

        Path result = TiDBTruststoreUtil.ensureTrustStore(caPem, targetP12, password);

        assertTrue(Files.exists(result), "Generated PKCS12 file must exist");
        assertTrue(Files.size(result) > 0, "Generated PKCS12 file must not be empty");

        // Verify KeyStore can be loaded and contains the expected certificate
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (var is = Files.newInputStream(result)) {
            ks.load(is, password);
        }

        assertTrue(ks.containsAlias("tidb-cloud-ca"), "Truststore must contain alias 'tidb-cloud-ca'");
        var cert = ks.getCertificate("tidb-cloud-ca");
        assertInstanceOf(X509Certificate.class, cert);
        X509Certificate x509 = (X509Certificate) cert;
        assertTrue(x509.getSubjectX500Principal().getName().contains("ISRG Root X1"),
                "Certificate subject must be ISRG Root X1");
    }
}
