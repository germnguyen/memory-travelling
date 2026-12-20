import React, { useEffect, useState } from "react";
import type { Destination, ProvinceLeaderboardItem } from "../types";
import { provinceService } from "../services/provinceService";
import { useOptionalAuth } from "../context/AuthContext";

const INITIAL_DESTINATIONS: Destination[] = [
  {
    id: "taxua",
    rank: 1,
    name: "Tà Xùa",
    province: "Sơn La",
    memoriesCount: 342,
    trendingDelta: 12,
    tag: "Săn mây",
    imageUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=120&q=80",
  },
  {
    id: "hagiang",
    rank: 2,
    name: "Hà Giang",
    province: "Tuyên Quang",
    memoriesCount: 298,
    trendingDelta: 8,
    tag: "Phượt đèo",
    imageUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=120&q=80",
  },
  {
    id: "danang",
    rank: 3,
    name: "Đà Nẵng & Hội An",
    province: "Đà Nẵng",
    memoriesCount: 275,
    trendingDelta: 6,
    tag: "Biển & Phố cổ",
    imageUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=120&q=80",
  },
  {
    id: "dalat",
    rank: 4,
    name: "Đà Lạt",
    province: "Lâm Đồng",
    memoriesCount: 240,
    trendingDelta: 5,
    tag: "Hoa & Sương mù",
    imageUrl: "https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=120&q=80",
  },
  {
    id: "phuquoc",
    rank: 5,
    name: "Phú Quốc",
    province: "An Giang",
    memoriesCount: 198,
    trendingDelta: 3,
    tag: "Hoàng hôn biển",
    imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=120&q=80",
  },
  {
    id: "ninhbinh",
    rank: 6,
    name: "Tràng An - Tam Cốc",
    province: "Ninh Bình",
    memoriesCount: 165,
    trendingDelta: 2,
    tag: "Di sản non nước",
    imageUrl: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=120&q=80",
  },
];

const REGION_COVER_FALLBACK: Record<string, string> = {
  Bắc: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=120&q=80",
  Trung: "https://images.unsplash.com/photo-1559592413-7cec4d0cae2b?auto=format&fit=crop&w=120&q=80",
  Nam: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=120&q=80",
};

export interface DestinationLeaderboardProps {
  refreshTrigger?: number;
  onProvinceSelect?: (coords: {
    code?: string;
    latitude: number;
    longitude: number;
    name: string;
  }) => void;
  onVoteChanged?: () => void;
}

export const DestinationLeaderboard: React.FC<DestinationLeaderboardProps> = ({
  refreshTrigger = 0,
  onProvinceSelect,
  onVoteChanged,
}) => {
  const auth = useOptionalAuth();
  const [liveItems, setLiveItems] = useState<ProvinceLeaderboardItem[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [votingProvinceId, setVotingProvinceId] = useState<number | null>(null);

  // Fallback demo state when backend is unavailable
  const [demoDestinations, setDemoDestinations] = useState<Destination[]>(INITIAL_DESTINATIONS);
  const [demoVotedIds, setDemoVotedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    let ignore = false;
    const limit = showAll ? 34 : 6;
    provinceService
      .getLeaderboard(limit)
      .then((data) => {
        if (!ignore && Array.isArray(data) && data.length > 0) {
          setLiveItems(data);
        }
      })
      .catch(() => {
        // Keep fallback demo data cleanly if backend is offline
      });
    return () => {
      ignore = true;
    };
  }, [showAll, refreshTrigger, auth?.user?.id]);

  const handleLiveVote = async (provinceId: number) => {
    if (!auth?.isAuthenticated) {
      auth?.openAuthModal("login");
      return;
    }

    setVotingProvinceId(provinceId);
    try {
      const res = await provinceService.toggleVote(provinceId);
      setLiveItems((prev) =>
        prev
          ? prev.map((item) =>
              item.provinceId === provinceId
                ? {
                    ...item,
                    votesCount: res.votesCount,
                    votedByCurrentUser: res.votedByCurrentUser,
                    score: item.publicMemoriesCount * 2 + res.votesCount,
                  }
                : item
            )
          : prev
      );
      onVoteChanged?.();
    } catch (err) {
      console.error("Failed to vote province:", err);
    } finally {
      setVotingProvinceId(null);
    }
  };

  const handleDemoVote = (id: string) => {
    setDemoDestinations((prev) =>
      prev.map((d) => {
        if (d.id === id) {
          const isVoted = demoVotedIds.has(id);
          return {
            ...d,
            memoriesCount: isVoted ? d.memoriesCount - 1 : d.memoriesCount + 1,
            trendingDelta: isVoted ? d.trendingDelta - 1 : d.trendingDelta + 1,
          };
        }
        return d;
      })
    );

    setDemoVotedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <section id="leaderboard" className="px-5 py-16 max-w-6xl mx-auto">
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Concept description */}
        <div data-reveal className="lg:col-span-5 flex flex-col">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#10b981]/10 text-[#10b981] font-bold text-lg mb-4">
            ✓
          </div>

          <h3 className="text-sm font-bold uppercase tracking-wider text-[#10b981]">
            Bình chọn cộng đồng · 34 Tỉnh/Thành
          </h3>

          <h2 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight text-neutral-900 leading-tight">
            Điểm đến tiếp theo bạn muốn đặt chân tới?
          </h2>

          <p className="mt-4 text-base text-neutral-500 leading-relaxed">
            Bảng xếp hạng tổng hợp trực tiếp từ số kỷ niệm công khai trên bản đồ và lượt bình chọn thực tế của cộng đồng theo 34 đơn vị hành chính mới.
          </p>

          <ul data-reveal-items className="mt-6 space-y-3 text-sm text-neutral-700 font-medium">
            <li className="flex items-center gap-3">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#10b981]/15 text-[#10b981] text-xs font-bold">
                ✓
              </span>
              <span>Cập nhật bảng xếp hạng toạ độ theo thời gian thực (Redis Cache)</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#10b981]/15 text-[#10b981] text-xs font-bold">
                ✓
              </span>
              <span>Tích hợp toạ độ GPS chính xác và ảnh chụp thực tế</span>
            </li>
            <li className="flex items-center gap-3">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#10b981]/15 text-[#10b981] text-xs font-bold">
                ✓
              </span>
              <span>Bấm vào tên tỉnh để bay thẳng tới toạ độ trên bản đồ</span>
            </li>
          </ul>

          <div className="mt-8">
            <span className="inline-block rounded-2xl bg-neutral-100 p-4 border border-neutral-200/60 text-xs text-neutral-600">
              💡 <strong>Mẹo:</strong> Bấm nút <strong>Vote</strong> để bình chọn vùng đất yêu thích hoặc ghim kỷ niệm công khai để tăng hạng cho địa phương.
            </span>
          </div>
        </div>

        {/* Right Column: Leaderboard list */}
        <div data-reveal className="lg:col-span-7">
          <div className="rounded-3xl bg-white border border-black/10 overflow-hidden shadow-lg divide-y divide-neutral-100">
            {liveItems ? (
              liveItems.map((item) => {
                const isVoting = votingProvinceId === item.provinceId;
                const coverUrl =
                  item.coverImageUrl ||
                  REGION_COVER_FALLBACK[item.region] ||
                  REGION_COVER_FALLBACK["Bắc"];

                return (
                  <div
                    key={item.provinceId}
                    className="flex items-center gap-3 sm:gap-4 px-4 sm:px-6 py-4 hover:bg-neutral-50/80 transition"
                  >
                    <span className="w-6 text-sm font-bold text-neutral-400 tabular-nums">
                      {item.rank}
                    </span>

                    <img
                      src={coverUrl}
                      alt={item.name}
                      className="h-10 w-10 rounded-xl object-cover border border-neutral-200 shrink-0"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        onProvinceSelect?.({
                          code: item.code,
                          latitude: item.latitude,
                          longitude: item.longitude,
                          name: item.name,
                        })
                      }
                      className="flex-1 min-w-0 text-left group"
                    >
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-neutral-900 truncate text-sm sm:text-base group-hover:text-[#ff4d1a] transition">
                          {item.name}
                        </p>
                        <span className="hidden sm:inline-block rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                          Miền {item.region}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 truncate">
                        {item.publicMemoriesCount} kỷ niệm
                      </p>
                    </button>

                    <div className="text-right">
                      <p className="font-bold text-neutral-900 tabular-nums text-sm sm:text-base">
                        {item.votesCount}
                      </p>
                      <p className="text-[10px] text-neutral-400">bình chọn</p>
                    </div>

                    <span className="inline-flex items-center gap-0.5 text-xs font-bold tabular-nums text-[#ff4d1a] bg-[#ff4d1a]/10 px-2 py-1 rounded-full">
                      <span>▲</span>
                      <span>+{item.recentMemoriesDelta}</span>
                    </span>

                    <button
                      type="button"
                      disabled={isVoting}
                      onClick={() => void handleLiveVote(item.provinceId)}
                      className={`ml-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-[0.96] disabled:opacity-50 ${
                        item.votedByCurrentUser
                          ? "bg-[#ff4d1a] text-white shadow-xs"
                          : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                      }`}
                    >
                      {item.votedByCurrentUser ? "Đã vote ✓" : "Vote"}
                    </button>
                  </div>
                );
              })
            ) : (
              demoDestinations.map((dest) => {
                const isVoted = demoVotedIds.has(dest.id);

                return (
                  <div
                    key={dest.id}
                    className="flex items-center gap-3 sm:gap-4 px-4 sm:px-6 py-4 hover:bg-neutral-50/80 transition"
                  >
                    <span className="w-5 text-sm font-bold text-neutral-400 tabular-nums">
                      {dest.rank}
                    </span>

                    <img
                      src={dest.imageUrl}
                      alt={dest.name}
                      className="h-10 w-10 rounded-xl object-cover border border-neutral-200 shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-neutral-900 truncate text-sm sm:text-base">
                          {dest.name}
                        </p>
                        <span className="hidden sm:inline-block rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
                          {dest.tag}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 truncate">{dest.province}</p>
                    </div>

                    <div className="text-right">
                      <p className="font-bold text-neutral-900 tabular-nums text-sm sm:text-base">
                        {dest.memoriesCount}
                      </p>
                      <p className="text-[10px] text-neutral-400">bình chọn</p>
                    </div>

                    <span className="inline-flex items-center gap-0.5 text-xs font-bold tabular-nums text-[#ff4d1a] bg-[#ff4d1a]/10 px-2 py-1 rounded-full">
                      <span>▲</span>
                      <span>+{dest.trendingDelta}</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDemoVote(dest.id)}
                      className={`ml-1 rounded-full px-3.5 py-1.5 text-xs font-bold transition active:scale-[0.96] ${
                        isVoted
                          ? "bg-[#ff4d1a] text-white shadow-xs"
                          : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                      }`}
                    >
                      {isVoted ? "Đã vote ✓" : "Vote"}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {liveItems && (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-bold text-neutral-700 shadow-xs hover:bg-neutral-50 transition"
              >
                {showAll ? "Thu gọn Top 6" : "Xem đủ 34 tỉnh/thành"}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
