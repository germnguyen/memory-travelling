# Phase 5 Implementation Plan — Album, Chia Sẻ (`shareToken`), Bảng Xếp Hạng 34 Tỉnh & Redis Cache

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hoàn thiện Phase 5 theo Phương án 1: kích hoạt Redis Cache, xây dựng Bảng xếp hạng 34 tỉnh/thành + Vote thật, hoàn chỉnh Memory CRUD & `shareToken`, xây dựng Album CRUD & chia sẻ Album, và tích hợp giao diện `#memories` + `MemoryDetailModal` + `AlbumModal` + Deep-link chia sẻ lên Frontend Single-Page.

**Architecture:** Backend Spring Boot 4.1.1 + Hibernate Spatial 7 + PostgreSQL/PostGIS + Redis Cache (với `CacheErrorHandler` fallback an toàn). Tách biệt cache dữ liệu tổng hợp công khai khỏi trạng thái `votedByCurrentUser` và tách Pre-signed GET URL bảo mật cho media riêng tư. Frontend React 19 + Vite 8 giữ nguyên cấu trúc Single-Page + GSAP, thêm section `#memories`, modal chi tiết kỷ niệm/album và xử lý query param link chia sẻ (`?memoryShare=`, `?albumShare=`).

**Tech Stack:** Java 21, Spring Boot 4.1.1, Spring Data Redis, Spring Cache, PostgreSQL 16 + PostGIS 3.4, MinIO, React 19, TypeScript, Tailwind CSS v4, Vitest, JUnit 5, MockMvc.

**Spec:** [docs/superpowers/specs/2026-12-20-phase5-album-share-leaderboard-design.md](file:///d:/DuLich/memory-travelling/docs/superpowers/specs/2026-12-20-phase5-album-share-leaderboard-design.md)

## Global Constraints
* **Feature Branch & Per-Task Commits**: Toàn bộ code thực hiện trên branch `feature/phase5-album-share-leaderboard`; mỗi Task hoàn chỉnh đều chạy test pass và commit riêng.
* **Redis Graceful Degradation**: Mọi thao tác đọc/xoá cache qua Redis đều có `CacheErrorHandler` để nếu Redis chưa khởi động trong môi trường unit test/local, request vẫn fallback an toàn xuống PostgreSQL.
* **Security Filter Order**: `GET /api/v1/memories/me` và `GET /api/v1/albums/me` bắt buộc yêu cầu `.authenticated()` trước rule `permitAll` wildcard.
* **Album Private Memory Isolation**: Khi trả về `AlbumDetailResponse` cho người khác (dù qua `PUBLIC` hay `UNLISTED` `shareToken`), phải lọc bỏ các `Memory` có `visibility == PRIVATE` trừ khi người xem chính là chủ sở hữu.
* **Backward Compatibility**: Các unit test hiện có (`MapShowcase.test.tsx`, `MemoryControllerTest.java`, `ProvinceDataSeederTest.java`, v.v.) phải tiếp tục pass 100%.

## Review Focus
1. **Unauthenticated access to `/api/v1/memories/me` or `/api/v1/albums/me`**: Phải trả về `401 Unauthorized` chứ không bị wildcard `permitAll` lọt qua hoặc bị `GET /{id}` parse `"me"` thành UUID gây lỗi 400/500.
2. **Private Memory inside Public/Unlisted Album**: Người dùng khác xem Album chia sẻ không bao giờ thấy được Memory `PRIVATE` nằm trong Album đó.
3. **Deleted Memory referenced by Album**: Xoá Memory đang nằm trong `album_memories` không được gây lỗi Foreign Key constraint (`500`).
4. **Deleted Album**: Xoá Album chỉ gỡ liên kết trong `album_memories`, tuyệt đối không xoá các bản ghi `Memory` bên trong.
5. **Memory created without `provinceId`**: Phải tự động gán tỉnh gần nhất trong 34 tỉnh/thành để Leaderboard luôn ghi nhận chính xác địa phương.

---

### Task 1: Kích hoạt Redis Cache + Auto-Province Resolution + Province & Leaderboard API

**Files:**
- Modify: `Backend/memory/pom.xml` (thêm `spring-boot-starter-data-redis` và `spring-boot-starter-cache`)
- Create: `Backend/memory/src/main/java/com/travelling/memory/config/CacheConfig.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/domain/ProvinceVote.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/repository/ProvinceVoteRepository.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/province/ProvinceResponse.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/province/ProvinceLeaderboardItemResponse.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/province/ProvinceVoteResponse.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/service/ProvinceService.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/service/impl/ProvinceServiceImpl.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/controller/ProvinceController.java`
- Modify: `Backend/memory/src/main/java/com/travelling/memory/service/impl/MemoryServiceImpl.java` (tự động gán tỉnh gần nhất khi `provinceId == null` & evict cache leaderboard khi tạo/sửa/xoá memory public)
- Modify: `Backend/memory/src/main/java/com/travelling/memory/repository/MemoryRepository.java` (thêm query thống kê public memories theo tỉnh & đếm 7 ngày gần nhất)
- Test: `Backend/memory/src/test/java/com/travelling/memory/controller/ProvinceControllerTest.java`

- [ ] **Step 1: Viết `ProvinceControllerTest.java` (failing)** — kiểm tra `GET /api/v1/provinces` (34 tỉnh), `GET /api/v1/provinces/leaderboard`, `POST /api/v1/provinces/{id}/vote` (401 nếu chưa login, toggle vote tăng/giảm count chính xác, verify `publicMemoriesCount` tăng khi tạo memory `PUBLIC` không truyền `provinceId`).
- [ ] **Step 2: Chạy test xác nhận fail** (`./mvnw test -Dtest=ProvinceControllerTest`).
- [ ] **Step 3: Cài đặt Redis dependency, `CacheConfig`, `ProvinceVote`, `ProvinceService`, `ProvinceController`, và auto-province matching trong `MemoryServiceImpl`**.
- [ ] **Step 4: Chạy `ProvinceControllerTest` + `MemoryControllerTest` xác nhận PASS**.
- [ ] **Step 5: Commit**: `feat(province): add 34-province leaderboard API, community voting, auto-province resolution, and Redis cache`

---

### Task 2: Mở rộng Memory CRUD (`/me`, `PUT`, `DELETE`) & Chia sẻ `shareToken`

**Files:**
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/memory/UpdateMemoryRequest.java`
- Modify: `Backend/memory/src/main/java/com/travelling/memory/security/SecurityConfig.java` (thêm `.requestMatchers(HttpMethod.GET, "/api/v1/memories/me", "/api/v1/albums/me").authenticated()` trước wildcard `permitAll`)
- Modify: `Backend/memory/src/main/java/com/travelling/memory/repository/MemoryRepository.java` (thêm `findByUserIdOrderByVisitedAtDescCreatedAtDesc`)
- Modify: `Backend/memory/src/main/java/com/travelling/memory/repository/AlbumRepository.java` (thêm helper gỡ memory khỏi các album trước khi xoá memory)
- Modify: `Backend/memory/src/main/java/com/travelling/memory/service/MemoryService.java`
- Modify: `Backend/memory/src/main/java/com/travelling/memory/service/impl/MemoryServiceImpl.java`
- Modify: `Backend/memory/src/main/java/com/travelling/memory/controller/MemoryController.java`
- Modify/Create Test: `Backend/memory/src/test/java/com/travelling/memory/controller/MemoryControllerTest.java`

- [ ] **Step 1: Bổ sung tests vào `MemoryControllerTest.java` (failing)** — `GET /api/v1/memories/me` (401 khi anonymous, trả về cả private/public của owner), `GET /api/v1/memories/shared/{shareToken}` (trả về unlisted/public, 403 nếu memory chuyển sang `PRIVATE`), `PUT /api/v1/memories/{id}` (owner cập nhật ok, người khác 403), `POST /api/v1/memories/{id}/share-token/rotate` (token cũ mất hiệu lực), `DELETE /api/v1/memories/{id}` (owner xoá ok, người khác 403).
- [ ] **Step 2: Chạy test xác nhận fail**.
- [ ] **Step 3: Triển khai `UpdateMemoryRequest`, `SecurityConfig`, `MemoryServiceImpl`, `MemoryController`**.
- [ ] **Step 4: Chạy `MemoryControllerTest` và `SecurityConfigTest` xác nhận PASS**.
- [ ] **Step 5: Commit**: `feat(memory-api): add my-memories, update/delete CRUD, and share-token rotation endpoints`

---

### Task 3: Album Service, Controller & Chia sẻ Album qua `shareToken`

**Files:**
- Modify: `Backend/memory/src/main/java/com/travelling/memory/domain/Album.java` (thêm `shareToken`)
- Modify: `Backend/memory/src/main/java/com/travelling/memory/repository/AlbumRepository.java` (thêm `findByShareToken`, `findByUserIdOrderByCreatedAtDesc`, `findByVisibilityOrderByCreatedAtDesc`)
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/album/CreateAlbumRequest.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/album/UpdateAlbumRequest.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/album/AlbumSummaryResponse.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/dto/album/AlbumDetailResponse.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/service/AlbumService.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/service/impl/AlbumServiceImpl.java`
- Create: `Backend/memory/src/main/java/com/travelling/memory/controller/AlbumController.java`
- Modify: `Backend/memory/src/main/java/com/travelling/memory/security/SecurityConfig.java` (cho phép public GET `/api/v1/albums/public`, `/api/v1/albums/shared/**`, `/api/v1/albums/{id}` còn `/me` và POST/PUT/DELETE bắt buộc authenticated)
- Test: `Backend/memory/src/test/java/com/travelling/memory/controller/AlbumControllerTest.java`

- [ ] **Step 1: Viết `AlbumControllerTest.java` (failing)** — CRUD Album, thêm/gỡ Memory vào Album, kiểm tra xem Album `UNLISTED` qua `/shared/{token}` và `/{id}?shareToken=`, kiểm tra bảo mật: Memory `PRIVATE` bên trong Album bị ẩn hoàn toàn đối với người dùng khác, xoá Album không xoá Memory.
- [ ] **Step 2: Chạy test xác nhận fail**.
- [ ] **Step 3: Triển khai `Album` field `shareToken`, DTOs, `AlbumServiceImpl`, `AlbumController`, và `SecurityConfig`**.
- [ ] **Step 4: Chạy `AlbumControllerTest` + toàn bộ Backend test suite xác nhận PASS**.
- [ ] **Step 5: Commit**: `feat(album-api): implement album CRUD, memory linking, and strict share-token access`

---

### Task 4: Frontend Services & Types cho Province Leaderboard, Memory CRUD và Album

**Files:**
- Modify: `Frontend/src/types.ts` (thêm `ProvinceLeaderboardItem`, `ProvinceVoteResponse`, `AlbumSummary`, `AlbumDetail`, `UpdateMemoryPayload`, `CreateAlbumPayload`, `UpdateAlbumPayload`)
- Create: `Frontend/src/services/provinceService.ts`
- Create: `Frontend/src/services/albumService.ts`
- Modify: `Frontend/src/services/memoryService.ts` (thêm `getMemoryByShareToken`, `updateMemory`, `rotateShareToken`, `deleteMemory`)
- Test: `Frontend/src/services/__tests__/phase5Services.test.ts`

- [ ] **Step 1: Viết `phase5Services.test.ts` (failing)** — kiểm thử gọi đúng endpoints, params và payload cho `provinceService`, `albumService`, `memoryService`.
- [ ] **Step 2: Chạy Vitest xác nhận fail**.
- [ ] **Step 3: Triển khai types và services**.
- [ ] **Step 4: Chạy Vitest + `tsc -b` xác nhận PASS**.
- [ ] **Step 5: Commit**: `feat(frontend-services): add province leaderboard, album, and memory CRUD/share API services`

---

### Task 5: Kết nối `DestinationLeaderboard` với Backend 34 Tỉnh & `CreateMemoryModal` chọn Tỉnh

**Files:**
- Modify: `Frontend/src/components/DestinationLeaderboard.tsx`
- Modify: `Frontend/src/components/memory/CreateMemoryModal.tsx` (thêm selector 34 tỉnh/thành + "Tự động theo toạ độ")
- Modify: `Frontend/src/App.tsx` (kết nối click tỉnh trên Leaderboard -> scroll lên `#map` + flyTo toạ độ tỉnh; truyền `refreshTrigger` khi tạo/sửa/xoá/vote)
- Modify: `Frontend/src/components/__tests__/MapShowcase.test.tsx` (hoặc tạo `Frontend/src/components/__tests__/DestinationLeaderboard.test.tsx`)

- [ ] **Step 1: Viết `DestinationLeaderboard.test.tsx` (failing)** — test render dữ liệu thật từ `provinceService.getLeaderboard`, giữ fallback khi backend lỗi, gọi `toggleVote` khi đã login và mở `AuthModal` khi chưa login.
- [ ] **Step 2: Chạy Vitest xác nhận fail**.
- [ ] **Step 3: Cập nhật `DestinationLeaderboard.tsx`, `CreateMemoryModal.tsx`, và `App.tsx`**. (Đảm bảo `DestinationLeaderboard` sử dụng `AuthContext` một cách an toàn để không lỗi nếu render độc lập trong test).
- [ ] **Step 4: Chạy toàn bộ Vitest suite xác nhận PASS**.
- [ ] **Step 5: Commit**: `feat(leaderboard): connect DestinationLeaderboard to real 34-province backend stats and voting`

---

### Task 6: Giao diện `#memories` (`CollectionsSection`), `MemoryDetailModal`, `AlbumModal` & Share Deep-Linking

**Files:**
- Create: `Frontend/src/components/memory/MemoryDetailModal.tsx` (xem full ảnh Pre-signed, sửa thông tin/visibility, xoay/sao chép link chia sẻ, xoá kỷ niệm, thêm nhanh vào Album)
- Create: `Frontend/src/components/album/AlbumModal.tsx` (tạo/sửa Album, xem chi tiết Album hành trình, thêm/gỡ Memory, sao chép link chia sẻ Album, xoá Album)
- Create: `Frontend/src/components/CollectionsSection.tsx` (section `#memories` với 2 tab "Album hành trình" & "Kỷ niệm của tôi")
- Modify: `Frontend/src/components/MapShowcase.tsx` (nút "Xem chi tiết & Chia sẻ" trên card kỷ niệm bên phải để mở `MemoryDetailModal`)
- Modify: `Frontend/src/App.tsx` (tích hợp `CollectionsSection`, `MemoryDetailModal`, `AlbumModal`, đọc `?memoryShare=` / `?albumShare=` / `?memory=&token=` từ URL để mở thẳng modal chia sẻ)
- Test: `Frontend/src/components/__tests__/CollectionsAndModals.test.tsx`

- [ ] **Step 1: Viết `CollectionsAndModals.test.tsx` (failing)** — test mở `#memories`, chuyển tab Album/Kỷ niệm, mở `MemoryDetailModal`, mở `AlbumModal`, sao chép link chia sẻ, và deep-link qua URL query params.
- [ ] **Step 2: Chạy Vitest xác nhận fail**.
- [ ] **Step 3: Triển khai `MemoryDetailModal`, `AlbumModal`, `CollectionsSection`, và nối vào `MapShowcase` + `App.tsx`**.
- [ ] **Step 4: Chạy full Vitest + ESLint + Vite Production Build (`npm test && npm run lint && npm run build`)**.
- [ ] **Step 5: Commit**: `feat(frontend-collections): add #memories collections, MemoryDetailModal, AlbumModal, and share deep-linking`

---

### Task 7: Kiểm thử Tích hợp Toàn Trình (Full E2E + Docker Infra + PROJECT_LOG)

- [ ] **Step 1**: Khởi động `docker-compose.dev.yml` (Postgres/PostGIS, Redis, MinIO) và kiểm chứng bằng `scripts/test-infra.ps1`.
- [ ] **Step 2**: Chạy toàn bộ Backend test suite (`./mvnw test` trên `Backend/memory`).
- [ ] **Step 3**: Chạy toàn bộ Frontend test, lint, build (`npm test && npm run lint && npm run build` trên `Frontend`).
- [ ] **Step 4**: Khởi chạy Backend Spring Boot + Frontend Vite dev server, thực hiện kịch bản E2E thực tế (Auth -> Upload ảnh -> Tạo Memory -> Tạo Album & gắn Memory -> Share Token -> Vote Leaderboard) bằng API & browser verification.
- [ ] **Step 5**: Cập nhật [`PROJECT_LOG.md`](file:///d:/DuLich/memory-travelling/PROJECT_LOG.md) hoàn tất Phase 5 và commit: `docs: update PROJECT_LOG marking Phase 5 complete`.
