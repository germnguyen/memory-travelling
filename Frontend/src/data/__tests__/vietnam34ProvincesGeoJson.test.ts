import { describe, it, expect } from "vitest";
import {
  CANONICAL_34_PROVINCES,
  VIETNAM_34_PROVINCES_GEOJSON,
} from "../vietnam34ProvincesGeoJson";

const EXPECTED_CODES = [
  "HA_NOI",
  "CAO_BANG",
  "TUYEN_QUANG",
  "DIEN_BIEN",
  "LAI_CHAU",
  "SON_LA",
  "LAO_CAI",
  "THAI_NGUYEN",
  "LANG_SON",
  "QUANG_NINH",
  "PHU_THO",
  "BAC_NINH",
  "HUNG_YEN",
  "HAI_PHONG",
  "NINH_BINH",
  "THANH_HOA",
  "NGHE_AN",
  "HA_TINH",
  "QUANG_TRI",
  "HUE",
  "DA_NANG",
  "QUANG_NGAI",
  "GIA_LAI",
  "KHANH_HOA",
  "DAK_LAK",
  "LAM_DONG",
  "DONG_NAI",
  "HO_CHI_MINH",
  "TAY_NINH",
  "DONG_THAP",
  "VINH_LONG",
  "AN_GIANG",
  "CAN_THO",
  "CA_MAU",
];

describe("vietnam34ProvincesGeoJson", () => {
  it("exports all 34 canonical provinces matching Backend ProvinceDataSeeder", () => {
    expect(CANONICAL_34_PROVINCES).toHaveLength(34);
    expect(CANONICAL_34_PROVINCES.map((p) => p.code)).toEqual(EXPECTED_CODES);
  });

  it("exports a valid GeoJSON FeatureCollection with 34 province features inside Vietnam bounds", () => {
    expect(VIETNAM_34_PROVINCES_GEOJSON.type).toBe("FeatureCollection");
    expect(VIETNAM_34_PROVINCES_GEOJSON.features).toHaveLength(34);

    const codes = VIETNAM_34_PROVINCES_GEOJSON.features.map((f) => f.properties.code);
    expect(new Set(codes)).toEqual(new Set(EXPECTED_CODES));

    for (const feature of VIETNAM_34_PROVINCES_GEOJSON.features) {
      expect(feature.type).toBe("Feature");
      expect(["Polygon", "MultiPolygon"]).toContain(feature.geometry.type);
      expect(feature.geometry.coordinates.length).toBeGreaterThan(0);

      const firstRing =
        feature.geometry.type === "Polygon"
          ? feature.geometry.coordinates[0]
          : feature.geometry.coordinates[0][0];

      expect(firstRing.length).toBeGreaterThanOrEqual(4);
      const [lng, lat] = firstRing[0];
      expect(lng).toBeGreaterThanOrEqual(101);
      expect(lng).toBeLessThanOrEqual(118);
      expect(lat).toBeGreaterThanOrEqual(7);
      expect(lat).toBeLessThanOrEqual(24);
    }
  });
});
