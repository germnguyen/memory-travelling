package com.travelling.memory.service.impl;

import com.travelling.memory.domain.Location;
import com.travelling.memory.domain.Media;
import com.travelling.memory.domain.Memory;
import com.travelling.memory.dto.memory.MemoryDetailResponse;
import com.travelling.memory.dto.memory.MemoryDetailResponse.LocationResponse;
import com.travelling.memory.dto.memory.MemoryDetailResponse.MediaResponse;
import com.travelling.memory.service.StorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

@Component
@RequiredArgsConstructor
public class MemoryMapper {

    public static final Duration PRESIGNED_URL_TTL = Duration.ofMinutes(30);

    private final StorageService storageService;

    public MemoryDetailResponse toDetailResponse(Memory memory) {
        Location loc = memory.getLocation();
        LocationResponse locationResponse = null;
        if (loc != null) {
            locationResponse = LocationResponse.builder()
                    .id(loc.getId())
                    .name(loc.getName())
                    .latitude(loc.getCoordinates() != null ? loc.getCoordinates().getY() : null)
                    .longitude(loc.getCoordinates() != null ? loc.getCoordinates().getX() : null)
                    .provinceId(loc.getProvince() != null ? loc.getProvince().getId() : null)
                    .provinceName(loc.getProvince() != null ? loc.getProvince().getName() : null)
                    .district(loc.getDistrict())
                    .commune(loc.getCommune())
                    .build();
        }

        List<MediaResponse> mediaResponses = new ArrayList<>();
        if (memory.getMediaList() != null) {
            for (Media m : memory.getMediaList()) {
                String downloadUrl = signKeyOrNull(m.getStorageKey());
                String thumbUrl = signKeyOrNull(m.getThumbnailKey());

                mediaResponses.add(MediaResponse.builder()
                        .id(m.getId())
                        .mediaType(m.getMediaType())
                        .storageKey(m.getStorageKey())
                        .thumbnailKey(m.getThumbnailKey())
                        .downloadUrl(downloadUrl)
                        .thumbnailDownloadUrl(thumbUrl)
                        .fileSize(m.getFileSize())
                        .width(m.getWidth())
                        .height(m.getHeight())
                        .durationSeconds(m.getDurationSeconds())
                        .orderIndex(m.getOrderIndex())
                        .createdAt(m.getCreatedAt())
                        .build());
            }
        }

        return MemoryDetailResponse.builder()
                .id(memory.getId())
                .userId(memory.getUser().getId())
                .title(memory.getTitle())
                .description(memory.getDescription())
                .visitedAt(memory.getVisitedAt())
                .visibility(memory.getVisibility())
                .shareToken(memory.getShareToken())
                .location(locationResponse)
                .mediaList(mediaResponses)
                .createdAt(memory.getCreatedAt())
                .updatedAt(memory.getUpdatedAt())
                .build();
    }

    public String resolveCoverThumbnailUrl(Memory memory) {
        if (memory == null || memory.getMediaList() == null || memory.getMediaList().isEmpty()) {
            return null;
        }
        Media coverMedia = memory.getMediaList().stream()
                .min(Comparator.comparingInt(m -> m.getOrderIndex() != null ? m.getOrderIndex() : 0))
                .orElse(memory.getMediaList().get(0));

        String key = (coverMedia.getThumbnailKey() != null && !coverMedia.getThumbnailKey().isBlank())
                ? coverMedia.getThumbnailKey()
                : coverMedia.getStorageKey();

        return signKeyOrNull(key);
    }

    private String signKeyOrNull(String storageKey) {
        if (storageKey == null || storageKey.isBlank()) {
            return null;
        }
        return storageService.generatePresignedDownloadUrl(storageKey, PRESIGNED_URL_TTL);
    }
}
