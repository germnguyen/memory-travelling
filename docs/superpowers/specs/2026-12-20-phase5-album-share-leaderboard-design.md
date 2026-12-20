# Phase 5 Design Specification — Album, Chia Sẻ (`shareToken`), Bảng Xếp Hạng 34 Tỉnh & Redis Cache

- **Date**: 2026-12-20
- **Branch**: `feature/phase5-album-share-leaderboard`
- **Status**: Approved Direction (Phương án 1: Single-Page Architecture + Real Province Leaderboard/Vote + Album & Share + Redis Cache)

---

## 1. Intent & Scope
Hoàn thiện chuỗi giá trị cốt lõi của **Memory Travelling** theo lộ trình Phase 5 trong [`PROJECT_LOG.md`](../../../PROJECT_LOG.md):
1. **Bảng xếp hạng 34 Tỉnh/Thành thực tế (`DestinationLeaderboard`) + Bình chọn cộng đồng + Redis Cache**:
   - Liên kết trực tiếp bảng xếp hạng với số lượng kỷ niệm `PUBLIC` thực tế theo 34 đơn vị hành chính cấp tỉnh sau sáp nhập 2025 và lượt bình chọn (`province_votes`) của người dùng.
   - Kích hoạt **Redis Cache** (`spring-boot-starter-data-redis` + `spring-boot-starter-cache`) cho danh mục 34 tỉnh và thống kê bảng xếp hạng để đạt mục tiêu chịu tải 1.000+ CCU, kèm `CacheErrorHandler` fallback an toàn xuống PostgreSQL nếu Redis tạm gián đoạn.
   - Tự động gán tỉnh gần nhất theo toạ độ `(latitude, longitude)` khi tạo/cập nhật kỷ niệm nếu client không truyền `provinceId`, đồng thời bổ sung bộ chọn tỉnh/thành trên `CreateMemoryModal`.
2. **Quản lý vòng đời Kỷ niệm & Chia sẻ bảo mật (`Memory` CRUD + `shareToken`)**:
   - Bổ sung `GET /api/v1/memories/me`, `GET /api/v1/memories/shared/{shareToken}`, `PUT /api/v1/memories/{id}`, `POST /api/v1/memories/{id}/share-token/rotate`, `DELETE /api/v1/memories/{id}`.
   - Giao diện xem chi tiết, sửa, xoá và sao chép link chia sẻ kỷ niệm (`MemoryDetailModal`).
3. **Album Hành trình & Chia sẻ Album (`Album` CRUD + `shareToken`)**:
   - Bổ sung `shareToken` cho thực thể `Album`, triển khai `AlbumService` và `AlbumController` (`/api/v1/albums/**`).
   - Bảo mật nghiêm ngặt: Khi xem Album `PUBLIC` hoặc `UNLISTED` (qua `shareToken`), hệ thống chỉ hiển thị các `Memory` không phải `PRIVATE` (trừ khi người xem là chính chủ sở hữu), đảm bảo không rò rỉ dữ liệu riêng tư thông qua Album.
   - Giao diện `#memories` ("Bộ sưu tập & Album") trên Single-Page (`CollectionsSection`, `AlbumModal`) khớp với thanh điều hướng `Navbar`, hỗ trợ mở trực tiếp link chia sẻ qua URL query (`?memoryShare=...`, `?albumShare=...`, `?memory=...&token=...`).

---

## 2. Constraints & Non-Goals
* **Single-Page Integrity**: Giữ nguyên kiến trúc Single-Page + GSAP hiện tại (`App.tsx`), không cài đặt `react-router-dom`.
* **Strict Ephemeral Pre-signed URLs**: Toàn bộ ảnh/video trong `MemoryDetailResponse` và `AlbumDetailResponse` tiếp tục sử dụng `StorageService.generatePresignedDownloadUrl(...)` với TTL 30 phút; không trả URL static không ký cho media riêng tư.
* **Redis Cache Separation**: Không cache trường `votedByCurrentUser` hay Pre-signed URL riêng tư vào key Redis dùng chung toàn hệ thống; chỉ cache phần thống kê công khai dùng chung (`leaderboard::stats`, `provinces::all`).
* **Security Ordering**: `GET /api/v1/memories/me` và `GET /api/v1/albums/me` phải khai báo `.authenticated()` **trước** các rule `.permitAll()` dạng wildcard `/**`.
* **Graceful Frontend Fallback**: `DestinationLeaderboard` và `MapShowcase` giữ fallback demo khi Backend offline (để không làm vỡ các unit test và trải nghiệm showcase tĩnh khi chưa chạy server).

---

## 3. Architecture & Data Model Changes

### 3.1 Backend Entities & Schema
1. **`Album` (`albums`)**:
   - Thêm cột `share_token` (`VARCHAR(64) UNIQUE`).
2. **`ProvinceVote` (`province_votes`)**:
   - `id`: UUID (PK)
   - `user_id`: UUID NOT NULL REFERENCES `users(id)` ON DELETE CASCADE
   - `province_id`: INTEGER NOT NULL REFERENCES `provinces(id)` ON DELETE CASCADE
   - `created_at`: TIMESTAMP WITH TIME ZONE
   - Unique constraint: `(user_id, province_id)`
3. **Auto-Province Resolution (`ProvinceResolutionService` / `MemoryServiceImpl`)**:
   - Khi `provinceId == null` trong tạo/cập nhật kỷ niệm, chọn `Province` có khoảng cách Haversine nhỏ nhất tới tâm toạ độ 34 tỉnh.

### 3.2 Backend REST API Contracts
* **Provinces & Leaderboard (`/api/v1/provinces`)**:
  - `GET /api/v1/provinces` — Public. Danh sách 34 tỉnh chuẩn.
  - `GET /api/v1/provinces/leaderboard?limit=6` — Public (Optional Auth). Trả về danh sách xếp hạng tỉnh gồm `rank`, `provinceId`, `code`, `name`, `region`, `latitude`, `longitude`, `publicMemoriesCount`, `votesCount`, `score`, `recentMemoriesDelta`, `votedByCurrentUser`, `coverImageUrl`.
  - `POST /api/v1/provinces/{provinceId}/vote` — Authenticated. Toggle vote của user hiện tại cho tỉnh đó, trả về `ProvinceVoteResponse`.
* **Memories (`/api/v1/memories`)**:
  - `GET /api/v1/memories/me` — Authenticated. Danh sách kỷ niệm của tôi (có Pre-signed thumbnail).
  - `GET /api/v1/memories/shared/{shareToken}` — Public. Trả về `MemoryDetailResponse` cho `UNLISTED` hoặc `PUBLIC` (từ chối `PRIVATE`).
  - `PUT /api/v1/memories/{id}` — Authenticated (Owner only). Cập nhật thông tin kỷ niệm, vị trí, chế độ hiển thị.
  - `POST /api/v1/memories/{id}/share-token/rotate` — Authenticated (Owner only). Sinh mới `shareToken` (nếu đang `PRIVATE` chuyển sang `UNLISTED`).
  - `DELETE /api/v1/memories/{id}` — Authenticated (Owner only). Gỡ khỏi các album liên quan và xoá kỷ niệm.
* **Albums (`/api/v1/albums`)**:
  - `POST /api/v1/albums` — Authenticated. Tạo album mới (tùy chọn `memoryIds` ban đầu, kiểm tra quyền sở hữu).
  - `GET /api/v1/albums/me` — Authenticated. Danh sách album của tôi.
  - `GET /api/v1/albums/public` — Public. Danh sách album công khai.
  - `GET /api/v1/albums/{id}?shareToken=` — Public / Optional Auth. Xem chi tiết album + danh sách kỷ niệm được phép xem.
  - `GET /api/v1/albums/shared/{shareToken}` — Public / Optional Auth. Xem album qua `shareToken`.
  - `PUT /api/v1/albums/{id}` — Authenticated (Owner only). Cập nhật metadata & visibility.
  - `DELETE /api/v1/albums/{id}` — Authenticated (Owner only). Xoá album (giữ nguyên các memory).
  - `POST /api/v1/albums/{id}/memories/{memoryId}` — Authenticated (Owner of album & memory). Thêm kỷ niệm vào album.
  - `DELETE /api/v1/albums/{id}/memories/{memoryId}` — Authenticated (Owner only). Gỡ kỷ niệm khỏi album.

### 3.3 Frontend UI & State Flows
* **`DestinationLeaderboard.tsx`**:
  - Tải dữ liệu thật từ `GET /api/v1/provinces/leaderboard?limit=6` (hiển thị Top 6 và nút mở rộng xem đủ 34 tỉnh/thành); giữ `INITIAL_DESTINATIONS` làm fallback khi offline.
  - Bấm **Vote**: nếu chưa đăng nhập -> mở `AuthModal("login")`; nếu đã đăng nhập -> gọi `POST /api/v1/provinces/{id}/vote` và đồng bộ state chính xác từ server.
  - Click vào một tỉnh trên bảng xếp hạng -> cuộn lên `#map` và `flyTo` tới toạ độ tỉnh đó.
* **`CollectionsSection.tsx` (`#memories`)**:
  - Kết nối trực tiếp với anchor `#memories` trên `Navbar`.
  - Gồm 2 tab: **Album hành trình** (hiển thị Album công khai + Album của tôi nếu đã đăng nhập, nút `+ Tạo Album`) và **Kỷ niệm của tôi** (danh sách các kỷ niệm đã tạo kèm bộ lọc `Tất cả / Công khai / Chia sẻ link / Riêng tư`).
* **`MemoryDetailModal.tsx` & `AlbumModal.tsx` + URL Share Deep-Linking**:
  - Khi click vào marker trên `MapShowcase` ("Xem chi tiết"), click thẻ trong `#memories`, hoặc mở URL có `?memoryShare=<token>` / `?albumShare=<token>`, giao diện mở thẳng modal chi tiết đầy đủ ảnh Pre-signed, cho phép sao chép link chia sẻ, thêm vào Album, chỉnh sửa hoặc xoá (nếu là chủ sở hữu).

---

## 4. Verification Strategy
1. **Backend TDD**: Unit & MockMvc integration tests cho `RedisCacheConfig` / `ProvinceControllerTest` / `MemoryCrudAndShareTest` / `AlbumControllerTest`.
2. **Frontend Vitest**: Unit & component tests cho `DestinationLeaderboard`, `CollectionsSection`, `MemoryDetailModal`, `AlbumModal`, `apiClient/services`.
3. **Full Build & Lint**: `mvn test` (Backend) + `npm test && npm run lint && npm run build` (Frontend).
4. **Live End-to-End Integration**: Chạy PostgreSQL + PostGIS + Redis + MinIO (`docker-compose.dev.yml`), khởi động Backend Spring Boot & Frontend Vite dev server, thực hiện kịch bản E2E thực tế (đăng ký/đăng nhập, tạo memory, upload ảnh MinIO, thêm vào album, chia sẻ qua `shareToken`, vote & kiểm tra Leaderboard cập nhật).
