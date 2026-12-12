import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";
import type { MemoryMapMarkerResponse } from "../../types";

const { mockGetMapMarkers } = vi.hoisted(() => ({
  mockGetMapMarkers: vi.fn(),
}));

vi.mock("../../services/memoryService", () => ({
  memoryService: {
    getMapMarkers: mockGetMapMarkers,
  },
}));

vi.mock("../map/MapLibreMap", () => ({
  MapLibreMap: ({
    markers = [],
    onBoundsChange,
  }: {
    markers?: MemoryMapMarkerResponse[];
    onBoundsChange?: (bounds: {
      minLng: number;
      minLat: number;
      maxLng: number;
      maxLat: number;
    }) => void;
  }) => (
    <div data-testid="mock-maplibre">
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
  });

  afterEach(() => {
    cleanup();
  });

  it("displays merged 34-province names and excludes obsolete merged names in demo markers and SVG mode", async () => {
    mockGetMapMarkers.mockRejectedValueOnce(new Error("Network offline"));

    const { container } = render(<MapShowcase />);

    await waitFor(() => {
      expect(mockGetMapMarkers).toHaveBeenCalledTimes(1);
    });

    const mapLibreContent = screen.getByTestId("mock-maplibre").textContent ?? "";
    expect(mapLibreContent).toContain("Tuyên Quang");
    expect(mapLibreContent).toContain("Đà Nẵng");
    expect(mapLibreContent).toContain("An Giang");
    expect(mapLibreContent).toContain("TP. Huế");

    expect(mapLibreContent).not.toContain("Quảng Nam");
    expect(mapLibreContent).not.toContain("Kiên Giang");
    expect(mapLibreContent).not.toContain("Thừa Thiên Huế");

    // Switch to SVG mode and check landmark provinces
    fireEvent.click(screen.getByRole("button", { name: /Bản đồ Nghệ thuật SVG/i }));

    fireEvent.click(screen.getByText("Hà Giang"));
    expect(screen.getByText("Tuyên Quang")).toBeTruthy();

    fireEvent.click(screen.getByText("Đà Nẵng & Hội An"));
    expect(screen.getByText("Đà Nẵng")).toBeTruthy();
    expect(container.textContent).not.toContain("Quảng Nam");

    fireEvent.click(screen.getByText("Phú Quốc"));
    expect(screen.getByText("An Giang")).toBeTruthy();
    expect(container.textContent).not.toContain("Kiên Giang");
    expect(container.textContent).not.toContain("Thừa Thiên Huế");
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

  it("calls onLocationSelect with landmark coordinates instead of alert in SVG mode", async () => {
    mockGetMapMarkers.mockRejectedValueOnce(new Error("Offline"));
    const onLocationSelect = vi.fn();
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    render(<MapShowcase onLocationSelect={onLocationSelect} />);

    fireEvent.click(screen.getByRole("button", { name: /Bản đồ Nghệ thuật SVG/i }));
    fireEvent.click(screen.getByText("Phú Quốc"));
    fireEvent.click(screen.getByRole("button", { name: /\+ Thêm ảnh tại đây/i }));

    expect(alertSpy).not.toHaveBeenCalled();
    expect(onLocationSelect).toHaveBeenCalledTimes(1);
    expect(onLocationSelect).toHaveBeenCalledWith({
      latitude: expect.any(Number),
      longitude: expect.any(Number),
    });

    alertSpy.mockRestore();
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
