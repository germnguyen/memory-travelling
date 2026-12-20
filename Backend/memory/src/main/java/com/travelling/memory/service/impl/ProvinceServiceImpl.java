package com.travelling.memory.service.impl;

import com.travelling.memory.domain.Province;
import com.travelling.memory.domain.ProvinceVote;
import com.travelling.memory.domain.User;
import com.travelling.memory.dto.province.ProvinceLeaderboardItemResponse;
import com.travelling.memory.dto.province.ProvinceLeaderboardStats;
import com.travelling.memory.dto.province.ProvinceResponse;
import com.travelling.memory.dto.province.ProvinceVoteResponse;
import com.travelling.memory.exception.ResourceNotFoundException;
import com.travelling.memory.repository.ProvinceRepository;
import com.travelling.memory.repository.ProvinceVoteRepository;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.service.ProvinceService;
import com.travelling.memory.service.StorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProvinceServiceImpl implements ProvinceService {

    private static final Duration COVER_URL_TTL = Duration.ofMinutes(30);
    private static final double EARTH_RADIUS_KM = 6371.0;

    private final ProvinceRepository provinceRepository;
    private final ProvinceVoteRepository provinceVoteRepository;
    private final UserRepository userRepository;
    private final StorageService storageService;
    private final ProvinceLeaderboardCacheService cacheService;

    @Override
    public List<ProvinceResponse> getAllProvinces() {
        return cacheService.getAllProvinces();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProvinceLeaderboardItemResponse> getLeaderboard(int limit, UUID currentUserIdOrNull) {
        int effectiveLimit = Math.min(34, Math.max(1, limit <= 0 ? 6 : limit));
        List<ProvinceLeaderboardStats> statsList = cacheService.getLeaderboardStats();

        Set<Integer> votedProvinceIds = currentUserIdOrNull != null
                ? provinceVoteRepository.findVotedProvinceIdsByUserId(currentUserIdOrNull)
                : Collections.emptySet();

        int size = Math.min(effectiveLimit, statsList.size());
        List<ProvinceLeaderboardItemResponse> results = new ArrayList<>(size);
        for (int i = 0; i < size; i++) {
            ProvinceLeaderboardStats stat = statsList.get(i);
            String coverUrl = null;
            if (stat.coverStorageKey() != null && !stat.coverStorageKey().isBlank()) {
                coverUrl = storageService.generatePresignedDownloadUrl(stat.coverStorageKey(), COVER_URL_TTL);
            }

            results.add(ProvinceLeaderboardItemResponse.builder()
                    .rank(i + 1)
                    .provinceId(stat.provinceId())
                    .code(stat.code())
                    .name(stat.name())
                    .region(stat.region())
                    .latitude(stat.latitude())
                    .longitude(stat.longitude())
                    .publicMemoriesCount(stat.publicMemoriesCount())
                    .votesCount(stat.votesCount())
                    .score(stat.score())
                    .recentMemoriesDelta(stat.recentMemoriesDelta())
                    .votedByCurrentUser(votedProvinceIds.contains(stat.provinceId()))
                    .coverImageUrl(coverUrl)
                    .build());
        }

        return results;
    }

    @Override
    @Transactional
    public ProvinceVoteResponse toggleVote(Integer provinceId, UUID userId) {
        Province province = provinceRepository.findById(provinceId)
                .orElseThrow(() -> new ResourceNotFoundException("Province not found with id: " + provinceId));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found with id: " + userId));

        Optional<ProvinceVote> existing = provinceVoteRepository.findByUserIdAndProvinceId(userId, provinceId);
        boolean votedNow;
        if (existing.isPresent()) {
            provinceVoteRepository.delete(existing.get());
            provinceVoteRepository.flush();
            votedNow = false;
        } else {
            ProvinceVote vote = ProvinceVote.builder()
                    .user(user)
                    .province(province)
                    .build();
            provinceVoteRepository.saveAndFlush(vote);
            votedNow = true;
        }

        long totalVotes = provinceVoteRepository.countByProvinceId(provinceId);
        cacheService.evictLeaderboardStats();

        return new ProvinceVoteResponse(provinceId, totalVotes, votedNow);
    }

    @Override
    @Transactional(readOnly = true)
    public Province resolveProvince(Integer provinceIdOrNull, double latitude, double longitude) {
        if (provinceIdOrNull != null) {
            return provinceRepository.findById(provinceIdOrNull)
                    .orElseThrow(() -> new ResourceNotFoundException("Province not found with id: " + provinceIdOrNull));
        }

        List<Province> allProvinces = provinceRepository.findAll();
        Province nearest = null;
        double minDistance = Double.MAX_VALUE;
        for (Province candidate : allProvinces) {
            double dist = haversineKm(latitude, longitude, candidate.getLatitude(), candidate.getLongitude());
            if (dist < minDistance) {
                minDistance = dist;
                nearest = candidate;
            }
        }
        return nearest;
    }

    @Override
    public void evictLeaderboardCache() {
        cacheService.evictLeaderboardStats();
    }

    private static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
