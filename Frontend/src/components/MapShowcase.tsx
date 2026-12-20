import React, { useState, useEffect, useCallback, useRef } from "react";
import type {
  MemoryMapMarkerResponse,
  BoundingBoxQuery,
  Memory,
  ProvinceLeaderboardItem,
} from "../types";
import { MapLibreMap, type MapViewLayer } from "./map/MapLibreMap";
import { memoryService } from "../services/memoryService";
import { provinceService } from "../services/provinceService";
import { useOptionalAuth } from "../context/AuthContext";
import { CANONICAL_34_PROVINCES } from "../data/vietnam34ProvincesGeoJson";

const REGION_COVER_FALLBACK: Record<string, string> = {
  Bắc: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
  Trung: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=600&q=80",
  Nam: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80",
};

const FALLBACK_34_PROVINCES: ProvinceLeaderboardItem[] = CANONICAL_34_PROVINCES.map((p, idx) => ({
  rank: idx + 1,
  provinceId: p.id,
  code: p.code,
  name: p.name,
  region: p.region,
  latitude: p.latitude,
  longitude: p.longitude,
  publicMemoriesCount: 0,
  votesCount: 0,
  score: 0,
  recentMemoriesDelta: 0,
  votedByCurrentUser: false,
}));

function mergeCanonical34Provinces(liveList: ProvinceLeaderboardItem[]): ProvinceLeaderboardItem[] {
  const byCode = new Map(liveList.map((item) => [item.code, item]));
  const remaining = FALLBACK_34_PROVINCES.filter((p) => !byCode.has(p.code)).map((p, offset) => ({
    ...p,
    rank: liveList.length + offset + 1,
  }));
  return [...liveList, ...remaining];
}

// Rich sample memories for MapLibre vector map clustering
const SAMPLE_MAP_MARKERS: MemoryMapMarkerResponse[] = [
  {
    memoryId: "hg-1",
    title: "Đèo Mã Pí Lèng hùng vĩ",
    provinceName: "Tuyên Quang",
    latitude: 22.8233,
    longitude: 104.9839,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-10-15",
    visibility: "PUBLIC",
  },
  {
    memoryId: "hg-2",
    title: "Cột cờ Lũng Cú cực Bắc",
    provinceName: "Tuyên Quang",
    latitude: 23.3619,
    longitude: 105.3184,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-10-16",
    visibility: "PUBLIC",
  },
  {
    memoryId: "tx-1",
    title: "Sống lưng khủng long Tà Xùa",
    provinceName: "Sơn La",
    latitude: 21.2858,
    longitude: 104.4608,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-11-02",
    visibility: "PUBLIC",
  },
  {
    memoryId: "sp-1",
    title: "Thung lũng Mường Hoa Sapa",
    provinceName: "Lào Cai",
    latitude: 22.3364,
    longitude: 103.8438,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-09-30",
    visibility: "PUBLIC",
  },
  {
    memoryId: "hn-1",
    title: "Hồ Gươm sương sớm mùa thu",
    provinceName: "Hà Nội",
    latitude: 21.0285,
    longitude: 105.8542,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-10-20",
    visibility: "PUBLIC",
  },
  {
    memoryId: "hn-2",
    title: "Hoàng thành Thăng Long",
    provinceName: "Hà Nội",
    latitude: 21.0338,
    longitude: 105.8402,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-10-22",
    visibility: "PUBLIC",
  },
  {
    memoryId: "nb-1",
    title: "Quần thể danh thắng Tràng An",
    provinceName: "Ninh Bình",
    latitude: 20.2506,
    longitude: 105.9048,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-09-18",
    visibility: "PUBLIC",
  },
  {
    memoryId: "hue-1",
    title: "Đại Nội Huế & Cố đô di sản",
    provinceName: "TP. Huế",
    latitude: 16.4637,
    longitude: 107.5909,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-08-20",
    visibility: "PUBLIC",
  },
  {
    memoryId: "dn-1",
    title: "Bình minh biển Mỹ Khê & Cầu Rồng",
    provinceName: "Đà Nẵng",
    latitude: 16.0544,
    longitude: 108.2022,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-08-12",
    visibility: "PUBLIC",
  },
  {
    memoryId: "ha-1",
    title: "Phố cổ đèn lồng Hội An",
    provinceName: "Đà Nẵng",
    latitude: 15.8801,
    longitude: 108.3380,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-08-14",
    visibility: "PUBLIC",
  },
  {
    memoryId: "nt-1",
    title: "Lặn ngắm san hô Hòn Mun",
    provinceName: "Khánh Hòa",
    latitude: 12.2388,
    longitude: 109.1967,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-07-10",
    visibility: "PUBLIC",
  },
  {
    memoryId: "dl-1",
    title: "Đồi thông ngắm sương mờ Đà Lạt",
    provinceName: "Lâm Đồng",
    latitude: 11.9404,
    longitude: 108.4583,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-11-10",
    visibility: "PUBLIC",
  },
  {
    memoryId: "dl-2",
    title: "Hồ Tuyền Lâm chiều tĩnh lặng",
    provinceName: "Lâm Đồng",
    latitude: 11.8887,
    longitude: 108.4286,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-11-11",
    visibility: "PUBLIC",
  },
  {
    memoryId: "sg-1",
    title: "Nhà thờ Đức Bà Sài Gòn",
    provinceName: "TP. Hồ Chí Minh",
    latitude: 10.7798,
    longitude: 106.6990,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-11-15",
    visibility: "PUBLIC",
  },
  {
    memoryId: "pq-1",
    title: "Hoàng hôn ngũ sắc Bãi Sao",
    provinceName: "An Giang",
    latitude: 10.2899,
    longitude: 103.9840,
    coverThumbnailUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80",
    visitedAt: "2026-07-25",
    visibility: "PUBLIC",
  },
];

export interface MapShowcaseProps {
  onLocationSelect?: (coords: {
    latitude: number;
    longitude: number;
    provinceId?: number;
  }) => void;
  newlyCreatedMemory?: Memory | null;
  updatedMemory?: Memory | null;
  deletedMemoryId?: string | null;
  externalFlyTo?: { latitude: number; longitude: number; zoom?: number } | null;
  externalSelectProvince?: {
    code: string;
    latitude: number;
    longitude: number;
    timestamp?: number;
  } | null;
  refreshTrigger?: number;
  onVoteChanged?: () => void;
  onOpenMemoryDetail?: (memoryId: string) => void;
}

export const MapShowcase: React.FC<MapShowcaseProps> = ({
  onLocationSelect,
  newlyCreatedMemory,
  updatedMemory,
  deletedMemoryId,
  externalFlyTo,
  externalSelectProvince,
  refreshTrigger = 0,
  onVoteChanged,
  onOpenMemoryDetail,
}) => {
  const auth = useOptionalAuth();

  // Unified MapLibre layer selection: Point markers vs 34-province Vote choropleth
  const [viewLayer, setViewLayer] = useState<MapViewLayer>("markers");
  const [provincesData, setProvincesData] = useState<ProvinceLeaderboardItem[]>(FALLBACK_34_PROVINCES);
  const [selectedProvinceCode, setSelectedProvinceCode] = useState<string | null>(null);
  const [votingProvinceId, setVotingProvinceId] = useState<number | null>(null);

  // MapLibre Markers & Pin selection state
  const [mapMarkers, setMapMarkers] = useState<MemoryMapMarkerResponse[]>(SAMPLE_MAP_MARKERS);
  const [selectedCoords, setSelectedCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isPinMode, setIsPinMode] = useState<boolean>(false);
  const [activeVectorMarker, setActiveVectorMarker] = useState<MemoryMapMarkerResponse>(SAMPLE_MAP_MARKERS[2]);
  const [flyToCoords, setFlyToCoords] = useState<{ latitude: number; longitude: number; zoom?: number } | null>(null);
  const lastRequestIdRef = useRef<number>(0);
  const hasBackendDataRef = useRef<boolean>(false);

  // Fetch 34-province leaderboard vote counts on mount / refresh / auth change
  useEffect(() => {
    let ignore = false;
    provinceService
      .getLeaderboard(34)
      .then((data) => {
        if (!ignore && Array.isArray(data) && data.length > 0) {
          setProvincesData(mergeCanonical34Provinces(data));
        }
      })
      .catch(() => {
        // Keep 0-vote 34-province fallback cleanly when offline
      });
    return () => {
      ignore = true;
    };
  }, [refreshTrigger, auth?.user?.id]);

  // Sync newly created memory to map markers and trigger camera flyTo
  useEffect(() => {
    if (newlyCreatedMemory && newlyCreatedMemory.location) {
      const newMarker: MemoryMapMarkerResponse = {
        memoryId: newlyCreatedMemory.id,
        locationId: newlyCreatedMemory.location.id || `loc-${newlyCreatedMemory.id}`,
        title: newlyCreatedMemory.title,
        provinceName:
          newlyCreatedMemory.location.provinceName ||
          newlyCreatedMemory.location.province?.name ||
          newlyCreatedMemory.location.name ||
          "Việt Nam",
        latitude: newlyCreatedMemory.location.latitude,
        longitude: newlyCreatedMemory.location.longitude,
        coverThumbnailUrl:
          newlyCreatedMemory.mediaList?.[0]?.thumbnailDownloadUrl ||
          newlyCreatedMemory.mediaList?.[0]?.downloadUrl ||
          newlyCreatedMemory.mediaList?.[0]?.thumbnailKey ||
          "",
        coverStorageKey: newlyCreatedMemory.mediaList?.[0]?.thumbnailKey || newlyCreatedMemory.mediaList?.[0]?.storageKey || "",
        visitedAt: newlyCreatedMemory.visitedAt,
        visibility: newlyCreatedMemory.visibility,
      };

      queueMicrotask(() => {
        setViewLayer("markers");
        setMapMarkers((prev) => [newMarker, ...prev.filter((m) => m.memoryId !== newMarker.memoryId)]);
        setActiveVectorMarker(newMarker);
        setFlyToCoords({
          latitude: newlyCreatedMemory.location.latitude,
          longitude: newlyCreatedMemory.location.longitude,
          zoom: 12,
        });
      });
    }
  }, [newlyCreatedMemory]);

  // Sync external flyTo requests
  useEffect(() => {
    if (externalFlyTo) {
      queueMicrotask(() => {
        setViewLayer("markers");
        setFlyToCoords(externalFlyTo);
      });
    }
  }, [externalFlyTo]);

  // Sync external province selection from DestinationLeaderboard
  useEffect(() => {
    if (externalSelectProvince) {
      queueMicrotask(() => {
        setViewLayer("provinces");
        setSelectedProvinceCode(externalSelectProvince.code);
        setFlyToCoords({
          latitude: externalSelectProvince.latitude,
          longitude: externalSelectProvince.longitude,
          zoom: 7.5,
        });
      });
    }
  }, [externalSelectProvince]);

  // Sync updated memory onto existing marker card
  useEffect(() => {
    if (updatedMemory && updatedMemory.location) {
      queueMicrotask(() => {
        setMapMarkers((prev) =>
          prev.map((m) =>
            m.memoryId === updatedMemory.id
              ? {
                  ...m,
                  title: updatedMemory.title,
                  visitedAt: updatedMemory.visitedAt,
                  visibility: updatedMemory.visibility,
                  provinceName:
                    updatedMemory.location.provinceName ||
                    updatedMemory.location.province?.name ||
                    m.provinceName,
                }
              : m
          )
        );
        setActiveVectorMarker((prev) =>
          prev.memoryId === updatedMemory.id
            ? {
                ...prev,
                title: updatedMemory.title,
                visitedAt: updatedMemory.visitedAt,
                visibility: updatedMemory.visibility,
              }
            : prev
        );
      });
    }
  }, [updatedMemory]);

  // Remove deleted memory from map markers
  useEffect(() => {
    if (deletedMemoryId) {
      queueMicrotask(() => {
        setMapMarkers((prev) => prev.filter((m) => m.memoryId !== deletedMemoryId));
      });
    }
  }, [deletedMemoryId]);

  // Load backend markers or fallback with request tracking to avoid race conditions
  const fetchMarkersInBounds = useCallback(async (bbox: BoundingBoxQuery) => {
    const requestId = ++lastRequestIdRef.current;
    try {
      const data = await memoryService.getMapMarkers(bbox);
      if (requestId !== lastRequestIdRef.current) return;
      if (data && data.length > 0) {
        hasBackendDataRef.current = true;
        setMapMarkers(data);
      } else if (hasBackendDataRef.current) {
        setMapMarkers([]);
      }
    } catch {
      // Backend unavailable; sample/current markers are retained
    }
  }, []);

  // Fetch on initial mount with Vietnam bounding box
  useEffect(() => {
    let ignore = false;
    const requestId = ++lastRequestIdRef.current;
    memoryService
      .getMapMarkers({
        minLng: 102.0,
        minLat: 8.0,
        maxLng: 110.0,
        maxLat: 24.0,
      })
      .then((data) => {
        if (ignore || requestId !== lastRequestIdRef.current) return;
        if (data && data.length > 0) {
          hasBackendDataRef.current = true;
          setMapMarkers(data);
        } else if (hasBackendDataRef.current) {
          setMapMarkers([]);
        }
      })
      .catch(() => {
        // Backend unavailable or empty; sample markers are retained
      });

    return () => {
      ignore = true;
    };
  }, []);

  const handleBoundsChange = (bounds: { minLng: number; minLat: number; maxLng: number; maxLat: number }) => {
    fetchMarkersInBounds(bounds);
  };

  const handleLocationSelect = (coords: { latitude: number; longitude: number }) => {
    setSelectedCoords(coords);
  };

  const handleMarkerClick = (marker: MemoryMapMarkerResponse) => {
    setActiveVectorMarker(marker);
  };

  const handleProvinceSelect = (code: string) => {
    setSelectedProvinceCode(code);
  };

  const handleProvinceVote = async (provinceId: number) => {
    if (!auth?.isAuthenticated) {
      auth?.openAuthModal("login");
      return;
    }

    setVotingProvinceId(provinceId);
    try {
      const res = await provinceService.toggleVote(provinceId);
      setProvincesData((prev) =>
        prev.map((item) =>
          item.provinceId === provinceId
            ? {
                ...item,
                votesCount: res.votesCount,
                votedByCurrentUser: res.votedByCurrentUser,
                score: item.publicMemoriesCount * 2 + res.votesCount,
              }
            : item
        )
      );
      onVoteChanged?.();
    } catch (err) {
      console.error("Failed to vote province on map:", err);
    } finally {
      setVotingProvinceId(null);
    }
  };

  const handleViewMarkersAtProvince = (province: ProvinceLeaderboardItem) => {
    setViewLayer("markers");
    setFlyToCoords({
      latitude: province.latitude,
      longitude: province.longitude,
      zoom: 9,
    });
    const matchedMarker = mapMarkers.find(
      (m) => m.provinceName?.toLowerCase() === province.name.toLowerCase()
    );
    if (matchedMarker) {
      setActiveVectorMarker(matchedMarker);
    }
  };

  const activeProvince =
    provincesData.find((p) => p.code === selectedProvinceCode) ??
    provincesData[0] ??
    FALLBACK_34_PROVINCES[0];

  const totalProvinceVotes = provincesData.reduce((sum, item) => sum + item.votesCount, 0);

  return (
    <section id="map" className="px-5 py-16 sm:py-24 max-w-6xl mx-auto">
      {/* Header & Layer Switcher */}
      <div data-reveal className="text-center max-w-2xl mx-auto mb-10">
        <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-neutral-900">
          Bản đồ tương tác 34 tỉnh/thành
        </h2>
        <p className="mt-3 text-base text-neutral-500">
          Khám phá điểm kỷ niệm thực tế và mức độ yêu thích cộng đồng qua 34 tỉnh/thành Việt Nam.
        </p>

        {/* Unified Map Layer Toggle */}
        <div className="mt-8 inline-flex p-1.5 bg-neutral-100 rounded-full border border-neutral-200 shadow-inner">
          <button
            type="button"
            onClick={() => setViewLayer("markers")}
            className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-bold transition-all duration-200 ${
              viewLayer === "markers"
                ? "bg-white text-neutral-900 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <span>📍 Điểm kỷ niệm</span>
          </button>
          <button
            type="button"
            onClick={() => setViewLayer("provinces")}
            className={`flex items-center gap-2 px-5 py-2 rounded-full text-xs font-bold transition-all duration-200 ${
              viewLayer === "provinces"
                ? "bg-white text-neutral-900 shadow-sm"
                : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            <span>🗺️ Phủ màu 34 Tỉnh (Vote)</span>
          </button>
        </div>
      </div>

      {/* Full-Width Interactive Map + Bottom Detail Card */}
      <div
        data-hero-media
        className="rounded-[2.5rem] bg-white border border-black/10 p-5 sm:p-8 shadow-xl overflow-hidden flex flex-col gap-6"
      >
        {/* Top Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setIsPinMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
                isPinMode
                  ? "bg-[#ff4d1a] text-white shadow-md shadow-orange-500/20"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200"
              }`}
            >
              <span>{isPinMode ? "✕ Hủy ghim" : "📍 Ghim toạ độ mới"}</span>
            </button>

            {selectedCoords && (
              <span className="text-[11px] font-semibold text-neutral-500 bg-neutral-100 px-3 py-1 rounded-full border border-neutral-200">
                Đã chọn: {selectedCoords.latitude.toFixed(4)}, {selectedCoords.longitude.toFixed(4)}
              </span>
            )}
          </div>

          <div className="text-[11px] text-neutral-500 font-medium">
            {viewLayer === "markers"
              ? `${mapMarkers.length} địa điểm hiển thị`
              : `${provincesData.length} tỉnh/thành · ${totalProvinceVotes} lượt vote`}
          </div>
        </div>

        {/* Full-Width MapLibre WebGL Viewport */}
        <div className="min-h-[480px] h-[520px] sm:h-[560px] rounded-3xl overflow-hidden border border-neutral-200 shadow-inner bg-neutral-50">
          <MapLibreMap
            markers={mapMarkers}
            onBoundsChange={handleBoundsChange}
            onLocationSelect={handleLocationSelect}
            selectedCoords={selectedCoords}
            isPinMode={isPinMode}
            onMarkerClick={handleMarkerClick}
            flyToCoords={flyToCoords}
            viewLayer={viewLayer}
            provinces={provincesData}
            selectedProvinceCode={activeProvince.code}
            onProvinceSelect={handleProvinceSelect}
            className="w-full h-full"
          />
        </div>

        {/* Bottom Horizontal Detail Card */}
        <div className="rounded-3xl bg-neutral-50/70 border border-neutral-200/80 p-5 sm:p-6">
          {viewLayer === "provinces" ? (
            <div className="grid md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-4 overflow-hidden rounded-2xl aspect-[16/10] bg-neutral-100 border border-neutral-200 shadow-sm">
                <img
                  src={
                    activeProvince.coverImageUrl ||
                    REGION_COVER_FALLBACK[activeProvince.region] ||
                    REGION_COVER_FALLBACK["Bắc"]
                  }
                  alt={activeProvince.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="md:col-span-8 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ff4d1a]/10 px-3 py-1 text-xs font-bold text-[#ff4d1a]">
                      🗺️ Tỉnh/Thành đang chọn
                    </span>
                    <span className="inline-flex items-center rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs font-bold text-neutral-700">
                      Hạng #{activeProvince.rank}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs font-semibold text-neutral-600">
                      Miền {activeProvince.region}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight">
                    {activeProvince.name}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-4 text-sm font-semibold text-neutral-600">
                    <span className="text-neutral-900 font-bold tabular-nums">
                      {activeProvince.votesCount} lượt vote
                    </span>
                    <span className="text-neutral-400">•</span>
                    <span>{activeProvince.publicMemoriesCount} kỷ niệm công khai</span>
                    {activeProvince.recentMemoriesDelta > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-[#ff4d1a] bg-[#ff4d1a]/10 px-2 py-0.5 rounded-full">
                        ▲ +{activeProvince.recentMemoriesDelta} tuần này
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-neutral-200/80">
                  <button
                    type="button"
                    disabled={votingProvinceId === activeProvince.provinceId}
                    onClick={() => void handleProvinceVote(activeProvince.provinceId)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-bold transition active:scale-[0.98] disabled:opacity-50 ${
                      activeProvince.votedByCurrentUser
                        ? "bg-[#ff4d1a] text-white shadow-sm"
                        : "bg-white border border-neutral-200 text-neutral-800 hover:bg-neutral-100"
                    }`}
                  >
                    <span>
                      {activeProvince.votedByCurrentUser ? "Đã vote ✓" : "Vote tỉnh này"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleViewMarkersAtProvince(activeProvince)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-xs font-bold text-neutral-800 transition hover:bg-neutral-100 active:scale-[0.98]"
                  >
                    <span>📍 Xem điểm ghim tại đây</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onLocationSelect?.({
                        latitude: activeProvince.latitude,
                        longitude: activeProvince.longitude,
                        provinceId: activeProvince.provinceId,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 active:scale-[0.98]"
                  >
                    <span>+ Ghim kỷ niệm tại tỉnh này</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-12 gap-6 items-center">
              <div className="md:col-span-4 overflow-hidden rounded-2xl aspect-[16/10] bg-neutral-100 border border-neutral-200 shadow-sm">
                <img
                  src={
                    activeVectorMarker.coverThumbnailUrl ||
                    "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=600&q=80"
                  }
                  alt={activeVectorMarker.title}
                  className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
                />
              </div>

              <div className="md:col-span-8 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-[#ff4d1a]/10 px-3 py-1 text-xs font-bold text-[#ff4d1a]">
                      📍 Điểm xem trên bản đồ
                    </span>
                    <span className="inline-flex items-center rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs font-bold text-neutral-700">
                      {activeVectorMarker.visibility === "PRIVATE" ? "Riêng tư 🔒" : "Công khai 🌍"}
                    </span>
                  </div>

                  <h3 className="text-2xl sm:text-3xl font-black text-neutral-900 tracking-tight">
                    {activeVectorMarker.title}
                  </h3>
                  <p className="text-sm font-semibold text-neutral-500 mt-1 flex flex-wrap items-center gap-2">
                    <span>{activeVectorMarker.provinceName || "Việt Nam"}</span>
                    {activeVectorMarker.visitedAt && (
                      <span className="text-neutral-400">• Ngày thăm: {activeVectorMarker.visitedAt}</span>
                    )}
                  </p>
                </div>

                {selectedCoords && (
                  <div className="p-3 bg-white rounded-xl border border-neutral-200 flex items-center justify-between">
                    <div className="text-xs">
                      <p className="text-neutral-500 font-medium">Toạ độ ghim mới</p>
                      <p className="text-neutral-800 font-mono font-bold">
                        {selectedCoords.latitude.toFixed(6)}, {selectedCoords.longitude.toFixed(6)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedCoords(null)}
                      className="text-xs text-neutral-500 hover:text-neutral-800 font-semibold"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-neutral-200/80">
                  {onOpenMemoryDetail && /^[0-9a-f]{8}-/i.test(activeVectorMarker.memoryId) && (
                    <button
                      type="button"
                      onClick={() => onOpenMemoryDetail(activeVectorMarker.memoryId)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-xs font-bold text-neutral-800 transition hover:bg-neutral-100 active:scale-[0.98]"
                    >
                      <span>🔍 Xem chi tiết & Chia sẻ</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      const lat = selectedCoords?.latitude ?? activeVectorMarker.latitude;
                      const lng = selectedCoords?.longitude ?? activeVectorMarker.longitude;
                      onLocationSelect?.({ latitude: lat, longitude: lng });
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-neutral-900 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-neutral-800 active:scale-[0.98]"
                  >
                    <span>+ Ghim kỷ niệm tại đây</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
