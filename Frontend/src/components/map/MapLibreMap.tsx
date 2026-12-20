import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Map,
  Marker,
  NavigationControl,
  Popup,
  setWorkerUrl,
  type GeoJSONSource,
  type StyleSpecification,
  type MapMouseEvent,
  type ErrorEvent,
} from "maplibre-gl";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";
import { useMapCluster, type MapClusterItem } from "../../hooks/useMapCluster";
import { VIETNAM_34_PROVINCES_GEOJSON } from "../../data/vietnam34ProvincesGeoJson";
import type { ClusterProperties } from "supercluster";
import type { MemoryMapMarkerResponse } from "../../types";

export type MapViewLayer = "markers" | "provinces";

export interface ProvinceLayerStat {
  provinceId?: number;
  code: string;
  name?: string;
  votesCount: number;
  publicMemoriesCount?: number;
  votedByCurrentUser?: boolean;
}

const SOVEREIGNTY_ARCHIPELAGOS = [
  {
    id: "hoang-sa",
    label: "Quần đảo Hoàng Sa (Đà Nẵng)",
    provinceCode: "DA_NANG",
    lng: 112.0,
    lat: 16.5,
  },
  {
    id: "truong-sa",
    label: "Quần đảo Trường Sa (Khánh Hòa)",
    provinceCode: "KHANH_HOA",
    lng: 114.2,
    lat: 10.5,
  },
] as const;

const PROVINCES_SOURCE_ID = "vietnam-provinces";
const PROVINCES_FILL_LAYER_ID = "vietnam-provinces-fill";
const PROVINCES_OUTLINE_LAYER_ID = "vietnam-provinces-outline";
const PROVINCES_SELECTED_LAYER_ID = "vietnam-provinces-selected";

export interface MapLibreMapProps {
  markers?: MemoryMapMarkerResponse[];
  initialMarkers?: MemoryMapMarkerResponse[];
  onBoundsChange?: (bounds: {
    minLng: number;
    minLat: number;
    maxLng: number;
    maxLat: number;
  }) => void;
  onLocationSelect?: (coords: { latitude: number; longitude: number }) => void;
  selectedCoords?: { latitude: number; longitude: number } | null;
  isPinMode?: boolean;
  className?: string;
  onMarkerClick?: (marker: MemoryMapMarkerResponse) => void;
  flyToCoords?: { latitude: number; longitude: number; zoom?: number } | null;
  viewLayer?: MapViewLayer;
  provinces?: ProvinceLayerStat[];
  selectedProvinceCode?: string | null;
  onProvinceSelect?: (provinceCode: string) => void;
}

// Vietnam Center and Bounds (wide enough for 16:9 desktop canvases to fit Lũng Cú -> Cà Mau + islands)
const VIETNAM_CENTER: [number, number] = [108.0, 16.0];
const VIETNAM_ZOOM = 4.0;
const VIETNAM_MAX_BOUNDS: [[number, number], [number, number]] = [
  [88.0, 3.0],
  [126.0, 28.0],
];

const CARTO_POSITRON_STYLE = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

const OSM_FALLBACK_STYLE: StyleSpecification = {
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
};

function isClusterFeature(
  feature: MapClusterItem
): feature is MapClusterItem & { properties: ClusterProperties } {
  return Boolean(
    feature.properties &&
      "cluster" in feature.properties &&
      feature.properties.cluster === true
  );
}

function isSafeImageUrl(url?: string): boolean {
  if (!url || typeof url !== "string") return false;
  if (url.startsWith("data:image/")) return true;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function buildProvincesGeoJsonWithVotes(provinces?: ProvinceLayerStat[]) {
  const votesByCode: Record<string, number> = Object.create(null) as Record<string, number>;
  provinces?.forEach((province) => {
    votesByCode[province.code] = province.votesCount;
  });

  return {
    type: "FeatureCollection" as const,
    features: VIETNAM_34_PROVINCES_GEOJSON.features.map((feature) => ({
      ...feature,
      properties: {
        ...feature.properties,
        votesCount: votesByCode[feature.properties.code] ?? 0,
      },
    })),
  };
}

export const MapLibreMap: React.FC<MapLibreMapProps> = ({
  markers,
  initialMarkers = [],
  onBoundsChange,
  onLocationSelect,
  selectedCoords,
  isPinMode = false,
  className = "w-full h-full min-h-[460px]",
  onMarkerClick,
  flyToCoords,
  viewLayer = "markers",
  provinces,
  selectedProvinceCode = null,
  onProvinceSelect,
}) => {
  const effectiveMarkers = markers ?? initialMarkers;
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const activeMarkersRef = useRef<Marker[]>([]);
  const sovereigntyMarkersRef = useRef<Marker[]>([]);
  const selectedPinMarkerRef = useRef<Marker | null>(null);
  const activePopupRef = useRef<Popup | null>(null);
  const boundsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [mapZoom, setMapZoom] = useState<number>(VIETNAM_ZOOM);
  const [mapBounds, setMapBounds] = useState<[number, number, number, number] | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  // Smooth camera navigation when flyToCoords changes
  useEffect(() => {
    if (flyToCoords && mapRef.current && isMapLoaded) {
      mapRef.current.flyTo({
        center: [flyToCoords.longitude, flyToCoords.latitude],
        zoom: flyToCoords.zoom ?? 12,
        duration: 1500,
        essential: true,
      });
    }
  }, [flyToCoords, isMapLoaded]);

  // Client-side clustering with Supercluster
  const { clusters, getClusterExpansionZoom } = useMapCluster(
    effectiveMarkers,
    mapBounds,
    mapZoom,
    { radius: 55, maxZoom: 16, minPoints: 2 }
  );

  // Debounced bounds reporter
  const reportBoundsChange = useCallback(() => {
    if (!mapRef.current) return;
    const b = mapRef.current.getBounds();
    const boundsArray: [number, number, number, number] = [
      b.getWest(),
      b.getSouth(),
      b.getEast(),
      b.getNorth(),
    ];
    setMapBounds(boundsArray);
    setMapZoom(mapRef.current.getZoom());

    if (onBoundsChange) {
      if (boundsTimeoutRef.current) {
        clearTimeout(boundsTimeoutRef.current);
      }
      boundsTimeoutRef.current = setTimeout(() => {
        onBoundsChange({
          minLng: boundsArray[0],
          minLat: boundsArray[1],
          maxLng: boundsArray[2],
          maxLat: boundsArray[3],
        });
      }, 300);
    }
  }, [onBoundsChange]);

  const onLocationSelectRef = useRef(onLocationSelect);
  useEffect(() => {
    onLocationSelectRef.current = onLocationSelect;
  }, [onLocationSelect]);

  const reportBoundsChangeRef = useRef(reportBoundsChange);
  useEffect(() => {
    reportBoundsChangeRef.current = reportBoundsChange;
  }, [reportBoundsChange]);

  const isPinModeRef = useRef(isPinMode);
  useEffect(() => {
    isPinModeRef.current = isPinMode;
  }, [isPinMode]);

  const viewLayerRef = useRef<MapViewLayer>(viewLayer);
  const provincesRef = useRef<ProvinceLayerStat[] | undefined>(provinces);
  const selectedProvinceCodeRef = useRef<string | null | undefined>(selectedProvinceCode);
  const onProvinceSelectRef = useRef(onProvinceSelect);
  useEffect(() => {
    onProvinceSelectRef.current = onProvinceSelect;
  }, [onProvinceSelect]);

  const syncProvinceLayers = useCallback((map: Map) => {
    const data = buildProvincesGeoJsonWithVotes(provincesRef.current);
    const visibility = viewLayerRef.current === "provinces" ? "visible" : "none";
    const selectedCode = selectedProvinceCodeRef.current ?? "";

    const existingSource = map.getSource(PROVINCES_SOURCE_ID) as GeoJSONSource | undefined;
    if (!existingSource) {
      map.addSource(PROVINCES_SOURCE_ID, {
        type: "geojson",
        data: data as unknown as GeoJSON.FeatureCollection,
      });
    } else if (typeof existingSource.setData === "function") {
      existingSource.setData(data as unknown as GeoJSON.FeatureCollection);
    }

    if (!map.getLayer(PROVINCES_FILL_LAYER_ID)) {
      map.addLayer({
        id: PROVINCES_FILL_LAYER_ID,
        type: "fill",
        source: PROVINCES_SOURCE_ID,
        layout: { visibility },
        paint: {
          "fill-color": [
            "step",
            ["coalesce", ["get", "votesCount"], 0],
            "#CBD5E1",
            1,
            "#FDE047",
            3,
            "#FB923C",
            6,
            "#DC2626",
          ],
          "fill-opacity": 0.65,
        },
      });
    }

    if (!map.getLayer(PROVINCES_OUTLINE_LAYER_ID)) {
      map.addLayer({
        id: PROVINCES_OUTLINE_LAYER_ID,
        type: "line",
        source: PROVINCES_SOURCE_ID,
        layout: { visibility },
        paint: {
          "line-color": "#FFFFFF",
          "line-width": 1.25,
          "line-opacity": 0.9,
        },
      });
    }

    if (!map.getLayer(PROVINCES_SELECTED_LAYER_ID)) {
      map.addLayer({
        id: PROVINCES_SELECTED_LAYER_ID,
        type: "line",
        source: PROVINCES_SOURCE_ID,
        filter: ["==", ["get", "code"], selectedCode],
        layout: { visibility },
        paint: {
          "line-color": "#0F172A",
          "line-width": 2.75,
        },
      });
    } else {
      map.setFilter(PROVINCES_SELECTED_LAYER_ID, ["==", ["get", "code"], selectedCode]);
    }

    map.setLayoutProperty(PROVINCES_FILL_LAYER_ID, "visibility", visibility);
    map.setLayoutProperty(PROVINCES_OUTLINE_LAYER_ID, "visibility", visibility);
    map.setLayoutProperty(PROVINCES_SELECTED_LAYER_ID, "visibility", visibility);
  }, []);

  const syncProvinceLayersRef = useRef(syncProvinceLayers);
  useEffect(() => {
    syncProvinceLayersRef.current = syncProvinceLayers;
  }, [syncProvinceLayers]);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (typeof window !== "undefined") {
      setWorkerUrl(maplibreWorkerUrl);
    }

    let fallbackTriggered = false;
    const map = new Map({
      container: mapContainerRef.current,
      style: CARTO_POSITRON_STYLE,
      center: VIETNAM_CENTER,
      zoom: VIETNAM_ZOOM,
      minZoom: 3.5,
      maxZoom: 18,
      maxBounds: VIETNAM_MAX_BOUNDS,
      attributionControl: { compact: true },
    });

    mapRef.current = map;

    // Navigation controls: Zoom in/out, Compass
    map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");

    map.on("load", () => {
      setIsMapLoaded(true);
      syncProvinceLayersRef.current(map);
      reportBoundsChangeRef.current();
    });

    map.on("style.load", () => {
      syncProvinceLayersRef.current(map);
    });

    map.on("error", (e: ErrorEvent) => {
      // Fall back to OSM raster style when the initial style fails to load
      // (including generic network/fetch errors before style finishes loading)
      if (!fallbackTriggered && e.error && !map.isStyleLoaded()) {
        fallbackTriggered = true;
        map.setStyle(OSM_FALLBACK_STYLE);
      }
    });

    map.on("moveend", () => {
      reportBoundsChangeRef.current();
    });

    map.on("zoomend", () => {
      reportBoundsChangeRef.current();
    });

    // Guard onLocationSelect: isPinMode takes precedence over province selection
    map.on("click", (e: MapMouseEvent) => {
      if (isPinModeRef.current) {
        const coords = { latitude: e.lngLat.lat, longitude: e.lngLat.lng };
        if (onLocationSelectRef.current) {
          onLocationSelectRef.current(coords);
        }
        return;
      }

      if (
        viewLayerRef.current === "provinces" &&
        e.point &&
        typeof map.queryRenderedFeatures === "function" &&
        map.getLayer(PROVINCES_FILL_LAYER_ID)
      ) {
        const features = map.queryRenderedFeatures(e.point, {
          layers: [PROVINCES_FILL_LAYER_ID],
        });
        const provinceCode = features?.[0]?.properties?.code;
        if (typeof provinceCode === "string" && provinceCode) {
          onProvinceSelectRef.current?.(provinceCode);
        }
      }
    });

    map.on("mousemove", (e: MapMouseEvent) => {
      if (isPinModeRef.current) {
        map.getCanvas().style.cursor = "crosshair";
        return;
      }
      if (
        viewLayerRef.current === "provinces" &&
        e.point &&
        typeof map.queryRenderedFeatures === "function" &&
        map.getLayer(PROVINCES_FILL_LAYER_ID)
      ) {
        const features = map.queryRenderedFeatures(e.point, {
          layers: [PROVINCES_FILL_LAYER_ID],
        });
        map.getCanvas().style.cursor = features.length > 0 ? "pointer" : "";
      } else {
        map.getCanvas().style.cursor = "";
      }
    });

    // Resize observer to ensure full responsiveness
    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    if (mapContainerRef.current) {
      resizeObserver.observe(mapContainerRef.current);
    }

    return () => {
      resizeObserver.disconnect();
      if (boundsTimeoutRef.current) {
        clearTimeout(boundsTimeoutRef.current);
      }
      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }
      sovereigntyMarkersRef.current.forEach((marker) => marker.remove());
      sovereigntyMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Sync province choropleth layer data, visibility, and active border
  useEffect(() => {
    viewLayerRef.current = viewLayer;
    provincesRef.current = provinces;
    selectedProvinceCodeRef.current = selectedProvinceCode;
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;
    syncProvinceLayers(map);
  }, [viewLayer, provinces, selectedProvinceCode, isMapLoaded, syncProvinceLayers]);

  // Render Hoang Sa & Truong Sa sovereignty archipelago labels in both view modes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    sovereigntyMarkersRef.current.forEach((marker) => marker.remove());
    sovereigntyMarkersRef.current = [];

    SOVEREIGNTY_ARCHIPELAGOS.forEach((arch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("aria-label", arch.label);
      btn.dataset.archipelagoId = arch.id;
      btn.dataset.provinceCode = arch.provinceCode;
      btn.className =
        "flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-slate-800 border border-sky-200 shadow-sm hover:bg-sky-50 hover:border-sky-400 transition-colors cursor-pointer whitespace-nowrap";

      const dot = document.createElement("span");
      dot.className = "w-2 h-2 rounded-full bg-sky-500 shrink-0";
      const text = document.createElement("span");
      text.textContent = arch.label;

      btn.appendChild(dot);
      btn.appendChild(text);

      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isPinModeRef.current) {
          onLocationSelectRef.current?.({ latitude: arch.lat, longitude: arch.lng });
          return;
        }
        onProvinceSelectRef.current?.(arch.provinceCode);
      });

      const marker = new Marker({ element: btn, anchor: "center" })
        .setLngLat([arch.lng, arch.lat])
        .addTo(map);
      sovereigntyMarkersRef.current.push(marker);
    });

    return () => {
      sovereigntyMarkersRef.current.forEach((marker) => marker.remove());
      sovereigntyMarkersRef.current = [];
    };
  }, [isMapLoaded]);

  // Update cursor based on pinMode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().style.cursor = isPinMode ? "crosshair" : "";
  }, [isPinMode]);

  // Render selected coordinates pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    if (selectedPinMarkerRef.current) {
      selectedPinMarkerRef.current.remove();
      selectedPinMarkerRef.current = null;
    }

    if (selectedCoords) {
      const el = document.createElement("div");
      el.className = "travel-selected-pin flex flex-col items-center select-none cursor-pointer";

      const pinIconBox = document.createElement("div");
      pinIconBox.className = "relative flex items-center justify-center";

      const pingRing = document.createElement("div");
      pingRing.className = "absolute w-8 h-8 rounded-full bg-orange-500/30 animate-ping";

      const pinCircle = document.createElement("div");
      pinCircle.className =
        "w-8 h-8 rounded-full bg-[#ff4d1a] border-2 border-white shadow-xl flex items-center justify-center text-white text-sm font-bold";
      pinCircle.textContent = "📍";

      pinIconBox.appendChild(pingRing);
      pinIconBox.appendChild(pinCircle);

      const label = document.createElement("div");
      label.className =
        "mt-1 bg-neutral-900 text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow";
      label.textContent = "Điểm đã chọn";

      el.appendChild(pinIconBox);
      el.appendChild(label);

      const marker = new Marker({ element: el, anchor: "bottom" })
        .setLngLat([selectedCoords.longitude, selectedCoords.latitude])
        .addTo(map);

      selectedPinMarkerRef.current = marker;
    }
  }, [selectedCoords, isMapLoaded]);

  // Render clustered markers & points
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isMapLoaded) return;

    // Dismiss any open popup so orphaned popups do not float across cluster re-aggregations
    if (activePopupRef.current) {
      activePopupRef.current.remove();
      activePopupRef.current = null;
    }

    // Clear existing markers
    activeMarkersRef.current.forEach((marker) => marker.remove());
    activeMarkersRef.current = [];

    if (viewLayer === "provinces") return;

    // Add new markers from supercluster output
    clusters.forEach((feature) => {
      const [lng, lat] = feature.geometry.coordinates;

      if (isClusterFeature(feature)) {
        const clusterId = feature.properties.cluster_id;
        const count = feature.properties.point_count || 2;
        const countAbbrev = feature.properties.point_count_abbreviated ?? count;

        let sizeStyle = "w-10 h-10 text-xs";
        if (count > 50) {
          sizeStyle = "w-14 h-14 text-sm font-black";
        } else if (count > 10) {
          sizeStyle = "w-12 h-12 text-xs font-bold";
        }

        const el = document.createElement("div");
        el.className = "travel-cluster-node cursor-pointer select-none";

        const badge = document.createElement("div");
        badge.className = `${sizeStyle} rounded-full bg-gradient-to-tr from-[#ff4d1a] to-[#ff7a45] text-white flex items-center justify-center shadow-lg shadow-orange-500/30 ring-4 ring-white/90 hover:scale-110 active:scale-95 transition-all duration-200`;

        const span = document.createElement("span");
        span.textContent = String(countAbbrev);
        badge.appendChild(span);
        el.appendChild(badge);

        el.addEventListener("click", (e) => {
          e.stopPropagation();
          const nextZoom = getClusterExpansionZoom(clusterId);
          map.easeTo({
            center: [lng, lat],
            zoom: Math.min(nextZoom, 18),
            duration: 500,
          });
        });

        const marker = new Marker({ element: el })
          .setLngLat([lng, lat])
          .addTo(map);

        activeMarkersRef.current.push(marker);
      } else {
        // Individual Memory Marker
        const markerProps = feature.properties as MemoryMapMarkerResponse;

        const el = document.createElement("div");
        el.className =
          "travel-point-node group relative flex items-center justify-center cursor-pointer select-none";

        const thumbWrapper = document.createElement("div");
        thumbWrapper.className =
          "w-8 h-8 rounded-full bg-white border-2 border-[#ff4d1a] shadow-md flex items-center justify-center overflow-hidden hover:scale-110 active:scale-95 transition-all duration-200";

        if (isSafeImageUrl(markerProps.coverThumbnailUrl)) {
          const img = document.createElement("img");
          img.src = markerProps.coverThumbnailUrl!;
          img.alt = markerProps.title || "";
          img.className = "w-full h-full object-cover";
          thumbWrapper.appendChild(img);
        } else {
          const iconSpan = document.createElement("span");
          iconSpan.className = "text-xs";
          iconSpan.textContent = "📸";
          thumbWrapper.appendChild(iconSpan);
        }

        const hoverTooltip = document.createElement("div");
        hoverTooltip.className =
          "absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-md bg-neutral-900/85 backdrop-blur text-[10px] text-white font-medium opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-sm z-20";
        hoverTooltip.textContent = markerProps.title || "Kỷ niệm";

        el.appendChild(thumbWrapper);
        el.appendChild(hoverTooltip);

        el.addEventListener("click", (e) => {
          e.stopPropagation();

          if (onMarkerClick) {
            onMarkerClick(markerProps);
          }

          // Build safe DOM tree for Popup (XSS protection)
          const popupContainer = document.createElement("div");
          popupContainer.className = "p-3 max-w-[220px] font-sans text-neutral-800";

          if (isSafeImageUrl(markerProps.coverThumbnailUrl)) {
            const imgBox = document.createElement("div");
            imgBox.className =
              "aspect-[16/10] w-full overflow-hidden rounded-lg mb-2 bg-neutral-100 shadow-inner";
            const img = document.createElement("img");
            img.src = markerProps.coverThumbnailUrl!;
            img.alt = markerProps.title || "";
            img.className = "w-full h-full object-cover";
            imgBox.appendChild(img);
            popupContainer.appendChild(imgBox);
          }

          const titleEl = document.createElement("h4");
          titleEl.className =
            "font-bold text-sm text-neutral-900 leading-snug line-clamp-1";
          titleEl.textContent = markerProps.title || "Kỷ niệm chuyến đi";
          popupContainer.appendChild(titleEl);

          const locEl = document.createElement("p");
          locEl.className =
            "text-xs text-neutral-500 mt-1 flex items-center gap-1";
          const locIcon = document.createElement("span");
          locIcon.textContent = "📍";
          const locName = document.createElement("span");
          locName.textContent = markerProps.provinceName || "Việt Nam";
          locEl.appendChild(locIcon);
          locEl.appendChild(locName);
          popupContainer.appendChild(locEl);

          if (markerProps.visitedAt) {
            const dateEl = document.createElement("p");
            dateEl.className = "text-[11px] text-neutral-400 mt-1";
            dateEl.textContent = `🗓️ ${markerProps.visitedAt}`;
            popupContainer.appendChild(dateEl);
          }

          // Dismiss any previous popup before creating new one
          if (activePopupRef.current) {
            activePopupRef.current.remove();
          }

          const popup = new Popup({
            offset: 16,
            closeButton: true,
            closeOnClick: true,
            className: "travel-marker-popup",
          })
            .setLngLat([lng, lat])
            .setDOMContent(popupContainer)
            .addTo(map);

          popup.on("close", () => {
            if (activePopupRef.current === popup) {
              activePopupRef.current = null;
            }
          });

          activePopupRef.current = popup;
        });

        const marker = new Marker({ element: el })
          .setLngLat([lng, lat])
          .addTo(map);

        activeMarkersRef.current.push(marker);
      }
    });
  }, [clusters, viewLayer, isMapLoaded, getClusterExpansionZoom, onMarkerClick]);

  return (
    <div className={`relative overflow-hidden rounded-2xl ${className}`}>
      {/* MapLibre WebGL Canvas Container */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[460px]" />

      {/* Province Vote Choropleth Legend */}
      {viewLayer === "provinces" && (
        <div className="absolute bottom-3 left-3 z-10 bg-white/95 backdrop-blur rounded-xl border border-slate-200 px-3 py-2 shadow-sm text-[11px] text-slate-700 pointer-events-none">
          <div className="font-semibold text-slate-900 mb-1.5">Lượt vote cộng đồng</div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#CBD5E1] border border-slate-300" />
              0 vote
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#FDE047] border border-amber-300" />
              1–2 vote
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#FB923C] border border-orange-400" />
              3–5 vote
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#DC2626] border border-red-700" />
              6+ vote
            </span>
          </div>
        </div>
      )}

      {/* Pin Mode Overlay Indicator */}
      {isPinMode && (
        <div className="absolute top-4 left-4 z-10 bg-neutral-900/90 backdrop-blur text-white text-xs px-3.5 py-1.5 rounded-full font-medium shadow-lg flex items-center gap-2 border border-white/10 animate-fade-in pointer-events-none">
          <span className="w-2 h-2 rounded-full bg-[#ff4d1a] animate-pulse"></span>
          <span>Chế độ ghim: Bấm vào vị trí trên bản đồ để chọn toạ độ</span>
        </div>
      )}
    </div>
  );
};

export default MapLibreMap;
