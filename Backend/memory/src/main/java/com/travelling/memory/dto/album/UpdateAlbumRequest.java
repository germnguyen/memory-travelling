package com.travelling.memory.dto.album;

import com.travelling.memory.domain.Visibility;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateAlbumRequest {

    @NotBlank(message = "Album title is required")
    private String title;

    private String description;

    private String coverImageUrl;

    @NotNull(message = "Visibility is required")
    private Visibility visibility;
}
