import React, { useEffect, useState, useCallback, useRef } from "react";
import gsap from "gsap";
import { AuthProvider } from "./context/AuthContext";
import { AuthModal } from "./components/auth/AuthModal";
import { Intro } from "./components/Intro";
import { Navbar } from "./components/Navbar";
import { Hero } from "./components/Hero";
import { MapShowcase } from "./components/MapShowcase";
import { CollectionsSection } from "./components/CollectionsSection";
import { DestinationLeaderboard } from "./components/DestinationLeaderboard";
import { Footer } from "./components/Footer";
import { CreateMemoryModal } from "./components/memory/CreateMemoryModal";
import { MemoryDetailModal } from "./components/memory/MemoryDetailModal";
import { AlbumModal } from "./components/album/AlbumModal";
import type { Memory } from "./types";

const INTRO_STORAGE_KEY = "memory-travelling-intro-seen";

function parseInitialDeepLinks() {
  if (typeof window === "undefined") {
    return { memoryId: null, memoryShare: null, albumId: null, albumShare: null };
  }
  const params = new URLSearchParams(window.location.search);
  const memoryShare = params.get("memoryShare");
  const albumShare = params.get("albumShare");
  const memoryId = params.get("memory");
  const albumId = params.get("album");
  const token = params.get("token");

  return {
    memoryId,
    memoryShare: memoryShare || (memoryId ? token : null),
    albumId,
    albumShare: albumShare || (albumId ? token : null),
  };
}

const MainLayout: React.FC = () => {
  const initialLinks = parseInitialDeepLinks();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedCoords, setSelectedCoords] = useState<{
    latitude: number;
    longitude: number;
    provinceId?: number;
  } | null>(null);
  const [newlyCreatedMemory, setNewlyCreatedMemory] = useState<Memory | null>(null);
  const [updatedMemory, setUpdatedMemory] = useState<Memory | null>(null);
  const [deletedMemoryId, setDeletedMemoryId] = useState<string | null>(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [mapFlyTo, setMapFlyTo] = useState<{ latitude: number; longitude: number; zoom?: number } | null>(null);
  const [selectedProvinceRequest, setSelectedProvinceRequest] = useState<{
    code: string;
    latitude: number;
    longitude: number;
    timestamp: number;
  } | null>(null);

  const [memoryDetailState, setMemoryDetailState] = useState<{
    isOpen: boolean;
    memoryId?: string | null;
    shareToken?: string | null;
  }>(() => ({
    isOpen: Boolean(initialLinks.memoryId || initialLinks.memoryShare),
    memoryId: initialLinks.memoryId,
    shareToken: initialLinks.memoryShare,
  }));

  const [albumModalState, setAlbumModalState] = useState<{
    isOpen: boolean;
    mode: "create" | "detail";
    albumId?: string | null;
    shareToken?: string | null;
  }>(() => ({
    isOpen: Boolean(initialLinks.albumId || initialLinks.albumShare),
    mode: "detail",
    albumId: initialLinks.albumId,
    shareToken: initialLinks.albumShare,
  }));

  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (initialLinks.memoryId || initialLinks.memoryShare || initialLinks.albumId || initialLinks.albumShare) {
      return false;
    }
    if (typeof window !== "undefined" && window.location.search.includes("intro")) {
      return true;
    }
    try {
      return sessionStorage.getItem(INTRO_STORAGE_KEY) !== "1";
    } catch {
      return true;
    }
  });

  const pageRef = useRef<HTMLDivElement>(null);

  const triggerPageMotion = useCallback(() => {
    const page = pageRef.current;
    if (!page) return;

    const nav = page.querySelector("[data-nav]");
    const splitTitle = page.querySelector("[data-split]");
    const heroItems = page.querySelectorAll("[data-hero]");
    const heroMedia = page.querySelector("[data-hero-media]");

    const tl = gsap.timeline({ defaults: { ease: "power3.out" } });

    if (nav) {
      tl.fromTo(nav, { autoAlpha: 0, y: -25 }, { autoAlpha: 1, y: 0, duration: 0.7 }, 0);
    }

    if (splitTitle) {
      tl.fromTo(
        splitTitle,
        { autoAlpha: 0, y: 36, rotateX: -20 },
        { autoAlpha: 1, y: 0, rotateX: 0, duration: 0.85, ease: "power4.out" },
        0.15
      );
    }

    if (heroItems.length) {
      tl.fromTo(
        heroItems,
        { autoAlpha: 0, y: 24 },
        { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.08 },
        0.35
      );
    }

    if (heroMedia) {
      tl.fromTo(
        heroMedia,
        { autoAlpha: 0, y: 40, scale: 0.96 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 1.0, ease: "power2.out" },
        0.5
      );
    }

    const reveals = page.querySelectorAll("[data-reveal]");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            gsap.fromTo(
              entry.target,
              { autoAlpha: 0, y: 30 },
              { autoAlpha: 1, y: 0, duration: 0.75, ease: "power3.out" }
            );

            const items = entry.target.querySelectorAll("[data-reveal-items] > *");
            if (items.length) {
              gsap.fromTo(
                items,
                { autoAlpha: 0, y: 12 },
                { autoAlpha: 1, y: 0, duration: 0.5, stagger: 0.06, ease: "power2.out", delay: 0.2 }
              );
            }

            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 }
    );

    reveals.forEach((el) => observer.observe(el));
  }, []);

  const handleIntroDone = useCallback(() => {
    setShowIntro(false);
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, "1");
    } catch {
      // Ignore sessionStorage errors
    }
  }, []);

  const handleReplayIntro = () => {
    setShowIntro(true);
  };

  useEffect(() => {
    if (!showIntro) {
      triggerPageMotion();
    }
  }, [showIntro, triggerPageMotion]);

  const scrollToMap = () => {
    const mapElem = document.getElementById("map");
    if (mapElem) {
      mapElem.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div ref={pageRef} className="min-h-screen bg-[#f7f7f7] text-[#0a0a0a] selection:bg-[#ff4d1a] selection:text-white">
      {showIntro && <Intro onDone={handleIntroDone} />}

      <Navbar
        onReplayIntro={handleReplayIntro}
        onOpenCreateMemoryModal={() => setIsCreateModalOpen(true)}
      />

      <main>
        <Hero
          onExploreClick={scrollToMap}
          onOpenCreateMemory={() => setIsCreateModalOpen(true)}
        />

        <MapShowcase
          onLocationSelect={(coords: { latitude: number; longitude: number; provinceId?: number }) => {
            setSelectedCoords(coords);
            setIsCreateModalOpen(true);
          }}
          newlyCreatedMemory={newlyCreatedMemory}
          updatedMemory={updatedMemory}
          deletedMemoryId={deletedMemoryId}
          externalFlyTo={mapFlyTo}
          externalSelectProvince={selectedProvinceRequest}
          refreshTrigger={refreshTrigger}
          onVoteChanged={() => setRefreshTrigger((prev) => prev + 1)}
          onOpenMemoryDetail={(memoryId) =>
            setMemoryDetailState({ isOpen: true, memoryId, shareToken: null })
          }
        />

        <CollectionsSection
          refreshTrigger={refreshTrigger}
          onOpenMemoryDetail={(memoryId) =>
            setMemoryDetailState({ isOpen: true, memoryId, shareToken: null })
          }
          onOpenCreateMemory={() => setIsCreateModalOpen(true)}
          onOpenAlbumDetail={(albumId) =>
            setAlbumModalState({ isOpen: true, mode: "detail", albumId, shareToken: null })
          }
          onOpenCreateAlbum={() =>
            setAlbumModalState({ isOpen: true, mode: "create", albumId: null, shareToken: null })
          }
        />

        <DestinationLeaderboard
          refreshTrigger={refreshTrigger}
          onVoteChanged={() => setRefreshTrigger((prev) => prev + 1)}
          onProvinceSelect={(target) => {
            if (target.code) {
              setSelectedProvinceRequest({
                code: target.code,
                latitude: target.latitude,
                longitude: target.longitude,
                timestamp: Date.now(),
              });
            }
            scrollToMap();
          }}
        />
      </main>

      <Footer />

      <AuthModal />

      <CreateMemoryModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setSelectedCoords(null);
        }}
        initialCoords={selectedCoords}
        onSuccess={(createdMemory) => {
          setIsCreateModalOpen(false);
          setSelectedCoords(null);
          setNewlyCreatedMemory(createdMemory);
          setRefreshTrigger((prev) => prev + 1);
          scrollToMap();
        }}
      />

      <MemoryDetailModal
        isOpen={memoryDetailState.isOpen}
        memoryId={memoryDetailState.memoryId}
        shareToken={memoryDetailState.shareToken}
        onClose={() => setMemoryDetailState({ isOpen: false, memoryId: null, shareToken: null })}
        onUpdated={(mem) => {
          setUpdatedMemory(mem);
          setRefreshTrigger((prev) => prev + 1);
        }}
        onDeleted={(id) => {
          setDeletedMemoryId(id);
          setRefreshTrigger((prev) => prev + 1);
        }}
        onFlyToLocation={(coords) => {
          setMapFlyTo({ latitude: coords.latitude, longitude: coords.longitude, zoom: 12 });
          scrollToMap();
        }}
      />

      <AlbumModal
        isOpen={albumModalState.isOpen}
        mode={albumModalState.mode}
        albumId={albumModalState.albumId}
        shareToken={albumModalState.shareToken}
        onClose={() =>
          setAlbumModalState({ isOpen: false, mode: "detail", albumId: null, shareToken: null })
        }
        onSuccess={() => setRefreshTrigger((prev) => prev + 1)}
        onOpenMemoryDetail={(memoryId, shareToken) => {
          setAlbumModalState({ isOpen: false, mode: "detail", albumId: null, shareToken: null });
          setMemoryDetailState({ isOpen: true, memoryId, shareToken: shareToken || null });
        }}
      />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <MainLayout />
    </AuthProvider>
  );
};

export default App;
