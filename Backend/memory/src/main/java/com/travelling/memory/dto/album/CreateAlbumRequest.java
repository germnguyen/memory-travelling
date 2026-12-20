package com.travelling.memory.dto.album;

import com.travelling.memory.domain.Visibility;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateAlbumRequest {

    @NotBlank(message = "Album title is required")
    private String title;

    private String description;

    private String coverImageUrl;

    @Builder.Default
    private Visibility visibility = Visibility.PRIVATE;

    @Builder.Default
    private List<UUID> memoryIds = new ArrayList<>();
}
