import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, act } from "@testing-library/react";
import MapLibreMap from "../MapLibreMap";

type EventHandler = (event: unknown) => void;

const {
  callOrder,
  eventHandlers,
  mockSetWorkerUrl,
  mockMapConstructor,
  mockSetStyle,
  mockIsStyleLoaded,
  mockAddControl,
  mockResize,
  mockRemove,
  mockGetCanvas,
  mockGetBounds,
  mockGetZoom,
  mockFlyTo,
  mockEaseTo,
} = vi.hoisted(() => {
  const handlers = new Map<string, EventHandler[]>();
  const order: string[] = [];

  const setWorkerUrl = vi.fn<(url: string) => void>(() => {
    order.push("setWorkerUrl");
  });
  const setStyle = vi.fn();
  const isStyleLoaded = vi.fn(() => false);
  const addControl = vi.fn();
  const resize = vi.fn();
  const remove = vi.fn();
  const getCanvas = vi.fn(() => ({ style: { cursor: "" } }));
  const getBounds = vi.fn(() => ({
    getWest: () => 100,
    getSouth: () => 8,
    getEast: () => 110,
    getNorth: () => 23,
  }));
  const getZoom = vi.fn(() => 5.5);
  const flyTo = vi.fn();
  const easeTo = vi.fn();

  const mapInstance = {
    addControl,
    on: vi.fn((event: string, handler: EventHandler) => {
      const list = handlers.get(event) ?? [];
      list.push(handler);
      handlers.set(event, list);
      return mapInstance;
    }),
    setStyle,
    isStyleLoaded,
    resize,
    remove,
    getCanvas,
    getBounds,
    getZoom,
    flyTo,
    easeTo,
  };

  const mapConstructor = vi.fn(function () {
    order.push("Map");
    return mapInstance;
  });

  return {
    callOrder: order,
    eventHandlers: handlers,
    mockSetWorkerUrl: setWorkerUrl,
    mockMapConstructor: mapConstructor,
    mockSetStyle: setStyle,
    mockIsStyleLoaded: isStyleLoaded,
    mockAddControl: addControl,
    mockResize: resize,
    mockRemove: remove,
    mockGetCanvas: getCanvas,
    mockGetBounds: getBounds,
    mockGetZoom: getZoom,
    mockFlyTo: flyTo,
    mockEaseTo: easeTo,
  };
});

vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?url", () => ({
  default: "/assets/maplibre-gl-worker.mjs",
}));

vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));

vi.mock("maplibre-gl", () => {
  const NavigationControl = vi.fn(function () {
    return {};
  });
  const Marker = vi.fn(function () {
    const marker = {
      setLngLat: vi.fn(() => marker),
      addTo: vi.fn(() => marker),
      remove: vi.fn(),
    };
    return marker;
  });
  const Popup = vi.fn(function () {
    const popup = {
      setLngLat: vi.fn(() => popup),
      setDOMContent: vi.fn(() => popup),
      addTo: vi.fn(() => popup),
      on: vi.fn(() => popup),
      remove: vi.fn(),
    };
    return popup;
  });

  return {
    Map: mockMapConstructor,
    Marker,
    NavigationControl,
    Popup,
    setWorkerUrl: mockSetWorkerUrl,
  };
});

function emitMapEvent(event: string, payload: unknown): void {
  const handlers = eventHandlers.get(event) ?? [];
  handlers.forEach((handler) => handler(payload));
}

describe("MapLibreMap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    callOrder.length = 0;
    eventHandlers.clear();
    mockIsStyleLoaded.mockReturnValue(false);
    mockAddControl.mockClear();
    mockResize.mockClear();
    mockRemove.mockClear();
    mockGetCanvas.mockClear();
    mockGetBounds.mockClear();
    mockGetZoom.mockClear();
    mockFlyTo.mockClear();
    mockEaseTo.mockClear();

    vi.stubGlobal(
      "ResizeObserver",
      vi.fn(function () {
        return {
          observe: vi.fn(),
          unobserve: vi.fn(),
          disconnect: vi.fn(),
        };
      })
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("configures MapLibre worker URL before constructing Map", () => {
    render(<MapLibreMap />);

    expect(mockSetWorkerUrl).toHaveBeenCalledTimes(1);
    const workerUrl = mockSetWorkerUrl.mock.calls[0]?.[0];
    expect(typeof workerUrl).toBe("string");
    expect(workerUrl.length).toBeGreaterThan(0);
    expect(callOrder).toEqual(["setWorkerUrl", "Map"]);
  });

  it("falls back to OSM_FALLBACK_STYLE when initial style fails with generic network error", () => {
    mockIsStyleLoaded.mockReturnValue(false);
    render(<MapLibreMap />);

    act(() => {
      emitMapEvent("error", { error: new Error("Failed to fetch") });
    });

    expect(mockSetStyle).toHaveBeenCalledTimes(1);
    expect(mockSetStyle).toHaveBeenCalledWith({
      version: 8,
      sources: {
        "osm-raster": {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: "&copy; OpenStreetMap contributors",
        },
      },
      layers: [
        {
          id: "osm-raster-layer",
          type: "raster",
          source: "osm-raster",
          minzoom: 0,
          maxzoom: 19,
        },
      ],
    });
  });

  it("does not fall back when style is already loaded or error is absent", () => {
    mockIsStyleLoaded.mockReturnValue(true);
    render(<MapLibreMap />);

    act(() => {
      emitMapEvent("error", { error: new Error("Tile failed") });
    });

    mockIsStyleLoaded.mockReturnValue(false);
    act(() => {
      emitMapEvent("error", {});
    });

    expect(mockSetStyle).not.toHaveBeenCalled();
  });

  it("only triggers onLocationSelect when isPinMode is true", () => {
    const onLocationSelect = vi.fn();
    const { rerender } = render(
      <MapLibreMap isPinMode={false} onLocationSelect={onLocationSelect} />
    );

    act(() => {
      emitMapEvent("click", { lngLat: { lat: 21.0, lng: 105.8 } });
    });
    expect(onLocationSelect).not.toHaveBeenCalled();

    rerender(<MapLibreMap isPinMode={true} onLocationSelect={onLocationSelect} />);

    act(() => {
      emitMapEvent("click", { lngLat: { lat: 21.0, lng: 105.8 } });
    });
    expect(onLocationSelect).toHaveBeenCalledTimes(1);
    expect(onLocationSelect).toHaveBeenCalledWith({
      latitude: 21.0,
      longitude: 105.8,
    });
  });
});
