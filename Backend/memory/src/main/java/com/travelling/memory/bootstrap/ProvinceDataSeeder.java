package com.travelling.memory.bootstrap;

import com.travelling.memory.domain.Province;
import com.travelling.memory.repository.LocationRepository;
import com.travelling.memory.repository.ProvinceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class ProvinceDataSeeder implements CommandLineRunner {

    private static final String LEGACY_HUE_CODE = "THUA_THIEN_HUE";
    private static final String CANONICAL_HUE_CODE = "HUE";

    private record CanonicalProvince(
            int id,
            String code,
            String name,
            String region,
            double latitude,
            double longitude
    ) {
    }

    static final List<CanonicalProvince> CANONICAL_PROVINCES = List.of(
            // Miền Bắc (15)
            new CanonicalProvince(1, "HA_NOI", "Hà Nội", "Bắc", 21.0285, 105.8542),
            new CanonicalProvince(2, "CAO_BANG", "Cao Bằng", "Bắc", 22.6669, 106.2639),
            new CanonicalProvince(3, "TUYEN_QUANG", "Tuyên Quang", "Bắc", 21.8231, 105.2144),
            new CanonicalProvince(4, "DIEN_BIEN", "Điện Biên", "Bắc", 21.3869, 103.0231),
            new CanonicalProvince(5, "LAI_CHAU", "Lai Châu", "Bắc", 22.3964, 103.4684),
            new CanonicalProvince(6, "SON_LA", "Sơn La", "Bắc", 21.3283, 103.9144),
            new CanonicalProvince(7, "LAO_CAI", "Lào Cai", "Bắc", 22.4856, 103.9707),
            new CanonicalProvince(8, "THAI_NGUYEN", "Thái Nguyên", "Bắc", 21.5942, 105.8481),
            new CanonicalProvince(9, "LANG_SON", "Lạng Sơn", "Bắc", 21.8536, 106.7618),
            new CanonicalProvince(10, "QUANG_NINH", "Quảng Ninh", "Bắc", 20.9505, 107.0734),
            new CanonicalProvince(11, "PHU_THO", "Phú Thọ", "Bắc", 21.3228, 105.2280),
            new CanonicalProvince(12, "BAC_NINH", "Bắc Ninh", "Bắc", 21.1861, 106.0763),
            new CanonicalProvince(13, "HUNG_YEN", "Hưng Yên", "Bắc", 20.6464, 106.0511),
            new CanonicalProvince(14, "HAI_PHONG", "Hải Phòng", "Bắc", 20.8449, 106.6881),
            new CanonicalProvince(15, "NINH_BINH", "Ninh Bình", "Bắc", 20.2506, 105.9745),

            // Miền Trung & Tây Nguyên (11)
            new CanonicalProvince(16, "THANH_HOA", "Thanh Hóa", "Trung", 19.8067, 105.7852),
            new CanonicalProvince(17, "NGHE_AN", "Nghệ An", "Trung", 19.2343, 104.9200),
            new CanonicalProvince(18, "HA_TINH", "Hà Tĩnh", "Trung", 18.3429, 105.9059),
            new CanonicalProvince(19, "QUANG_TRI", "Quảng Trị", "Trung", 16.8167, 107.1000),
            new CanonicalProvince(20, "HUE", "TP. Huế", "Trung", 16.4637, 107.5909),
            new CanonicalProvince(21, "DA_NANG", "Đà Nẵng", "Trung", 16.0544, 108.2022),
            new CanonicalProvince(22, "QUANG_NGAI", "Quảng Ngãi", "Trung", 15.1214, 108.7924),
            new CanonicalProvince(23, "GIA_LAI", "Gia Lai", "Trung", 13.9833, 108.0000),
            new CanonicalProvince(24, "KHANH_HOA", "Khánh Hòa", "Trung", 12.2388, 109.1967),
            new CanonicalProvince(25, "DAK_LAK", "Đắk Lắk", "Trung", 12.6667, 108.0333),
            new CanonicalProvince(26, "LAM_DONG", "Lâm Đồng", "Trung", 11.9404, 108.4583),

            // Miền Nam (8)
            new CanonicalProvince(27, "DONG_NAI", "Đồng Nai", "Nam", 11.0500, 107.0167),
            new CanonicalProvince(28, "HO_CHI_MINH", "TP. Hồ Chí Minh", "Nam", 10.8231, 106.6297),
            new CanonicalProvince(29, "TAY_NINH", "Tây Ninh", "Nam", 11.3104, 106.0983),
            new CanonicalProvince(30, "DONG_THAP", "Đồng Tháp", "Nam", 10.4578, 105.6331),
            new CanonicalProvince(31, "VINH_LONG", "Vĩnh Long", "Nam", 10.2537, 105.9722),
            new CanonicalProvince(32, "AN_GIANG", "An Giang", "Nam", 10.5216, 105.1259),
            new CanonicalProvince(33, "CAN_THO", "Cần Thơ", "Nam", 10.0452, 105.7469),
            new CanonicalProvince(34, "CA_MAU", "Cà Mau", "Nam", 9.1769, 105.1524)
    );

    static final Map<String, String> MERGED_PROVINCE_CODE_MAP = createMergedProvinceCodeMap();

    private final ProvinceRepository provinceRepository;
    private final LocationRepository locationRepository;

    @Override
    @Transactional
    public void run(String... args) {
        syncProvinces();
    }

    @Transactional
    public void syncProvinces() {
        List<Province> existingProvinces = provinceRepository.findAll();
        Map<String, Province> byCode = new LinkedHashMap<>();
        Set<Integer> usedIds = new HashSet<>();
        for (Province province : existingProvinces) {
            byCode.put(province.getCode(), province);
            if (province.getId() != null) {
                usedIds.add(province.getId());
            }
        }

        Map<String, CanonicalProvince> canonicalByCode = new LinkedHashMap<>();
        for (CanonicalProvince spec : CANONICAL_PROVINCES) {
            canonicalByCode.put(spec.code(), spec);
        }

        List<Province> legacyToDelete = new ArrayList<>();

        migrateLegacyHue(byCode, canonicalByCode.get(CANONICAL_HUE_CODE), legacyToDelete);

        for (Map.Entry<String, String> entry : MERGED_PROVINCE_CODE_MAP.entrySet()) {
            Province legacy = byCode.get(entry.getKey());
            if (legacy == null) {
                continue;
            }
            CanonicalProvince targetSpec = canonicalByCode.get(entry.getValue());
            Province target = ensureCanonicalProvinceExists(targetSpec, byCode, usedIds);
            if (!Objects.equals(legacy.getId(), target.getId())) {
                int moved = locationRepository.reassignProvince(legacy.getId(), target.getId());
                log.info("Reassigned {} location(s) from legacy province {} (id={}) to {} (id={}).",
                        moved, legacy.getCode(), legacy.getId(), target.getCode(), target.getId());
            }
            legacyToDelete.add(legacy);
            byCode.remove(legacy.getCode());
        }

        if (!legacyToDelete.isEmpty()) {
            provinceRepository.deleteAll(legacyToDelete);
            provinceRepository.flush();
            for (Province deleted : legacyToDelete) {
                if (deleted.getId() != null) {
                    usedIds.remove(deleted.getId());
                }
            }
            log.info("Removed {} legacy merged province(s).", legacyToDelete.size());
        }

        List<Province> toSave = new ArrayList<>();
        for (CanonicalProvince spec : CANONICAL_PROVINCES) {
            Province existing = byCode.get(spec.code());
            if (existing == null) {
                int assignedId = allocateAvailableId(spec.id(), usedIds);
                Province created = toEntity(assignedId, spec);
                usedIds.add(assignedId);
                byCode.put(spec.code(), created);
                toSave.add(created);
            } else if (needsMetadataUpdate(existing, spec)) {
                applyMetadata(existing, spec);
                toSave.add(existing);
            }
        }

        if (!toSave.isEmpty()) {
            provinceRepository.saveAll(toSave);
            log.info("Synchronized {} canonical province record(s) (total: {}).", toSave.size(), byCode.size());
        } else if (legacyToDelete.isEmpty()) {
            log.info("Provinces already synchronized: {} canonical entries verified.", byCode.size());
        }
    }

    private void migrateLegacyHue(
            Map<String, Province> byCode,
            CanonicalProvince hueSpec,
            List<Province> legacyToDelete
    ) {
        Province legacyHue = byCode.get(LEGACY_HUE_CODE);
        if (legacyHue == null) {
            return;
        }
        Province canonicalHue = byCode.get(CANONICAL_HUE_CODE);
        if (canonicalHue == null) {
            legacyHue.setCode(hueSpec.code());
            applyMetadata(legacyHue, hueSpec);
            Province saved = provinceRepository.save(legacyHue);
            Province effective = saved != null ? saved : legacyHue;
            provinceRepository.flush();
            byCode.remove(LEGACY_HUE_CODE);
            byCode.put(CANONICAL_HUE_CODE, effective);
            log.info("Renamed legacy province {} (id={}) in-place to {} ({}).",
                    LEGACY_HUE_CODE, effective.getId(), effective.getCode(), effective.getName());
        } else {
            if (!Objects.equals(legacyHue.getId(), canonicalHue.getId())) {
                int moved = locationRepository.reassignProvince(legacyHue.getId(), canonicalHue.getId());
                log.info("Reassigned {} location(s) from {} (id={}) to {} (id={}).",
                        moved, LEGACY_HUE_CODE, legacyHue.getId(), CANONICAL_HUE_CODE, canonicalHue.getId());
            }
            legacyToDelete.add(legacyHue);
            byCode.remove(LEGACY_HUE_CODE);
        }
    }

    private Province ensureCanonicalProvinceExists(
            CanonicalProvince spec,
            Map<String, Province> byCode,
            Set<Integer> usedIds
    ) {
        Province existing = byCode.get(spec.code());
        if (existing != null) {
            return existing;
        }
        int assignedId = allocateAvailableId(spec.id(), usedIds);
        Province created = toEntity(assignedId, spec);
        Province saved = provinceRepository.save(created);
        Province effective = saved != null ? saved : created;
        provinceRepository.flush();
        usedIds.add(assignedId);
        byCode.put(spec.code(), effective);
        log.info("Created missing target canonical province {} (id={}) before location reassignment.",
                effective.getCode(), effective.getId());
        return effective;
    }

    private static int allocateAvailableId(int preferredId, Set<Integer> usedIds) {
        if (!usedIds.contains(preferredId)) {
            return preferredId;
        }
        int candidate = usedIds.stream().mapToInt(Integer::intValue).max().orElse(0) + 1;
        while (usedIds.contains(candidate) || candidate <= 0) {
            candidate++;
        }
        return candidate;
    }

    private static boolean needsMetadataUpdate(Province existing, CanonicalProvince spec) {
        return !Objects.equals(existing.getName(), spec.name())
                || !Objects.equals(existing.getRegion(), spec.region())
                || existing.getLatitude() == null
                || existing.getLongitude() == null
                || Double.compare(existing.getLatitude(), spec.latitude()) != 0
                || Double.compare(existing.getLongitude(), spec.longitude()) != 0;
    }

    private static void applyMetadata(Province province, CanonicalProvince spec) {
        province.setName(spec.name());
        province.setRegion(spec.region());
        province.setLatitude(spec.latitude());
        province.setLongitude(spec.longitude());
    }

    private static Province toEntity(int id, CanonicalProvince spec) {
        return Province.builder()
                .id(id)
                .code(spec.code())
                .name(spec.name())
                .region(spec.region())
                .latitude(spec.latitude())
                .longitude(spec.longitude())
                .build();
    }

    private static Map<String, String> createMergedProvinceCodeMap() {
        Map<String, String> map = new LinkedHashMap<>();
        map.put("HA_GIANG", "TUYEN_QUANG");
        map.put("YEN_BAI", "LAO_CAI");
        map.put("BAC_KAN", "THAI_NGUYEN");
        map.put("VINH_PHUC", "PHU_THO");
        map.put("HOA_BINH", "PHU_THO");
        map.put("BAC_GIANG", "BAC_NINH");
        map.put("THAI_BINH", "HUNG_YEN");
        map.put("HAI_DUONG", "HAI_PHONG");
        map.put("HA_NAM", "NINH_BINH");
        map.put("NAM_DINH", "NINH_BINH");
        map.put("QUANG_BINH", "QUANG_TRI");
        map.put("QUANG_NAM", "DA_NANG");
        map.put("KON_TUM", "QUANG_NGAI");
        map.put("BINH_DINH", "GIA_LAI");
        map.put("NINH_THUAN", "KHANH_HOA");
        map.put("DAK_NONG", "LAM_DONG");
        map.put("BINH_THUAN", "LAM_DONG");
        map.put("PHU_YEN", "DAK_LAK");
        map.put("BINH_DUONG", "HO_CHI_MINH");
        map.put("BA_RIA_VUNG_TAU", "HO_CHI_MINH");
        map.put("BINH_PHUOC", "DONG_NAI");
        map.put("LONG_AN", "TAY_NINH");
        map.put("TIEN_GIANG", "DONG_THAP");
        map.put("BEN_TRE", "VINH_LONG");
        map.put("TRA_VINH", "VINH_LONG");
        map.put("KIEN_GIANG", "AN_GIANG");
        map.put("SOC_TRANG", "CAN_THO");
        map.put("HAU_GIANG", "CAN_THO");
        map.put("BAC_LIEU", "CA_MAU");
        return Collections.unmodifiableMap(map);
    }
}
