#!/usr/bin/env python3
"""
Builds a lightweight, Douglas-Peucker simplified 34-province Vietnam GeoJSON TypeScript module
aligned 1-to-1 with Backend ProvinceDataSeeder.java.
"""
from __future__ import annotations

import json
import math
import os
import tempfile
import unicodedata
import urllib.request
from pathlib import Path
from typing import Any

SOURCE_URL = "https://raw.githubusercontent.com/lamngockhuong/vietnam-3d-map/main/data/vietnam-provinces.geojson"

CANONICAL_34_PROVINCES = [
    # Miền Bắc (15)
    (1, "HA_NOI", "Hà Nội", "Bắc", 21.0285, 105.8542),
    (2, "CAO_BANG", "Cao Bằng", "Bắc", 22.6669, 106.2639),
    (3, "TUYEN_QUANG", "Tuyên Quang", "Bắc", 21.8231, 105.2144),
    (4, "DIEN_BIEN", "Điện Biên", "Bắc", 21.3869, 103.0231),
    (5, "LAI_CHAU", "Lai Châu", "Bắc", 22.3964, 103.4684),
    (6, "SON_LA", "Sơn La", "Bắc", 21.3283, 103.9144),
    (7, "LAO_CAI", "Lào Cai", "Bắc", 22.4856, 103.9707),
    (8, "THAI_NGUYEN", "Thái Nguyên", "Bắc", 21.5942, 105.8481),
    (9, "LANG_SON", "Lạng Sơn", "Bắc", 21.8536, 106.7618),
    (10, "QUANG_NINH", "Quảng Ninh", "Bắc", 20.9505, 107.0734),
    (11, "PHU_THO", "Phú Thọ", "Bắc", 21.3228, 105.2280),
    (12, "BAC_NINH", "Bắc Ninh", "Bắc", 21.1861, 106.0763),
    (13, "HUNG_YEN", "Hưng Yên", "Bắc", 20.6464, 106.0511),
    (14, "HAI_PHONG", "Hải Phòng", "Bắc", 20.8449, 106.6881),
    (15, "NINH_BINH", "Ninh Bình", "Bắc", 20.2506, 105.9745),
    # Miền Trung & Tây Nguyên (11)
    (16, "THANH_HOA", "Thanh Hóa", "Trung", 19.8067, 105.7852),
    (17, "NGHE_AN", "Nghệ An", "Trung", 19.2343, 104.9200),
    (18, "HA_TINH", "Hà Tĩnh", "Trung", 18.3429, 105.9059),
    (19, "QUANG_TRI", "Quảng Trị", "Trung", 16.8167, 107.1000),
    (20, "HUE", "TP. Huế", "Trung", 16.4637, 107.5909),
    (21, "DA_NANG", "Đà Nẵng", "Trung", 16.0544, 108.2022),
    (22, "QUANG_NGAI", "Quảng Ngãi", "Trung", 15.1214, 108.7924),
    (23, "GIA_LAI", "Gia Lai", "Trung", 13.9833, 108.0000),
    (24, "KHANH_HOA", "Khánh Hòa", "Trung", 12.2388, 109.1967),
    (25, "DAK_LAK", "Đắk Lắk", "Trung", 12.6667, 108.0333),
    (26, "LAM_DONG", "Lâm Đồng", "Trung", 11.9404, 108.4583),
    # Miền Nam (8)
    (27, "DONG_NAI", "Đồng Nai", "Nam", 11.0500, 107.0167),
    (28, "HO_CHI_MINH", "TP. Hồ Chí Minh", "Nam", 10.8231, 106.6297),
    (29, "TAY_NINH", "Tây Ninh", "Nam", 11.3104, 106.0983),
    (30, "DONG_THAP", "Đồng Tháp", "Nam", 10.4578, 105.6331),
    (31, "VINH_LONG", "Vĩnh Long", "Nam", 10.2537, 105.9722),
    (32, "AN_GIANG", "An Giang", "Nam", 10.5216, 105.1259),
    (33, "CAN_THO", "Cần Thơ", "Nam", 10.0452, 105.7469),
    (34, "CA_MAU", "Cà Mau", "Nam", 9.1769, 105.1524),
]


def normalize_text(value: str) -> str:
    value = value.replace("Đ", "D").replace("đ", "d")
    nfkd = unicodedata.normalize("NFKD", value)
    ascii_only = "".join(ch for ch in nfkd if not unicodedata.combining(ch))
    cleaned = ascii_only.upper().replace("TP.", "").replace("THANH PHO", "").replace("TINH", "")
    return " ".join(cleaned.split())


def perpendicular_distance(pt: list[float], start: list[float], end: list[float]) -> float:
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    if dx == 0 and dy == 0:
        return math.hypot(pt[0] - start[0], pt[1] - start[1])
    t = ((pt[0] - start[0]) * dx + (pt[1] - start[1]) * dy) / (dx * dx + dy * dy)
    proj_x = start[0] + t * dx
    proj_y = start[1] + t * dy
    return math.hypot(pt[0] - proj_x, pt[1] - proj_y)


def douglas_peucker(points: list[list[float]], epsilon: float) -> list[list[float]]:
    if len(points) <= 2:
        return points
    max_dist = 0.0
    index = 0
    for i in range(1, len(points) - 1):
        d = perpendicular_distance(points[i], points[0], points[-1])
        if d > max_dist:
            index = i
            max_dist = d
    if max_dist > epsilon:
        left = douglas_peucker(points[: index + 1], epsilon)
        right = douglas_peucker(points[index:], epsilon)
        return left[:-1] + right
    return [points[0], points[-1]]


def ring_area(ring: list[list[float]]) -> float:
    area = 0.0
    for i in range(len(ring) - 1):
        x1, y1 = ring[i]
        x2, y2 = ring[i + 1]
        area += x1 * y2 - x2 * y1
    return abs(area) * 0.5


def simplify_ring(ring: list[list[float]], epsilon: float) -> list[list[float]]:
    if len(ring) < 4:
        return []
    is_closed = ring[0] == ring[-1]
    open_pts = ring[:-1] if is_closed else ring
    # Split closed ring at midpoint to simplify properly
    mid = len(open_pts) // 2
    first_half = douglas_peucker(open_pts[: mid + 1], epsilon)
    second_half = douglas_peucker(open_pts[mid:] + [open_pts[0]], epsilon)
    simplified = [[round(pt[0], 4), round(pt[1], 4)] for pt in (first_half[:-1] + second_half)]
    if simplified and simplified[0] != simplified[-1]:
        simplified.append(simplified[0])
    return simplified if len(simplified) >= 4 else []


def simplify_geometry(geometry: dict[str, Any], epsilon: float) -> dict[str, Any]:
    gtype = geometry["type"]
    coords = geometry["coordinates"]

    if gtype == "Polygon":
        outer = simplify_ring(coords[0], epsilon)
        if not outer:
            # Fallback to lighter rounding on original outer ring
            outer = [[round(p[0], 4), round(p[1], 4)] for p in coords[0]]
        rings = [outer]
        for hole in coords[1:]:
            if ring_area(hole) >= 0.0005:
                s_hole = simplify_ring(hole, epsilon)
                if s_hole:
                    rings.append(s_hole)
        return {"type": "Polygon", "coordinates": rings}

    if gtype == "MultiPolygon":
        # Sort polygons by outer ring area descending so mainland/major islands are always preserved
        polygons_with_area = sorted(coords, key=lambda poly: ring_area(poly[0]), reverse=True)
        kept_polygons = []
        for idx, poly in enumerate(polygons_with_area):
            area = ring_area(poly[0])
            # Keep largest polygon always; keep secondary polygons/islands >= 0.0003 sq deg (or top 12 islands)
            if idx == 0 or (area >= 0.0003 and len(kept_polygons) < 15):
                s_outer = simplify_ring(poly[0], epsilon)
                if not s_outer and idx == 0:
                    s_outer = [[round(p[0], 4), round(p[1], 4)] for p in poly[0]]
                if s_outer:
                    rings = [s_outer]
                    for hole in poly[1:]:
                        if ring_area(hole) >= 0.0005:
                            s_hole = simplify_ring(hole, epsilon)
                            if s_hole:
                                rings.append(s_hole)
                    kept_polygons.append(rings)
        if len(kept_polygons) == 1:
            return {"type": "Polygon", "coordinates": kept_polygons[0]}
        return {"type": "MultiPolygon", "coordinates": kept_polygons}

    raise ValueError(f"Unsupported geometry type: {gtype}")


def main() -> None:
    cache_path = Path(tempfile.gettempdir()) / "vietnam-34-provinces-raw.geojson"
    if not cache_path.exists():
        print(f"Downloading {SOURCE_URL} ...")
        urllib.request.urlretrieve(SOURCE_URL, cache_path)

    raw_data = json.loads(cache_path.read_text(encoding="utf-8"))
    raw_features = raw_data["features"]

    by_norm_name: dict[str, dict[str, Any]] = {}
    for feat in raw_features:
        props = feat.get("properties", {})
        ten_tinh = props.get("ten_tinh", "")
        norm = normalize_text(ten_tinh)
        by_norm_name[norm] = feat

    output_features = []
    for pid, code, name, region, lat, lng in CANONICAL_34_PROVINCES:
        norm = normalize_text(name)
        feat = by_norm_name.get(norm)
        if feat is None:
            raise KeyError(f"Could not find GeoJSON feature for canonical province: {name} (norm={norm})")

        simplified_geom = simplify_geometry(feat["geometry"], epsilon=0.008)
        output_features.append(
            {
                "type": "Feature",
                "id": pid,
                "properties": {
                    "id": pid,
                    "code": code,
                    "name": name,
                    "region": region,
                    "latitude": lat,
                    "longitude": lng,
                },
                "geometry": simplified_geom,
            }
        )

    feature_collection = {
        "type": "FeatureCollection",
        "features": output_features,
    }

    canonical_list = [
        {
            "id": pid,
            "code": code,
            "name": name,
            "region": region,
            "latitude": lat,
            "longitude": lng,
        }
        for pid, code, name, region, lat, lng in CANONICAL_34_PROVINCES
    ]

    repo_root = Path(__file__).resolve().parent.parent
    out_path = repo_root / "Frontend" / "src" / "data" / "vietnam34ProvincesGeoJson.ts"
    out_path.parent.mkdir(parents=True, exist_ok=True)

    ts_content = (
        "// Auto-generated by scripts/build-34-provinces-geojson.py\n"
        "// Simplified 34-province Vietnam boundaries aligned with Backend ProvinceDataSeeder.java\n\n"
        "export interface CanonicalProvinceMeta {\n"
        "  id: number;\n"
        "  code: string;\n"
        "  name: string;\n"
        "  region: \"Bắc\" | \"Trung\" | \"Nam\";\n"
        "  latitude: number;\n"
        "  longitude: number;\n"
        "}\n\n"
        "export interface Vietnam34ProvinceCollection {\n"
        "  type: \"FeatureCollection\";\n"
        "  features: Array<{\n"
        "    type: \"Feature\";\n"
        "    id: number;\n"
        "    properties: CanonicalProvinceMeta;\n"
        "    geometry:\n"
        "      | { type: \"Polygon\"; coordinates: number[][][] }\n"
        "      | { type: \"MultiPolygon\"; coordinates: number[][][][] };\n"
        "  }>;\n"
        "}\n\n"
        f"export const CANONICAL_34_PROVINCES: CanonicalProvinceMeta[] = {json.dumps(canonical_list, ensure_ascii=False, indent=2)};\n\n"
        f"export const VIETNAM_34_PROVINCES_GEOJSON: Vietnam34ProvinceCollection = {json.dumps(feature_collection, ensure_ascii=False, separators=(',', ':'))};\n"
    )

    out_path.write_text(ts_content, encoding="utf-8")
    size_kb = out_path.stat().st_size / 1024.0
    print(f"Generated {out_path} ({size_kb:.1f} KB) with {len(output_features)} provinces.")


if __name__ == "__main__":
    main()
