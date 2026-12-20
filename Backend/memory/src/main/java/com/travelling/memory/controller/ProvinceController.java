package com.travelling.memory.controller;

import com.travelling.memory.dto.province.ProvinceLeaderboardItemResponse;
import com.travelling.memory.dto.province.ProvinceResponse;
import com.travelling.memory.dto.province.ProvinceVoteResponse;
import com.travelling.memory.exception.UnauthorizedException;
import com.travelling.memory.repository.UserRepository;
import com.travelling.memory.security.SecurityUtils;
import com.travelling.memory.service.ProvinceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/provinces")
@RequiredArgsConstructor
public class ProvinceController {

    private final ProvinceService provinceService;
    private final UserRepository userRepository;

    @GetMapping
    public ResponseEntity<List<ProvinceResponse>> getAllProvinces() {
        return ResponseEntity.ok(provinceService.getAllProvinces());
    }

    @GetMapping("/leaderboard")
    public ResponseEntity<List<ProvinceLeaderboardItemResponse>> getLeaderboard(
            @RequestParam(defaultValue = "6") int limit,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        return ResponseEntity.ok(provinceService.getLeaderboard(limit, userId));
    }

    @PostMapping("/{provinceId}/vote")
    public ResponseEntity<ProvinceVoteResponse> toggleVote(
            @PathVariable Integer provinceId,
            Authentication authentication
    ) {
        UUID userId = SecurityUtils.extractUserId(authentication, userRepository);
        if (userId == null) {
            throw new UnauthorizedException("User is not authenticated");
        }
        return ResponseEntity.ok(provinceService.toggleVote(provinceId, userId));
    }
}
