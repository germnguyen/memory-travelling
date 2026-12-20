# PROJECT LOG & DEVELOPMENT JOURNAL
*Memory Travelling — Nhật ký tiến độ & Lịch sử bàn giao dự án*

> **Mục đích**: Tài liệu tóm tắt trạng thái dự án, các quyết định kiến trúc cốt lõi và các đầu việc cần làm. Mọi phiên làm việc mới chỉ cần đọc tài liệu này để nắm bắt ngữ cảnh trong 5 giây mà không cần quét lại toàn bộ mã nguồn.

---

## 1. Thông Tin Chung
* **Dự án**: Memory Travelling (Nền tảng lưu giữ & chia sẻ kỷ niệm du lịch theo bản đồ Việt Nam).
* **Git Branch hiện tại**: `feature/maplibre-34-provinces-layer` (tạo từ `feature/phase5-album-share-leaderboard`).
* **Tech Stack**:
  * **Frontend**: React 19, TypeScript, Tailwind CSS v4, GSAP, MapLibre GL JS 6, Supercluster, ExifReader, Vite 8.
  * **Backend**: Java 21, Spring Boot (v4.1.1), Spring Security, Spring Data JPA, Hibernate Spatial 7, Spring Cache + Spring Data Redis.
  * **Database & Cache & Storage**: PostgreSQL 16 + PostGIS 3.4, Redis 7 Alpine, MinIO Object Storage (tương thích AWS S3).
  * **DevOps**: Docker, Docker Compose (Mô hình Hybrid Dev).

---

## 2. Quy Chuẩn Làm Việc & Quyết Định Kỹ Thuật (Working Conventions)
1. **Quy chuẩn Git**: Mỗi chức năng lớn (Phase) phát triển trên một branch riêng (`feature/<feature-name>`); mỗi task kỹ thuật được kiểm thử độc lập (TDD) và commit riêng biệt (`git commit` per task).
2. **Bảo Mật Nghiêm Ngặt Kỷ Niệm & Album Riêng Tư (Strict Ephemeral Pre-signed URLs)**:
   * Ảnh/video của kỷ niệm `PRIVATE` lưu trong Private Bucket; Pre-signed GET URL thời hạn ngắn (30 phút) ký cục bộ HMAC-SHA256.
   * Khi xem Album `PUBLIC` hoặc `UNLISTED` qua `shareToken`, hệ thống tự động lọc bỏ các `Memory` có `visibility == PRIVATE` trừ khi người xem là chính chủ sở hữu.
3. **Master Data 34 Tỉnh/Thành Sau Sáp Nhập & Tự Động Nhận Diện Tỉnh**:
   * Nạp sẵn 34 tỉnh/thành sau sáp nhập hành chính 2025 (`ProvinceDataSeeder`).
   * Khi tạo/cập nhật kỷ niệm mà không chọn `provinceId`, Backend tự động gán tỉnh gần nhất theo khoảng cách Haversine (`ProvinceService.resolveProvince`).
4. **Chiến Lược Redis Cache Hai Tầng & Graceful Fallback**:
   * Cache danh mục 34 tỉnh (`provinces::all`, TTL 1h) và thống kê tổng hợp Bảng xếp hạng (`leaderboard::stats`, TTL 5m) trên Redis; tách riêng trạng thái `votedByCurrentUser` theo từng user.
   * `CacheErrorHandler` đảm bảo ứng dụng fallback an toàn xuống PostgreSQL nếu Redis tạm gián đoạn.
5. **Pipeline Xử Lý Media Tại Client & Phân Cụm Bản Đồ**:
   * Trình duyệt đọc EXIF GPS, nén WebP thumbnail, tải trực tiếp lên MinIO qua Pre-signed PUT URL, và gom cụm marker bằng `Supercluster` ở 60 FPS.
6. **Quy Trình Phát Triển Hybrid Dev**:
   * `docker-compose.dev.yml` chạy PostgreSQL/PostGIS (`5432`), Redis (`6379`), MinIO (`9000`/`9001`); Backend Spring Boot (`8080`) và Frontend Vite (`5173`) chạy trên máy host.

---

## 3. Trạng Thái Hiện Tại (Current Status)
* **Giai đoạn đã hoàn tất**: **Phase 1 – Phase 5**
  * **Phase 1 — Foundation & Core Architecture**: Hạ tầng Hybrid Dev, entity lõi, `MinioStorageService`, API client.
  * **Phase 2 — Authentication & JWT Security**: JWT Token Provider, Spring Security Filter Chain, `/api/v1/auth/{register,login,me}`, `AuthContext` & `AuthModal`.
  * **Phase 3 — Spatial Queries, Memory API & MapLibre Clustering**: Truy vấn không gian PostGIS bounding-box, Memory API, `MapLibreMap` + `supercluster`.
  * **Phase 4 — Client Media Pipeline & Create Memory Flow**: Đọc EXIF GPS, nén ảnh WebP thumbnail tại client, `CreateMemoryModal` upload trực tiếp MinIO.
  * **Cập nhật 34 Tỉnh & Sửa Lỗi MapLibre (`feat/34-provinces-and-map-fix`)**: Chuyển đổi 63 → 34 tỉnh/thành sau sáp nhập 2025, cấu hình `setWorkerUrl` cho Vite 8 và style fallback.
  * **Phase 5 — Album, Chia Sẻ (`shareToken`), Bảng Xếp Hạng 34 Tỉnh & Redis Cache (`feature/phase5-album-share-leaderboard`)**:
    * [x] Kích hoạt Redis Cache (`CacheConfig`), `ProvinceVote` entity/repository, `ProvinceController` (`/api/v1/provinces`, `/leaderboard`, `/{id}/vote`), tự động gán tỉnh gần nhất.
    * [x] Mở rộng `MemoryController` & `MemoryServiceImpl` (`/me`, `/shared/{shareToken}`, `PUT`, `POST /share-token/rotate`, `DELETE` kèm gỡ khỏi album).
    * [x] Triển khai `Album` `shareToken`, `MemoryMapper`, `AlbumService`, `AlbumController` (`/api/v1/albums/**`) bảo vệ chống rò rỉ memory `PRIVATE` trong album chia sẻ.
    * [x] Kết nối `DestinationLeaderboard` với dữ liệu thực 34 tỉnh + nút `Xem đủ 34 tỉnh/thành` + Vote + bay thẳng tới tỉnh trên bản đồ; thêm bộ chọn 34 tỉnh vào `CreateMemoryModal`.
    * [x] Xây dựng `#memories` (`CollectionsSection`), `MemoryDetailModal`, `AlbumModal` và hỗ trợ mở link chia sẻ trực tiếp qua URL (`?memoryShare=`, `?albumShare=`).
    * [x] Kiểm thử tích hợp End-to-End (PostgreSQL/PostGIS + Redis + MinIO + Spring Boot + Vite + Browser Verification).
  * **Bản đồ MapLibre Hợp Nhất & Phủ Màu Vote 34 Tỉnh (`feature/maplibre-34-provinces-layer`)**:
    * [x] Sinh bộ dữ liệu ranh giới 34 tỉnh/thành sau sáp nhập 2025 đã tối giản hóa (`scripts/build-34-provinces-geojson.py`, `Frontend/src/data/vietnam34ProvincesGeoJson.ts`, ~115 KB) khớp mã tỉnh Backend `ProvinceDataSeeder`.
    * [x] Nâng cấp `MapLibreMap.tsx` với 2 layer trên cùng 1 bản đồ WebGL (`📍 Điểm kỷ niệm` và `🗺️ Phủ màu 34 Tỉnh (Vote)`), tự động tái đăng ký GeoJSON source/layer trên `style.load`, giữ ưu tiên `isPinMode`, và hiển thị label/marker tương tác **Quần đảo Hoàng Sa (Đà Nẵng)** & **Quần đảo Trường Sa (Khánh Hòa)** ở cả 2 chế độ.
    * [x] Loại bỏ hoàn toàn bản đồ SVG tĩnh cũ và các số liệu mock, chuyển card chi tiết xuống dưới bản đồ full-width trong `MapShowcase.tsx` (hỗ trợ Vote trực tiếp, `+ Ghim kỷ niệm tại tỉnh này` kèm `provinceId`, `📍 Xem điểm ghim tại đây`) và đồng bộ hai chiều với `DestinationLeaderboard` qua `App.tsx`.
    * [x] Bổ sung banner **Hộ chiếu Du lịch Việt Nam** cá nhân (`X / 34 Tỉnh/Thành`, Bắc `/15` · Trung `/11` · Nam `/8`) vào tab **Kỷ niệm của tôi** (`CollectionsSection.tsx`), tách bạch trải nghiệm cá nhân khỏi thống kê cộng đồng trên bản đồ.

---

## 4. Kế Hoạch Đầu Việc Tiếp Theo (Phase 6)
* **Chức năng mở rộng tiếp theo đề xuất (`Phase 6 — Hành Trình Polyline & Đóng Gói Production`)**:
  * [ ] **Lộ trình chuyến đi (Trip / Itinerary Polyline)**: Nối các điểm kỷ niệm trong cùng một Album theo thứ tự thời gian (`visitedAt`) thành đường nối hành trình trên bản đồ `MapLibreMap`.
  * [ ] **Nâng cấp Travel Passport Map cá nhân**: Mở rộng trang/modal hồ sơ cá nhân tô màu riêng 34 tỉnh người dùng đã đặt chân tới.
  * [ ] **Đóng gói Production (Multi-stage Docker & Nginx)**: Tạo `Dockerfile` cho Backend (JRE 21 Alpine), `Dockerfile` + `nginx.conf` cho Frontend, và `docker-compose.prod.yml` (kèm GitHub Actions CI/CD).
