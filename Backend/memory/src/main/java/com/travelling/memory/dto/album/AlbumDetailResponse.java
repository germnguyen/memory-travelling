package com.travelling.memory.dto.album;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.travelling.memory.domain.Visibility;
import com.travelling.memory.dto.memory.MemoryDetailResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AlbumDetailResponse {
    private UUID id;
    private UUID userId;
    private String ownerName;
    private String title;
    private String description;
    private String coverImageUrl;
    private Visibility visibility;

    @JsonInclude(JsonInclude.Include.NON_NULL)
    private String shareToken;

    @Builder.Default
    private List<MemoryDetailResponse> memories = new ArrayList<>();

    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
