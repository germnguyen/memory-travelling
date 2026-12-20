package com.travelling.memory.service.impl;

import com.travelling.memory.config.CacheConfig;
import com.travelling.memory.domain.Province;
import com.travelling.memory.dto.province.ProvinceLeaderboardStats;
import com.travelling.memory.dto.province.ProvinceResponse;
import com.travelling.memory.repository.MemoryRepository;
import com.travelling.memory.repository.ProvinceRepository;
import com.travelling.memory.repository.ProvinceVoteRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProvinceLeaderboardCacheService {

    private final ProvinceRepository provinceRepository;
    private final MemoryRepository memoryRepository;
    private final ProvinceVoteRepository provinceVoteRepository;

    @Cacheable(value = CacheConfig.PROVINCES_CACHE, key = "'all'")
    @Transactional(readOnly = true)
    public List<ProvinceResponse> getAllProvinces() {
        return provinceRepository.findAll(Sort.by(Sort.Direction.ASC, "id")).stream()
                .map(p -> new ProvinceResponse(
                        p.getId(),
                        p.getCode(),
                        p.getName(),
                        p.getRegion(),
                        p.getLatitude(),
                        p.getLongitude()
                ))
                .toList();
    }

    @Cacheable(value = CacheConfig.LEADERBOARD_CACHE, key = "'stats'")
    @Transactional(readOnly = true)
    public List<ProvinceLeaderboardStats> getLeaderboardStats() {
        List<Province> provinces = provinceRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));

        Map<Integer, Long> publicMemoryCounts = toCountMap(memoryRepository.countPublicMemoriesGroupedByProvince());
        Map<Integer, Long> recentMemoryCounts = toCountMap(
                memoryRepository.countRecentPublicMemoriesGroupedByProvince(LocalDateTime.now().minusDays(7))
        );
        Map<Integer, Long> voteCounts = toCountMap(provinceVoteRepository.countVotesGroupedByProvince());

        Map<Integer, String> coverKeyByProvince = new HashMap<>();
        for (Object[] row : memoryRepository.findLatestPublicCoverKeysGroupedByProvince()) {
            if (row[0] != null && row[1] != null) {
                coverKeyByProvince.put(((Number) row[0]).intValue(), row[1].toString());
            }
        }

        return provinces.stream()
                .map(p -> {
                    long memories = publicMemoryCounts.getOrDefault(p.getId(), 0L);
                    long votes = voteCounts.getOrDefault(p.getId(), 0L);
                    long delta = recentMemoryCounts.getOrDefault(p.getId(), 0L);
                    long score = memories * 2L + votes;
                    return new ProvinceLeaderboardStats(
                            p.getId(),
                            p.getCode(),
                            p.getName(),
                            p.getRegion(),
                            p.getLatitude(),
                            p.getLongitude(),
                            memories,
                            votes,
                            score,
                            delta,
                            coverKeyByProvince.get(p.getId())
                    );
                })
                .sorted(Comparator
                        .comparingLong(ProvinceLeaderboardStats::score).reversed()
                        .thenComparing(Comparator.comparingLong(ProvinceLeaderboardStats::publicMemoriesCount).reversed())
                        .thenComparing(Comparator.comparingLong(ProvinceLeaderboardStats::votesCount).reversed())
                        .thenComparingInt(ProvinceLeaderboardStats::provinceId))
                .toList();
    }

    @CacheEvict(value = CacheConfig.LEADERBOARD_CACHE, allEntries = true)
    public void evictLeaderboardStats() {
        log.debug("Evicted leaderboard cache stats.");
    }

    private Map<Integer, Long> toCountMap(List<Object[]> rows) {
        Map<Integer, Long> result = new HashMap<>();
        for (Object[] row : rows) {
            if (row[0] != null && row[1] != null) {
                result.put(((Number) row[0]).intValue(), ((Number) row[1]).longValue());
            }
        }
        return result;
    }
}
