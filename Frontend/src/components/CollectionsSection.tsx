import React, { useEffect, useState } from "react";
import { albumService } from "../services/albumService";
import { memoryService } from "../services/memoryService";
import { useOptionalAuth } from "../context/AuthContext";
import { CANONICAL_34_PROVINCES, type CanonicalProvinceMeta } from "../data/vietnam34ProvincesGeoJson";
import type { AlbumSummary, Memory, Visibility } from "../types";

function computeVisitedProvinceStats(memories: Memory[]) {
  const byCodeMap = new Map(CANONICAL_34_PROVINCES.map((p) => [p.code, p]));
  const byIdMap = new Map(CANONICAL_34_PROVINCES.map((p) => [p.id, p]));
  const byNameMap = new Map(CANONICAL_34_PROVINCES.map((p) => [p.name.trim().toLowerCase(), p]));

  const totalByRegion: Record<"Bắc" | "Trung" | "Nam", number> = { Bắc: 0, Trung: 0, Nam: 0 };
  CANONICAL_34_PROVINCES.forEach((p) => {
    totalByRegion[p.region] += 1;
  });

  const visitedMap = new Map<string, CanonicalProvinceMeta>();
  memories.forEach((memory) => {
    const loc = memory.location;
    if (!loc) return;

    const provinceNameKey = (loc.provinceName || loc.province?.name || "").trim().toLowerCase();
    const match =
      (loc.province?.code && byCodeMap.get(loc.province.code)) ||
      (provinceNameKey ? byNameMap.get(provinceNameKey) : undefined) ||
      (loc.provinceId != null && byIdMap.get(loc.provinceId)) ||
      (loc.province?.id != null && byIdMap.get(loc.province.id));

    if (match && !visitedMap.has(match.code)) {
      visitedMap.set(match.code, match);
    }
  });

  const visitedByRegion: Record<"Bắc" | "Trung" | "Nam", number> = { Bắc: 0, Trung: 0, Nam: 0 };
  const visitedNames: string[] = [];
  visitedMap.forEach((province) => {
    visitedByRegion[province.region] += 1;
    visitedNames.push(province.name);
  });

  return {
    totalVisited: visitedMap.size,
    totalProvinces: CANONICAL_34_PROVINCES.length,
    byRegion: {
      Bắc: { visited: visitedByRegion["Bắc"], total: totalByRegion["Bắc"] },
      Trung: { visited: visitedByRegion["Trung"], total: totalByRegion["Trung"] },
      Nam: { visited: visitedByRegion["Nam"], total: totalByRegion["Nam"] },
    },
    visitedNames,
  };
}

export interface CollectionsSectionProps {
  refreshTrigger?: number;
  onOpenMemoryDetail: (memoryId: string) => void;
  onOpenCreateMemory: () => void;
  onOpenAlbumDetail: (albumId: string) => void;
  onOpenCreateAlbum: () => void;
}

const VISIBILITY_BADGE: Record<Visibility, { label: string; className: string }> = {
  PUBLIC: { label: "Công khai", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  UNLISTED: { label: "Chỉ có link", className: "bg-amber-50 text-amber-700 border-amber-200" },
  PRIVATE: { label: "Riêng tư", className: "bg-neutral-100 text-neutral-600 border-neutral-200" },
};

const FALLBACK_COVER =
  "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80";

export const CollectionsSection: React.FC<CollectionsSectionProps> = ({
  refreshTrigger = 0,
  onOpenMemoryDetail,
  onOpenCreateMemory,
  onOpenAlbumDetail,
  onOpenCreateAlbum,
}) => {
  const auth = useOptionalAuth();
  const isAuthenticated = Boolean(auth?.isAuthenticated);

  const [activeTab, setActiveTab] = useState<"albums" | "memories">("albums");
  const [visibilityFilter, setVisibilityFilter] = useState<"ALL" | Visibility>("ALL");
  const [publicAlbums, setPublicAlbums] = useState<AlbumSummary[]>([]);
  const [myAlbums, setMyAlbums] = useState<AlbumSummary[]>([]);
  const [myMemories, setMyMemories] = useState<Memory[]>([]);

  useEffect(() => {
    let ignore = false;

    albumService
      .getPublicAlbums()
      .then((albums) => {
        if (!ignore && Array.isArray(albums)) {
          setPublicAlbums(albums);
        }
      })
      .catch(() => {
        // Backend offline fallback
      });

    if (isAuthenticated) {
      albumService
        .getMyAlbums()
        .then((albums) => {
          if (!ignore && Array.isArray(albums)) {
            setMyAlbums(albums);
          }
        })
        .catch(() => {});

      memoryService
        .getMyMemories()
        .then((memories) => {
          if (!ignore && Array.isArray(memories)) {
            setMyMemories(memories);
          }
        })
        .catch(() => {});
    }

    return () => {
      ignore = true;
    };
  }, [isAuthenticated, refreshTrigger]);

  const effectiveMyAlbums = isAuthenticated ? myAlbums : [];
  const effectiveMyMemories = isAuthenticated ? myMemories : [];
  const passportStats = computeVisitedProvinceStats(effectiveMyMemories);

  const mergedAlbums = [
    ...effectiveMyAlbums,
    ...publicAlbums.filter((pub) => !effectiveMyAlbums.some((mine) => mine.id === pub.id)),
  ];

  const filteredMemories =
    visibilityFilter === "ALL"
      ? effectiveMyMemories
      : effectiveMyMemories.filter((m) => m.visibility === visibilityFilter);

  const handleCreateAlbumClick = () => {
    if (!isAuthenticated) {
      auth?.openAuthModal("login");
      return;
    }
    onOpenCreateAlbum();
  };

  return (
    <section id="memories" className="px-5 py-16 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#ff4d1a]">
            Bộ sưu tập & Album hành trình
          </span>
          <h2 className="mt-1 text-3xl sm:text-4xl font-black tracking-tight text-neutral-900">
            Hồi ức và câu chuyện của bạn
          </h2>
          <p className="mt-2 text-sm text-neutral-500 max-w-xl">
            Gom các kỷ niệm theo từng chuyến đi thành Album, quản lý quyền riêng tư hoặc tạo liên kết chia sẻ an toàn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCreateAlbumClick}
            className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-neutral-800 transition active:scale-[0.98]"
          >
            <span>+ Tạo Album</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreateMemory}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#ff4d1a] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#e03d0d] transition active:scale-[0.98]"
          >
            <span>+ Ghim kỷ niệm</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex p-1 bg-neutral-100 rounded-full border border-neutral-200">
          <button
            type="button"
            onClick={() => setActiveTab("albums")}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
              activeTab === "albums"
                ? "bg-white text-neutral-900 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Album hành trình ({mergedAlbums.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("memories")}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition ${
              activeTab === "memories"
                ? "bg-white text-neutral-900 shadow-xs"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Kỷ niệm của tôi ({effectiveMyMemories.length})
          </button>
        </div>

        {activeTab === "memories" && isAuthenticated && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: "ALL", label: "Tất cả" },
                { key: "PUBLIC", label: "Công khai" },
                { key: "UNLISTED", label: "Chỉ có link" },
                { key: "PRIVATE", label: "Riêng tư" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setVisibilityFilter(opt.key)}
                className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                  visibilityFilter === opt.key
                    ? "bg-neutral-900 text-white border-neutral-900"
                    : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === "albums" ? (
        mergedAlbums.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {mergedAlbums.map((album) => {
              const badge = VISIBILITY_BADGE[album.visibility];
              return (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => onOpenAlbumDetail(album.id)}
                  className="group text-left rounded-3xl bg-white border border-black/10 overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full bg-neutral-100 overflow-hidden">
                    <img
                      src={album.coverImageUrl || FALLBACK_COVER}
                      alt={album.title}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <span
                      className={`absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <span className="absolute bottom-3 right-3 rounded-full bg-black/70 text-white px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm">
                      {album.memoryCount} kỷ niệm
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-black text-neutral-900 group-hover:text-[#ff4d1a] transition line-clamp-1">
                        {album.title}
                      </h3>
                      {album.description && (
                        <p className="mt-1.5 text-xs text-neutral-500 line-clamp-2 leading-relaxed">
                          {album.description}
                        </p>
                      )}
                    </div>
                    <p className="mt-4 text-[11px] text-neutral-400 font-medium">
                      Tác giả: {album.ownerName || "Thành viên"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-neutral-300 bg-white/80 p-10 text-center">
            <p className="text-base font-bold text-neutral-800">Chưa có Album nào được tạo</p>
            <p className="mt-1 text-xs text-neutral-500">
              Hãy tạo Album đầu tiên để xâu chuỗi các kỷ niệm du lịch của bạn theo từng hành trình.
            </p>
            <button
              type="button"
              onClick={handleCreateAlbumClick}
              className="mt-4 rounded-full bg-neutral-900 px-5 py-2 text-xs font-bold text-white hover:bg-neutral-800 transition"
            >
              + Tạo Album ngay
            </button>
          </div>
        )
      ) : !isAuthenticated ? (
        <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center">
          <p className="text-base font-bold text-neutral-800">Đăng nhập để xem kỷ niệm cá nhân</p>
          <p className="mt-1 text-xs text-neutral-500">
            Quản lý ảnh riêng tư, chỉnh sửa nội dung và tạo link chia sẻ bảo mật.
          </p>
          <button
            type="button"
            onClick={() => auth?.openAuthModal("login")}
            className="mt-4 rounded-full bg-[#ff4d1a] px-5 py-2 text-xs font-bold text-white hover:bg-[#e03d0d] transition"
          >
            Đăng nhập ngay
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Personal Travel Passport Banner */}
          <div className="rounded-3xl bg-white border border-black/10 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-black text-neutral-900">
                  🛂 Hộ chiếu Du lịch Việt Nam
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Tổng hợp từ toàn bộ kỷ niệm cá nhân của bạn (kể cả riêng tư) trên 34 tỉnh/thành.
                </p>
              </div>
              <span className="inline-flex items-center rounded-full bg-[#ff4d1a]/10 px-3.5 py-1 text-xs sm:text-sm font-black text-[#ff4d1a] tabular-nums">
                {passportStats.totalVisited} / {passportStats.totalProvinces} Tỉnh/Thành
              </span>
            </div>

            <div className="mt-4 h-2.5 w-full rounded-full bg-neutral-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#ff4d1a] to-amber-500 transition-all duration-500"
                style={{
                  width: `${
                    passportStats.totalProvinces > 0
                      ? Math.min(
                          100,
                          Math.round((passportStats.totalVisited / passportStats.totalProvinces) * 100)
                        )
                      : 0
                  }%`,
                }}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-700">
                <span className="rounded-full bg-neutral-100 px-3 py-1">
                  Miền Bắc: {passportStats.byRegion["Bắc"].visited}/{passportStats.byRegion["Bắc"].total}
                </span>
                <span className="rounded-full bg-neutral-100 px-3 py-1">
                  Miền Trung: {passportStats.byRegion["Trung"].visited}/{passportStats.byRegion["Trung"].total}
                </span>
                <span className="rounded-full bg-neutral-100 px-3 py-1">
                  Miền Nam: {passportStats.byRegion["Nam"].visited}/{passportStats.byRegion["Nam"].total}
                </span>
              </div>

              {passportStats.visitedNames.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {passportStats.visitedNames.slice(0, 6).map((provinceName) => (
                    <span
                      key={provinceName}
                      className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700"
                    >
                      {provinceName}
                    </span>
                  ))}
                  {passportStats.visitedNames.length > 6 && (
                    <span className="text-[11px] text-neutral-400 font-medium">
                      +{passportStats.visitedNames.length - 6} tỉnh khác
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          {filteredMemories.length > 0 ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredMemories.map((memory) => {
                const badge = VISIBILITY_BADGE[memory.visibility];
                const thumb =
                  memory.mediaList?.[0]?.thumbnailDownloadUrl ||
                  memory.mediaList?.[0]?.downloadUrl ||
                  FALLBACK_COVER;
                const provinceLabel =
                  memory.location?.provinceName || memory.location?.province?.name || memory.location?.name;

                return (
                  <button
                    key={memory.id}
                    type="button"
                    onClick={() => onOpenMemoryDetail(memory.id)}
                    className="group text-left rounded-3xl bg-white border border-black/10 overflow-hidden shadow-sm hover:shadow-lg transition-all flex flex-col"
                  >
                    <div className="relative aspect-[16/10] w-full bg-neutral-100 overflow-hidden">
                      <img
                        src={thumb}
                        alt={memory.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <span
                        className={`absolute top-3 left-3 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <div className="p-5">
                      <h3 className="text-base font-black text-neutral-900 group-hover:text-[#ff4d1a] transition line-clamp-1">
                        {memory.title}
                      </h3>
                      <p className="mt-1 text-xs text-neutral-500 truncate">
                        📍 {memory.location?.name} · {provinceLabel}
                      </p>
                      <p className="mt-2 text-[11px] text-neutral-400">Ngày thăm: {memory.visitedAt}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-neutral-300 bg-white/80 p-10 text-center">
              <p className="text-base font-bold text-neutral-800">Không có kỷ niệm nào phù hợp bộ lọc</p>
              <p className="mt-1 text-xs text-neutral-500">
                Thử chọn bộ lọc khác hoặc ghim thêm khoảnh khắc mới trên bản đồ Việt Nam.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
