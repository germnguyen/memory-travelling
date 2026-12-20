import React, { useEffect, useState, type FormEvent } from "react";
import { albumService } from "../../services/albumService";
import { memoryService } from "../../services/memoryService";
import { useOptionalAuth } from "../../context/AuthContext";
import type { AlbumDetail, Memory, Visibility } from "../../types";

export interface AlbumModalProps {
  isOpen: boolean;
  mode: "create" | "detail";
  albumId?: string | null;
  shareToken?: string | null;
  onClose: () => void;
  onSuccess?: () => void;
  onOpenMemoryDetail?: (memoryId: string, shareToken?: string) => void;
}

export const AlbumModal: React.FC<AlbumModalProps> = ({
  isOpen,
  mode,
  albumId,
  shareToken,
  onClose,
  onSuccess,
  onOpenMemoryDetail,
}) => {
  const auth = useOptionalAuth();
  const [album, setAlbum] = useState<AlbumDetail | null>(null);
  const [myMemories, setMyMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Create form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [visibility, setVisibility] = useState<Visibility>("UNLISTED");
  const [selectedMemoryIds, setSelectedMemoryIds] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [addMemoryId, setAddMemoryId] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    let ignore = false;

    queueMicrotask(() => {
      if (!ignore) {
        setError(null);
        setCopiedMsg(null);
        setConfirmDelete(false);
      }
    });

    if (auth?.isAuthenticated) {
      memoryService
        .getMyMemories()
        .then((list) => {
          if (!ignore && Array.isArray(list)) setMyMemories(list);
        })
        .catch(() => {});
    }

    if (mode === "detail" && (albumId || shareToken)) {
      queueMicrotask(() => {
        if (!ignore) setLoading(true);
      });
      const loader =
        shareToken && !albumId
          ? albumService.getAlbumByShareToken(shareToken)
          : albumService.getAlbumById(albumId!, shareToken || undefined);

      loader
        .then((loaded) => {
          if (!ignore) setAlbum(loaded);
        })
        .catch((err: unknown) => {
          if (!ignore) {
            setError(err instanceof Error ? err.message : "Không thể tải thông tin Album.");
          }
        })
        .finally(() => {
          if (!ignore) setLoading(false);
        });
    } else if (mode === "create") {
      queueMicrotask(() => {
        if (!ignore) {
          setAlbum(null);
          setTitle("");
          setDescription("");
          setVisibility("UNLISTED");
          setSelectedMemoryIds([]);
        }
      });
    }

    return () => {
      ignore = true;
    };
  }, [isOpen, mode, albumId, shareToken, auth?.isAuthenticated]);

  if (!isOpen) return null;

  const isOwner = Boolean(auth?.user?.id && album && auth.user.id === album.userId);

  const toggleMemorySelection = (id: string) => {
    setSelectedMemoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await albumService.createAlbum({
        title: title.trim(),
        description: description.trim() || undefined,
        visibility,
        memoryIds: selectedMemoryIds,
      });
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể tạo Album.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!album) return;
    const url = album.shareToken
      ? `${window.location.origin}/?albumShare=${encodeURIComponent(album.shareToken)}`
      : `${window.location.origin}/?album=${encodeURIComponent(album.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMsg("Đã sao chép liên kết chia sẻ Album!");
    } catch {
      setCopiedMsg(url);
    }
  };

  const handleRotateShareToken = async () => {
    if (!album) return;
    setIsSubmitting(true);
    try {
      const updated = await albumService.rotateShareToken(album.id);
      setAlbum(updated);
      setCopiedMsg("Đã tạo link chia sẻ Album mới!");
      onSuccess?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể đổi link chia sẻ.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMemory = async () => {
    if (!album || !addMemoryId) return;
    setIsSubmitting(true);
    try {
      const updated = await albumService.addMemoryToAlbum(album.id, addMemoryId);
      setAlbum(updated);
      setAddMemoryId("");
      onSuccess?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể thêm kỷ niệm.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveMemory = async (memoryId: string) => {
    if (!album) return;
    setIsSubmitting(true);
    try {
      const updated = await albumService.removeMemoryFromAlbum(album.id, memoryId);
      setAlbum(updated);
      onSuccess?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể gỡ kỷ niệm khỏi Album.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAlbum = async () => {
    if (!album) return;
    setIsSubmitting(true);
    try {
      await albumService.deleteAlbum(album.id);
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Không thể xoá Album.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="album-modal-title"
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
          aria-label="Đóng hộp thoại Album"
          className="absolute top-5 right-5 flex h-8 w-8 items-center justify-center rounded-full text-white/60 hover:text-white hover:bg-white/10 transition"
        >
          <span className="text-xl leading-none">&times;</span>
        </button>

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

        {mode === "create" ? (
          <form onSubmit={handleCreateSubmit} className="space-y-5">
            <div>
              <span className="inline-block rounded-full bg-[#ff4d1a]/15 px-3 py-1 text-xs font-bold text-[#ff4d1a] mb-2">
                📚 Album hành trình mới
              </span>
              <h2 id="album-modal-title" className="text-2xl font-black text-white">
                Tạo bộ sưu tập du lịch
              </h2>
            </div>

            <div>
              <label className="block text-xs font-medium text-white/80 mb-1">
                Tên Album <span className="text-[#ff4d1a]">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Ví dụ: Tây Bắc Mùa Lúa Chín 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder-white/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/80 mb-1">Mô tả hành trình</label>
              <textarea
                rows={2}
                placeholder="Ghi chú ngắn về cung đường hoặc thời gian chuyến đi..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl bg-white/5 border border-white/10 px-3.5 py-2 text-sm text-white placeholder-white/30"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-white/80 mb-1">Chế độ chia sẻ</label>
              <select
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as Visibility)}
                className="w-full rounded-xl bg-[#1a1a1a] border border-white/10 px-3.5 py-2.5 text-sm text-white"
              >
                <option value="UNLISTED">🔗 Chỉ có link (shareToken)</option>
                <option value="PUBLIC">🌍 Công khai trên cộng đồng</option>
                <option value="PRIVATE">🔒 Riêng tư</option>
              </select>
            </div>

            {myMemories.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-white/80 mb-2">
                  Chọn kỷ niệm đưa vào Album ({selectedMemoryIds.length} đã chọn)
                </label>
                <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                  {myMemories.map((mem) => (
                    <label
                      key={mem.id}
                      className="flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2 text-xs hover:bg-white/10 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        aria-label={mem.title}
                        checked={selectedMemoryIds.includes(mem.id)}
                        onChange={() => toggleMemorySelection(mem.id)}
                        className="accent-[#ff4d1a]"
                      />
                      <span className="font-semibold text-white">{mem.title}</span>
                      <span className="text-white/40 ml-auto">{mem.visitedAt}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-white/10 px-4 py-2 text-xs font-semibold text-white"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-full bg-[#ff4d1a] hover:bg-[#e03d0d] px-5 py-2 text-xs font-bold text-white"
              >
                {isSubmitting ? "Đang tạo..." : "Tạo Album"}
              </button>
            </div>
          </form>
        ) : loading ? (
          <div className="py-16 text-center text-sm text-white/60">Đang tải Album...</div>
        ) : album ? (
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="rounded-full bg-[#ff4d1a]/15 px-3 py-1 text-xs font-bold text-[#ff4d1a]">
                📚 Album · {album.memories.length} kỷ niệm
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80">
                {album.visibility}
              </span>
            </div>

            <h2 id="album-modal-title" className="text-2xl font-black text-white">
              {album.title}
            </h2>
            {album.description && (
              <p className="mt-2 text-sm text-white/75 leading-relaxed">{album.description}</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              {(album.visibility !== "PRIVATE" || isOwner) && (
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-bold text-white"
                >
                  🔗 Sao chép link Album
                </button>
              )}

              {isOwner && (
                <>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleRotateShareToken()}
                    className="rounded-full bg-white/10 hover:bg-white/20 px-4 py-2 text-xs font-bold text-white"
                  >
                    ↻ Đổi link chia sẻ
                  </button>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="rounded-full bg-red-500/20 hover:bg-red-500/30 px-4 py-2 text-xs font-bold text-red-300"
                    >
                      🗑️ Xoá Album
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleDeleteAlbum()}
                      className="rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      Xác nhận xoá Album
                    </button>
                  )}
                </>
              )}
            </div>

            {/* Memories inside Album */}
            <div className="mt-6 space-y-3">
              {album.memories.length > 0 ? (
                album.memories.map((mem) => {
                  const thumb = mem.mediaList?.[0]?.thumbnailDownloadUrl || mem.mediaList?.[0]?.downloadUrl;
                  return (
                    <div
                      key={mem.id}
                      className="flex items-center gap-3 rounded-2xl bg-white/5 border border-white/10 p-3"
                    >
                      {thumb && (
                        <img
                          src={thumb}
                          alt={mem.title}
                          className="h-14 w-14 rounded-xl object-cover shrink-0"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenMemoryDetail?.(mem.id, mem.shareToken)}
                        className="flex-1 text-left min-w-0"
                      >
                        <p className="font-bold text-sm text-white truncate hover:text-[#ff4d1a] transition">
                          {mem.title}
                        </p>
                        <p className="text-xs text-white/50 truncate">
                          📍 {mem.location?.name} · {mem.visitedAt}
                        </p>
                      </button>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => void handleRemoveMemory(mem.id)}
                          className="rounded-full bg-white/10 hover:bg-red-500/30 px-3 py-1 text-[11px] font-semibold text-white/80"
                        >
                          Gỡ
                        </button>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-white/50 py-4 text-center">
                  Album này chưa có kỷ niệm hiển thị nào.
                </p>
              )}
            </div>

            {/* Add existing memory to Album */}
            {isOwner && myMemories.length > 0 && (
              <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap gap-2">
                <select
                  value={addMemoryId}
                  onChange={(e) => setAddMemoryId(e.target.value)}
                  className="flex-1 rounded-xl bg-[#1a1a1a] border border-white/10 px-3 py-2 text-xs text-white"
                >
                  <option value="">Thêm kỷ niệm của bạn vào Album...</option>
                  {myMemories
                    .filter((m) => !album.memories.some((existing) => existing.id === m.id))
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.visitedAt})
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  disabled={!addMemoryId || isSubmitting}
                  onClick={() => void handleAddMemory()}
                  className="rounded-xl bg-[#ff4d1a] px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                >
                  + Thêm
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
};
