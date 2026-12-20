# Design Specification — Hợp Nhất Lớp Phủ Màu Vote 34 Tỉnh/Thành Lên MapLibre & Tách Biệt Không Gian Cá Nhân

- **Date**: 2026-12-20
- **Feature Branch**: `feature/maplibre-34-provinces-layer` (tạo từ `feature/phase5-album-share-leaderboard`)
- **Status**: Ready for Final Approval

---

## 1. Intent & The Why

Loại bỏ hoàn toàn tab **🎨 Bản đồ Nghệ thuật SVG** cũ trong [`MapShowcase.tsx`](file:///d:/DuLich/memory-travelling/Frontend/src/components/MapShowcase.tsx) và hợp nhất thành **một bản đồ MapLibre GL JS duy nhất** với trách nhiệm phân tách rạch ròi:
1. **Bản đồ chung (`MapShowcase` — Public & Community)**:
   - Chế độ **📍 Điểm kỷ niệm**: Hiển thị các marker công khai + gom cụm Supercluster, chọn toạ độ ghim mới (`isPinMode`).
   - Chế độ **🗺️ Phủ màu 34 Tỉnh (Vote)**: Vẽ ranh giới chuẩn 34 tỉnh/thành sau sáp nhập 2025 (kèm Hoàng Sa, Trường Sa) trực tiếp trên MapLibre và **tô màu theo số lượt bình chọn (`votesCount`)** từ cộng đồng (`GET /api/v1/provinces/leaderboard?limit=34`).
   - **Thẻ thông tin phía dưới bản đồ**: Khi người dùng chọn một điểm ghim hoặc một tỉnh trên bản đồ, thông tin chi tiết (ảnh cover, tên địa điểm/tỉnh, vùng miền, số lượt vote, số kỷ niệm công khai, nút `Vote` trực tiếp, `+ Ghim kỷ niệm tại đây`, `Xem chi tiết & Chia sẻ`) hiển thị ngay **phía dưới bản đồ**.
2. **Không gian cá nhân (`CollectionsSection` — `#memories`)**:
   - Toàn bộ dữ liệu kỷ niệm cá nhân (`PRIVATE`, `UNLISTED`, `PUBLIC`) và **thống kê hành trình 34 tỉnh đã đi qua (`Đã khám phá X / 34 Tỉnh/Thành`, Bắc `/15` · Trung `/11` · Nam `/8`)** được đặt gọn trong tab **"Kỷ niệm của tôi"** tại [`CollectionsSection.tsx`](file:///d:/DuLich/memory-travelling/Frontend/src/components/CollectionsSection.tsx), không trộn lẫn vào bản đồ công cộng.

---

## 2. Goals, Non-Goals & Anti-Goals

### 2.1 Goals
1. **Gỡ bỏ hoàn toàn tab SVG cũ**: Xoá tab chuyển `MapLibre / SVG`, xoá `VIETNAM_MARKERS` và `SVG_MARKER_COORDS` hardcode khỏi `MapShowcase.tsx`.
2. **Tối ưu không gian bản đồ & Card thông tin phía dưới**:
   - Đưa khung bản đồ MapLibre mở rộng toàn chiều ngang (100% width trong container `MapShowcase`) để việc xem cụm điểm và 34 tỉnh rộng rãi, sắc nét.
   - Đặt thẻ thông tin địa điểm / tỉnh đang chọn ở **phía dưới bản đồ** (bố cục 2 cột ngang trên desktop: ảnh bên trái, thông tin & nút hành động bên phải).
3. **Lớp phủ màu 34 Tỉnh/Thành theo số lượt Vote trên MapLibre**:
   - Dữ liệu ranh giới 34 tỉnh chuẩn sau sáp nhập 2025 rút gọn thành file GeoJSON tĩnh nhẹ (`Frontend/src/data/vietnam34ProvincesGeoJson.ts`), nạp qua `style.load` để không mất layer khi `OSM_FALLBACK_STYLE` kích hoạt.
   - Hiển thị rõ nhãn & biểu tượng quần đảo **Hoàng Sa (Đà Nẵng)** và **Trường Sa (Khánh Hòa)** ở cả hai chế độ bản đồ; khi bấm vào trong chế độ `Phủ màu 34 Tỉnh`, tự động chọn đúng `DA_NANG` / `KHANH_HOA`.
   - Tô màu đa giác 34 tỉnh dựa trên `votesCount` thực tế (`0 vote`, `1–2 vote`, `3–5 vote`, `6+ vote`), có tooltip khi hover và highlight đường viền tỉnh đang chọn.
   - Hỗ trợ bấm **Vote** ngay trên thẻ thông tin tỉnh phía dưới bản đồ **hoặc** ở `DestinationLeaderboard`, tự động đồng bộ qua `App.tsx` (`refreshTrigger`) để màu sắc trên bản đồ và số liệu Leaderboard luôn khớp 100% theo thời gian thực.
   - Khi bấm vào một tỉnh ở `DestinationLeaderboard`, bản đồ tự động chuyển sang chế độ `Phủ màu 34 Tỉnh`, highlight tỉnh đó, hiện thẻ chi tiết phía dưới bản đồ và bay camera tới tỉnh tương ứng.
4. **Bảo toàn fallback offline hợp lý**:
   - Giữ `SAMPLE_MAP_MARKERS` làm dữ liệu fallback khi Backend offline cho chế độ `Điểm kỷ niệm` (Builder's Call để giữ trải nghiệm demo landing page và tương thích test hiện có).
   - Ở chế độ `Phủ màu 34 Tỉnh`, khi Backend offline hiển thị đầy đủ bản đồ 34 tỉnh với `0 vote` và `0 kỷ niệm công khai` (không dùng số liệu giả).
5. **Thống kê hành trình cá nhân X/34 trong khu vực cá nhân (`#memories`)**:
   - Hiển thị thanh tiến độ `Đã khám phá X / 34 Tỉnh/Thành` (chia theo Miền Bắc `/15`, Miền Trung `/11`, Miền Nam `/8`) ngay trong tab **"Kỷ niệm của tôi"** của `CollectionsSection.tsx`.

### 2.2 Non-Goals
1. Không trộn kỷ niệm `PRIVATE` hay lớp `"Hành trình của tôi"` lên bản đồ `MapShowcase` (trừ marker của chính user khi backend `/memories/map` trả về theo token đã có).
2. Không tải file GeoJSON thô 33 MB tại runtime; sử dụng dữ liệu đã đơn giản hoá (Douglas-Peucker) nhúng tĩnh.
3. Không sửa đổi Backend API (dùng lại toàn bộ API Phase 5 đã test).

### 2.3 Anti-Goals
1. Không giữ lại bất kỳ đoạn code bản đồ SVG chữ S hoặc số liệu giả `312`, `428`, `4.9 / 5` nào.
2. Không để lớp đa giác 34 tỉnh chặn thao tác `isPinMode` chọn toạ độ tự do trên bản đồ.

---

## 3. Architecture & Component Changes

### 3.1 GeoJSON Data Pipeline (Build/Prep Script)
- Script Node/Python tạo `Frontend/src/data/vietnam34ProvincesGeoJson.ts` từ nguồn 34 tỉnh chuẩn sau sáp nhập (`lamngockhuong/vietnam-3d-map`), gán `properties: { code, name, region }` khớp 100% với `ProvinceDataSeeder.java` (`HA_NOI`, `HUE`, `DA_NANG`, `TUYEN_QUANG`, `AN_GIANG`, ...), làm tròn toạ độ 4 chữ số thập phân và đơn giản hoá Douglas-Peucker (~150–250 KB raw, ~50 KB gzip).

### 3.2 Component Architecture
1. **`Frontend/src/components/map/MapLibreMap.tsx`**:
   - Thêm props:
     - `viewLayer?: "markers" | "provinces"` (mặc định `"markers"`)
     - `provinceVoteCounts?: Record<string, { votesCount: number; publicMemoriesCount: number; name: string }>`
     - `selectedProvinceCode?: string | null`
     - `onProvinceSelect?: (provinceCode: string) => void`
   - Đăng ký source `"vietnam-provinces"` và layers `"vietnam-provinces-fill"`, `"vietnam-provinces-outline"`, `"vietnam-provinces-selected"` mỗi khi `load` và `style.load` kích hoạt.
   - Bảng màu heatmap theo `votesCount`: `0` (`#e2e8f0` / độ mờ nhẹ), `1–2` (`#fed7aa`), `3–5` (`#fb923c`), `6+` (`#ff4d1a`).
   - Khi `isPinMode === true`: cursor `crosshair`, click bản đồ gọi `onLocationSelect` (bỏ qua chọn tỉnh).
   - Khi `viewLayer === "provinces"` và `!isPinMode`: hover hiện tooltip `"Tên tỉnh · X lượt vote"`, click gọi `onProvinceSelect(code)`.
2. **`Frontend/src/components/MapShowcase.tsx`**:
   - Xoá toàn bộ nhánh SVG, `VIETNAM_MARKERS`, `SVG_MARKER_COORDS`.
   - Mở rộng bản đồ lên full-width (`w-full`) và đưa **Card thông tin địa điểm / tỉnh đang chọn** xuống **phía dưới bản đồ**.
   - Công tắc lớp ngay trên toolbar bản đồ: `📍 Điểm kỷ niệm` và `🗺️ Phủ màu 34 Tỉnh (Vote)`.
   - Khi chọn tỉnh ở chế độ 34 Tỉnh: card phía dưới hiển thị tên tỉnh, vùng miền, ảnh cover (từ kỷ niệm công khai mới nhất hoặc ảnh mặc định theo vùng), `votesCount`, `publicMemoriesCount`, nút **Vote / Đã vote ✓** (gọi `provinceService.toggleVote`, nếu chưa đăng nhập mở `AuthModal`), nút **"+ Ghim kỷ niệm tại tỉnh này"** (truyền `{ latitude, longitude, provinceId }`), và nút **"📍 Xem điểm ghim tại đây"** (chuyển sang `markers` và `flyTo` tâm tỉnh).
3. **`Frontend/src/components/CollectionsSection.tsx`**:
   - Trong tab **"Kỷ niệm của tôi"** (khi đã đăng nhập), bổ sung thanh tiến độ cá nhân **Travel Passport**: đếm số tỉnh duy nhất từ `myMemories` (`X / 34 Tỉnh/Thành`) kèm 3 huy hiệu miền (`Bắc`, `Trung`, `Nam`).
4. **`Frontend/src/App.tsx`, `DestinationLeaderboard.tsx`, `CreateMemoryModal.tsx`**:
   - `DestinationLeaderboard`: nhận thêm `onVoteChanged?: () => void` để khi Vote dưới Leaderboard, `App.tsx` tăng `refreshTrigger` làm bản đồ phía trên đồng bộ số vote tức thì (và ngược lại khi Vote từ thẻ bản đồ).
   - `CreateMemoryModal`: hỗ trợ `initialCoords` kèm `provinceId?: number` để tự chọn sẵn đúng tỉnh khi mở từ thẻ tỉnh.

---

## 4. Builder's Calls (Các quyết định mặc định đã chốt để bạn kiểm tra)
1. **Giữ `SAMPLE_MAP_MARKERS` & `INITIAL_DESTINATIONS` làm offline fallback demo**: Khi Backend offline, `Điểm kỷ niệm` vẫn giữ `SAMPLE_MAP_MARKERS` và `DestinationLeaderboard` giữ `INITIAL_DESTINATIONS` (bảo toàn trải nghiệm landing page khi không chạy server và giữ tương thích các unit test hiện tại), trong khi lớp `Phủ màu 34 Tỉnh` luôn hiển thị số liệu thật `0 vote` khi offline.
2. **Hiển thị Hoàng Sa & Trường Sa bằng nhãn/marker chuyên biệt trên MapLibre**: Vì đa giác đảo san hô nhỏ bị thu gọn khi đơn giản hoá GeoJSON ở zoom toàn quốc và base tile quốc tế thường thiếu nhãn tiếng Việt, MapLibre sẽ render nhãn cố định **Quần đảo Hoàng Sa (Đà Nẵng)** và **Quần đảo Trường Sa (Khánh Hòa)** ở cả hai chế độ; bấm vào sẽ chọn `DA_NANG` / `KHANH_HOA` ở chế độ 34 Tỉnh.
3. **Bấm tỉnh từ `DestinationLeaderboard` tự động mở lớp 34 Tỉnh**: Truyền thêm `code` trong `onProvinceSelect` để khi bấm vào một tỉnh dưới Leaderboard, `MapShowcase` tự chuyển sang lớp `Phủ màu 34 Tỉnh`, highlight tỉnh đó, mở thẻ chi tiết phía dưới bản đồ và `flyTo` tới vị trí tỉnh.
4. **Đặt thanh tiến độ Travel Passport `X / 34 Tỉnh` vào tab `"Kỷ niệm của tôi"`**: Giữ đúng ranh giới bạn yêu cầu (kỷ niệm cá nhân ở phần cá nhân `#memories`, bản đồ chung hiển thị theo vote cộng đồng).
5. **Ngưỡng màu Vote trên MapLibre (`0`, `1–2`, `3–5`, `6+` votes)**: Phù hợp quy mô ứng dụng khi mới khởi chạy và dễ điều chỉnh ngưỡng sau này.
