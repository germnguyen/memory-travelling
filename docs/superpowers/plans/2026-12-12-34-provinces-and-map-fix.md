# 34 Provinces Merger & Map Rendering Fix Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cập nhật danh mục tỉnh/thành Việt Nam từ 63 xuống 34 đơn vị hành chính sau sáp nhập 2025 (an toàn cho cả DB mới lẫn DB cũ đã có dữ liệu) và sửa triệt để lỗi MapLibre GL JS không hiển thị bản đồ trên Vite 8.

**Architecture:** Backend dùng `ProvinceDataSeeder` kết hợp `LocationRepository.reassignProvince(...)` để tự động đồng bộ 34 tỉnh/thành một cách idempotent (remap khoá ngoại trước khi xoá 29 tỉnh bị sáp nhập, đổi mã `THUA_THIEN_HUE` -> `HUE`). Frontend cấu hình `setWorkerUrl` với asset URL tường minh của `maplibre-gl-worker.mjs?url` để tránh lỗi Vite 8 pre-bundle 504, đồng thời mở rộng fallback sang `OSM_FALLBACK_STYLE` cho mọi lỗi tải style/mạng và đồng bộ tên tỉnh mới trên giao diện.

**Tech Stack:** Java 21, Spring Boot 4.1.1, Spring Data JPA, PostgreSQL/PostGIS, React 19, TypeScript, Vite 8, MapLibre GL JS 6.20.0, Supercluster, Vitest, JUnit 5 + Mockito.

**Spec:** [docs/superpowers/specs/2026-11-04-memory-travelling-system-design.md](file:///d:/DuLich/memory-travelling/docs/superpowers/specs/2026-11-04-memory-travelling-system-design.md)

## Global Constraints

* Danh mục chuẩn mới gồm đúng **34 đơn vị hành chính cấp tỉnh** sau Nghị quyết sáp nhập 2025 (28 tỉnh + 6 thành phố trực thuộc Trung ương: `HA_NOI`, `HUE`, `HAI_PHONG`, `DA_NANG`, `HO_CHI_MINH`, `CAN_THO`).
* Giữ nguyên tên `"Hà Nội"` cho mã `HA_NOI`, `"Đà Nẵng"` cho `DA_NANG`, `"TP. Hồ Chí Minh"` cho `HO_CHI_MINH`, `"Sơn La"` cho `SON_LA` để tương thích với các bài test không gian hiện có (`MemoryControllerTest`, `SpatialMemoryRepositoryTest`, `MemoryRepositoryTest`).
* Quá trình migrate tỉnh 63 → 34 trong `ProvinceDataSeeder` phải `@Transactional` và idempotent: không gây lỗi Foreign Key trên bảng `locations` và không đụng Primary Key / Unique `code` trên bảng `provinces`.
* `MapLibreMap.tsx` phải gọi `setWorkerUrl` với `maplibre-gl/dist/maplibre-gl-worker.mjs?url` trước khi khởi tạo `new Map(...)`, và fallback sang `OSM_FALLBACK_STYLE` khi có bất kỳ lỗi tải style nào lúc `!map.isStyleLoaded()`.
* Mọi thay đổi đều phải có test (TDD) và kiểm thử bằng build + test runner + kiểm tra hiển thị thực tế trên trình duyệt trước khi hoàn tất.

## Review Focus

1. **Legacy 63-province DB có dữ liệu `locations` trỏ vào tỉnh bị sáp nhập** (`HA_GIANG`, `QUANG_NAM`, `KIEN_GIANG`, `THUA_THIEN_HUE`): phải remap `locations.province_id` sang tỉnh đích (`TUYEN_QUANG`, `DA_NANG`, `AN_GIANG`, `HUE`) trước khi xoá 29 tỉnh cũ, không văng FK error.
2. **Fresh DB (`count == 0`)**: seed đủ đúng 34 tỉnh/thành với ID `1..34`, code duy nhất, đúng vùng miền (`Bắc`, `Trung`, `Nam`) và toạ độ hợp lệ.
3. **Re-run idempotency trên DB đã có 34 tỉnh**: chạy lại `ProvinceDataSeeder.run()` không làm mất dữ liệu, không tạo bản ghi trùng.
4. **MapLibre worker & style network error**: nếu `CARTO_POSITRON_STYLE` lỗi `"Failed to fetch"` hoặc HTTP error (không chứa từ khoá `"style"`/`"json"`), fallback sang `OSM_FALLBACK_STYLE` phải chạy 1 lần khi `!map.isStyleLoaded()`.
5. **MapShowcase khi Backend offline vs online trả mảng rỗng `[]`**: khi offline giữ `SAMPLE_MAP_MARKERS` để demo; khi backend từng trả dữ liệu thật và user pan sang vùng trống `[]`, UI phải cập nhật về `[]` thay vì giữ marker cũ.

---

### Task 1: Cập nhật 34 Tỉnh/Thành & Migration An Toàn Tại Backend

**Files:**
- Modify: `Backend/memory/src/main/java/com/travelling/memory/repository/LocationRepository.java:1-25`
- Modify: `Backend/memory/src/main/java/com/travelling/memory/bootstrap/ProvinceDataSeeder.java:1-113`
- Modify: `Backend/memory/src/test/java/com/travelling/memory/repository/ProvinceRepositoryTest.java:1-27`
- Create: `Backend/memory/src/test/java/com/travelling/memory/bootstrap/ProvinceDataSeederTest.java`

**Interfaces:**
- Consumes: `ProvinceRepository`, `LocationRepository`
- Produces:
  - `LocationRepository.reassignProvince(Integer oldProvinceId, Integer newProvinceId) -> int`
  - `ProvinceDataSeeder.MERGED_PROVINCE_CODE_MAP: Map<String, String>` (29 absorbed codes -> surviving code, plus `THUA_THIEN_HUE` -> `HUE`)
  - `ProvinceDataSeeder.CANONICAL_PROVINCES: List<Province>` (exact 34 rows)
  - `ProvinceDataSeeder.syncProvinces() -> void`

- [ ] **Step 1: Write failing unit tests in `ProvinceDataSeederTest.java` and update `ProvinceRepositoryTest.java`**
  - Test 1 (`shouldSeedAll34MergedProvincesWhenDatabaseIsEmpty`): khi `provinceRepository.count() == 0`, gọi `saveAll` với đúng 34 tỉnh, chứa `TUYEN_QUANG`, `HUE`, `DA_NANG`, `HO_CHI_MINH`, `AN_GIANG`, `CA_MAU` và không còn `HA_GIANG`, `QUANG_NAM`, `KIEN_GIANG`, `THUA_THIEN_HUE`.
  - Test 2 (`shouldMigrateLegacy63ProvincesAndReassignLocationsWithoutFkError`): giả lập DB đang có các tỉnh cũ (`HA_GIANG`, `TUYEN_QUANG`, `THUA_THIEN_HUE`, `QUANG_NAM`, `DA_NANG`, ...), kiểm tra `locationRepository.reassignProvince` được gọi đúng từ `HA_GIANG` -> `TUYEN_QUANG` và `QUANG_NAM` -> `DA_NANG`, `THUA_THIEN_HUE` đổi thành `HUE` / `"TP. Huế"`, và xoá các tỉnh cũ sau khi đã remap.
  - Test 3 (`shouldBeIdempotentWhen34CanonicalProvincesAlreadyExist`): khi DB đã có đủ 34 tỉnh chuẩn, không gọi xoá và không sinh trùng.
  - Update `ProvinceRepositoryTest.java` assertion from `63` to `34`, check `HUE` exists and `HA_GIANG` does not exist.

- [ ] **Step 2: Run unit test to verify it fails**
  - Run: `cd Backend/memory; ./mvnw test "-Dtest=ProvinceDataSeederTest"`
  - Expected: FAIL (compilation error because `reassignProvince` and `syncProvinces` / `CANONICAL_PROVINCES` do not exist yet).

- [ ] **Step 3: Implement `LocationRepository.reassignProvince` and `ProvinceDataSeeder` 34-province catalog + migration**
  - Add `@Modifying @Query("UPDATE Location l SET l.province.id = :newProvinceId WHERE l.province.id = :oldProvinceId") int reassignProvince(...)` to `LocationRepository`.
  - Update `ProvinceDataSeeder` with `@Transactional` `run()` -> `syncProvinces()` containing all 34 post-2025-merger provinces and `MERGED_PROVINCE_CODE_MAP` (29 absorbed + `THUA_THIEN_HUE -> HUE`).
  - Handle fresh DB (`saveAll(34)`) and legacy DB (upsert/ensure target provinces exist, remap `locations`, delete absorbed provinces, update remaining 34 metadata cleanly without PK collision).

- [ ] **Step 4: Run backend unit tests to verify PASS**
  - Run: `cd Backend/memory; ./mvnw test "-Dtest=ProvinceDataSeederTest,JwtTokenProviderTest,AuthServiceTest,MinioStorageServiceTest"`
  - Expected: PASS (all tests green).

- [ ] **Step 5: Commit Task 1**
  - `git add Backend/memory/src/main/java/com/travelling/memory/repository/LocationRepository.java Backend/memory/src/main/java/com/travelling/memory/bootstrap/ProvinceDataSeeder.java Backend/memory/src/test/java/com/travelling/memory/bootstrap/ProvinceDataSeederTest.java Backend/memory/src/test/java/com/travelling/memory/repository/ProvinceRepositoryTest.java`
  - `git commit -m "feat(province): migrate master data from 63 to 34 merged Vietnam provinces"`

---

### Task 2: Sửa Lỗi MapLibre Worker & Style Fallback Trên Vite 8

**Files:**
- Modify: `Frontend/src/components/map/MapLibreMap.tsx:1-215`
- Modify: `Frontend/vite.config.ts:1-11`
- Create: `Frontend/src/components/map/__tests__/MapLibreMap.test.tsx`

**Interfaces:**
- Consumes: `maplibre-gl` (`Map`, `setWorkerUrl`, `NavigationControl`, `Marker`, `Popup`)
- Produces: Fixed `MapLibreMap` component configuring `setWorkerUrl(maplibreWorkerUrl)` and resilient `OSM_FALLBACK_STYLE` fallback on any style load failure while `!map.isStyleLoaded()`.

- [ ] **Step 1: Write failing test in `Frontend/src/components/map/__tests__/MapLibreMap.test.tsx`**
  - Mock `maplibre-gl` (capturing `setWorkerUrl`, `Map` constructor, registered `"error"` and `"load"` handlers, `isStyleLoaded`, `setStyle`).
  - Test 1 (`configures MapLibre worker URL before constructing Map`): verifies `setWorkerUrl` is called with a non-empty worker URL string.
  - Test 2 (`falls back to OSM_FALLBACK_STYLE when initial style fails with generic network error`): trigger `error` event with `{ error: new Error("Failed to fetch") }` while `isStyleLoaded()` returns `false` -> assert `map.setStyle` is called once with `OSM_FALLBACK_STYLE` (raster source).
  - Test 3 (`renders map container and calls onLocationSelect only in pin mode`).

- [ ] **Step 2: Run test to verify it fails**
  - Run: `cd Frontend; npx vitest run src/components/map/__tests__/MapLibreMap.test.tsx`
  - Expected: FAIL (`setWorkerUrl` not called; `Failed to fetch` does not trigger `setStyle`).

- [ ] **Step 3: Implement worker URL fix and resilient style fallback in `MapLibreMap.tsx` and `vite.config.ts`**
  - In `MapLibreMap.tsx`: import `setWorkerUrl` from `"maplibre-gl"` and `maplibreWorkerUrl` from `"maplibre-gl/dist/maplibre-gl-worker.mjs?url"`. Call `setWorkerUrl(maplibreWorkerUrl)` in browser environment (`typeof window !== "undefined"`).
  - Update `map.on("error", ...)` so when `!fallbackTriggered && !map.isStyleLoaded()`, any style/fetch/network error (`e.error` or `!map.isStyleLoaded()`) switches to `OSM_FALLBACK_STYLE` once, and also surfaces a non-intrusive fallback/offline state if needed without crashing.
  - In `vite.config.ts`: add `optimizeDeps: { exclude: ["maplibre-gl"] }` or keep `setWorkerUrl` + `worker: { format: "es" }` cleanly verified with both `vite` dev and `vite build`.

- [ ] **Step 4: Run Vitest + Vite build to verify PASS**
  - Run: `cd Frontend; npx vitest run src/components/map/__tests__/MapLibreMap.test.tsx && npm run build`
  - Expected: PASS and clean production build.

- [ ] **Step 5: Commit Task 2**
  - `git add Frontend/src/components/map/MapLibreMap.tsx Frontend/vite.config.ts Frontend/src/components/map/__tests__/MapLibreMap.test.tsx`
  - `git commit -m "fix(map): configure MapLibre module worker URL for Vite 8 and resilient style fallback"`

---

### Task 3: Đồng Bộ 34 Tỉnh Trên Frontend & Hoàn Thiện MapShowcase

**Files:**
- Modify: `Frontend/src/components/MapShowcase.tsx:1-340,580-638`
- Modify: `Frontend/src/components/DestinationLeaderboard.tsx:1-70`
- Modify: `Frontend/src/App.tsx:157-165` (only if callback prop needed for SVG mode button)
- Modify: `PROJECT_LOG.md`

**Interfaces:**
- Consumes: `MapShowcaseProps` (`onLocationSelect`, `newlyCreatedMemory`)
- Produces: Updated `VIETNAM_MARKERS`, `SAMPLE_MAP_MARKERS`, `INITIAL_DESTINATIONS` reflecting the 34 merged provinces (`Tuyên Quang`, `TP. Huế`, `Đà Nẵng`, `An Giang`, etc.), accurate empty-bbox behavior when backend data is active, and SVG mode action button wired properly.

- [ ] **Step 1: Write/update test or verify `MapShowcase` behavior**
  - Add unit test `Frontend/src/components/__tests__/MapShowcase.test.tsx` verifying:
    - Updated province names (`Tuyên Quang`, `Đà Nẵng`, `An Giang`, `TP. Huế`) are displayed instead of absorbed province names (`Hà Giang`, `Quảng Nam`, `Kiên Giang`, `Thừa Thiên Huế`).
    - When `memoryService.getMapMarkers` succeeds with non-empty data and then later returns `[]` for an empty viewport, `mapMarkers` updates to `[]` (no stale markers retained).
    - When `memoryService.getMapMarkers` rejects (backend offline), sample markers are retained.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `cd Frontend; npx vitest run src/components/__tests__/MapShowcase.test.tsx`
  - Expected: FAIL on old province names and stale empty-bbox marker retention.

- [ ] **Step 3: Update `MapShowcase.tsx`, `DestinationLeaderboard.tsx`, and `PROJECT_LOG.md`**
  - Update `VIETNAM_MARKERS` and `SAMPLE_MAP_MARKERS` in `MapShowcase.tsx` + `INITIAL_DESTINATIONS` in `DestinationLeaderboard.tsx` to the post-merger province names (`Tuyên Quang`, `TP. Huế`, `Đà Nẵng`, `An Giang`).
  - Track `hasBackendDataRef` in `MapShowcase.tsx` so panning to an empty viewport clears old markers once backend connectivity is confirmed, while keeping `SAMPLE_MAP_MARKERS` when backend is offline or empty on initial load.
  - Wire the SVG mode `+ Thêm ảnh tại đây` button to open the create memory flow instead of `alert(...)`.
  - Update `PROJECT_LOG.md` to reflect current progress (Phases 1–4 + 34-province migration + map fix).

- [ ] **Step 4: Run full Frontend tests, lint, build, and verify live rendering in browser**
  - Run: `cd Frontend; npm test && npm run lint && npm run build`
  - Restart/check Vite dev server and verify `#map` renders tiles + 15 markers with 0 console errors via browser subagent.

- [ ] **Step 5: Commit Task 3**
  - `git add Frontend/src/components/MapShowcase.tsx Frontend/src/components/DestinationLeaderboard.tsx Frontend/src/components/__tests__/MapShowcase.test.tsx PROJECT_LOG.md docs/superpowers/plans/2026-12-12-34-provinces-and-map-fix.md`
  - `git commit -m "feat(frontend): sync 34 merged provinces on map/leaderboard and fix MapShowcase state"`
