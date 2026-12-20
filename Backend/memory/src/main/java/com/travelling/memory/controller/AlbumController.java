package com.travelling.memory.controller;

import com.travelling.memory.dto.album.AlbumDetailResponse;
import com.travelling.memory.dto.album.AlbumSummaryResponse;
import com.travelling.memory.dto.album.CreateAlbumRequest;
import com.travelling.memory.dto.album.UpdateAlbumRequest;
import com.travelling.memory.exception.UnauthorizedException;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.security.SecurityUtils;
import com.travelling.memory.service.AlbumService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/albums")
@RequiredArgsConstructor
public class AlbumController {

    private final AlbumService albumService;
    private final UserRepository userRepository;

    @PostMapping
    public ResponseEntity<AlbumDetailResponse> createAlbum(
            @Valid @RequestBody CreateAlbumRequest request,
            Authentication authentication
    ) {
        UUID userId = requireUserId(authentication);
        return ResponseEntity.status(HttpStatus.CREATED).body(albumService.createAlbum(userId, request));
    }

    @GetMapping("/me")
    public ResponseEntity<List<AlbumSummaryResponse>> getMyAlbums(Authentication authentication) {
        UUID userId = requireUserId(authentication);
        return ResponseEntity.ok(albumService.getMyAlbums(userId));
    }

    @GetMapping("/public")
    public ResponseEntity<List<AlbumSummaryResponse>> getPublicAlbums() {
        return ResponseEntity.ok(albumService.getPublicAlbums());
    }

    @GetMapping("/shared/{shareToken}")
    public ResponseEntity<AlbumDetailResponse> getAlbumByShareToken(
            @PathVariable String shareToken,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        return ResponseEntity.ok(albumService.getAlbumByShareToken(shareToken, userId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<AlbumDetailResponse> getAlbumById(
            @PathVariable UUID id,
            @RequestParam(required = false) String shareToken,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        return ResponseEntity.ok(albumService.getAlbumById(id, userId, shareToken));
    }

    @PutMapping("/{id}")
    public ResponseEntity<AlbumDetailResponse> updateAlbum(
            @PathVariable UUID id,
            @Valid @RequestBody UpdateAlbumRequest request,
            Authentication authentication
    ) {
        UUID userId = requireUserId(authentication);
        return ResponseEntity.ok(albumService.updateAlbum(id, userId, request));
    }

    @PostMapping("/{id}/share-token/rotate")
    public ResponseEntity<AlbumDetailResponse> rotateShareToken(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        UUID userId = requireUserId(authentication);
        return ResponseEntity.ok(albumService.rotateShareToken(id, userId));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteAlbum(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        UUID userId = requireUserId(authentication);
        albumService.deleteAlbum(id, userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/memories/{memoryId}")
    public ResponseEntity<AlbumDetailResponse> addMemoryToAlbum(
            @PathVariable UUID id,
            @PathVariable UUID memoryId,
            Authentication authentication
    ) {
        UUID userId = requireUserId(authentication);
        return ResponseEntity.ok(albumService.addMemoryToAlbum(id, memoryId, userId));
    }

    @DeleteMapping("/{id}/memories/{memoryId}")
    public ResponseEntity<AlbumDetailResponse> removeMemoryFromAlbum(
            @PathVariable UUID id,
            @PathVariable UUID memoryId,
            Authentication authentication
    ) {
        UUID userId = requireUserId(authentication);
        return ResponseEntity.ok(albumService.removeMemoryFromAlbum(id, memoryId, userId));
    }

    private UUID requireUserId(Authentication authentication) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }
        return userId;
    }
}
