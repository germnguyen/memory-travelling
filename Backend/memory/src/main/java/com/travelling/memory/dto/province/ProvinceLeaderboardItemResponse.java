package com.travelling.memory.dto.province;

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
public class ProvinceLeaderboardItemResponse {
    private int rank;
    private Integer provinceId;
    private String code;
    private String name;
    private String region;
    private Double latitude;
    private Double longitude;
    private long publicMemoriesCount;
    private long votesCount;
    private long score;
    private long recentMemoriesDelta;
    private boolean votedByCurrentUser;
    private String coverImageUrl;
}
