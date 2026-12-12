# PROJECT LOG & DEVELOPMENT JOURNAL
*Memory Travelling — Nhật ký tiến độ & Lịch sử bàn giao dự án*

> **Mục đích**: Tài liệu tóm tắt trạng thái dự án, các quyết định kiến trúc cốt lõi và các đầu việc cần làm. Mọi phiên làm việc mới chỉ cần đọc tài liệu này để nắm bắt ngữ cảnh trong 5 giây mà không cần quét lại toàn bộ mã nguồn.

---

## 1. Thông Tin Chung
* **Dự án**: Memory Travelling (Nền tảng lưu giữ & chia sẻ kỷ niệm du lịch theo bản đồ Việt Nam).
* **Git Branch**: `feature/foundation-core` (nhánh nền tảng kiến trúc lõi).
* **Tech Stack**:
  * **Frontend**: React 19, TypeScript, Tailwind CSS v4, GSAP, Vite.
  * **Backend**: Java 21, Spring Boot (v4.1.1), Spring Security, Spring Data JPA, Hibernate Spatial 7.
  * **Database**: PostgreSQL 16 + PostGIS 3.4 Extension.
  * **Cache & Storage**: Redis 7 Alpine, MinIO Object Storage (tương thích AWS S3).
  * **DevOps**: Docker, Docker Compose (Mô hình Hybrid Dev), Multi-stage Dockerfile.

---

## 2. Quy Chuẩn Làm Việc & Quyết Định Kỹ Thuật (Working Conventions)
1. **Quy chuẩn Git**: Mỗi chức năng lớn (Phase) phát triển trên một branch riêng (`feature/<feature-name>`); mỗi task kỹ thuật được kiểm thử độc lập (TDD) và commit riêng biệt (`git commit` per task).
2. **Bảo Mật Nghiêm Ngặt Kỷ Niệm Riêng Tư (Strict Ephemeral Pre-signed URLs)**:
   * Ảnh/video của kỷ niệm `PRIVATE` được lưu trong Private Storage.
   * Backend sinh Pre-signed GET URL có thời hạn ngắn (15–30 phút) bằng thuật toán HMAC-SHA256 cục bộ (<0.1ms, zero network I/O tới MinIO).
3. **Master Data 34 Tỉnh/Thành Sau Sáp Nhập & Không Gian Địa Lý (PostGIS Spatial Indexing)**:
   * Nạp sẵn danh mục 34 tỉnh/thành Việt Nam sau sáp nhập hành chính 2025 kèm toạ độ trung tâm. Tự động liên kết địa danh phục vụ Bảng xếp hạng và thống kê chuẩn xác 100%.
4. **Pipeline Xử Lý Media Tại Client**:
   * Trình duyệt tự đọc EXIF GPS từ ảnh để gợi ý điểm ghim tức thì.
   * Client tự nén ảnh thu nhỏ (thumbnail WebP) qua Canvas trước khi tải lên, server không cần gánh worker FFmpeg nặng.
5. **Phân Cụm Bản Đồ Nhẹ Tải (Client Clustering with Supercluster)**:
   * Backend chỉ truy vấn bounding box qua PostGIS GIST index; Frontend chịu trách nhiệm gom cụm marker ở 60 FPS.
6. **Quy Trình Phát Triển Tối Ưu (Hybrid Dev)**:
   * *Local Dev*: `docker-compose.dev.yml` chạy ngầm PostgreSQL (PostGIS), Redis, MinIO. Backend Spring Boot và Frontend Vite chạy trực tiếp trên máy host.

---

## 3. Trạng Thái Hiện Tại (Current Status)
* **Giai đoạn đã hoàn tất**: **Phase 1 – Phase 4 + Đồng Bộ 34 Tỉnh & Sửa Lỗi MapLibre**
  * **Phase 1 — Foundation & Core Architecture**: Hạ tầng Hybrid Dev (Postgres/PostGIS, Redis, MinIO), entity lõi, `MinioStorageService`, API client.
  * **Phase 2 — Authentication & JWT Security**: JWT Token Provider, Spring Security Filter Chain, `/api/v1/auth/{register,login,me}`, `AuthContext` & `AuthModal` trên Frontend.
  * **Phase 3 — Spatial Queries, Memory API & MapLibre Clustering**: Truy vấn không gian PostGIS bounding-box, Memory CRUD & `/api/v1/memories/map`, bản đồ `MapLibreMap` gom cụm bằng `supercluster`, chống XSS popup & hủy request cũ.
  * **Phase 4 — Client Media Pipeline & Create Memory Flow**: Đọc EXIF GPS và nén ảnh WebP thumbnail tại client, `CreateMemoryModal` upload trực tiếp lên MinIO, tự động `flyTo` và đồng bộ marker lên bản đồ.
  * **Cập nhật gần nhất (2026-12-12)**:
    * *Đồng bộ 34 tỉnh/thành sau sáp nhập*: Chuyển đổi master data từ 63 sang 34 tỉnh/thành tại Backend (`ProvinceDataSeeder`) và đồng bộ tên tỉnh trên Frontend (`MapShowcase`, `DestinationLeaderboard` — `Tuyên Quang`, `TP. Huế`, `Đà Nẵng`, `An Giang`).
    * *Khắc phục MapLibre & `MapShowcase`*: Cấu hình `setWorkerUrl` cho Vite 8 (`maplibre-gl-worker.mjs?url`), fallback OSM raster khi style lỗi, theo dõi `hasBackendDataRef` để cập nhật `0 địa điểm` đúng khi viewport trống, và nối nút `+ Thêm ảnh tại đây` ở chế độ SVG tới `onLocationSelect`.

---

## 4. Kế Hoạch Đầu Việc Tiếp Theo (Next Steps)
* **Chức năng tiếp theo**: **Phase 5 — Album, Chia Sẻ & Bảng Xếp Hạng Thực Tế**
  * [ ] Kết nối `DestinationLeaderboard` với dữ liệu thống kê thực từ Backend theo 34 tỉnh/thành.
  * [ ] Triển khai tính năng tạo Album, chia sẻ kỷ niệm qua `shareToken` (`UNLISTED`/`PUBLIC`).
  * [ ] Kiểm thử tích hợp End-to-End (Backend + Frontend + MinIO + PostGIS).
