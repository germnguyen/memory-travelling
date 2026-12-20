import { apiRequest } from "./apiClient";
import type { Province, ProvinceLeaderboardItem, ProvinceVoteResponse } from "../types";

export const provinceService = {
  async getProvinces(): Promise<Province[]> {
    return apiRequest<Province[]>("/provinces");
  },

  async getLeaderboard(limit = 6): Promise<ProvinceLeaderboardItem[]> {
    return apiRequest<ProvinceLeaderboardItem[]>(`/provinces/leaderboard?limit=${limit}`);
  },

  async toggleVote(provinceId: number): Promise<ProvinceVoteResponse> {
    return apiRequest<ProvinceVoteResponse>(`/provinces/${provinceId}/vote`, {
      method: "POST",
    });
  },
};
