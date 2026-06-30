"use client";

import { useEffect, useMemo, useRef, useState, memo } from "react";
import "video.js/dist/video-js.css";
import type { PlayerController } from "./video-player";

interface VideoPlayerInternalProps {
    sourceUrl: string;
    sourceType: "mp4" | "hls";
    initialTimeMs?: number;
    onTimeUpdate: (timeMs: number) => void;
    onControllerReady: (controller: PlayerController) => void;
    onAddMarker: (timeMs: number) => void; // Passed for exposure if needed, though usually handled by parent calling controller
}

export const VideoPlayerInternal = memo(function VideoPlayerInternal({
    sourceUrl,
    sourceType,
    initialTimeMs,
    onTimeUpdate,
    onControllerReady,
    onAddMarker
}: VideoPlayerInternalProps) {
    const videoContainerRef = useRef<HTMLDivElement | null>(null);
    const playerRef = useRef<any>(null);
    const timeThrottleRef = useRef(0);
    const onTimeUpdateRef = useRef(onTimeUpdate);
    const onControllerReadyRef = useRef(onControllerReady);

    const mimeType = useMemo(
        () => (sourceType === "hls" ? "application/x-mpegURL" : "video/mp4"),
        [sourceType]
    );

    // Keep refs updated
    useEffect(() => {
        onTimeUpdateRef.current = onTimeUpdate;
    }, [onTimeUpdate]);

    useEffect(() => {
        onControllerReadyRef.current = onControllerReady;
    }, [onControllerReady]);

    useEffect(() => {
        let disposed = false;

        async function setupPlayer() {
            const container = videoContainerRef.current;
            if (!container || !container.isConnected || playerRef.current) {
                return;
            }

            const module = await import("video.js");
            if (disposed || !videoContainerRef.current) {
                return;
            }

            // Create video element dynamically to prevent React DOM conflicts
            const videoElement = document.createElement("video");
            videoElement.className = "video-js vjs-big-play-centered";
            videoElement.playsInline = true;
            container.appendChild(videoElement);

            const videojs = module.default;
            const player = videojs(videoElement, {
                controls: true,
                preload: "metadata",
                fluid: true,
                aspectRatio: "16:9",
                playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2],
                userActions: {
                    doubleClick: false
                }
            });

            playerRef.current = player;

            // player.on("pause", () => setPaused(true)); // Paused state managed by parent via controller? 
            // Actually parent maintained "paused" state for UI text. 
            // We can emit events or let parent poll. 
            // For now, let's just make the player work. The parent's "Player pausado" text might need a callback.
            // But let's stick to the current scope: fixing the visual bug.

            player.on("timeupdate", () => {
                const now = Date.now();
                if (now - timeThrottleRef.current < 150) {
                    return;
                }
                timeThrottleRef.current = now;
                const currentSeconds = player.currentTime() ?? 0;
                const timeMs = Math.max(0, Math.floor(currentSeconds * 1000));
                if (onTimeUpdateRef.current) {
                    onTimeUpdateRef.current(timeMs);
                }
            });

            console.log("[VideoPlayerInternal] setupPlayer running. Source:", sourceUrl, "Type:", mimeType);

            player.src({
                src: sourceUrl,
                type: mimeType
            });

            player.ready(() => {
                if (initialTimeMs && initialTimeMs > 0) {
                    player.currentTime(initialTimeMs / 1000);
                }
            });

            if (onControllerReadyRef.current) {
                onControllerReadyRef.current({
                    seekAndPlay: (timeMs: number) => {
                        player.currentTime(timeMs / 1000);
                        void player.play();
                    },
                    getCurrentTimeMs: () => {
                        const currentSeconds = player.currentTime() ?? 0;
                        return Math.max(0, Math.floor(currentSeconds * 1000));
                    },
                    togglePlayPause: () => {
                        if (player.paused()) {
                            void player.play();
                            return;
                        }
                        player.pause();
                    },
                    seekByMs: (deltaMs: number) => {
                        const currentMs = Math.max(0, Math.floor((player.currentTime() ?? 0) * 1000));
                        const durationSeconds = Number(player.duration());
                        const maxMs = Number.isFinite(durationSeconds) && durationSeconds > 0
                            ? Math.floor(durationSeconds * 1000)
                            : Number.POSITIVE_INFINITY;

                        const nextMs = Math.min(maxMs, Math.max(0, currentMs + deltaMs));
                        player.currentTime(nextMs / 1000);
                    },
                    // Expose internal player state if needed
                    isPlaying: () => !player.paused()
                });
            }
        }

        void setupPlayer();

        return () => {
            disposed = true;
            if (playerRef.current) {
                playerRef.current.dispose();
                playerRef.current = null;
            }
        };
    }, []); // Run once

    // Handle source changes
    useEffect(() => {
        if (!playerRef.current) return;
        console.log("[VideoPlayerInternal] useEffect source update. New Source:", sourceUrl, "Type:", mimeType);
        playerRef.current.src({ src: sourceUrl, type: mimeType });
    }, [sourceUrl, mimeType]);

    // Use a stable class for the wrapper to avoid React re-rendering it
    return (
        <div data-vjs-player style={{ width: "100%", height: "100%" }}>
            <div ref={videoContainerRef} />
        </div>
    );
});
