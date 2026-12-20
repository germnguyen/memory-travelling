package com.travelling.memory.controller;

import com.travelling.memory.dto.memory.CreateMemoryRequest;
import com.travelling.memory.dto.memory.MemoryDetailResponse;
import com.travelling.memory.dto.memory.MemoryMapMarkerResponse;
import com.travelling.memory.dto.memory.UpdateMemoryRequest;
import com.travelling.memory.exception.UnauthorizedException;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.security.SecurityUtils;
import com.travelling.memory.service.MemoryService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@Slf4j
@RestController
@RequestMapping("/api/v1/memories")
@RequiredArgsConstructor
public class MemoryController {

    private final MemoryService memoryService;
    private final UserRepository userRepository;

    @PostMapping
    public ResponseEntity<MemoryDetailResponse> createMemory(
            @Valid @RequestBody CreateMemoryRequest request,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }

        MemoryDetailResponse response = memoryService.createMemory(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/map")
    public ResponseEntity<List<MemoryMapMarkerResponse>> getMemoriesInBoundingBox(
            @RequestParam double minLng,
            @RequestParam double minLat,
            @RequestParam double maxLng,
            @RequestParam double maxLat,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        List<MemoryMapMarkerResponse> markers = memoryService.getMemoriesInBoundingBox(
                minLng, minLat, maxLng, maxLat, userId
        );
        return ResponseEntity.ok(markers);
    }

    @GetMapping("/me")
    public ResponseEntity<List<MemoryDetailResponse>> getMyMemories(Authentication authentication) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }
        return ResponseEntity.ok(memoryService.getMyMemories(userId));
    }

    @GetMapping("/shared/{shareToken}")
    public ResponseEntity<MemoryDetailResponse> getMemoryByShareToken(
            @PathVariable String shareToken,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        return ResponseEntity.ok(memoryService.getMemoryByShareToken(shareToken, userId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<MemoryDetailResponse> getMemoryById(
            @PathVariable UUID id,
            @RequestParam(required = false) String shareToken,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        MemoryDetailResponse response = memoryService.getMemoryById(id, userId, shareToken);
        return ResponseEntity.ok(response);
    }

    @PutMapping("/{id}")
    public ResponseEntity<MemoryDetailResponse> updateMemory(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateMemoryRequest request,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }
        return ResponseEntity.ok(memoryService.updateMemory(id, userId, request));
    }

    @PostMapping("/{id}/share-token/rotate")
    public ResponseEntity<MemoryDetailResponse> rotateShareToken(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }
        return ResponseEntity.ok(memoryService.rotateShareToken(id, userId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteMemory(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }
        memoryService.deleteMemory(id, userId);
        return ResponseEntity.noContent().build();
    }
}
