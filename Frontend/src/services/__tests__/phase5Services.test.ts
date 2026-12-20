import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { apiRequest } from "../apiClient";
import { provinceService } from "../provinceService";
import { albumService } from "../albumService";
import { memoryService } from "../memoryService";

describe("Phase 5 API Services", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("auth_token", "test-jwt-token");
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("apiRequest handles 204 No Content cleanly", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const result = await apiRequest<void>("/memories/123", { method: "DELETE" });
    expect(result).toBeUndefined();
  });

  it("provinceService fetches provinces, leaderboard, and toggles vote", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ id: 1, code: "HA_NOI", name: "Hà Nội", region: "Bắc", latitude: 21.0285, longitude: 105.8542 }]), {
          status: 200,
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([
            {
              rank: 1,
              provinceId: 6,
              code: "SON_LA",
              name: "Sơn La",
              region: "Bắc",
              latitude: 21.3283,
              longitude: 103.9144,
              publicMemoriesCount: 3,
              votesCount: 5,
              score: 11,
              recentMemoriesDelta: 2,
              votedByCurrentUser: false,
            },
          ]),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ provinceId: 6, votesCount: 6, votedByCurrentUser: true }), { status: 200 })
      );
    globalThis.fetch = fetchMock;

    const provinces = await provinceService.getProvinces();
    expect(provinces).toHaveLength(1);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/provinces"),
      expect.any(Object)
    );

    const leaderboard = await provinceService.getLeaderboard(10);
    expect(leaderboard[0].code).toBe("SON_LA");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/provinces/leaderboard?limit=10"),
      expect.any(Object)
    );

    const voteRes = await provinceService.toggleVote(6);
    expect(voteRes.votedByCurrentUser).toBe(true);
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("/provinces/6/vote"),
      expect.objectContaining({ method: "POST" })
    );
  });

  it("memoryService supports shareToken, update, rotate, and delete", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "m1", title: "Shared" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "m1", title: "Updated" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "m1", shareToken: "new-tok" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock;

    const shared = await memoryService.getMemoryByShareToken("tok-123");
    expect(shared.title).toBe("Shared");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining("/memories/shared/tok-123"),
      expect.any(Object)
    );

    const updated = await memoryService.updateMemory("m1", {
      title: "Updated",
      visitedAt: "2026-12-01",
      visibility: "PUBLIC",
      locationName: "Tà Xùa",
      latitude: 21.3,
      longitude: 103.9,
    });
    expect(updated.title).toBe("Updated");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      expect.stringContaining("/memories/m1"),
      expect.objectContaining({ method: "PUT" })
    );

    const rotated = await memoryService.rotateShareToken("m1");
    expect(rotated.shareToken).toBe("new-tok");
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      expect.stringContaining("/memories/m1/share-token/rotate"),
      expect.objectContaining({ method: "POST" })
    );

    await memoryService.deleteMemory("m1");
    expect(fetchMock).toHaveBeenNthCalledWith(
      4,
      expect.stringContaining("/memories/m1"),
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("albumService calls CRUD, sharing, and memory link endpoints", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "a1", title: "Trip" }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "a1", memories: [{ id: "m1" }] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "a1", memories: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: "a1", shareToken: "alb-tok" }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    globalThis.fetch = fetchMock;

    await albumService.getMyAlbums();
    await albumService.getPublicAlbums();
    const created = await albumService.createAlbum({ title: "Trip", visibility: "UNLISTED" });
    expect(created.id).toBe("a1");
    await albumService.addMemoryToAlbum("a1", "m1");
    await albumService.removeMemoryFromAlbum("a1", "m1");
    const shared = await albumService.getAlbumByShareToken("alb-tok");
    expect(shared.shareToken).toBe("alb-tok");
    await albumService.deleteAlbum("a1");
  });
});
