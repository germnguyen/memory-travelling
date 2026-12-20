import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";

const {
  mockGetPublicAlbums,
  mockGetMyAlbums,
  mockGetAlbumByShareToken,
  mockCreateAlbum,
  mockGetMyMemories,
  mockGetMemoryByShareToken,
  mockUpdateMemory,
  mockDeleteMemory,
  mockRotateMemoryToken,
} = vi.hoisted(() => ({
  mockGetPublicAlbums: vi.fn(),
  mockGetMyAlbums: vi.fn(),
  mockGetAlbumByShareToken: vi.fn(),
  mockCreateAlbum: vi.fn(),
  mockGetMyMemories: vi.fn(),
  mockGetMemoryByShareToken: vi.fn(),
  mockUpdateMemory: vi.fn(),
  mockDeleteMemory: vi.fn(),
  mockRotateMemoryToken: vi.fn(),
}));

vi.mock("../../services/albumService", () => ({
  albumService: {
    getPublicAlbums: mockGetPublicAlbums,
    getMyAlbums: mockGetMyAlbums,
    getAlbumById: vi.fn(),
    getAlbumByShareToken: mockGetAlbumByShareToken,
    createAlbum: mockCreateAlbum,
    updateAlbum: vi.fn(),
    rotateShareToken: vi.fn(),
    deleteAlbum: vi.fn(),
    addMemoryToAlbum: vi.fn(),
    removeMemoryFromAlbum: vi.fn(),
  },
}));

vi.mock("../../services/memoryService", () => ({
  memoryService: {
    getMyMemories: mockGetMyMemories,
    getMemoryById: vi.fn(),
    getMemoryByShareToken: mockGetMemoryByShareToken,
    updateMemory: mockUpdateMemory,
    rotateShareToken: mockRotateMemoryToken,
    deleteMemory: mockDeleteMemory,
  },
}));

const mockAuthState = {
  isAuthenticated: true,
  user: { id: "user-1", email: "user1@example.com", fullName: "Traveler One", role: "ROLE_USER" },
  openAuthModal: vi.fn(),
};

vi.mock("../../context/AuthContext", () => ({
  useOptionalAuth: () => mockAuthState,
}));

import { CollectionsSection } from "../CollectionsSection";
import { MemoryDetailModal } from "../memory/MemoryDetailModal";
import { AlbumModal } from "../album/AlbumModal";

const SAMPLE_MEMORY = {
  id: "mem-1",
  userId: "user-1",
  title: "Bình minh Tà Xùa",
  description: "Biển mây trắng xóa trên đỉnh Gió",
  visitedAt: "2026-12-01",
  visibility: "UNLISTED" as const,
  shareToken: "share-abc-123",
  location: {
    id: "loc-1",
    name: "Đỉnh Gió Tà Xùa",
    provinceId: 6,
    provinceName: "Sơn La",
    latitude: 21.3283,
    longitude: 103.9144,
  },
  mediaList: [
    {
      id: "med-1",
      mediaType: "IMAGE" as const,
      storageKey: "memories/taxua.webp",
      downloadUrl: "http://localhost:9000/memory-media/memories/taxua.webp",
      fileSize: 2048,
      orderIndex: 0,
    },
  ],
  createdAt: "2026-12-01T08:00:00Z",
  updatedAt: "2026-12-01T08:00:00Z",
};

describe("Phase 5 CollectionsSection, MemoryDetailModal & AlbumModal", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = { id: "user-1", email: "user1@example.com", fullName: "Traveler One", role: "ROLE_USER" };
  });

  afterEach(() => {
    cleanup();
  });

  it("CollectionsSection renders #memories, loads albums & user memories, and filters by visibility", async () => {
    mockGetPublicAlbums.mockResolvedValue([
      {
        id: "alb-pub",
        userId: "user-2",
        ownerName: "Minh Anh",
        title: "Cung đường Tây Bắc",
        visibility: "PUBLIC",
        memoryCount: 5,
        createdAt: "2026-12-01T00:00:00Z",
      },
    ]);
    mockGetMyAlbums.mockResolvedValue([
      {
        id: "alb-my",
        userId: "user-1",
        ownerName: "Traveler One",
        title: "Album Đà Lạt riêng tư",
        visibility: "PRIVATE",
        memoryCount: 2,
        createdAt: "2026-12-02T00:00:00Z",
      },
    ]);
    mockGetMyMemories.mockResolvedValue([
      SAMPLE_MEMORY,
      { ...SAMPLE_MEMORY, id: "mem-2", title: "Kỷ niệm công khai", visibility: "PUBLIC" as const },
    ]);

    const onOpenCreateAlbum = vi.fn();
    render(
      <CollectionsSection
        onOpenMemoryDetail={vi.fn()}
        onOpenCreateMemory={vi.fn()}
        onOpenAlbumDetail={vi.fn()}
        onOpenCreateAlbum={onOpenCreateAlbum}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Cung đường Tây Bắc")).toBeTruthy();
      expect(screen.getByText("Album Đà Lạt riêng tư")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /\+ Tạo Album/i }));
    expect(onOpenCreateAlbum).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Kỷ niệm của tôi/i }));

    await waitFor(() => {
      expect(screen.getByText("Bình minh Tà Xùa")).toBeTruthy();
      expect(screen.getByText("Kỷ niệm công khai")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Công khai$/i }));
    expect(screen.queryByText("Bình minh Tà Xùa")).toBeNull();
    expect(screen.getByText("Kỷ niệm công khai")).toBeTruthy();
  });

  it("MemoryDetailModal loads via shareToken, copies share link, and lets owner update or delete", async () => {
    mockGetMemoryByShareToken.mockResolvedValue(SAMPLE_MEMORY);
    mockGetMyAlbums.mockResolvedValue([]);
    mockUpdateMemory.mockResolvedValue({ ...SAMPLE_MEMORY, title: "Bình minh Tà Xùa (Đã sửa)" });
    mockDeleteMemory.mockResolvedValue(undefined);

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    const onUpdated = vi.fn();
    const onDeleted = vi.fn();
    const onClose = vi.fn();

    render(
      <MemoryDetailModal
        isOpen={true}
        shareToken="share-abc-123"
        onClose={onClose}
        onUpdated={onUpdated}
        onDeleted={onDeleted}
      />
    );

    await waitFor(() => {
      expect(mockGetMemoryByShareToken).toHaveBeenCalledWith("share-abc-123");
      expect(screen.getByText("Bình minh Tà Xùa")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /Sao chép link chia sẻ/i }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("?memoryShare=share-abc-123"));

    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa/i }));
    const titleInput = screen.getByDisplayValue("Bình minh Tà Xùa");
    fireEvent.change(titleInput, { target: { value: "Bình minh Tà Xùa (Đã sửa)" } });
    fireEvent.click(screen.getByRole("button", { name: /Lưu thay đổi/i }));

    await waitFor(() => {
      expect(mockUpdateMemory).toHaveBeenCalledWith(
        "mem-1",
        expect.objectContaining({ title: "Bình minh Tà Xùa (Đã sửa)" })
      );
      expect(onUpdated).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByRole("button", { name: /Xoá kỷ niệm/i }));
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận xoá/i }));

    await waitFor(() => {
      expect(mockDeleteMemory).toHaveBeenCalledWith("mem-1");
      expect(onDeleted).toHaveBeenCalledWith("mem-1");
    });
  });

  it("AlbumModal supports creating an album with memories and viewing shared album", async () => {
    mockGetMyMemories.mockResolvedValue([SAMPLE_MEMORY]);
    mockCreateAlbum.mockResolvedValue({
      id: "alb-new",
      userId: "user-1",
      title: "Tây Bắc 2026",
      visibility: "UNLISTED",
      shareToken: "alb-tok-999",
      memories: [SAMPLE_MEMORY],
      createdAt: "2026-12-20T00:00:00Z",
    });

    const onSuccess = vi.fn();
    render(<AlbumModal isOpen={true} mode="create" onClose={vi.fn()} onSuccess={onSuccess} />);

    await waitFor(() => {
      expect(screen.getByText("Bình minh Tà Xùa")).toBeTruthy();
    });

    fireEvent.change(screen.getByPlaceholderText(/Ví dụ: Tây Bắc Mùa Lúa Chín/i), {
      target: { value: "Tây Bắc 2026" },
    });
    fireEvent.click(screen.getByLabelText("Bình minh Tà Xùa"));
    fireEvent.click(screen.getByRole("button", { name: /Tạo Album/i }));

    await waitFor(() => {
      expect(mockCreateAlbum).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Tây Bắc 2026",
          memoryIds: ["mem-1"],
        })
      );
      expect(onSuccess).toHaveBeenCalled();
    });
  });

  it("CollectionsSection displays personal Travel Passport across 34 provinces in My Memories tab", async () => {
    mockGetPublicAlbums.mockResolvedValue([]);
    mockGetMyAlbums.mockResolvedValue([]);
    mockGetMyMemories.mockResolvedValue([
      {
        ...SAMPLE_MEMORY,
        // Real DB ID for Sơn La after 63->34 migration may differ from static index (e.g. 9 = Lạng Sơn in static list)
        location: {
          ...SAMPLE_MEMORY.location,
          provinceId: 9,
          provinceName: "Sơn La",
        },
      },
      {
        ...SAMPLE_MEMORY,
        id: "mem-dup-sonla",
        title: "Chiều Tà Xùa",
        visibility: "PUBLIC" as const,
      },
      {
        ...SAMPLE_MEMORY,
        id: "mem-danang",
        title: "Cầu Rồng ban đêm",
        visibility: "PRIVATE" as const,
        location: {
          id: "loc-21",
          name: "Cầu Rồng",
          provinceId: 32,
          provinceName: "Đà Nẵng",
          latitude: 16.0611,
          longitude: 108.2278,
        },
      },
    ]);

    render(
      <CollectionsSection
        onOpenMemoryDetail={vi.fn()}
        onOpenCreateMemory={vi.fn()}
        onOpenAlbumDetail={vi.fn()}
        onOpenCreateAlbum={vi.fn()}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Kỷ niệm của tôi/i }));

    await waitFor(() => {
      expect(screen.getByText(/Hộ chiếu Du lịch Việt Nam/i)).toBeTruthy();
      expect(screen.getByText(/2 \/ 34 Tỉnh\/Thành/i)).toBeTruthy();
      expect(screen.getByText(/Miền Bắc: 1\/15/i)).toBeTruthy();
      expect(screen.getByText(/Miền Trung: 1\/11/i)).toBeTruthy();
      expect(screen.getByText(/Miền Nam: 0\/8/i)).toBeTruthy();
      expect(screen.getByText("Sơn La")).toBeTruthy();
      expect(screen.getByText("Đà Nẵng")).toBeTruthy();
      expect(screen.queryByText("Lạng Sơn")).toBeNull();
    });

    // Filtering displayed cards to PUBLIC keeps total visited passport intact (includes private Đà Nẵng visit)
    fireEvent.click(screen.getByRole("button", { name: /^Công khai$/i }));
    expect(screen.getByText(/2 \/ 34 Tỉnh\/Thành/i)).toBeTruthy();
  });
});
