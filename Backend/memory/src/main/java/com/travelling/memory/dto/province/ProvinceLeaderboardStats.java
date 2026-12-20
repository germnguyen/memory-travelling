package com.travelling.memory.dto.province;

import java.io.Serializable;

public record ProvinceLeaderboardStats(
        Integer provinceId,
        String code,
        String name,
        String region,
        Double latitude,
        Double longitude,
        long publicMemoriesCount,
        long votesCount,
        long score,
        long recentMemoriesDelta,
        String coverStorageKey
) implements Serializable {
}
