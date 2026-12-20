# MapLibre 34-Provinces Vote Layer & Personal Passport Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Gỡ bỏ hoàn toàn bản đồ SVG tĩnh cũ trong `MapShowcase.tsx`, nâng cấp thành một bản đồ MapLibre GL JS duy nhất toàn chiều ngang với lớp **Phủ màu 34 Tỉnh/Thành theo lượt Vote**, card thông tin chi tiết đặt phía dưới bản đồ, và đặt thống kê cá nhân `X / 34 Tỉnh/Thành` trong phần `#memories` (`CollectionsSection.tsx`).

**Architecture:** Tiền xử lý 1 lần bộ ranh giới 34 tỉnh/thành sau sáp nhập 2025 (từ `lamngockhuong/vietnam-3d-map`) bằng thuật toán Douglas-Peucker thành module TypeScript tĩnh gọn nhẹ (`Frontend/src/data/vietnam34ProvincesGeoJson.ts`). `MapLibreMap` đăng ký source `"vietnam-provinces"` và layers WebGL (`fill`, `line`, `selected`) kèm re-attach trên `style.load` để sống sót qua `OSM_FALLBACK_STYLE`, đồng thời hiển thị nhãn quần đảo **Hoàng Sa (Đà Nẵng)** và **Trường Sa (Khánh Hòa)** ở cả hai chế độ. `MapShowcase` chuyển sang layout full-width với card chi tiết phía dưới và đồng bộ 2 chiều với `DestinationLeaderboard` thông qua `App.tsx`.

**Tech Stack:** React 19, TypeScript, Vite 8, MapLibre GL JS 6.20.0, Supercluster, Tailwind CSS v4, Vitest, Testing Library, ESLint, Python (build-time GeoJSON simplifier).

**Spec:** [docs/superpowers/specs/2026-12-20-maplibre-34-provinces-layer-design.md](file:///d:/DuLich/memory-travelling/docs/superpowers/specs/2026-12-20-maplibre-34-provinces-layer-design.md)

## Global Constraints

* **Feature Branch & Per-Task Commits**: Toàn bộ code thực hiện trên branch mới `feature/maplibre-34-provinces-layer` (tạo từ `feature/phase5-album-share-leaderboard`); mỗi Task hoàn chỉnh đều chạy test pass và commit riêng.
* **No SVG Legacy / No Fake SVG Stats**: Xoá bỏ 100% `VIETNAM_MARKERS`, `SVG_MARKER_COORDS`, `mapMode === "svg"`, và các con số giả `312`, `428`, `4.9 / 5` khỏi `MapShowcase.tsx`.
* **Public vs Personal Separation**: Bản đồ `MapShowcase` ở lớp 34 Tỉnh chỉ tô màu theo số lượt bình chọn cộng đồng (`votesCount` từ `GET /api/v1/provinces/leaderboard?limit=34`); tiến độ hành trình cá nhân `X / 34` đặt riêng trong `CollectionsSection.tsx` tab `"Kỷ niệm của tôi"`.
* **Offline Fallbacks**: Lớp `Điểm kỷ niệm` giữ `SAMPLE_MAP_MARKERS` và `DestinationLeaderboard` giữ `INITIAL_DESTINATIONS` khi Backend offline; lớp `Phủ màu 34 Tỉnh` hiển thị toàn bộ 34 tỉnh với `0 vote` khi offline.
* **No Backend Modifications**: Dùng lại 100% các API hiện có ở Backend.
* **React 19 ESLint Compliance**: Không gọi `setState` đồng bộ trực tiếp trong body của `useEffect`.

## Review Focus

1. **Style fallback wiping custom GeoJSON layers**: Khi `CARTO_POSITRON_STYLE` lỗi và `MapLibreMap` gọi `map.setStyle(OSM_FALLBACK_STYLE)`, source `"vietnam-provinces"` và layers bị xoá — bắt buộc re-register trong `map.on("style.load", ...)`.
2. **`isPinMode` vs Province click conflict**: Khi `isPinMode === true`, click lên đa giác tỉnh hoặc nhãn Hoàng Sa/Trường Sa phải chỉ gọi `onLocationSelect` (không gọi `onProvinceSelect`).
3. **Province code mapping mismatch**: Toàn bộ 34 feature trong `vietnam34ProvincesGeoJson.ts` phải mang `code` khớp chính xác 100% với 34 mã trong `ProvinceDataSeeder.java` (đặc biệt các tên tiếng Việt như `"TP. Hồ Chí Minh"`, `"Huế"` -> `"HUE"`).
4. **Cross-component Vote Sync**: Khi người dùng Vote trên card tỉnh ở `MapShowcase` hoặc dưới `DestinationLeaderboard`, màu đa giác trên bản đồ và số vote dưới Leaderboard phải cập nhật đồng bộ tức thì.
5. **Memory leak / duplicate MapLibre event listeners**: Cleanup đúng toàn bộ `mouseenter`, `mouseleave`, `click`, `style.load` và archipelago `Marker` instances khi `MapLibreMap` unmount hoặc cập nhật.

---

### Task 1: Sinh Bộ Dữ Liệu GeoJSON Chuẩn 34 Tỉnh/Thành & Đảm Bảo Khớp Mã Backend

**Files:**
- Create: `scripts/build-34-provinces-geojson.py`
- Create: `Frontend/src/data/vietnam34ProvincesGeoJson.ts`
- Create: `Frontend/src/data/__tests__/vietnam34ProvincesGeoJson.test.ts`

**Interfaces:**
- Consumes: `lamngockhuong/vietnam-3d-map` (`data/vietnam-provinces.geojson`) và danh sách 34 mã chuẩn từ `ProvinceDataSeeder.java`
- Produces:
  - `CANONICAL_34_PROVINCES`: danh sách metadata 34 tỉnh (`id`, `code`, `name`, `region`, `latitude`, `longitude`)
  - `VIETNAM_34_PROVINCES_GEOJSON`: GeoJSON `FeatureCollection` với `properties: { id, code, name, region, latitude, longitude }` cho đủ 34 tỉnh (kích thước < 300 KB)

- [ ] **Step 1: Viết test kiểm chứng dữ liệu `vietnam34ProvincesGeoJson.test.ts` (failing)**
  - Kiểm tra `VIETNAM_34_PROVINCES_GEOJSON.type === "FeatureCollection"`, `features.length === 34`.
  - Kiểm tra đủ 34 mã khớp `ProvinceDataSeeder` (`HA_NOI`, `TUYEN_QUANG`, `HUE`, `DA_NANG`, `HO_CHI_MINH`, `AN_GIANG`, `CA_MAU`, ...), mỗi feature có geometry hợp lệ (`Polygon` hoặc `MultiPolygon`) với toạ độ nằm trong biên Việt Nam (`lng` 101..116, `lat` 7..24).
- [ ] **Step 2: Chạy test xác nhận FAIL**
  - Run: `Set-Location Frontend; npx vitest run src/data/__tests__/vietnam34ProvincesGeoJson.test.ts`
  - Expected: FAIL (`Failed to resolve import "../vietnam34ProvincesGeoJson"`).
- [ ] **Step 3: Viết script `scripts/build-34-provinces-geojson.py` (Douglas-Peucker simplification + chuẩn hoá 34 mã) và chạy sinh `Frontend/src/data/vietnam34ProvincesGeoJson.ts`**
  - Tải/đọc `vietnam-provinces.geojson`, ánh xạ chính xác `ten_tinh` -> 34 `code`/`id`/`name`/`region`/`center` của Backend, đơn giản hoá polygon (`epsilon = 0.008`, lọc ring < 4 điểm sau simplify hoặc giữ tối thiểu polygon chính của mỗi tỉnh), làm tròn 4 chữ số thập phân, xuất file TypeScript typed.
- [ ] **Step 4: Chạy lại `vietnam34ProvincesGeoJson.test.ts` xác nhận PASS và kiểm tra dung lượng file < 300 KB**
  - Run: `Set-Location Frontend; npx vitest run src/data/__tests__/vietnam34ProvincesGeoJson.test.ts`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add scripts/build-34-provinces-geojson.py Frontend/src/data/vietnam34ProvincesGeoJson.ts Frontend/src/data/__tests__/vietnam34ProvincesGeoJson.test.ts`
  - `git commit -m "feat(map-data): generate simplified 34-province Vietnam GeoJSON dataset"`

---

### Task 2: Tích Hợp Lớp Phủ Màu 34 Tỉnh & Nhãn Hoàng Sa/Trường Sa Lên `MapLibreMap.tsx`

**Files:**
- Modify: `Frontend/src/components/map/MapLibreMap.tsx:18-488`
- Modify: `Frontend/src/components/map/__tests__/MapLibreMap.test.tsx`

**Interfaces:**
- Consumes: `VIETNAM_34_PROVINCES_GEOJSON` from `../../data/vietnam34ProvincesGeoJson`
- Produces:
  - Extended `MapLibreMapProps`:
    - `viewLayer?: "markers" | "provinces"`
    - `provinceVoteCounts?: Record<string, { votesCount: number; publicMemoriesCount: number; name: string }>`
    - `selectedProvinceCode?: string | null`
    - `onProvinceSelect?: (provinceCode: string) => void`
  - WebGL source `"vietnam-provinces"` & layers `"vietnam-provinces-fill"`, `"vietnam-provinces-outline"`, `"vietnam-provinces-selected"` + `style.load` re-sync + archipelago markers `"Quần đảo Hoàng Sa (Đà Nẵng)"` & `"Quần đảo Trường Sa (Khánh Hòa)"`

- [ ] **Step 1: Mở rộng `MapLibreMap.test.tsx` (failing)**
  - Cập nhật mock `maplibre-gl` hỗ trợ `addSource`, `getSource`, `addLayer`, `getLayer`, `setLayoutProperty`, `setPaintProperty`, `setFilter`, `queryRenderedFeatures` và trigger `style.load`.
  - Test 1: Đăng ký source `"vietnam-provinces"` và layers trên `load` và tự động re-register khi `style.load` bắn lại sau fallback `OSM_FALLBACK_STYLE`.
  - Test 2: Khi `viewLayer === "provinces"`, hiển thị fill layer theo màu vote (`votesCount`: `0`, `1–2`, `3–5`, `6+`) và ẩn marker kỷ niệm thường; hiển thị 2 nhãn Hoàng Sa (`DA_NANG`) và Trường Sa (`KHANH_HOA`).
  - Test 3: Khi click đa giác tỉnh hoặc nhãn Hoàng Sa/Trường Sa với `isPinMode === false`, gọi `onProvinceSelect(code)`; khi `isPinMode === true`, click chỉ gọi `onLocationSelect` và KHÔNG gọi `onProvinceSelect`.
- [ ] **Step 2: Chạy Vitest xác nhận FAIL**
  - Run: `Set-Location Frontend; npx vitest run src/components/map/__tests__/MapLibreMap.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Triển khai lớp 34 tỉnh, bảng màu vote, hover tooltip, Hoàng Sa/Trường Sa markers và `style.load` recovery trong `MapLibreMap.tsx`**
  - Tách helper `buildProvinceFillColorExpression(provinceVoteCounts)` và `ensureProvinceLayers(map)` sạch sẽ.
  - Quản lý `archipelagoMarkersRef` và cleanup hoàn chỉnh khi unmount.
- [ ] **Step 4: Chạy Vitest xác nhận PASS**
  - Run: `Set-Location Frontend; npx vitest run src/components/map/__tests__/MapLibreMap.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add Frontend/src/components/map/MapLibreMap.tsx Frontend/src/components/map/__tests__/MapLibreMap.test.tsx`
  - `git commit -m "feat(map): add 34-province vote choropleth layer and archipelago labels to MapLibreMap"`

---

### Task 3: Hợp Nhất `MapShowcase.tsx` (Xoá SVG, Card Chi Tiết Phía Dưới) & Đồng Bộ Vote Với `DestinationLeaderboard`

**Files:**
- Modify: `Frontend/src/components/MapShowcase.tsx`
- Modify: `Frontend/src/components/DestinationLeaderboard.tsx`
- Modify: `Frontend/src/components/memory/CreateMemoryModal.tsx`
- Modify: `Frontend/src/App.tsx`
- Modify: `Frontend/src/components/__tests__/MapShowcase.test.tsx`
- Modify: `Frontend/src/components/__tests__/DestinationLeaderboard.test.tsx`

**Interfaces:**
- Consumes: `provinceService.getLeaderboard(34)`, `provinceService.toggleVote(provinceId)`, `MapLibreMap` (`viewLayer`, `provinceVoteCounts`, `selectedProvinceCode`, `onProvinceSelect`)
- Produces:
  - `MapShowcase` full-width layout không còn SVG tab/hardcode data, có công tắc `📍 Điểm kỷ niệm` / `🗺️ Phủ màu 34 Tỉnh (Vote)` và card thông tin chi tiết đặt **phía dưới bản đồ** (hỗ trợ Vote trực tiếp trên card tỉnh, `+ Ghim kỷ niệm tại tỉnh này` kèm `provinceId`, và `📍 Xem điểm ghim tại đây`).
  - `DestinationLeaderboardProps` thêm `onVoteChanged?: () => void` và `onProvinceSelect` truyền thêm `code: string`.
  - `CreateMemoryModalProps.initialCoords` hỗ trợ `{ latitude: number; longitude: number; provinceId?: number }`.

- [ ] **Step 1: Cập nhật tests trong `MapShowcase.test.tsx` & `DestinationLeaderboard.test.tsx` (failing)**
  - Gỡ bỏ các test SVG cũ (`Bản đồ Nghệ thuật SVG`, `Phú Quốc` -> `+ Thêm ảnh tại đây` SVG).
  - Giữ các test `SAMPLE_MAP_MARKERS` offline fallback và empty-bbox behavior ở chế độ `Điểm kỷ niệm`.
  - Thêm tests mới:
    - Chuyển sang lớp `Phủ màu 34 Tỉnh (Vote)`, nạp số liệu thật từ `provinceService.getLeaderboard(34)` (fallback `0 vote` khi offline).
    - Chọn một tỉnh (vd: `DA_NANG`) hiển thị card thông tin phía dưới với `votesCount`, `publicMemoriesCount`, bấm `Vote` gọi `provinceService.toggleVote` (hoặc mở `AuthModal` nếu chưa login), bấm `+ Ghim kỷ niệm tại tỉnh này` truyền `{ latitude, longitude, provinceId }`.
    - Ở `DestinationLeaderboard.test.tsx`, kiểm tra `onProvinceSelect` truyền `{ latitude, longitude, name, code }` và vote thành công gọi `onVoteChanged`.
- [ ] **Step 2: Chạy Vitest xác nhận FAIL**
  - Run: `Set-Location Frontend; npx vitest run src/components/__tests__/MapShowcase.test.tsx src/components/__tests__/DestinationLeaderboard.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Cập nhật `MapShowcase.tsx`, `DestinationLeaderboard.tsx`, `CreateMemoryModal.tsx`, và `App.tsx`**
  - Tái cấu trúc `MapShowcase.tsx`: xoá SVG code & `VIETNAM_MARKERS` & `SVG_MARKER_COORDS`; dựng khung MapLibre full-width + Legend vote (khi ở lớp 34 Tỉnh) + **Card thông tin phía dưới bản đồ**.
  - Nối `App.tsx`: khi bấm tỉnh dưới `DestinationLeaderboard`, tự đặt `mapViewLayer = "provinces"`, `selectedProvinceCode = code`, `flyTo`, và scroll tới `#map`. Khi vote ở Leaderboard hoặc trên MapShowcase, tăng `refreshTrigger` để đồng bộ cả hai.
- [ ] **Step 4: Chạy Vitest + ESLint xác nhận PASS**
  - Run: `Set-Location Frontend; npm run lint; npx vitest run src/components/__tests__/MapShowcase.test.tsx src/components/__tests__/DestinationLeaderboard.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add Frontend/src/components/MapShowcase.tsx Frontend/src/components/DestinationLeaderboard.tsx Frontend/src/components/memory/CreateMemoryModal.tsx Frontend/src/App.tsx Frontend/src/components/__tests__/MapShowcase.test.tsx Frontend/src/components/__tests__/DestinationLeaderboard.test.tsx`
  - `git commit -m "feat(map): replace SVG map with unified MapLibre 34-province vote layer and bottom detail card"`

---

### Task 4: Thêm Thống Kê Hành Trình Cá Nhân `X / 34 Tỉnh/Thành` Vào Phần Cá Nhân (`CollectionsSection.tsx`)

**Files:**
- Modify: `Frontend/src/components/CollectionsSection.tsx`
- Modify: `Frontend/src/components/__tests__/CollectionsAndModals.test.tsx`

**Interfaces:**
- Consumes: `CANONICAL_34_PROVINCES` from `../data/vietnam34ProvincesGeoJson` và `myMemories` from `memoryService.getMyMemories()`
- Produces: Thanh tiến độ cá nhân `Travel Passport` (`Đã khám phá X / 34 Tỉnh/Thành` + breakdown `Bắc a/15 · Trung b/11 · Nam c/8`) hiển thị ngay trong tab `"Kỷ niệm của tôi"` của `#memories` khi đã đăng nhập.

- [ ] **Step 1: Bổ sung test trong `CollectionsAndModals.test.tsx` (failing)**
  - Khi người dùng có 2 kỷ niệm ở 2 tỉnh khác nhau (vd: `Sơn La` - Bắc và `Đà Nẵng` - Trung), chuyển sang tab `"Kỷ niệm của tôi"` hiển thị `"2 / 34 Tỉnh/Thành"`, `"Miền Bắc: 1/15"`, `"Miền Trung: 1/11"`, `"Miền Nam: 0/8"`.
- [ ] **Step 2: Chạy Vitest xác nhận FAIL**
  - Run: `Set-Location Frontend; npx vitest run src/components/__tests__/CollectionsAndModals.test.tsx`
  - Expected: FAIL.
- [ ] **Step 3: Triển khai tính toán & hiển thị Travel Passport trong `CollectionsSection.tsx`**
  - Tách helper `computeVisitedProvinceStats(memories, canonicalProvinces)` đối chiếu theo `provinceId` hoặc `provinceName`.
- [ ] **Step 4: Chạy Vitest xác nhận PASS**
  - Run: `Set-Location Frontend; npx vitest run src/components/__tests__/CollectionsAndModals.test.tsx`
  - Expected: PASS.
- [ ] **Step 5: Commit**
  - `git add Frontend/src/components/CollectionsSection.tsx Frontend/src/components/__tests__/CollectionsAndModals.test.tsx`
  - `git commit -m "feat(collections): add personal 34-province travel passport summary in #memories"`

---

### Task 5: Kiểm Chứng Toàn Diện (Lint, Full Tests, Build, Browser Visual E2E) & Cập Nhật `PROJECT_LOG.md`

**Files:**
- Modify: `PROJECT_LOG.md`

- [ ] **Step 1**: Chạy toàn bộ Frontend lint, Vitest suite, và `npm run build` (`tsc -b && vite build`).
- [ ] **Step 2**: Khởi chạy Backend + Frontend trên hạ tầng Docker (`docker-compose.dev.yml`) và kiểm tra trực quan bằng trình duyệt tại `http://localhost:5173`:
  - Xác nhận không còn tab SVG; bản đồ MapLibre hiển thị full width và card chi tiết nằm gọn phía dưới bản đồ.
  - Chuyển sang lớp `Phủ màu 34 Tỉnh (Vote)`: thấy rõ 34 tỉnh + Hoàng Sa/Trường Sa, bấm vào tỉnh cập nhật card phía dưới, đồng bộ vote với `DestinationLeaderboard`, và kiểm tra tab `"Kỷ niệm của tôi"` trong `#memories`.
- [ ] **Step 3**: Cập nhật [`PROJECT_LOG.md`](file:///d:/DuLich/memory-travelling/PROJECT_LOG.md) và commit: `docs: update PROJECT_LOG with unified MapLibre 34-province vote layer`.
