package com.travelling.memory.bootstrap;

import com.travelling.memory.domain.Province;
import com.travelling.memory.repository.LocationRepository;
import com.travelling.memory.repository.ProvinceRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.tuple;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ProvinceDataSeederTest {

    @Mock
    private ProvinceRepository provinceRepository;

    @Mock
    private LocationRepository locationRepository;

    @InjectMocks
    private ProvinceDataSeeder provinceDataSeeder;

    @Test
    void shouldSeedAll34MergedProvincesWhenDatabaseIsEmpty() {
        when(provinceRepository.findAll()).thenReturn(List.of());

        provinceDataSeeder.run();

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Province>> savedCaptor = ArgumentCaptor.forClass(List.class);
        verify(provinceRepository).saveAll(savedCaptor.capture());

        List<Province> saved = savedCaptor.getValue();
        assertThat(saved).hasSize(34);
        assertThat(saved)
                .extracting(
                        Province::getId,
                        Province::getCode,
                        Province::getName,
                        Province::getRegion,
                        Province::getLatitude,
                        Province::getLongitude
                )
                .containsExactly(
                        tuple(1, "HA_NOI", "Hà Nội", "Bắc", 21.0285, 105.8542),
                        tuple(2, "CAO_BANG", "Cao Bằng", "Bắc", 22.6669, 106.2639),
                        tuple(3, "TUYEN_QUANG", "Tuyên Quang", "Bắc", 21.8231, 105.2144),
                        tuple(4, "DIEN_BIEN", "Điện Biên", "Bắc", 21.3869, 103.0231),
                        tuple(5, "LAI_CHAU", "Lai Châu", "Bắc", 22.3964, 103.4684),
                        tuple(6, "SON_LA", "Sơn La", "Bắc", 21.3283, 103.9144),
                        tuple(7, "LAO_CAI", "Lào Cai", "Bắc", 22.4856, 103.9707),
                        tuple(8, "THAI_NGUYEN", "Thái Nguyên", "Bắc", 21.5942, 105.8481),
                        tuple(9, "LANG_SON", "Lạng Sơn", "Bắc", 21.8536, 106.7618),
                        tuple(10, "QUANG_NINH", "Quảng Ninh", "Bắc", 20.9505, 107.0734),
                        tuple(11, "PHU_THO", "Phú Thọ", "Bắc", 21.3228, 105.2280),
                        tuple(12, "BAC_NINH", "Bắc Ninh", "Bắc", 21.1861, 106.0763),
                        tuple(13, "HUNG_YEN", "Hưng Yên", "Bắc", 20.6464, 106.0511),
                        tuple(14, "HAI_PHONG", "Hải Phòng", "Bắc", 20.8449, 106.6881),
                        tuple(15, "NINH_BINH", "Ninh Bình", "Bắc", 20.2506, 105.9745),
                        tuple(16, "THANH_HOA", "Thanh Hóa", "Trung", 19.8067, 105.7852),
                        tuple(17, "NGHE_AN", "Nghệ An", "Trung", 19.2343, 104.9200),
                        tuple(18, "HA_TINH", "Hà Tĩnh", "Trung", 18.3429, 105.9059),
                        tuple(19, "QUANG_TRI", "Quảng Trị", "Trung", 16.8167, 107.1000),
                        tuple(20, "HUE", "TP. Huế", "Trung", 16.4637, 107.5909),
                        tuple(21, "DA_NANG", "Đà Nẵng", "Trung", 16.0544, 108.2022),
                        tuple(22, "QUANG_NGAI", "Quảng Ngãi", "Trung", 15.1214, 108.7924),
                        tuple(23, "GIA_LAI", "Gia Lai", "Trung", 13.9833, 108.0000),
                        tuple(24, "KHANH_HOA", "Khánh Hòa", "Trung", 12.2388, 109.1967),
                        tuple(25, "DAK_LAK", "Đắk Lắk", "Trung", 12.6667, 108.0333),
                        tuple(26, "LAM_DONG", "Lâm Đồng", "Trung", 11.9404, 108.4583),
                        tuple(27, "DONG_NAI", "Đồng Nai", "Nam", 11.0500, 107.0167),
                        tuple(28, "HO_CHI_MINH", "TP. Hồ Chí Minh", "Nam", 10.8231, 106.6297),
                        tuple(29, "TAY_NINH", "Tây Ninh", "Nam", 11.3104, 106.0983),
                        tuple(30, "DONG_THAP", "Đồng Tháp", "Nam", 10.4578, 105.6331),
                        tuple(31, "VINH_LONG", "Vĩnh Long", "Nam", 10.2537, 105.9722),
                        tuple(32, "AN_GIANG", "An Giang", "Nam", 10.5216, 105.1259),
                        tuple(33, "CAN_THO", "Cần Thơ", "Nam", 10.0452, 105.7469),
                        tuple(34, "CA_MAU", "Cà Mau", "Nam", 9.1769, 105.1524)
                );

        verifyNoInteractions(locationRepository);
        verify(provinceRepository, never()).delete(any());
        verify(provinceRepository, never()).deleteAll(anyIterable());
    }

    @Test
    void shouldMigrateLegacy63ProvincesAndReassignLocationsWithoutFkError() {
        List<Province> legacy63 = legacy63Provinces();
        when(provinceRepository.findAll()).thenReturn(legacy63);
        when(provinceRepository.save(any(Province.class))).thenAnswer(inv -> inv.getArgument(0));

        provinceDataSeeder.run();

        // 1. THUA_THIEN_HUE (id=31) should be renamed in-place to HUE ("TP. Huế") preserving id=31
        ArgumentCaptor<Province> singleSaveCaptor = ArgumentCaptor.forClass(Province.class);
        verify(provinceRepository).save(singleSaveCaptor.capture());
        Province renamedHue = singleSaveCaptor.getValue();
        assertThat(renamedHue.getId()).isEqualTo(31);
        assertThat(renamedHue.getCode()).isEqualTo("HUE");
        assertThat(renamedHue.getName()).isEqualTo("TP. Huế");
        assertThat(renamedHue.getRegion()).isEqualTo("Trung");
        assertThat(renamedHue.getLatitude()).isEqualTo(16.4637);
        assertThat(renamedHue.getLongitude()).isEqualTo(107.5909);

        // 2. All 29 absorbed provinces must reassign locations BEFORE deletion
        Map<Integer, Integer> expectedReassignments = Map.ofEntries(
                Map.entry(2, 5),   // HA_GIANG -> TUYEN_QUANG
                Map.entry(10, 6),  // YEN_BAI -> LAO_CAI
                Map.entry(4, 12),  // BAC_KAN -> THAI_NGUYEN
                Map.entry(17, 16), // VINH_PHUC -> PHU_THO
                Map.entry(11, 16), // HOA_BINH -> PHU_THO
                Map.entry(15, 18), // BAC_GIANG -> BAC_NINH
                Map.entry(22, 21), // THAI_BINH -> HUNG_YEN
                Map.entry(19, 20), // HAI_DUONG -> HAI_PHONG
                Map.entry(23, 25), // HA_NAM -> NINH_BINH
                Map.entry(24, 25), // NAM_DINH -> NINH_BINH
                Map.entry(29, 30), // QUANG_BINH -> QUANG_TRI
                Map.entry(33, 32), // QUANG_NAM -> DA_NANG
                Map.entry(40, 34), // KON_TUM -> QUANG_NGAI
                Map.entry(35, 41), // BINH_DINH -> GIA_LAI
                Map.entry(38, 37), // NINH_THUAN -> KHANH_HOA
                Map.entry(43, 44), // DAK_NONG -> LAM_DONG
                Map.entry(39, 44), // BINH_THUAN -> LAM_DONG
                Map.entry(36, 42), // PHU_YEN -> DAK_LAK
                Map.entry(48, 45), // BINH_DUONG -> HO_CHI_MINH
                Map.entry(50, 45), // BA_RIA_VUNG_TAU -> HO_CHI_MINH
                Map.entry(46, 49), // BINH_PHUOC -> DONG_NAI
                Map.entry(51, 47), // LONG_AN -> TAY_NINH
                Map.entry(52, 56), // TIEN_GIANG -> DONG_THAP
                Map.entry(53, 55), // BEN_TRE -> VINH_LONG
                Map.entry(54, 55), // TRA_VINH -> VINH_LONG
                Map.entry(58, 57), // KIEN_GIANG -> AN_GIANG
                Map.entry(61, 59), // SOC_TRANG -> CAN_THO
                Map.entry(60, 59), // HAU_GIANG -> CAN_THO
                Map.entry(62, 63)  // BAC_LIEU -> CA_MAU
        );

        InOrder inOrder = inOrder(locationRepository, provinceRepository);
        for (Map.Entry<Integer, Integer> entry : expectedReassignments.entrySet()) {
            verify(locationRepository).reassignProvince(entry.getKey(), entry.getValue());
        }
        verify(locationRepository, times(29)).reassignProvince(anyInt(), anyInt());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Iterable<Province>> deletedCaptor = ArgumentCaptor.forClass(Iterable.class);
        inOrder.verify(locationRepository, atLeastOnce()).reassignProvince(anyInt(), anyInt());
        inOrder.verify(provinceRepository).deleteAll(deletedCaptor.capture());
        inOrder.verify(provinceRepository).flush();

        assertThat(deletedCaptor.getValue())
                .extracting(Province::getCode)
                .containsExactlyInAnyOrder(
                        "HA_GIANG", "YEN_BAI", "BAC_KAN",
                        "VINH_PHUC", "HOA_BINH", "BAC_GIANG",
                        "THAI_BINH", "HAI_DUONG",
                        "HA_NAM", "NAM_DINH",
                        "QUANG_BINH", "QUANG_NAM", "KON_TUM",
                        "BINH_DINH", "NINH_THUAN",
                        "DAK_NONG", "BINH_THUAN", "PHU_YEN",
                        "BINH_DUONG", "BA_RIA_VUNG_TAU", "BINH_PHUOC",
                        "LONG_AN", "TIEN_GIANG",
                        "BEN_TRE", "TRA_VINH",
                        "KIEN_GIANG", "SOC_TRANG", "HAU_GIANG", "BAC_LIEU"
                );

        // No duplicate canonical saves needed since 33 surviving provinces match metadata and HUE was updated in-place
        verify(provinceRepository, never()).saveAll(anyIterable());
    }

    @Test
    void shouldBeIdempotentWhen34CanonicalProvincesAlreadyExist() {
        List<Province> canonical34 = canonical34Provinces();
        when(provinceRepository.findAll()).thenReturn(canonical34);

        provinceDataSeeder.run();

        verify(provinceRepository).findAll();
        verifyNoMoreInteractions(provinceRepository);
        verifyNoInteractions(locationRepository);
    }

    @Test
    void shouldReassignLocationsAndDeleteLegacyHueWhenBothThuaThienHueAndHueExist() {
        List<Province> mixed = new java.util.ArrayList<>(canonical34Provinces());
        mixed.add(p(310, "THUA_THIEN_HUE", "Thừa Thiên Huế", "Trung", 16.4637, 107.5909));
        when(provinceRepository.findAll()).thenReturn(mixed);

        provinceDataSeeder.run();

        InOrder inOrder = inOrder(locationRepository, provinceRepository);
        inOrder.verify(locationRepository).reassignProvince(310, 20);
        @SuppressWarnings("unchecked")
        ArgumentCaptor<Iterable<Province>> deletedCaptor = ArgumentCaptor.forClass(Iterable.class);
        inOrder.verify(provinceRepository).deleteAll(deletedCaptor.capture());
        inOrder.verify(provinceRepository).flush();

        assertThat(deletedCaptor.getValue())
                .extracting(Province::getCode)
                .containsExactly("THUA_THIEN_HUE");
        verify(locationRepository, times(1)).reassignProvince(anyInt(), anyInt());
        verify(provinceRepository, never()).save(any());
        verify(provinceRepository, never()).saveAll(anyIterable());
    }

    @Test
    void shouldCreateMissingTargetProvinceWithoutPrimaryKeyCollisionDuringPartialMigration() {
        // CAO_BANG already occupies canonical ID 3 of TUYEN_QUANG, while HA_GIANG (id=2) needs TUYEN_QUANG
        List<Province> partial = new java.util.ArrayList<>(canonical34Provinces().stream()
                .filter(pr -> !pr.getCode().equals("TUYEN_QUANG"))
                .map(pr -> pr.getCode().equals("CAO_BANG")
                        ? p(3, "CAO_BANG", "Cao Bằng", "Bắc", 22.6669, 106.2639)
                        : pr)
                .collect(Collectors.toList()));
        partial.add(p(2, "HA_GIANG", "Hà Giang", "Bắc", 22.8233, 104.9839));

        when(provinceRepository.findAll()).thenReturn(partial);
        when(provinceRepository.save(any(Province.class))).thenAnswer(inv -> inv.getArgument(0));

        provinceDataSeeder.run();

        ArgumentCaptor<Province> createdTargetCaptor = ArgumentCaptor.forClass(Province.class);
        verify(provinceRepository).save(createdTargetCaptor.capture());
        Province createdTuyenQuang = createdTargetCaptor.getValue();
        assertThat(createdTuyenQuang.getCode()).isEqualTo("TUYEN_QUANG");
        assertThat(createdTuyenQuang.getId()).isNotIn(2, 3);

        verify(locationRepository).reassignProvince(2, createdTuyenQuang.getId());
    }

    private static List<Province> legacy63Provinces() {
        return List.of(
                p(1, "HA_NOI", "Hà Nội", "Bắc", 21.0285, 105.8542),
                p(2, "HA_GIANG", "Hà Giang", "Bắc", 22.8233, 104.9839),
                p(3, "CAO_BANG", "Cao Bằng", "Bắc", 22.6669, 106.2639),
                p(4, "BAC_KAN", "Bắc Kạn", "Bắc", 22.1472, 105.8344),
                p(5, "TUYEN_QUANG", "Tuyên Quang", "Bắc", 21.8231, 105.2144),
                p(6, "LAO_CAI", "Lào Cai", "Bắc", 22.4856, 103.9707),
                p(7, "DIEN_BIEN", "Điện Biên", "Bắc", 21.3869, 103.0231),
                p(8, "LAI_CHAU", "Lai Châu", "Bắc", 22.3964, 103.4684),
                p(9, "SON_LA", "Sơn La", "Bắc", 21.3283, 103.9144),
                p(10, "YEN_BAI", "Yên Bái", "Bắc", 21.7168, 104.8967),
                p(11, "HOA_BINH", "Hoà Bình", "Bắc", 20.8172, 105.3383),
                p(12, "THAI_NGUYEN", "Thái Nguyên", "Bắc", 21.5942, 105.8481),
                p(13, "LANG_SON", "Lạng Sơn", "Bắc", 21.8536, 106.7618),
                p(14, "QUANG_NINH", "Quảng Ninh", "Bắc", 20.9505, 107.0734),
                p(15, "BAC_GIANG", "Bắc Giang", "Bắc", 21.2731, 106.1947),
                p(16, "PHU_THO", "Phú Thọ", "Bắc", 21.3228, 105.2280),
                p(17, "VINH_PHUC", "Vĩnh Phúc", "Bắc", 21.3609, 105.5474),
                p(18, "BAC_NINH", "Bắc Ninh", "Bắc", 21.1861, 106.0763),
                p(19, "HAI_DUONG", "Hải Dương", "Bắc", 20.9386, 106.3157),
                p(20, "HAI_PHONG", "Hải Phòng", "Bắc", 20.8449, 106.6881),
                p(21, "HUNG_YEN", "Hưng Yên", "Bắc", 20.6464, 106.0511),
                p(22, "THAI_BINH", "Thái Bình", "Bắc", 20.4463, 106.3366),
                p(23, "HA_NAM", "Hà Nam", "Bắc", 20.5843, 105.9224),
                p(24, "NAM_DINH", "Nam Định", "Bắc", 20.4369, 106.1772),
                p(25, "NINH_BINH", "Ninh Bình", "Bắc", 20.2506, 105.9745),
                p(26, "THANH_HOA", "Thanh Hóa", "Trung", 19.8067, 105.7852),
                p(27, "NGHE_AN", "Nghệ An", "Trung", 19.2343, 104.9200),
                p(28, "HA_TINH", "Hà Tĩnh", "Trung", 18.3429, 105.9059),
                p(29, "QUANG_BINH", "Quảng Bình", "Trung", 17.4690, 106.6224),
                p(30, "QUANG_TRI", "Quảng Trị", "Trung", 16.8167, 107.1000),
                p(31, "THUA_THIEN_HUE", "Thừa Thiên Huế", "Trung", 16.4637, 107.5909),
                p(32, "DA_NANG", "Đà Nẵng", "Trung", 16.0544, 108.2022),
                p(33, "QUANG_NAM", "Quảng Nam", "Trung", 15.5394, 108.0191),
                p(34, "QUANG_NGAI", "Quảng Ngãi", "Trung", 15.1214, 108.7924),
                p(35, "BINH_DINH", "Bình Định", "Trung", 14.1667, 108.9000),
                p(36, "PHU_YEN", "Phú Yên", "Trung", 13.0882, 109.0927),
                p(37, "KHANH_HOA", "Khánh Hòa", "Trung", 12.2388, 109.1967),
                p(38, "NINH_THUAN", "Ninh Thuận", "Trung", 11.6969, 108.8928),
                p(39, "BINH_THUAN", "Bình Thuận", "Trung", 11.0903, 108.0722),
                p(40, "KON_TUM", "Kon Tum", "Trung", 14.3542, 108.0078),
                p(41, "GIA_LAI", "Gia Lai", "Trung", 13.9833, 108.0000),
                p(42, "DAK_LAK", "Đắk Lắk", "Trung", 12.6667, 108.0333),
                p(43, "DAK_NONG", "Đắk Nông", "Trung", 12.0000, 107.6833),
                p(44, "LAM_DONG", "Lâm Đồng", "Trung", 11.9404, 108.4583),
                p(45, "HO_CHI_MINH", "TP. Hồ Chí Minh", "Nam", 10.8231, 106.6297),
                p(46, "BINH_PHUOC", "Bình Phước", "Nam", 11.7511, 106.7233),
                p(47, "TAY_NINH", "Tây Ninh", "Nam", 11.3104, 106.0983),
                p(48, "BINH_DUONG", "Bình Dương", "Nam", 11.1667, 106.6667),
                p(49, "DONG_NAI", "Đồng Nai", "Nam", 11.0500, 107.0167),
                p(50, "BA_RIA_VUNG_TAU", "Bà Rịa - Vũng Tàu", "Nam", 10.5425, 107.2425),
                p(51, "LONG_AN", "Long An", "Nam", 10.5333, 106.4000),
                p(52, "TIEN_GIANG", "Tiền Giang", "Nam", 10.4167, 106.3333),
                p(53, "BEN_TRE", "Bến Tre", "Nam", 10.2433, 106.3756),
                p(54, "TRA_VINH", "Trà Vinh", "Nam", 9.9347, 106.3453),
                p(55, "VINH_LONG", "Vĩnh Long", "Nam", 10.2537, 105.9722),
                p(56, "DONG_THAP", "Đồng Tháp", "Nam", 10.4578, 105.6331),
                p(57, "AN_GIANG", "An Giang", "Nam", 10.5216, 105.1259),
                p(58, "KIEN_GIANG", "Kiên Giang", "Nam", 10.0125, 105.0809),
                p(59, "CAN_THO", "Cần Thơ", "Nam", 10.0452, 105.7469),
                p(60, "HAU_GIANG", "Hậu Giang", "Nam", 9.7833, 105.4667),
                p(61, "SOC_TRANG", "Sóc Trăng", "Nam", 9.6033, 105.9800),
                p(62, "BAC_LIEU", "Bạc Liêu", "Nam", 9.2941, 105.7278),
                p(63, "CA_MAU", "Cà Mau", "Nam", 9.1769, 105.1524)
        );
    }

    private static List<Province> canonical34Provinces() {
        return List.of(
                p(1, "HA_NOI", "Hà Nội", "Bắc", 21.0285, 105.8542),
                p(2, "CAO_BANG", "Cao Bằng", "Bắc", 22.6669, 106.2639),
                p(3, "TUYEN_QUANG", "Tuyên Quang", "Bắc", 21.8231, 105.2144),
                p(4, "DIEN_BIEN", "Điện Biên", "Bắc", 21.3869, 103.0231),
                p(5, "LAI_CHAU", "Lai Châu", "Bắc", 22.3964, 103.4684),
                p(6, "SON_LA", "Sơn La", "Bắc", 21.3283, 103.9144),
                p(7, "LAO_CAI", "Lào Cai", "Bắc", 22.4856, 103.9707),
                p(8, "THAI_NGUYEN", "Thái Nguyên", "Bắc", 21.5942, 105.8481),
                p(9, "LANG_SON", "Lạng Sơn", "Bắc", 21.8536, 106.7618),
                p(10, "QUANG_NINH", "Quảng Ninh", "Bắc", 20.9505, 107.0734),
                p(11, "PHU_THO", "Phú Thọ", "Bắc", 21.3228, 105.2280),
                p(12, "BAC_NINH", "Bắc Ninh", "Bắc", 21.1861, 106.0763),
                p(13, "HUNG_YEN", "Hưng Yên", "Bắc", 20.6464, 106.0511),
                p(14, "HAI_PHONG", "Hải Phòng", "Bắc", 20.8449, 106.6881),
                p(15, "NINH_BINH", "Ninh Bình", "Bắc", 20.2506, 105.9745),
                p(16, "THANH_HOA", "Thanh Hóa", "Trung", 19.8067, 105.7852),
                p(17, "NGHE_AN", "Nghệ An", "Trung", 19.2343, 104.9200),
                p(18, "HA_TINH", "Hà Tĩnh", "Trung", 18.3429, 105.9059),
                p(19, "QUANG_TRI", "Quảng Trị", "Trung", 16.8167, 107.1000),
                p(20, "HUE", "TP. Huế", "Trung", 16.4637, 107.5909),
                p(21, "DA_NANG", "Đà Nẵng", "Trung", 16.0544, 108.2022),
                p(22, "QUANG_NGAI", "Quảng Ngãi", "Trung", 15.1214, 108.7924),
                p(23, "GIA_LAI", "Gia Lai", "Trung", 13.9833, 108.0000),
                p(24, "KHANH_HOA", "Khánh Hòa", "Trung", 12.2388, 109.1967),
                p(25, "DAK_LAK", "Đắk Lắk", "Trung", 12.6667, 108.0333),
                p(26, "LAM_DONG", "Lâm Đồng", "Trung", 11.9404, 108.4583),
                p(27, "DONG_NAI", "Đồng Nai", "Nam", 11.0500, 107.0167),
                p(28, "HO_CHI_MINH", "TP. Hồ Chí Minh", "Nam", 10.8231, 106.6297),
                p(29, "TAY_NINH", "Tây Ninh", "Nam", 11.3104, 106.0983),
                p(30, "DONG_THAP", "Đồng Tháp", "Nam", 10.4578, 105.6331),
                p(31, "VINH_LONG", "Vĩnh Long", "Nam", 10.2537, 105.9722),
                p(32, "AN_GIANG", "An Giang", "Nam", 10.5216, 105.1259),
                p(33, "CAN_THO", "Cần Thơ", "Nam", 10.0452, 105.7469),
                p(34, "CA_MAU", "Cà Mau", "Nam", 9.1769, 105.1524)
        );
    }

    private static Province p(int id, String code, String name, String region, double lat, double lng) {
        return Province.builder()
                .id(id)
                .code(code)
                .name(name)
                .region(region)
                .latitude(lat)
                .longitude(lng)
                .build();
    }
}
