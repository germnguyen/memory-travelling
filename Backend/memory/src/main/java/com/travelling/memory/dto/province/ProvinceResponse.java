package com.travelling.memory.dto.province;

import java.io.Serializable;

public record ProvinceResponse(
        Integer id,
        String code,
        String name,
        String region,
        Double latitude,
        Double longitude
) implements Serializable {
}
