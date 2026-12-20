import React, { useEffect, useState, type FormEvent } from "react";
import { memoryService } from "../../services/memoryService";
import { albumService } from "../../services/albumService";
import { useOptionalAuth } from "../../context/AuthContext";
import type { AlbumSummary, Memory, Visibility } from "../../types";

export interface MemoryDetailModalProps {
  isOpen: boolean;
  memoryId?: string | null;
  shareToken?: string | null;
  onClose: () => void;
  onUpdated?: (memory: Memory) => void;
  onDeleted?: (memoryId: string) => void;
  onFlyToLocation?: (coords: { latitude: number; longitude: number }) => void;
}

export const MemoryDetailModal: React.FC<MemoryDetailModalProps> = ({
  isOpen,
  memoryId,
  shareToken,
  onClose,
  onUpdated,
  onDeleted,
  onFlyToLocation,
}) => {
  const auth = useOptionalAuth();
  const [memory, setMemory] = useState<Memory | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editVisitedAt, setEditVisitedAt] = useState("");
  const [editVisibility, setEditVisibility] = useState<Visibility>("PUBLIC");
  const [editLocationName, setEditLocationName] = useState("");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  const [myAlbums, setMyAlbums] = useState<AlbumSummary[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState("");
  const [albumFeedback, setAlbumFeedback] = useState<string | null>(null);

  const syncFormFields = (loaded: Memory) => {
    setEditTitle(loaded.title);
    setEditDescription(loaded.description || "");
    setEditVisitedAt(loaded.visitedAt);
    setEditVisibility(loaded.visibility);
    setEditLocationName(loaded.location?.name || "");
  };

  useEffect(() => {
    if (!isOpen || (!memoryId && !shareToken)) {
      return;
    }

    let ignore = false;
    queueMicrotask(() => {
      if (!ignore) {
        setLoading(true);
        setError(null);
        setIsEditing(false);
        setConfirmDelete(false);
        setCopiedMsg(null);
        setAlbumFeedback(null);
      }
    });

    const loader = shareToken && !memoryId
      ? memoryService.getMemoryByShareToken(shareToken)
      : memoryService.getMemoryById(memoryId!, shareToken || undefined);

    loader
      .then((loaded) => {
        if (ignore) return;
        setMemory(loaded);
        syncFormFields(loaded);
      })
      .catch((err: unknown) => {
        if (ignore) return;
        setError(err instanceof Error ? err.message : "Không thể tải thông tin kỷ niệm.");
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    if (auth?.isAuthenticated) {
      albumService
        .getMyAlbums()
        .then((albums) => {
          if (!ignore) setMyAlbums(albums);
        })
        .catch(() => {});
    }

    return () => {
      ignore = true;
    };
  }, [isOpen, memoryId, shareToken, auth?.isAuthenticated]);

  if (!isOpen) return null;

  const isOwner = Boolean(auth?.user?.id && memory && auth.user.id === memory.userId);

  const handleCopyShareLink = async () => {
    if (!memory) return;
    const url = memory.shareToken
      ? `${window.location.origin}/?memoryShare=${encodeURIComponent(memory.shareToken)}`
      : `${window.location.origin}/?memory=${encodeURIComponent(memory.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMsg("Đã sao chép liên kết chia sẻ!");
    } catch {
      setCopiedMsg(url);
    }
  };

  const handleRotateToken = async () => {
    if (!memory) return;
    setIsMutating(true);
    try {
      const updated = await memoryService.rotateShareToken(memory.id);
      setMemory(updated);
      syncFormFields(updated);
      setCopiedMsg("Đã tạo lại liên kết chia sẻ mới (link cũ hết hiệu lực).");
      onUpdated?.(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể đổi link chia sẻ.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!memory) return;
    setIsMutating(true);
    setError(null);
    try {
      const updated = await memoryService.updateMemory(memory.id, {
        title: editTitle.trim(),
        description: editDescription.trim() || undefined,
        visitedAt: editVisitedAt,
        visibility: editVisibility,
        locationName: editLocationName.trim(),
        latitude: memory.location.latitude,
        longitude: memory.location.longitude,
        provinceId: memory.location.provinceId ?? memory.location.province?.id,
      });
      setMemory(updated);
      syncFormFields(updated);
      setIsEditing(false);
      onUpdated?.(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể cập nhật kỷ niệm.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleDelete = async () => {
    if (!memory) return;
    setIsMutating(true);
    try {
      await memoryService.deleteMemory(memory.id);
      onDeleted?.(memory.id);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể xoá kỷ niệm.");
    } finally {
      setIsMutating(false);
    }
  };

  const handleAddToAlbum = async () => {
    if (!memory || !selectedAlbumId) return;
    setIsMutating(true);
    try {
      await albumService.addMemoryToAlbum(selectedAlbumId, memory.id);
      setAlbumFeedback("Đã thêm kỷ niệm vào Album!");
    } catch (err: unknown) {
      setAlbumFeedback(err instanceof Error ? err.message : "Không thể thêm vào Album.");
    } finally {
      setIsMutating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="memory-detail-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#111111]/95 text-white border border-white/10 shadow-2xl p-6 sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng chi tiết kỷ niệm"
          className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition"
        >
          <span className="text-xl leading-none">&times;</span>
        </button>

        {loading ? (
          <div className="py-16 text-center text-sm text-white/60">Đang tải kỷ niệm...</div>
        ) : error && !memory ? (
          <div className="py-12 text-center">
            <p className="text-sm font-bold text-red-400">{error}</p>
            <button
              type="button"
              onClick={onClose}
              className="mt-4 rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white"
            >
              Đóng
            </button>
          </div>
        ) : memory ? (
          <div>
            {error && (
              <div className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {error}
              </div>
            )}

            {copiedMsg && (
              <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
                {copiedMsg}
              </div>
            )}

            {!isEditing ? (
              <>
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <span className="rounded-full bg-[#ff4d1a]/15 px-3 py-1 text-xs font-bold text-[#ff4d1a]">
                    📍 {memory.location?.provinceName || memory.location?.province?.name || "Việt Nam"}
                  </span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
                    {memory.visibility === "PUBLIC"
                      ? "🌍 Công khai"
                      : memory.visibility === "UNLISTED"
                      ? "🔗 Chỉ có link"
                      : "🔒 Riêng tư"}
                  </span>
                </div>

                <h2 id="memory-detail-modal-title" className="text-2xl font-black text-white tracking-tight">
                  {memory.title}
                </h2>
                <p className="mt-1 text-xs text-white/60">
                  {memory.location?.name} · Ngày thăm: {memory.visitedAt}
                </p>

                {memory.description && (
                  <p className="mt-4 text-sm text-white/80 leading-relaxed whitespace-pre-line">
                    {memory.description}
                  </p>
                )}

                {memory.mediaList && memory.mediaList.length > 0 && (
                  <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {memory.mediaList.map((m) => (
                      <div key={m.id} className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                        <img
                          src={m.downloadUrl || m.thumbnailDownloadUrl}
                          alt={memory.title}
                          className="w-full h-52 object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}

                {/* Share & Quick Actions */}
                <div className="mt-6 flex flex-wrap items-center gap-2 pt-4 border-t border-white/10">
                  {(memory.visibility !== "PRIVATE" || isOwner) && (
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-bold text-white transition"
                    >
                      🔗 Sao chép link chia sẻ
                    </button>
                  )}

                  {onFlyToLocation && memory.location && (
                    <button
                      type="button"
                      onClick={() => {
                        onFlyToLocation({
                          latitude: memory.location.latitude,
                          longitude: memory.location.longitude,
                        });
                        onClose();
                      }}
                      className="rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-bold text-white transition"
                    >
                      🗺️ Xem trên bản đồ
                    </button>
                  )}

                  {isOwner && (
                    <>
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => void handleRotateToken()}
                        className="rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-bold text-white transition"
                      >
                        ↻ Đổi link chia sẻ
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsEditing(true)}
                        className="rounded-full bg-[#ff4d1a] hover:bg-[#e03d0d] px-4 py-2 text-xs font-bold text-white transition"
                      >
                        ✏️ Chỉnh sửa
                      </button>

                      {!confirmDelete ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(true)}
                          className="rounded-full bg-red-500/20 hover:bg-red-500/30 px-4 py-2 text-xs font-bold text-red-300 transition"
                        >
                          🗑️ Xoá kỷ niệm
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => void handleDelete()}
                          className="rounded-full bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-bold text-white transition"
                        >
                          Xác nhận xoá
                        </button>
                      )}
                    </>
                  )}
                </div>

                {/* Add to Album bar for owner */}
                {isOwner && myAlbums.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center gap-2">
                    <select
                      value={selectedAlbumId}
                      onChange={(e) => setSelectedAlbumId(e.target.value)}
                      className="flex-1 min-w-[180px] rounded-xl bg-[#1a1a1a] border border-white/10 px-3 py-2 text-xs text-white"
                    >
                      <option value="">Chọn Album để thêm kỷ niệm này...</option>
                      {myAlbums.map((alb) => (
                        <option key={alb.id} value={alb.id}>
                          {alb.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!selectedAlbumId || isMutating}
                      onClick={() => void handleAddToAlbum()}
                      className="rounded-xl bg-white text-black px-4 py-2 text-xs font-bold disabled:opacity-40"
                    >
                      + Thêm vào Album
                    </button>
                    {albumFeedback && <p className="w-full text-xs text-emerald-300">{albumFeedback}</p>}
                  </div>
                )}
              </>
            ) : (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <h2 id="memory-detail-modal-title" className="text-xl font-black text-white">
                  Chỉnh sửa kỷ niệm
                </h2>

                <div>
                  <label className="block text-xs text-white/70 mb-1">Tiêu đề</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-white/70 mb-1">Địa điểm</label>
                    <input
                      type="text"
                      required
                      value={editLocationName}
                      onChange={(e) => setEditLocationName(e.target.value)}
                      className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/70 mb-1">Ngày trải nghiệm</label>
                    <input
                      type="date"
                      required
                      value={editVisitedAt}
                      onChange={(e) => setEditVisitedAt(e.target.value)}
                      className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-white/70 mb-1">Chế độ hiển thị</label>
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as Visibility)}
                    className="w-full rounded-xl bg-[#1a1a1a] border border-white/10 px-3.5 py-2 text-sm text-white"
                  >
                    <option value="PUBLIC">Công khai</option>
                    <option value="UNLISTED">Chỉ có link (shareToken)</option>
                    <option value="PRIVATE">Riêng tư</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs text-white/70 mb-1">Cảm nghĩ</label>
                  <textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isMutating}
                    className="rounded-full bg-[#ff4d1a] px-5 py-2 text-xs font-bold text-white"
                  >
                    {isMutating ? "Đang lưu..." : "Lưu thay đổi"}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
