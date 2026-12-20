package com.travelling.memory.service;

import com.travelling.memory.domain.Province;
import com.travelling.memory.dto.province.ProvinceLeaderboardItemResponse;
import com.travelling.memory.dto.province.ProvinceResponse;
import com.travelling.memory.dto.province.ProvinceVoteResponse;

import java.util.List;
import java.util.UUID;

public interface ProvinceService {

    List<ProvinceResponse> getAllProvinces();

    List<ProvinceLeaderboardItemResponse> getLeaderboard(int limit, UUID currentUserIdOrNull);

    ProvinceVoteResponse toggleVote(Integer provinceId, UUID userId);

    Province resolveProvince(Integer provinceIdOrNull, double latitude, double longitude);

    void evictLeaderboardCache();
}
