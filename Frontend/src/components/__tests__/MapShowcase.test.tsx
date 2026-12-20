import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import type { MemoryMapMarkerResponse } from "../../types";

const { mockGetMapMarkers, mockGetLeaderboard, mockToggleVote } = vi.hoisted(() => ({
  mockGetMapMarkers: vi.fn(),
  mockGetLeaderboard: vi.fn(),
  mockToggleVote: vi.fn(),
}));

vi.mock("../../services/memoryService", () => ({
  memoryService: {
    getMapMarkers: mockGetMapMarkers,
  },
}));

vi.mock("../../services/provinceService", () => ({
  provinceService: {
    getLeaderboard: mockGetLeaderboard,
    toggleVote: mockToggleVote,
  },
}));

const mockAuthState = {
  isAuthenticated: false,
  user: null as { id: string; email: string; fullName: string; role: string } | null,
  openAuthModal: vi.fn(),
};

vi.mock("../../context/AuthContext", () => ({
  useOptionalAuth: () => mockAuthState,
}));

vi.mock("../map/MapLibreMap", () => ({
  MapLibreMap: ({
    markers = [],
    onBoundsChange,
    viewLayer = "markers",
    provinces = [],
    selectedProvinceCode = null,
    onProvinceSelect,
  }: {
    markers?: MemoryMapMarkerResponse[];
    onBoundsChange?: (bounds: {
      minLng: number;
      minLat: number;
      maxLng: number;
      maxLat: number;
    }) => void;
    viewLayer?: "markers" | "provinces";
    provinces?: Array<{ code: string; name?: string; votesCount: number }>;
    selectedProvinceCode?: string | null;
    onProvinceSelect?: (code: string) => void;
  }) => (
    <div
      data-testid="mock-maplibre"
      data-view-layer={viewLayer}
      data-selected-province={selectedProvinceCode ?? ""}
      data-provinces-count={provinces.length}
    >
      <button
        type="button"
        onClick={() =>
          onBoundsChange?.({
            minLng: 100,
            minLat: 10,
            maxLng: 101,
            maxLat: 11,
          })
        }
      >
        Trigger Bounds Change
      </button>
      <button type="button" onClick={() => onProvinceSelect?.("DA_NANG")}>
        Select Da Nang Polygon
      </button>
      <ul>
        {markers.map((marker) => (
          <li key={marker.memoryId}>
            {marker.title} - {marker.provinceName}
          </li>
        ))}
      </ul>
    </div>
  ),
}));

import { MapShowcase } from "../MapShowcase";
import { DestinationLeaderboard } from "../DestinationLeaderboard";

const SAMPLE_BACKEND_MARKER: MemoryMapMarkerResponse = {
  memoryId: "backend-1",
  title: "Kỷ niệm thực tế",
  provinceName: "Lâm Đồng",
  latitude: 11.9404,
  longitude: 108.4583,
  visitedAt: "2026-12-01",
  visibility: "PUBLIC",
};

describe("MapShowcase", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.isAuthenticated = false;
    mockAuthState.user = null;
    mockGetLeaderboard.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it("removes static SVG mode and displays merged 34-province names on the unified MapLibre showcase", async () => {
    mockGetMapMarkers.mockRejectedValueOnce(new Error("Network offline"));

    render(<MapShowcase />);

    await waitFor(() => {
      expect(mockGetMapMarkers).toHaveBeenCalledTimes(1);
    });

    expect(screen.queryByRole("button", { name: /Bản đồ Nghệ thuật SVG/i })).toBeNull();

    const mapLibreContent = screen.getByTestId("mock-maplibre").textContent ?? "";
    expect(mapLibreContent).toContain("Tuyên Quang");
    expect(mapLibreContent).toContain("Đà Nẵng");
    expect(mapLibreContent).toContain("An Giang");
    expect(mapLibreContent).toContain("TP. Huế");

    expect(mapLibreContent).not.toContain("Quảng Nam");
    expect(mapLibreContent).not.toContain("Kiên Giang");
    expect(mapLibreContent).not.toContain("Thừa Thiên Huế");
  });

  it("switches to 34-province vote layer, renders 0-vote offline fallback, and selects province card below map", async () => {
    mockGetMapMarkers.mockRejectedValueOnce(new Error("Offline"));
    mockGetLeaderboard.mockRejectedValueOnce(new Error("Leaderboard offline"));

    render(<MapShowcase />);

    fireEvent.click(screen.getByRole("button", { name: /Phủ màu 34 Tỉnh/i }));

    await waitFor(() => {
      const mapEl = screen.getByTestId("mock-maplibre");
      expect(mapEl.getAttribute("data-view-layer")).toBe("provinces");
      expect(mapEl.getAttribute("data-provinces-count")).toBe("34");
    });

    fireEvent.click(screen.getByRole("button", { name: "Select Da Nang Polygon" }));

    await waitFor(() => {
      expect(screen.getByTestId("mock-maplibre").getAttribute("data-selected-province")).toBe("DA_NANG");
      expect(screen.getByRole("heading", { name: "Đà Nẵng" })).toBeTruthy();
      expect(screen.getByText(/^0 lượt vote$/i)).toBeTruthy();
    });
  });

  it("allows authenticated user to vote on selected province card, notifies parent sync, and pre-fills provinceId when pinning", async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = { id: "u1", email: "a@b.com", fullName: "Traveler", role: "ROLE_USER" };
    mockGetMapMarkers.mockResolvedValueOnce([]);
    mockGetLeaderboard.mockResolvedValue([
      {
        rank: 1,
        provinceId: 21,
        code: "DA_NANG",
        name: "Đà Nẵng",
        region: "Trung",
        latitude: 16.0544,
        longitude: 108.2022,
        publicMemoriesCount: 5,
        votesCount: 12,
        score: 22,
        recentMemoriesDelta: 2,
        votedByCurrentUser: false,
      },
    ]);
    mockToggleVote.mockResolvedValueOnce({
      provinceId: 21,
      votesCount: 13,
      votedByCurrentUser: true,
    });

    const onVoteChanged = vi.fn();
    const onLocationSelect = vi.fn();

    render(<MapShowcase onVoteChanged={onVoteChanged} onLocationSelect={onLocationSelect} />);

    fireEvent.click(screen.getByRole("button", { name: /Phủ màu 34 Tỉnh/i }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Đà Nẵng" })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Vote tỉnh này$/i }));

    await waitFor(() => {
      expect(mockToggleVote).toHaveBeenCalledWith(21);
      expect(onVoteChanged).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/^13 lượt vote$/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /\+ Ghim kỷ niệm tại tỉnh này/i }));
    expect(onLocationSelect).toHaveBeenCalledWith({
      latitude: 16.0544,
      longitude: 108.2022,
      provinceId: 21,
    });
  });

  it("updates marker count to 0 when backend initially returns markers and later returns empty array on bounds change", async () => {
    mockGetMapMarkers
      .mockResolvedValueOnce([SAMPLE_BACKEND_MARKER])
      .mockResolvedValueOnce([]);

    render(<MapShowcase />);

    await waitFor(() => {
      expect(screen.getByText("1 địa điểm hiển thị")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: "Trigger Bounds Change" }));

    await waitFor(() => {
      expect(screen.getByText("0 địa điểm hiển thị")).toBeTruthy();
    });
  });

  it("retains demo SAMPLE_MAP_MARKERS when memoryService.getMapMarkers rejects", async () => {
    mockGetMapMarkers.mockRejectedValueOnce(new Error("Backend unreachable"));

    render(<MapShowcase />);

    await waitFor(() => {
      expect(mockGetMapMarkers).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText("15 địa điểm hiển thị")).toBeTruthy();
  });

  it("retains demo SAMPLE_MAP_MARKERS on initial load when backend returns empty array", async () => {
    mockGetMapMarkers.mockResolvedValueOnce([]);

    render(<MapShowcase />);

    await waitFor(() => {
      expect(mockGetMapMarkers).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText("15 địa điểm hiển thị")).toBeTruthy();
  });
});

describe("DestinationLeaderboard", () => {
  afterEach(() => {
    cleanup();
  });

  it("displays merged 34-province names and excludes obsolete merged names", () => {
    const { container } = render(<DestinationLeaderboard />);
    const text = container.textContent ?? "";

    expect(text).toContain("Tuyên Quang");
    expect(text).toContain("Đà Nẵng");
    expect(text).toContain("An Giang");

    expect(text).not.toContain("Quảng Nam");
    expect(text).not.toContain("Kiên Giang");
    expect(text).not.toContain("Thừa Thiên Huế");
  });
});
