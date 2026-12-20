import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, cleanup } from "@testing-library/react";

const { mockGetLeaderboard, mockToggleVote } = vi.hoisted(() => ({
  mockGetLeaderboard: vi.fn(),
  mockToggleVote: vi.fn(),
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

import { DestinationLeaderboard } from "../DestinationLeaderboard";

const MOCK_LEADERBOARD = [
  {
    rank: 1,
    provinceId: 6,
    code: "SON_LA",
    name: "Sơn La",
    region: "Bắc",
    latitude: 21.3283,
    longitude: 103.9144,
    publicMemoriesCount: 12,
    votesCount: 25,
    score: 49,
    recentMemoriesDelta: 4,
    votedByCurrentUser: false,
    coverImageUrl: undefined,
  },
  {
    rank: 2,
    provinceId: 21,
    code: "DA_NANG",
    name: "Đà Nẵng",
    region: "Trung",
    latitude: 16.0544,
    longitude: 108.2022,
    publicMemoriesCount: 9,
    votesCount: 18,
    score: 36,
    recentMemoriesDelta: 2,
    votedByCurrentUser: true,
    coverImageUrl: undefined,
  },
];

describe("DestinationLeaderboard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.isAuthenticated = false;
    mockAuthState.user = null;
  });

  afterEach(() => {
    cleanup();
  });

  it("renders real 34-province leaderboard from backend and expands to 34 provinces", async () => {
    mockGetLeaderboard.mockResolvedValue(MOCK_LEADERBOARD);

    render(<DestinationLeaderboard />);

    await waitFor(() => {
      expect(mockGetLeaderboard).toHaveBeenCalledWith(6);
      expect(screen.getByText("Sơn La")).toBeTruthy();
      expect(screen.getByText("Đà Nẵng")).toBeTruthy();
    });

    expect(screen.getByText("12 kỷ niệm")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Xem đủ 34 tỉnh/i }));

    await waitFor(() => {
      expect(mockGetLeaderboard).toHaveBeenCalledWith(34);
    });
  });

  it("opens login modal when unauthenticated user clicks Vote", async () => {
    mockGetLeaderboard.mockResolvedValue(MOCK_LEADERBOARD);

    render(<DestinationLeaderboard />);

    await waitFor(() => {
      expect(screen.getByText("Sơn La")).toBeTruthy();
    });

    const voteButtons = screen.getAllByRole("button", { name: /^Vote$/i });
    fireEvent.click(voteButtons[0]);

    expect(mockAuthState.openAuthModal).toHaveBeenCalledWith("login");
    expect(mockToggleVote).not.toHaveBeenCalled();
  });

  it("toggles vote via API when authenticated and calls onProvinceSelect when clicking province", async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = { id: "u1", email: "a@b.com", fullName: "User A", role: "ROLE_USER" };
    mockGetLeaderboard.mockResolvedValue(MOCK_LEADERBOARD);
    mockToggleVote.mockResolvedValue({
      provinceId: 6,
      votesCount: 26,
      votedByCurrentUser: true,
    });

    const onProvinceSelect = vi.fn();
    const onVoteChanged = vi.fn();
    render(
      <DestinationLeaderboard
        onProvinceSelect={onProvinceSelect}
        onVoteChanged={onVoteChanged}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Sơn La")).toBeTruthy();
    });

    fireEvent.click(screen.getByRole("button", { name: /^Vote$/i }));

    await waitFor(() => {
      expect(mockToggleVote).toHaveBeenCalledWith(6);
      expect(onVoteChanged).toHaveBeenCalledTimes(1);
      expect(screen.getByText("26")).toBeTruthy();
    });

    fireEvent.click(screen.getByText("Sơn La"));
    expect(onProvinceSelect).toHaveBeenCalledWith({
      code: "SON_LA",
      latitude: 21.3283,
      longitude: 103.9144,
      name: "Sơn La",
    });
  });
});
