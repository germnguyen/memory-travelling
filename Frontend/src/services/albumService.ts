import { apiRequest } from "./apiClient";
import type { AlbumDetail, AlbumSummary, Visibility } from "../types";

export interface CreateAlbumPayload {
  title: string;
  description?: string;
  coverImageUrl?: string;
  visibility: Visibility;
  memoryIds?: string[];
}

export interface UpdateAlbumPayload {
  title: string;
  description?: string;
  coverImageUrl?: string;
  visibility: Visibility;
}

export const albumService = {
  async getMyAlbums(): Promise<AlbumSummary[]> {
    return apiRequest<AlbumSummary[]>("/albums/me");
  },

  async getPublicAlbums(): Promise<AlbumSummary[]> {
    return apiRequest<AlbumSummary[]>("/albums/public");
  },

  async getAlbumById(id: string, shareToken?: string): Promise<AlbumDetail> {
    const query = shareToken ? `?shareToken=${encodeURIComponent(shareToken)}` : "";
    return apiRequest<AlbumDetail>(`/albums/${id}${query}`);
  },

  async getAlbumByShareToken(shareToken: string): Promise<AlbumDetail> {
    return apiRequest<AlbumDetail>(`/albums/shared/${encodeURIComponent(shareToken)}`);
  },

  async createAlbum(payload: CreateAlbumPayload): Promise<AlbumDetail> {
    return apiRequest<AlbumDetail>("/albums", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateAlbum(id: string, payload: UpdateAlbumPayload): Promise<AlbumDetail> {
    return apiRequest<AlbumDetail>(`/albums/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  async rotateShareToken(id: string): Promise<AlbumDetail> {
    return apiRequest<AlbumDetail>(`/albums/${id}/share-token/rotate`, {
      method: "POST",
    });
  },

  async deleteAlbum(id: string): Promise<void> {
    return apiRequest<void>(`/albums/${id}`, {
      method: "DELETE",
    });
  },

  async addMemoryToAlbum(albumId: string, memoryId: string): Promise<AlbumDetail> {
    return apiRequest<AlbumDetail>(`/albums/${albumId}/memories/${memoryId}`, {
      method: "POST",
    });
  },

  async removeMemoryFromAlbum(albumId: string, memoryId: string): Promise<AlbumDetail> {
    return apiRequest<AlbumDetail>(`/albums/${albumId}/memories/${memoryId}`, {
      method: "DELETE",
    });
  },
};
