package com.travelling.memory.controller;

import com.travelling.memory.domain.Province;
import com.travelling.memory.domain.User;
import com.travelling.memory.repository.ProvinceRepository;
import com.travelling.memory.repository.ProvinceVoteRepository;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.security.JwtTokenProvider;
import com.travelling.memory.service.ProvinceService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ProvinceControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ProvinceRepository provinceRepository;

    @Autowired
    private ProvinceVoteRepository provinceVoteRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @Autowired
    private ProvinceService provinceService;

    private User userA;
    private String tokenA;
    private Province sonLaProvince;
    private Province daNangProvince;

    @BeforeEach
    void setUp() {
        provinceService.evictLeaderboardCache();
        userA = userRepository.save(User.builder()
                .email("province_voter_" + UUID.randomUUID() + "@example.com")
                .passwordHash("$2a$10$hashedpassword")
                .fullName("Voter Alpha")
                .role("ROLE_USER")
                .build());
        tokenA = jwtTokenProvider.generateAccessToken(userA);

        sonLaProvince = provinceRepository.findByCode("SON_LA").orElseThrow();
        daNangProvince = provinceRepository.findByCode("DA_NANG").orElseThrow();
    }

    @Test
    @DisplayName("GET /api/v1/provinces should return all 34 canonical provinces")
    void shouldReturnAll34Provinces() throws Exception {
        mockMvc.perform(get("/api/v1/provinces"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(34)))
                .andExpect(jsonPath("$[*].code", hasItems("HA_NOI", "HUE", "DA_NANG", "HO_CHI_MINH", "AN_GIANG")));
    }

    @Test
    @DisplayName("POST /api/v1/provinces/{id}/vote should require authentication")
    void shouldRequireAuthToVoteProvince() throws Exception {
        mockMvc.perform(post("/api/v1/provinces/{id}/vote", sonLaProvince.getId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /api/v1/provinces/{id}/vote should toggle vote and reflect on leaderboard")
    void shouldToggleVoteAndReflectOnLeaderboard() throws Exception {
        // First vote -> true
        mockMvc.perform(post("/api/v1/provinces/{id}/vote", sonLaProvince.getId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.provinceId", is(sonLaProvince.getId())))
                .andExpect(jsonPath("$.votedByCurrentUser", is(true)))
                .andExpect(jsonPath("$.votesCount", greaterThanOrEqualTo(1)));

        // Leaderboard should reflect votedByCurrentUser=true for SON_LA
        mockMvc.perform(get("/api/v1/provinces/leaderboard")
                        .param("limit", "34")
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(34)))
                .andExpect(jsonPath("$[?(@.code=='SON_LA')].votedByCurrentUser", contains(true)))
                .andExpect(jsonPath("$[?(@.code=='SON_LA')].votesCount", contains(greaterThanOrEqualTo(1))));

        // Second vote -> toggle off (false)
        mockMvc.perform(post("/api/v1/provinces/{id}/vote", sonLaProvince.getId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.votedByCurrentUser", is(false)));
    }

    @Test
    @DisplayName("Creating a PUBLIC memory without provinceId should auto-resolve nearest province and update leaderboard count")
    void shouldAutoResolveNearestProvinceAndCountPublicMemoryInLeaderboard() throws Exception {
        // Create memory near Da Nang (16.0544, 108.2022) WITHOUT provinceId
        String json = """
                {
                    "title": "Hoàng hôn bán đảo Sơn Trà",
                    "description": "Biển xanh và nắng vàng",
                    "visitedAt": "2026-12-15",
                    "visibility": "PUBLIC",
                    "locationName": "Bán đảo Sơn Trà",
                    "latitude": 16.1050,
                    "longitude": 108.2500
                }
                """;

        mockMvc.perform(post("/api/v1/memories")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.location.provinceId", is(daNangProvince.getId())))
                .andExpect(jsonPath("$.location.provinceName", is("Đà Nẵng")));

        mockMvc.perform(get("/api/v1/provinces/leaderboard")
                        .param("limit", "34"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.code=='DA_NANG')].publicMemoriesCount", contains(greaterThanOrEqualTo(1))));
    }
}
