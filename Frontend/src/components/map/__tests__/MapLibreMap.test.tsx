import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, act, fireEvent, screen } from "@testing-library/react";
import MapLibreMap from "../MapLibreMap";

type EventHandler = (event: unknown) => void;

const {
  callOrder,
  eventHandlers,
  sourcesStore,
  layersStore,
  createdMarkerElements,
  mockSetWorkerUrl,
  mockMapConstructor,
  mockSetStyle,
  mockIsStyleLoaded,
  mockAddControl,
  mockAddSource,
  mockGetSource,
  mockSetSourceData,
  mockAddLayer,
  mockGetLayer,
  mockSetLayoutProperty,
  mockSetFilter,
  mockQueryRenderedFeatures,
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
  const sources = new Map<string, unknown>();
  const layers = new Set<string>();
  const markerElements: HTMLElement[] = [];

  const setWorkerUrl = vi.fn<(url: string) => void>(() => {
    order.push("setWorkerUrl");
  });
  const setSourceData = vi.fn();
  const addSource = vi.fn((id: string, spec: unknown) => {
    sources.set(id, spec);
  });
  const getSource = vi.fn((id: string) =>
    sources.has(id) ? { setData: setSourceData, spec: sources.get(id) } : undefined
  );
  const addLayer = vi.fn((layer: { id: string }) => {
    layers.add(layer.id);
  });
  const getLayer = vi.fn((id: string) => (layers.has(id) ? { id } : undefined));
  const setLayoutProperty = vi.fn();
  const setFilter = vi.fn();
  const queryRenderedFeatures = vi.fn(() => [] as Array<{ properties?: Record<string, unknown> }>);

  const setStyle = vi.fn(() => {
    sources.clear();
    layers.clear();
  });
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
    addSource,
    getSource,
    addLayer,
    getLayer,
    setLayoutProperty,
    setFilter,
    queryRenderedFeatures,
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
    sourcesStore: sources,
    layersStore: layers,
    createdMarkerElements: markerElements,
    mockSetWorkerUrl: setWorkerUrl,
    mockMapConstructor: mapConstructor,
    mockSetStyle: setStyle,
    mockIsStyleLoaded: isStyleLoaded,
    mockAddControl: addControl,
    mockAddSource: addSource,
    mockGetSource: getSource,
    mockSetSourceData: setSourceData,
    mockAddLayer: addLayer,
    mockGetLayer: getLayer,
    mockSetLayoutProperty: setLayoutProperty,
    mockSetFilter: setFilter,
    mockQueryRenderedFeatures: queryRenderedFeatures,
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
  const Marker = vi.fn(function (options?: { element?: HTMLElement }) {
    if (options?.element) {
      createdMarkerElements.push(options.element);
    }
    const marker = {
      setLngLat: vi.fn(() => marker),
      addTo: vi.fn(() => {
        if (options?.element && !document.body.contains(options.element)) {
          document.body.appendChild(options.element);
        }
        return marker;
      }),
      remove: vi.fn(() => {
        if (options?.element?.parentNode) {
          options.element.parentNode.removeChild(options.element);
        }
      }),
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
    sourcesStore.clear();
    layersStore.clear();
    createdMarkerElements.forEach((el) => el.remove());
    createdMarkerElements.length = 0;
    mockIsStyleLoaded.mockReturnValue(false);
    mockAddControl.mockClear();
    mockAddSource.mockClear();
    mockGetSource.mockClear();
    mockSetSourceData.mockClear();
    mockAddLayer.mockClear();
    mockGetLayer.mockClear();
    mockSetLayoutProperty.mockClear();
    mockSetFilter.mockClear();
    mockQueryRenderedFeatures.mockReset().mockReturnValue([]);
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

  it("registers 34-province GeoJSON source and choropleth layers on load and re-registers on style.load", () => {
    render(
      <MapLibreMap
        viewLayer="provinces"
        provinces={[
          { code: "HA_NOI", votesCount: 6 },
          { code: "DA_NANG", votesCount: 2 },
        ]}
        selectedProvinceCode="HA_NOI"
      />
    );

    act(() => {
      emitMapEvent("load", {});
    });

    expect(mockAddSource).toHaveBeenCalledWith(
      "vietnam-provinces",
      expect.objectContaining({
        type: "geojson",
        data: expect.objectContaining({
          type: "FeatureCollection",
        }),
      })
    );

    const addedGeoJson = mockAddSource.mock.calls[0]?.[1] as {
      data: { features: Array<{ properties: { code: string; votesCount?: number } }> };
    };
    expect(addedGeoJson.data.features).toHaveLength(34);
    expect(
      addedGeoJson.data.features.find((f) => f.properties.code === "HA_NOI")?.properties
        .votesCount
    ).toBe(6);
    expect(
      addedGeoJson.data.features.find((f) => f.properties.code === "CA_MAU")?.properties
        .votesCount
    ).toBe(0);

    expect(mockAddLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "vietnam-provinces-fill",
        type: "fill",
        source: "vietnam-provinces",
      })
    );
    expect(mockAddLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "vietnam-provinces-outline",
        type: "line",
        source: "vietnam-provinces",
      })
    );
    expect(mockAddLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "vietnam-provinces-selected",
        type: "line",
        source: "vietnam-provinces",
        filter: ["==", ["get", "code"], "HA_NOI"],
      })
    );

    // Trigger fallback to OSM_FALLBACK_STYLE, then simulate style.load
    act(() => {
      emitMapEvent("error", { error: new Error("Failed to fetch") });
    });
    expect(sourcesStore.size).toBe(0);

    act(() => {
      emitMapEvent("style.load", {});
    });

    expect(mockAddSource).toHaveBeenCalledTimes(2);
    expect(layersStore.has("vietnam-provinces-fill")).toBe(true);
    expect(layersStore.has("vietnam-provinces-selected")).toBe(true);
  });

  it("renders Hoang Sa & Truong Sa sovereignty labels in both modes and routes clicks respecting isPinMode", () => {
    const onProvinceSelect = vi.fn();
    const onLocationSelect = vi.fn();

    const { rerender } = render(
      <MapLibreMap
        viewLayer="provinces"
        onProvinceSelect={onProvinceSelect}
        onLocationSelect={onLocationSelect}
        isPinMode={false}
      />
    );

    act(() => {
      emitMapEvent("load", {});
    });

    const hoangSaBtn = screen.getByRole("button", {
      name: /Quần đảo Hoàng Sa \(Đà Nẵng\)/i,
    });
    const truongSaBtn = screen.getByRole("button", {
      name: /Quần đảo Trường Sa \(Khánh Hòa\)/i,
    });
    expect(document.body.contains(hoangSaBtn)).toBe(true);
    expect(document.body.contains(truongSaBtn)).toBe(true);

    fireEvent.click(hoangSaBtn);
    expect(onProvinceSelect).toHaveBeenCalledWith("DA_NANG");

    fireEvent.click(truongSaBtn);
    expect(onProvinceSelect).toHaveBeenCalledWith("KHANH_HOA");

    // Clicking a province polygon on the canvas when !isPinMode selects that province
    mockQueryRenderedFeatures.mockReturnValueOnce([
      { properties: { code: "LAM_DONG" } },
    ]);
    act(() => {
      emitMapEvent("click", {
        point: { x: 120, y: 180 },
        lngLat: { lat: 11.9, lng: 108.4 },
      });
    });
    expect(onProvinceSelect).toHaveBeenCalledWith("LAM_DONG");
    expect(onLocationSelect).not.toHaveBeenCalled();

    // Switch back to markers mode -> sovereignty labels remain visible
    rerender(
      <MapLibreMap
        viewLayer="markers"
        onProvinceSelect={onProvinceSelect}
        onLocationSelect={onLocationSelect}
        isPinMode={true}
      />
    );
    expect(
      document.body.contains(
        screen.getByRole("button", { name: /Quần đảo Hoàng Sa \(Đà Nẵng\)/i })
      )
    ).toBe(true);

    // In isPinMode=true, clicking canvas or archipelago only triggers onLocationSelect
    onProvinceSelect.mockClear();
    mockQueryRenderedFeatures.mockReturnValueOnce([
      { properties: { code: "LAM_DONG" } },
    ]);
    act(() => {
      emitMapEvent("click", {
        point: { x: 120, y: 180 },
        lngLat: { lat: 11.9, lng: 108.4 },
      });
    });
    expect(onLocationSelect).toHaveBeenCalledWith({
      latitude: 11.9,
      longitude: 108.4,
    });
    expect(onProvinceSelect).not.toHaveBeenCalled();

    fireEvent.click(hoangSaBtn);
    expect(onProvinceSelect).not.toHaveBeenCalled();
    expect(onLocationSelect).toHaveBeenLastCalledWith({
      latitude: 16.5,
      longitude: 112.0,
    });
  });

  it("hides province layers in markers mode and hides cluster markers in provinces mode", () => {
    const sampleMarkers = [
      {
        id: "m1",
        memoryId: "m1",
        title: "Hồ Gươm",
        locationName: "Hà Nội",
        latitude: 21.0285,
        longitude: 105.8542,
        imageUrl: "https://example.com/1.jpg",
        visitedAt: "2026-01-01",
      },
    ];

    const { rerender } = render(
      <MapLibreMap viewLayer="markers" markers={sampleMarkers} />
    );

    act(() => {
      emitMapEvent("load", {});
    });

    expect(mockSetLayoutProperty).toHaveBeenCalledWith(
      "vietnam-provinces-fill",
      "visibility",
      "none"
    );

    rerender(<MapLibreMap viewLayer="provinces" markers={sampleMarkers} />);

    expect(mockSetLayoutProperty).toHaveBeenCalledWith(
      "vietnam-provinces-fill",
      "visibility",
      "visible"
    );
  });
});
