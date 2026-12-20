package com.travelling.memory.dto.province;

public record ProvinceVoteResponse(
        Integer provinceId,
        long votesCount,
        boolean votedByCurrentUser
) {
}
