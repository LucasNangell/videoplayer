"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import "video.js/dist/video-js.css";
import { VideoPlayerInternal } from "./video-player-internal";

export interface PlayerController {
  seekAndPlay: (timeMs: number) => void;
  getCurrentTimeMs: () => number;
  togglePlayPause: () => void;
  seekByMs: (deltaMs: number) => void;
  isPlaying?: () => boolean; // Optional for now
}

interface VideoPlayerProps {
  sourceUrl: string;
  sourceType: "mp4" | "hls";
  onAddMarker: (timeMs: number) => void;
  onTimeUpdate: (timeMs: number) => void;
  onControllerReady: (controller: PlayerController) => void;
  initialTimeMs?: number;
  onFullscreenChange?: (isFullscreen: boolean) => void;
  blockEscapeExit?: boolean;
  sidebar?: React.ReactNode;
}

export function VideoPlayer({
  sourceUrl,
  sourceType,
  onAddMarker,
  onTimeUpdate,
  onControllerReady,
  initialTimeMs,
  children,
  onFullscreenChange,
  blockEscapeExit = false,
  sidebar
}: VideoPlayerProps & { children?: React.ReactNode }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onFullscreenChangeRef = useRef(onFullscreenChange);
  const blockEscapeExitRef = useRef(blockEscapeExit);
  const shouldRestoreFullscreenRef = useRef(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // We need to access the controller to get current time for the "Adicionar marcador" button in parent
  // So we intercept the controller
  const controllerRef = useRef<PlayerController | null>(null);

  // Update ref
  useEffect(() => {
    onFullscreenChangeRef.current = onFullscreenChange;
  }, [onFullscreenChange]);

  useEffect(() => {
    blockEscapeExitRef.current = blockEscapeExit;
  }, [blockEscapeExit]);

  useEffect(() => {
    const handleEscapeForFullscreen = (event: KeyboardEvent) => {
      if (!isFullscreen) {
        return;
      }

      if (event.key !== "Escape") {
        return;
      }

      if (blockEscapeExitRef.current) {
        shouldRestoreFullscreenRef.current = true;
      }
    };

    document.addEventListener("keydown", handleEscapeForFullscreen, true);
    return () => {
      document.removeEventListener("keydown", handleEscapeForFullscreen, true);
    };
  }, [isFullscreen]);

  // Fullscreen change listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = !!document.fullscreenElement;

      if (!isFs && shouldRestoreFullscreenRef.current && containerRef.current) {
        shouldRestoreFullscreenRef.current = false;
        void containerRef.current.requestFullscreen().catch((err) => {
          console.error(`Error attempting to restore fullscreen: ${err.message}`);
        });
        return;
      }

      if (isFs) {
        shouldRestoreFullscreenRef.current = false;
      }

      setIsFullscreen(isFs);
      if (onFullscreenChangeRef.current) {
        onFullscreenChangeRef.current(isFs);
      }
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("fullscreenchange", handleFullscreenChange);
    }
    return () => {
      if (container) {
        container.removeEventListener("fullscreenchange", handleFullscreenChange);
      }
    };
  }, []);

  function toggleFullscreen() {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(err => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`);
      });
    } else {
      document.exitFullscreen();
    }
  }

  const handleHandleControllerReady = useCallback((controller: PlayerController) => {
    controllerRef.current = controller;
    onControllerReady(controller);

    // Setup listener for play/pause? 
    // The controller interface I defined doesn't have event subscriptions.
    // I'll add a quick poller or just accept that "Player Status" text might be static for now.
    // OR I can use the `video` element directly if I had access, but I don't.
  }, [onControllerReady]);

  return (
    <div
      ref={containerRef}
      className={`group relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl shadow-indigo-950/20 ${isFullscreen ? 'fixed inset-0 z-50 rounded-none w-screen h-screen flex flex-row' : 'w-full p-3'}`}
    >
      {/* Video Area */}
      <div className={`relative flex flex-col ${isFullscreen ? 'flex-1 h-full bg-black' : 'w-full'}`}>
        <div className={`relative w-full ${isFullscreen ? 'flex-1 min-h-0' : ''}`}>
          <VideoPlayerInternal
            sourceUrl={sourceUrl}
            sourceType={sourceType}
            initialTimeMs={initialTimeMs}
            onTimeUpdate={onTimeUpdate}
            onControllerReady={handleHandleControllerReady}
            onAddMarker={onAddMarker}
          />
        </div>

        {/* Controls Bar - Visible only in normal mode or if we want custom controls in FS */}
        {!isFullscreen && (
          <div className="mt-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onAddMarker(controllerRef.current?.getCurrentTimeMs() ?? 0)}
                className="rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-lg"
              >
                Adicionar marcador
              </button>
              <p className="text-xs text-slate-300">
                Video Player
              </p>
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-sm font-medium text-slate-200 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-lg"
            >
              Tela Cheia
            </button>
          </div>
        )}
      </div>

      {/* Sidebar Area - Only in Fullscreen and if sidebar prop provided */}
      {isFullscreen && sidebar && (
        <div className="w-[320px] md:w-[300px] h-full bg-slate-50 dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-xl z-50 shrink-0">
          {sidebar}
        </div>
      )}

      {/* Children (Modals) */}
      {children}
    </div>
  );
}
