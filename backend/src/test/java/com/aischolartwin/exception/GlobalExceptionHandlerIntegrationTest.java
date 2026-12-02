package com.aischolartwin.exception;

import com.aischolartwin.entity.Role;
import com.aischolartwin.entity.User;
import com.aischolartwin.repository.UserRepository;
import com.aischolartwin.security.JwtService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class GlobalExceptionHandlerIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private String authToken;

    @BeforeEach
    void setUp() {
        User user = new User("Error Handler User", "err.qa." + System.nanoTime() + "@test.edu", passwordEncoder.encode("Pass1234!"), Role.USER);
        user = userRepository.saveAndFlush(user);
        authToken = jwtService.generateToken(user);
    }

    @Test
    @DisplayName("Malformed JSON returns HTTP 400 without exposing stack traces")
    void malformedJson_returns400() throws Exception {
        mockMvc.perform(post("/api/career/actions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + authToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\": \"broken json\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.error").value("Bad Request"))
                .andExpect(content().string(not(containsString("Exception"))))
                .andExpect(content().string(not(containsString("com.aischolartwin"))));
    }

    @Test
    @DisplayName("Invalid enum value in JSON body returns HTTP 400")
    void invalidEnum_returns400() throws Exception {
        mockMvc.perform(post("/api/career/actions")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + authToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"Action\",\"priority\":\"NONEXISTENT_PRIORITY\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));
    }

    @Test
    @DisplayName("Unsupported HTTP method returns HTTP 405")
    void unsupportedMethod_returns405() throws Exception {
        mockMvc.perform(delete("/api/auth/login")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + authToken))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.status").value(405))
                .andExpect(jsonPath("$.error").value("Method Not Allowed"));
    }

    @Test
    @DisplayName("Unknown API route returns HTTP 404 for authenticated caller")
    void unknownRoute_returns404() throws Exception {
        mockMvc.perform(get("/api/does/not/exist/endpoint")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + authToken))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"));
    }

    @Test
    @DisplayName("Unauthenticated request to protected route returns HTTP 401")
    void unauthenticatedProtectedRoute_returns401() throws Exception {
        mockMvc.perform(get("/api/career/actions"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }
}
