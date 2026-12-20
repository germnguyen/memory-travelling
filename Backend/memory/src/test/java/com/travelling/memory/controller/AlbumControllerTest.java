package com.travelling.memory.controller;

import com.travelling.memory.domain.*;
import com.travelling.memory.repository.AlbumRepository;
import com.travelling.memory.repository.LocationRepository;
import com.travelling.memory.repository.MemoryRepository;
import com.travelling.memory.repository.ProvinceRepository;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.security.JwtTokenProvider;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.locationtech.jts.geom.Coordinate;
import org.locationtech.jts.geom.GeometryFactory;
import org.locationtech.jts.geom.PrecisionModel;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AlbumControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ProvinceRepository provinceRepository;

    @Autowired
    private LocationRepository locationRepository;

    @Autowired
    private MemoryRepository memoryRepository;

    @Autowired
    private AlbumRepository albumRepository;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    private final GeometryFactory geometryFactory = new GeometryFactory(new PrecisionModel(), 4326);

    private User userA;
    private User userB;
    private String tokenA;
    private String tokenB;

    private Memory publicMemoryUserA;
    private Memory privateMemoryUserA;
    private Memory privateMemoryUserB;

    @BeforeEach
    void setUp() {
        userA = userRepository.save(User.builder()
                .email("album_a_" + UUID.randomUUID() + "@example.com")
                .passwordHash("$2a$10$hashedpassword")
                .fullName("Album Owner A")
                .role("ROLE_USER")
                .build());
        userB = userRepository.save(User.builder()
                .email("album_b_" + UUID.randomUUID() + "@example.com")
                .passwordHash("$2a$10$hashedpassword")
                .fullName("Album Viewer B")
                .role("ROLE_USER")
                .build());

        tokenA = jwtTokenProvider.generateAccessToken(userA);
        tokenB = jwtTokenProvider.generateAccessToken(userB);

        Province hanoi = provinceRepository.findByCode("HA_NOI").orElseThrow();
        Location loc = locationRepository.save(Location.builder()
                .name("Hồ Tây")
                .province(hanoi)
                .coordinates(geometryFactory.createPoint(new Coordinate(105.8236, 21.0533)))
                .build());

        publicMemoryUserA = Memory.builder()
                .user(userA)
                .location(loc)
                .title("Hoàng hôn Hồ Tây")
                .visitedAt(LocalDate.of(2026, 10, 1))
                .visibility(Visibility.PUBLIC)
                .build();
        publicMemoryUserA.getMediaList().add(Media.builder()
                .memory(publicMemoryUserA)
                .mediaType(com.travelling.memory.domain.MediaType.IMAGE)
                .storageKey("memories/westlake.webp")
                .thumbnailKey("memories/westlake_thumb.webp")
                .fileSize(12345L)
                .orderIndex(0)
                .build());
        publicMemoryUserA = memoryRepository.save(publicMemoryUserA);

        privateMemoryUserA = memoryRepository.save(Memory.builder()
                .user(userA)
                .location(loc)
                .title("Nhật ký bí mật Hồ Tây")
                .visitedAt(LocalDate.of(2026, 10, 2))
                .visibility(Visibility.PRIVATE)
                .build());

        privateMemoryUserB = memoryRepository.save(Memory.builder()
                .user(userB)
                .location(loc)
                .title("Kỷ niệm User B")
                .visitedAt(LocalDate.of(2026, 10, 3))
                .visibility(Visibility.PRIVATE)
                .build());
    }

    @Test
    @DisplayName("GET /api/v1/albums/me should require authentication")
    void shouldRequireAuthForMyAlbums() throws Exception {
        mockMvc.perform(get("/api/v1/albums/me"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @DisplayName("POST /api/v1/albums should create album with initial memories and shareToken for UNLISTED")
    void shouldCreateAlbumAndShareViaTokenHidingPrivateMemoriesFromGuests() throws Exception {
        String createJson = """
                {
                    "title": "Hà Nội Mùa Thu 2026",
                    "description": "Những buổi chiều quanh Hồ Tây",
                    "visibility": "UNLISTED",
                    "memoryIds": ["%s", "%s"]
                }
                """.formatted(publicMemoryUserA.getId(), privateMemoryUserA.getId());

        MvcResult result = mockMvc.perform(post("/api/v1/albums")
                        .header("Authorization", "Bearer " + tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createJson))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title", is("Hà Nội Mùa Thu 2026")))
                .andExpect(jsonPath("$.visibility", is("UNLISTED")))
                .andExpect(jsonPath("$.shareToken", not(emptyOrNullString())))
                // Owner sees both memories
                .andExpect(jsonPath("$.memories", hasSize(2)))
                .andReturn();

        String responseBody = result.getResponse().getContentAsString();
        String shareToken = com.jayway.jsonpath.JsonPath.read(responseBody, "$.shareToken");
        String albumId = com.jayway.jsonpath.JsonPath.read(responseBody, "$.id");

        // Guest accessing via shareToken sees only PUBLIC/UNLISTED memories (privateMemoryUserA hidden!)
        mockMvc.perform(get("/api/v1/albums/shared/{shareToken}", shareToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id", is(albumId)))
                .andExpect(jsonPath("$.memories", hasSize(1)))
                .andExpect(jsonPath("$.memories[0].id", is(publicMemoryUserA.getId().toString())))
                .andExpect(jsonPath("$.shareToken").doesNotExist());

        // Guest accessing directly by id without shareToken is forbidden
        mockMvc.perform(get("/api/v1/albums/{id}", albumId))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("POST & DELETE /api/v1/albums/{id}/memories/{memoryId} should enforce ownership and keep memory on album delete")
    void shouldLinkDetachMemoriesAndDeleteAlbumSafely() throws Exception {
        Album album = albumRepository.save(Album.builder()
                .user(userA)
                .title("Hành Trình Bắc Bộ")
                .visibility(Visibility.PUBLIC)
                .build());

        // User A cannot add User B's memory
        mockMvc.perform(post("/api/v1/albums/{id}/memories/{memoryId}", album.getId(), privateMemoryUserB.getId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isForbidden());

        // User B cannot add to User A's album
        mockMvc.perform(post("/api/v1/albums/{id}/memories/{memoryId}", album.getId(), publicMemoryUserA.getId())
                        .header("Authorization", "Bearer " + tokenB))
                .andExpect(status().isForbidden());

        // User A adds own memory
        mockMvc.perform(post("/api/v1/albums/{id}/memories/{memoryId}", album.getId(), publicMemoryUserA.getId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memories", hasSize(1)));

        // Public albums endpoint lists it
        mockMvc.perform(get("/api/v1/albums/public"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", hasItem(album.getId().toString())));

        // Delete album keeps memory intact
        mockMvc.perform(delete("/api/v1/albums/{id}", album.getId())
                        .header("Authorization", "Bearer " + tokenA))
                .andExpect(status().isNoContent());

        assertThat(memoryRepository.findById(publicMemoryUserA.getId())).isPresent();
    }
}
