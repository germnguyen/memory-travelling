package com.travelling.memory.service;

import com.travelling.memory.dto.album.AlbumDetailResponse;
import com.travelling.memory.dto.album.AlbumSummaryResponse;
import com.travelling.memory.dto.album.CreateAlbumRequest;
import com.travelling.memory.dto.album.UpdateAlbumRequest;

import java.util.List;
import java.util.UUID;

public interface AlbumService {

    AlbumDetailResponse createAlbum(UUID userId, CreateAlbumRequest request);

    List<AlbumSummaryResponse> getMyAlbums(UUID userId);

    List<AlbumSummaryResponse> getPublicAlbums();

    AlbumDetailResponse getAlbumById(UUID albumId, UUID currentUserIdOrNull, String shareToken);

    AlbumDetailResponse getAlbumByShareToken(String shareToken, UUID currentUserIdOrNull);

    AlbumDetailResponse updateAlbum(UUID albumId, UUID userId, UpdateAlbumRequest request);

    AlbumDetailResponse rotateShareToken(UUID albumId, UUID userId);

    void deleteAlbum(UUID albumId, UUID userId);

    AlbumDetailResponse addMemoryToAlbum(UUID albumId, UUID memoryId, UUID userId);

    AlbumDetailResponse removeMemoryFromAlbum(UUID albumId, UUID memoryId, UUID userId);
}
