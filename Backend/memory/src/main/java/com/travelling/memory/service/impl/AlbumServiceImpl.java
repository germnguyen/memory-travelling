package com.travelling.memory.service.impl;

import com.travelling.memory.domain.Album;
import com.travelling.memory.domain.Memory;
import com.travelling.memory.domain.User;
import com.travelling.memory.domain.Visibility;
import com.travelling.memory.dto.album.AlbumDetailResponse;
import com.travelling.memory.dto.album.AlbumSummaryResponse;
import com.travelling.memory.dto.album.CreateAlbumRequest;
import com.travelling.memory.dto.album.UpdateAlbumRequest;
import com.travelling.memory.dto.memory.MemoryDetailResponse;
import com.travelling.memory.exception.ResourceNotFoundException;
import com.travelling.memory.repository.AlbumRepository;
import com.travelling.memory.repository.MemoryRepository;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.service.AlbumService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AlbumServiceImpl implements AlbumService {

    private final AlbumRepository albumRepository;
    private final MemoryRepository memoryRepository;
    private final UserRepository userRepository;
    private final MemoryMapper memoryMapper;

    @Override
    @Transactional
    public AlbumDetailResponse createAlbum(UUID userId, CreateAlbumRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        Visibility visibility = request.getVisibility() != null ? request.getVisibility() : Visibility.PRIVATE;
        String shareToken = visibility == Visibility.UNLISTED ? generateShareToken() : null;

        Album album = Album.builder()
                .user(user)
                .title(request.getTitle().trim())
                .description(request.getDescription())
                .coverImageUrl(request.getCoverImageUrl())
                .visibility(visibility)
                .shareToken(shareToken)
                .memories(new ArrayList<>())
                .build();

        if (request.getMemoryIds() != null && !request.getMemoryIds().isEmpty()) {
            for (UUID memoryId : request.getMemoryIds().stream().distinct().toList()) {
                Memory memory = memoryRepository.findById(memoryId)
                        .orElseThrow(() -> new ResourceNotFoundException("Memory not found with id: " + memoryId));
                if (!memory.getUser().getId().equals(userId)) {
                    throw new AccessDeniedException("Access denied: cannot add another user's memory to your album");
                }
                album.getMemories().add(memory);
            }
        }

        Album saved = albumRepository.save(album);
        return toDetailResponse(saved, userId);
    }

    @Override
    @Transactional(readOnly = true)
    public List<AlbumSummaryResponse> getMyAlbums(UUID userId) {
        return albumRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(album -> toSummaryResponse(album, userId))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AlbumSummaryResponse> getPublicAlbums() {
        return albumRepository.findByVisibilityOrderByCreatedAtDesc(Visibility.PUBLIC).stream()
                .map(album -> toSummaryResponse(album, null))
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AlbumDetailResponse getAlbumById(UUID albumId, UUID currentUserIdOrNull, String shareToken) {
        Album album = albumRepository.findById(albumId)
                .orElseThrow(() -> new ResourceNotFoundException("Album not found with id: " + albumId));

        boolean isOwner = currentUserIdOrNull != null && album.getUser().getId().equals(currentUserIdOrNull);
        if (album.getVisibility() == Visibility.UNLISTED) {
            boolean validToken = shareToken != null && shareToken.equals(album.getShareToken());
            if (!isOwner && !validToken) {
                throw new AccessDeniedException("Access denied: invalid share token or unlisted album permissions");
            }
        } else if (album.getVisibility() == Visibility.PRIVATE && !isOwner) {
            throw new AccessDeniedException("Access denied: album is private");
        }

        return toDetailResponse(album, currentUserIdOrNull);
    }

    @Override
    @Transactional(readOnly = true)
    public AlbumDetailResponse getAlbumByShareToken(String shareToken, UUID currentUserIdOrNull) {
        Album album = albumRepository.findByShareToken(shareToken)
                .orElseThrow(() -> new ResourceNotFoundException("Album not found for share token"));

        boolean isOwner = currentUserIdOrNull != null && album.getUser().getId().equals(currentUserIdOrNull);
        if (album.getVisibility() == Visibility.PRIVATE && !isOwner) {
            throw new AccessDeniedException("Access denied: album is private");
        }

        return toDetailResponse(album, currentUserIdOrNull);
    }

    @Override
    @Transactional
    public AlbumDetailResponse updateAlbum(UUID albumId, UUID userId, UpdateAlbumRequest request) {
        Album album = findOwnedAlbum(albumId, userId);

        album.setTitle(request.getTitle().trim());
        album.setDescription(request.getDescription());
        album.setCoverImageUrl(request.getCoverImageUrl());
        album.setVisibility(request.getVisibility());

        if (request.getVisibility() == Visibility.UNLISTED) {
            if (album.getShareToken() == null || album.getShareToken().isBlank()) {
                album.setShareToken(generateShareToken());
            }
        } else if (request.getVisibility() == Visibility.PRIVATE) {
            album.setShareToken(null);
        }

        Album saved = albumRepository.save(album);
        return toDetailResponse(saved, userId);
    }

    @Override
    @Transactional
    public AlbumDetailResponse rotateShareToken(UUID albumId, UUID userId) {
        Album album = findOwnedAlbum(albumId, userId);
        if (album.getVisibility() == Visibility.PRIVATE) {
            album.setVisibility(Visibility.UNLISTED);
        }
        album.setShareToken(generateShareToken());
        Album saved = albumRepository.save(album);
        return toDetailResponse(saved, userId);
    }

    @Override
    @Transactional
    public void deleteAlbum(UUID albumId, UUID userId) {
        Album album = findOwnedAlbum(albumId, userId);
        album.getMemories().clear();
        albumRepository.delete(album);
    }

    @Override
    @Transactional
    public AlbumDetailResponse addMemoryToAlbum(UUID albumId, UUID memoryId, UUID userId) {
        Album album = findOwnedAlbum(albumId, userId);
        Memory memory = memoryRepository.findById(memoryId)
                .orElseThrow(() -> new ResourceNotFoundException("Memory not found with id: " + memoryId));

        if (!memory.getUser().getId().equals(userId)) {
            throw new AccessDeniedException("Access denied: cannot add another user's memory to your album");
        }

        boolean alreadyLinked = album.getMemories().stream()
                .anyMatch(m -> m.getId().equals(memoryId));
        if (!alreadyLinked) {
            album.getMemories().add(memory);
            albumRepository.save(album);
        }

        return toDetailResponse(album, userId);
    }

    @Override
    @Transactional
    public AlbumDetailResponse removeMemoryFromAlbum(UUID albumId, UUID memoryId, UUID userId) {
        Album album = findOwnedAlbum(albumId, userId);
        album.getMemories().removeIf(m -> m.getId().equals(memoryId));
        Album saved = albumRepository.save(album);
        return toDetailResponse(saved, userId);
    }

    private Album findOwnedAlbum(UUID albumId, UUID userId) {
        Album album = albumRepository.findById(albumId)
                .orElseThrow(() -> new ResourceNotFoundException("Album not found with id: " + albumId));
        if (!album.getUser().getId().equals(userId)) {
            throw new AccessDeniedException("Access denied: you do not own this album");
        }
        return album;
    }

    private AlbumSummaryResponse toSummaryResponse(Album album, UUID viewerId) {
        boolean isOwner = viewerId != null && album.getUser().getId().equals(viewerId);
        List<Memory> visibleMemories = filterVisibleMemories(album.getMemories(), viewerId);
        String coverUrl = resolveAlbumCoverUrl(album, visibleMemories);

        return AlbumSummaryResponse.builder()
                .id(album.getId())
                .userId(album.getUser().getId())
                .ownerName(album.getUser().getFullName())
                .title(album.getTitle())
                .description(album.getDescription())
                .coverImageUrl(coverUrl)
                .visibility(album.getVisibility())
                .shareToken(isOwner ? album.getShareToken() : null)
                .memoryCount(visibleMemories.size())
                .createdAt(album.getCreatedAt())
                .updatedAt(album.getUpdatedAt())
                .build();
    }

    private AlbumDetailResponse toDetailResponse(Album album, UUID viewerId) {
        boolean isOwner = viewerId != null && album.getUser().getId().equals(viewerId);
        List<Memory> visibleMemories = filterVisibleMemories(album.getMemories(), viewerId);
        String coverUrl = resolveAlbumCoverUrl(album, visibleMemories);

        List<MemoryDetailResponse> memoryResponses = visibleMemories.stream()
                .sorted(Comparator.comparing(Memory::getVisitedAt).reversed()
                        .thenComparing(Memory::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(memoryMapper::toDetailResponse)
                .toList();

        return AlbumDetailResponse.builder()
                .id(album.getId())
                .userId(album.getUser().getId())
                .ownerName(album.getUser().getFullName())
                .title(album.getTitle())
                .description(album.getDescription())
                .coverImageUrl(coverUrl)
                .visibility(album.getVisibility())
                .shareToken(isOwner ? album.getShareToken() : null)
                .memories(memoryResponses)
                .createdAt(album.getCreatedAt())
                .updatedAt(album.getUpdatedAt())
                .build();
    }

    private List<Memory> filterVisibleMemories(List<Memory> memories, UUID viewerId) {
        if (memories == null) {
            return List.of();
        }
        return memories.stream()
                .filter(m -> m.getVisibility() != Visibility.PRIVATE
                        || (viewerId != null && m.getUser().getId().equals(viewerId)))
                .toList();
    }

    private String resolveAlbumCoverUrl(Album album, List<Memory> visibleMemories) {
        if (album.getCoverImageUrl() != null && !album.getCoverImageUrl().isBlank()) {
            return album.getCoverImageUrl();
        }
        return visibleMemories.stream()
                .map(memoryMapper::resolveCoverThumbnailUrl)
                .filter(Objects::nonNull)
                .findFirst()
                .orElse(null);
    }

    private static String generateShareToken() {
        return UUID.randomUUID().toString().replace("-", "");
    }
}
