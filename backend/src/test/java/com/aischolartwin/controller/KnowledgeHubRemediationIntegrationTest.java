package com.aischolartwin.controller;

import com.aischolartwin.dto.*;
import com.aischolartwin.entity.*;
import com.aischolartwin.repository.*;
import com.aischolartwin.security.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class KnowledgeHubRemediationIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private KnowledgeItemRepository knowledgeItemRepository;

    @Autowired
    private KnowledgeFolderRepository knowledgeFolderRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private User userA;
    private User userB;
    private String tokenA;
    private String tokenB;

    @BeforeEach
    void setUp() {
        long suffix = System.nanoTime();
        userA = userRepository.saveAndFlush(
                new User("KH Alice", "kh.alice." + suffix + "@test.edu", passwordEncoder.encode("Pass1234!"), Role.USER)
        );
        userB = userRepository.saveAndFlush(
                new User("KH Bob", "kh.bob." + suffix + "@test.edu", passwordEncoder.encode("Pass1234!"), Role.USER)
        );
        tokenA = jwtService.generateToken(userA);
        tokenB = jwtService.generateToken(userB);
    }

    @Test
    @DisplayName("KH-05: GET /api/knowledge/folders?tree=true handles empty folders and folder hierarchy without 500")
    void folderTreeEndpoint_succeedsEmptyAndPopulated() throws Exception {
        mockMvc.perform(get("/api/knowledge/folders?tree=true")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        KnowledgeFolder root = knowledgeFolderRepository.saveAndFlush(new KnowledgeFolder(userA, null, "Systems", null, null, null));
        knowledgeFolderRepository.saveAndFlush(new KnowledgeFolder(userA, root, "Distributed", null, null, null));

        mockMvc.perform(get("/api/knowledge/folders?tree=true")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].name").value("Systems"))
                .andExpect(jsonPath("$[0].children", hasSize(1)))
                .andExpect(jsonPath("$[0].children[0].name").value("Distributed"));
    }

    @Test
    @DisplayName("KH-04, KH-06, KH-07: Search, Connect/Disconnect, Move Resource/Folder, Bulk Organize & Isolation")
    void knowledgeHubIntegration_endToEnd() throws Exception {
        // Create 2 notes for user A and 1 note for user B
        KnowledgeItem note1 = knowledgeItemRepository.saveAndFlush(
                new KnowledgeItem(userA, KnowledgeItemType.NOTE, "Raft Consensus", "Leader election and log replication", null, null, null)
        );
        KnowledgeItem note2 = knowledgeItemRepository.saveAndFlush(
                new KnowledgeItem(userA, KnowledgeItemType.NOTE, "Paxos Notes", "Single-decree Paxos rounds", null, null, null)
        );
        KnowledgeItem noteB = knowledgeItemRepository.saveAndFlush(
                new KnowledgeItem(userB, KnowledgeItemType.NOTE, "Bob Private Raft", "Private secret content", null, null, null)
        );

        KnowledgeFolder folder1 = knowledgeFolderRepository.saveAndFlush(new KnowledgeFolder(userA, null, "Folder One", null, null, null));
        KnowledgeFolder folder2 = knowledgeFolderRepository.saveAndFlush(new KnowledgeFolder(userA, null, "Folder Two", null, null, null));

        // Search via ?query=
        mockMvc.perform(get("/api/knowledge/search").param("query", "Raft")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resources", hasSize(1)))
                .andExpect(jsonPath("$.resources[0].title").value("Raft Consensus"))
                .andExpect(jsonPath("$.totalCount").value(1));

        // Connect resources and verify duplicate idempotency + self/cross-user rejection
        ResourceRelationRequest relReq = new ResourceRelationRequest(ResourceType.NOTE, note2.getId(), "RELATED", "Consensus comparison");
        mockMvc.perform(post("/api/knowledge/resources/NOTE/" + note1.getId() + "/connect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(relReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targetType").value("NOTE"))
                .andExpect(jsonPath("$.targetId").value(note2.getId()))
                .andExpect(jsonPath("$.targetTitle").value("Paxos Notes"));

        // Duplicate connect should remain idempotent (only 1 relation returned)
        mockMvc.perform(post("/api/knowledge/resources/NOTE/" + note1.getId() + "/connect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(relReq)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/knowledge/resources/NOTE/" + note1.getId() + "/related")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Cross-user connect rejected with 404
        ResourceRelationRequest crossReq = new ResourceRelationRequest(ResourceType.NOTE, noteB.getId(), "RELATED", null);
        mockMvc.perform(post("/api/knowledge/resources/NOTE/" + note1.getId() + "/connect")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(crossReq)))
                .andExpect(status().isNotFound());

        // Disconnect resource
        mockMvc.perform(delete("/api/knowledge/resources/NOTE/" + note1.getId() + "/connect/NOTE/" + note2.getId())
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/knowledge/resources/NOTE/" + note1.getId() + "/related")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        // Move resource via POST + ?targetFolderId=
        mockMvc.perform(post("/api/knowledge/resources/NOTE/" + note1.getId() + "/move")
                        .param("targetFolderId", String.valueOf(folder1.getId()))
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.folderId").value(folder1.getId()));

        // Move folder via POST
        mockMvc.perform(post("/api/knowledge/folders/" + folder2.getId() + "/move")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new FolderMoveRequest(folder1.getId()))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parentId").value(folder1.getId()));

        // Invalid folder move rejected with 404
        mockMvc.perform(post("/api/knowledge/resources/NOTE/" + note1.getId() + "/move")
                        .param("targetFolderId", "9999999")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA))
                .andExpect(status().isNotFound());

        // User B cannot move User A's resource or folder
        mockMvc.perform(post("/api/knowledge/resources/NOTE/" + note1.getId() + "/move")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenB))
                .andExpect(status().isNotFound());

        // Bulk organize with empty list returns 200 [] cleanly
        mockMvc.perform(post("/api/knowledge/organize")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new BulkOrganizeRequest(List.of(), "ACCEPT"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
    }
}
