"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ModeToggle } from "@/components/mode-toggle";
import { ToastHost, type ToastItem } from "@/components/toast";
import { VideoPlayer, type PlayerController } from "@/components/video-player";
import type { SVGProps } from "react";
import { MarkerModal, type MarkerModalMode } from "@/components/marker-modal";
import { MarkerSidebar } from "@/components/marker-sidebar";
import { GroupsSidebar } from "@/components/groups-sidebar";
import { FloatingMarkers } from "@/components/floating-markers";
import { FloatingMarkerModal } from "@/components/floating-marker-modal";
import { MarkerList } from "@/components/marker-list";
import { SearchInput } from "@/components/search-input";
import {
    createMarker,
    deleteMarker,
    fetchMarkers,
    fetchVideo,
    updateVideo,
    resolveMediaUrl,
    updateMarker,
    uploadThumbnail,
    createGroup,
    fetchGroups,
    deleteGroup,
    registerWatcher,
} from "@/lib/api";
import { formatFileSize, parseTimestampInput, sortMarkersByTime } from "@/lib/format";
import { ImportMarkersModal } from "@/components/import-markers-modal";
import type { Marker, VideoItem } from "@/lib/types";

function createToast(type: ToastItem["type"], message: string): ToastItem {
    return {
        id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        type,
        message
    };
}

function findActiveMarker(markers: Marker[], currentTimeMs: number): string | null {
    let active: string | null = null;
    for (const marker of markers) {
        if (marker.time_ms <= currentTimeMs) {
            active = marker.id;
            continue;
        }
        break;
    }
    return active;
}

function VideoDetailContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const videoId = searchParams?.get("id");

    const [video, setVideo] = useState<VideoItem | null>(null);
    const [titleInput, setTitleInput] = useState("");
    const [descriptionInput, setDescriptionInput] = useState("");
    const [savingDetails, setSavingDetails] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [uploadingThumbnail, setUploadingThumbnail] = useState(false);
    const [markers, setMarkers] = useState<Marker[]>([]);
    const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
    const [groups, setGroups] = useState<string[]>([]);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [loading, setLoading] = useState(true);
    const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
    const [mobileMarkersOpen, setMobileMarkersOpen] = useState(false);
    const [isMobileGroupsOpen, setIsMobileGroupsOpen] = useState(false);
    const [markerSearchQuery, setMarkerSearchQuery] = useState("");

    const [modalOpen, setModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<MarkerModalMode>("create");
    const [draftTimeMs, setDraftTimeMs] = useState(0);
    const [editingMarker, setEditingMarker] = useState<Marker | null>(null);

    const [importModalOpen, setImportModalOpen] = useState(false);

    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const controllerRef = useRef<PlayerController | null>(null);

    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showFloatingMarkers, setShowFloatingMarkers] = useState(false);
    const [floatingModalOpen, setFloatingModalOpen] = useState(false);
    const [pendingDeleteMarker, setPendingDeleteMarker] = useState<Marker | null>(null);

    useEffect(() => {
        fetchGroups()
            .then((result) => setGroups(result.map((g) => g.name)))
            .catch(console.error);
    }, []);

    useEffect(() => {
        if (!videoId) return;

        registerWatcher(videoId).catch(console.error);

        const interval = setInterval(() => {
            registerWatcher(videoId).catch(console.error);
        }, 5000);

        return () => clearInterval(interval);
    }, [videoId]);

    useEffect(() => {
        setGroups((current) => {
            const merged = new Set(current);
            markers.forEach((marker) => {
                if (marker.group_name) {
                    merged.add(marker.group_name);
                }
            });
            return Array.from(merged).sort();
        });
    }, [markers]);

    const handleFullscreenChange = useCallback((fs: boolean) => {
        setIsFullscreen(fs);
        if (fs) {
            setShowFloatingMarkers(true);
        } else {
            setShowFloatingMarkers(false);
            setFloatingModalOpen(false);
            setPendingDeleteMarker(null);
        }
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                if (floatingModalOpen) {
                    e.preventDefault();
                    e.stopPropagation();
                    setFloatingModalOpen(false);
                    return;
                }

                if (modalOpen) {
                    e.preventDefault();
                    e.stopPropagation();
                    setModalOpen(false);
                    return;
                }

                if (pendingDeleteMarker) {
                    e.preventDefault();
                    e.stopPropagation();
                    setPendingDeleteMarker(null);
                    return;
                }

                return;
            }

            const target = e.target as HTMLElement | null;
            const isEditableTarget = !!target && (
                target.tagName === "INPUT" ||
                target.tagName === "TEXTAREA" ||
                target.tagName === "SELECT" ||
                target.isContentEditable
            );

            if (isEditableTarget) {
                return;
            }

            if (e.ctrlKey && (e.key === 'm' || e.key === 'M')) {
                e.preventDefault();
                if (isFullscreen) {
                    setModalMode("create");
                    setEditingMarker(null);
                    setDraftTimeMs(controllerRef.current?.getCurrentTimeMs() ?? 0);
                    setFloatingModalOpen(prev => !prev);
                } else {
                    handleOpenCreateModal(controllerRef.current?.getCurrentTimeMs() ?? 0);
                }
                return;
            }

            if (e.key === " " || e.code === "Space") {
                e.preventDefault();
                controllerRef.current?.togglePlayPause();
                return;
            }

            if (e.key === "ArrowLeft") {
                e.preventDefault();
                controllerRef.current?.seekByMs(-10000);
                return;
            }

            if (e.key === "ArrowRight") {
                e.preventDefault();
                controllerRef.current?.seekByMs(10000);
            }
        };

        window.addEventListener("keydown", handleKeyDown, true);
        return () => window.removeEventListener("keydown", handleKeyDown, true);
    }, [isFullscreen, floatingModalOpen, modalOpen, pendingDeleteMarker]);

    function handleOpenCreateModal(timeMs: number) {
        setModalMode("create");
        setEditingMarker(null);
        setDraftTimeMs(timeMs);
        setModalOpen(true);
    }

    function handleOpenImportModal() {
        setImportModalOpen(true);
    }

    const startAtMs = useMemo(() => {
        if (!searchParams) {
            return null;
        }

        const queryValue = searchParams.get("t");
        if (queryValue) {
            const asNumber = Number(queryValue);
            if (Number.isFinite(asNumber) && asNumber >= 0) {
                return Math.floor(asNumber);
            }
        }

        const textValue = searchParams.get("ts");
        if (textValue) {
            const parsed = parseTimestampInput(textValue);
            if (parsed !== null) {
                return parsed;
            }
        }

        return null;
    }, [searchParams]);

    const dismissToast = useCallback((id: string) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
    }, []);

    const pushToast = useCallback((type: ToastItem["type"], message: string) => {
        const toast = createToast(type, message);
        setToasts((current) => [...current, toast]);
        setTimeout(() => {
            setToasts((current) => current.filter((item) => item.id !== toast.id));
        }, 3500);
    }, []);

    const groupCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        markers.forEach((marker) => {
            if (!marker.group_name) return;
            counts[marker.group_name] = (counts[marker.group_name] ?? 0) + 1;
        });
        return counts;
    }, [markers]);

    const groupsWithMarkers = useMemo(() => {
        return Object.keys(groupCounts).sort((a, b) => a.localeCompare(b));
    }, [groupCounts]);

    useEffect(() => {
        if (selectedGroup && !groupsWithMarkers.includes(selectedGroup)) {
            setSelectedGroup(null);
        }
    }, [groupsWithMarkers, selectedGroup]);

    const filteredMarkers = useMemo(() => {
        if (!selectedGroup) return markers;
        return markers.filter((marker) => marker.group_name === selectedGroup);
    }, [markers, selectedGroup]);

    useEffect(() => {
        if (!videoId) {
            return;
        }

        let canceled = false;

        async function loadVideoPage() {
            setLoading(true);
            try {
                const [videoResponse, markersResponse] = await Promise.all([
                    fetchVideo(videoId!),
                    fetchMarkers(videoId!)
                ]);

                if (canceled) {
                    return;
                }

                setVideo(videoResponse);
                setTitleInput(videoResponse.title);
                setDescriptionInput(videoResponse.description ?? "");
                setMarkers(sortMarkersByTime(markersResponse));
            } catch (error) {
                if (!canceled) {
                    const message = error instanceof Error ? error.message : "Falha ao carregar video";
                    pushToast("error", message);
                }
            } finally {
                if (!canceled) {
                    setLoading(false);
                }
            }
        }

        void loadVideoPage();

        return () => {
            canceled = true;
        };
    }, [videoId, pushToast]);

    const sourceUrl = useMemo(() => {
        if (!video) {
            return "";
        }

        return resolveMediaUrl(video.playback_url);
    }, [video]);

    function openEditMarker(marker: Marker) {
        setModalMode("edit");
        setEditingMarker(marker);
        setDraftTimeMs(marker.time_ms);
        setModalOpen(true);
    }

    const existingGroups = useMemo(() => [...groups], [groups]);

    async function ensureGroupExists(groupName: string | null) {
        if (!groupName) return;
        if (existingGroups.includes(groupName)) return;
        try {
            await createGroup(groupName);
        } catch (error) {
            // Se já existir ou outro erro não bloqueante, seguimos.
            console.warn("Falha ao criar grupo (prosseguindo):", error);
        }
    }

    const handleAddGroup = useCallback(async (name: string) => {
        const trimmed = name.trim();
        if (!trimmed) return;

        if (groups.some((group) => group.toLowerCase() === trimmed.toLowerCase())) {
            pushToast("error", "Grupo ja existe.");
            return;
        }

        try {
            await createGroup(trimmed);
            setGroups((current) => [...current, trimmed].sort());
            pushToast("success", "Grupo criado.");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Falha ao criar grupo";
            pushToast("error", message);
        }
    }, [groups, pushToast]);

    const handleDeleteGroup = useCallback(async (name: string) => {
        const markersInGroup = markers.filter((marker) => marker.group_name === name);
        let deleteMarkers = false;

        if (markersInGroup.length > 0) {
            const confirmDelete = window.confirm(`O grupo "${name}" possui ${markersInGroup.length} marcador(es).\n\nOK = excluir grupo e marcadores.\nCancelar = manter marcadores (ficarao sem grupo).`);
            deleteMarkers = confirmDelete;
        }

        try {
            await deleteGroup(name, deleteMarkers);

            setGroups((current) => current.filter((group) => group !== name));

            if (deleteMarkers) {
                setMarkers((current) => current.filter((marker) => marker.group_name !== name));
            } else {
                setMarkers((current) => current.map((marker) => marker.group_name === name ? { ...marker, group_name: null } : marker));
            }

            if (selectedGroup === name) {
                setSelectedGroup(null);
            }

            pushToast("success", "Grupo excluido.");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Falha ao excluir grupo";
            pushToast("error", message);
        }
    }, [markers, selectedGroup, pushToast]);

    const handleMarkerDrop = useCallback(async (markerId: string, targetGroup: string | null) => {
        try {
            await updateMarker(markerId, { group_name: targetGroup });
            setMarkers((current) =>
                current.map((marker) =>
                    marker.id === markerId ? { ...marker, group_name: targetGroup } : marker
                )
            );
            pushToast("success", "Grupo do marcador atualizado.");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Falha ao mover marcador";
            pushToast("error", message);
        }
    }, [pushToast]);

    async function removeMarker(marker: Marker) {
        await deleteMarker(marker.id);
        setMarkers((current) => current.filter((item) => item.id !== marker.id));
        pushToast("success", "Marcador removido.");
    }

    async function handleDeleteMarker(marker: Marker) {
        if (!marker?.id) {
            console.error("handleDeleteMarker called with invalid marker:", marker);
            pushToast("error", "Erro interno: Marcador invalido.");
            return;
        }

        if (isFullscreen) {
            setPendingDeleteMarker(marker);
            return;
        }

        const confirmed = window.confirm(`Remover marcador \"${marker.title}\"?`);
        if (!confirmed) {
            console.log("Delete canceled by user.");
            return;
        }

        try {
            await removeMarker(marker);
        } catch (error) {
            console.error("Delete failed:", error);
            const message = error instanceof Error ? error.message : "Falha ao remover marcador";
            pushToast("error", message);
        }
    }

    async function handleSubmitMarker(payload: { title: string; time_ms: number; group_name: string | null; keywords: string | null }) {
        if (!video) {
            return;
        }

        if (modalMode === "create") {
            await ensureGroupExists(payload.group_name);
            const created = await createMarker(video.id, payload);
            setMarkers((current) => sortMarkersByTime([...current, created]));
            pushToast("success", "Marcador criado.");
            return;
        }

        if (!editingMarker) {
            return;
        }

        await ensureGroupExists(payload.group_name);
        const updated = await updateMarker(editingMarker.id, payload);
        setMarkers((current) =>
            sortMarkersByTime(current.map((marker) => (marker.id === updated.id ? updated : marker)))
        );
        pushToast("success", "Marcador atualizado.");
    }

    async function handleBatchImport(markersToImport: { time_ms: number; group_name: string | null; title: string }[]) {
        if (!video) return;

        const uniqueNewGroups = Array.from(new Set(markersToImport.map(m => m.group_name).filter((g): g is string => !!g)))
            .filter(g => !existingGroups.includes(g));

        if (uniqueNewGroups.length > 0) {
            await Promise.all(uniqueNewGroups.map(g => ensureGroupExists(g)));
        }

        const promises = markersToImport.map(m => createMarker(video.id, {
            title: m.title,
            time_ms: m.time_ms,
            group_name: m.group_name ?? null
        }));

        await Promise.all(promises);

        const refreshed = await fetchMarkers(video.id);
        setMarkers(sortMarkersByTime(refreshed));
        pushToast("success", `${markersToImport.length} marcadores importados.`);
    }

    function handleMarkerSelect(marker: Marker) {
        controllerRef.current?.seekAndPlay(marker.time_ms);
        setMobileMarkersOpen(false);
    }

    function handleTimeUpdate(currentTimeMs: number) {
        const nextActive = findActiveMarker(markers, currentTimeMs);
        setActiveMarkerId((current) => (current === nextActive ? current : nextActive));
    }

    async function handleSaveDetails() {
        if (!video) {
            return;
        }

        const trimmedTitle = titleInput.trim();
        if (trimmedTitle.length < 2) {
            pushToast("error", "Titulo deve ter pelo menos 2 caracteres.");
            return;
        }

        setSavingDetails(true);

        try {
            const updated = await updateVideo(video.id, {
                title: trimmedTitle,
                description: descriptionInput.trim()
            });

            setVideo(updated);
            setTitleInput(updated.title);
            setDescriptionInput(updated.description ?? "");
            pushToast("success", "Informacoes do video atualizadas.");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Falha ao salvar informacoes";
            pushToast("error", message);
        } finally {
            setSavingDetails(false);
            setIsEditing(false);
        }
    }

    async function handleThumbnailUpload(event: React.ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0];
        if (!file || !video) {
            return;
        }

        if (!file.type.startsWith("image/")) {
            pushToast("error", "Selecione um arquivo de imagem valido.");
            return;
        }

        setUploadingThumbnail(true);
        try {
            const updated = await uploadThumbnail(video.id, file);
            setVideo(updated);
            pushToast("success", "Capa do video atualizada.");
        } catch (error) {
            const message = error instanceof Error ? error.message : "Falha ao enviar capa";
            pushToast("error", message);
        } finally {
            setUploadingThumbnail(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    }

    if (!videoId) {
        return <main className="p-6 text-sm text-slate-700">Video nao selecionado.</main>;
    }

    return (
        <main className="h-screen overflow-hidden bg-slate-950 px-4 py-4 transition-colors duration-300 md:px-6 md:py-5">
            <ToastHost toasts={toasts} onDismiss={dismissToast} />

            <section className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 p-4 shadow-xl backdrop-blur-sm md:p-5">
                <header className="mb-4 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                    <div>
                        <Link href="/" className="text-sm font-semibold text-indigo-400 transition-all duration-200 ease-in-out hover:text-indigo-300">
                            {"<- Voltar para biblioteca"}
                        </Link>
                        <h1 className="mt-1 text-xl font-bold text-slate-100">{video?.title ?? "Carregando..."}</h1>
                        <p className="mt-1 text-xs text-slate-400">{video?.path}</p>
                    </div>

                    <div className="flex items-center gap-3">
                        <input
                            type="file"
                            ref={fileInputRef}
                            onChange={handleThumbnailUpload}
                            accept="image/*"
                            className="hidden"
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploadingThumbnail}
                            className="hidden items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-lg disabled:opacity-60 lg:inline-flex"
                        >
                            {uploadingThumbnail ? "Enviando..." : "Alterar Capa"}
                        </button>
                        <button
                            onClick={handleOpenImportModal}
                            className="hidden items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-lg lg:inline-flex"
                        >
                            <svg viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-slate-500 dark:text-slate-400">
                                <path fillRule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                            Importar Marcadores
                        </button>

                        <button
                            type="button"
                            onClick={() => setIsMobileGroupsOpen(true)}
                            className="rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-200 transition-all duration-200 ease-in-out hover:bg-slate-800 xl:hidden"
                        >
                            Grupos
                        </button>
                        <button
                            type="button"
                            onClick={() => setMobileMarkersOpen(true)}
                            className="rounded-xl border border-slate-700 px-3 py-2 text-sm text-slate-200 transition-all duration-200 ease-in-out hover:bg-slate-800 xl:hidden"
                        >
                            Marcadores
                        </button>
                        <ModeToggle />
                    </div>
                </header>

                {loading || !video ? (
                    <div className="py-12 text-center text-sm text-slate-600 dark:text-slate-400">Carregando player...</div>
                ) : (
                    <div className="flex-1 min-h-0 grid grid-cols-1 gap-5 xl:grid-cols-[16rem_22rem_minmax(0,1fr)] xl:gap-0">
                        <div className={`
                            ${isMobileGroupsOpen ? "fixed inset-0 z-50 flex bg-black/50 xl:hidden" : "hidden"} 
                            xl:static xl:z-auto xl:flex h-full min-h-0 border-r border-slate-200 dark:border-slate-800
                        `} onClick={() => setIsMobileGroupsOpen(false)}>
                            <div 
                                className="h-full bg-white dark:bg-slate-950 w-64 shadow-2xl xl:shadow-none relative"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <GroupsSidebar
                                    groups={groupsWithMarkers}
                                    selectedGroup={selectedGroup}
                                    onSelectGroup={setSelectedGroup}
                                    onMarkerDrop={handleMarkerDrop}
                                    onAddGroup={handleAddGroup}
                                    onDeleteGroup={handleDeleteGroup}
                                    groupCounts={groupCounts}
                                    className="w-full h-full border-r border-slate-200 dark:border-slate-800"
                                />
                                {isMobileGroupsOpen && (
                                    <button 
                                        type="button"
                                        className="absolute -right-12 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 xl:hidden"
                                        onClick={() => setIsMobileGroupsOpen(false)}
                                        aria-label="Fechar grupos"
                                    >
                                        <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                )}
                            </div>
                        </div>

                        <aside className="hidden h-full min-h-0 flex-col border-r border-slate-800/60 bg-slate-900/60 xl:flex">
                            <div className="border-b border-slate-800/60 p-4">
                                <h2 className="text-base font-semibold text-slate-100">Marcadores</h2>
                                <SearchInput value={markerSearchQuery} onChange={setMarkerSearchQuery} placeholder="Buscar marcadores..." ariaLabel="Buscar marcadores" />
                            </div>
                            <div className="min-h-0 flex-1 overflow-y-auto p-4">
                                <MarkerList
                                    markers={filteredMarkers}
                                    activeMarkerId={activeMarkerId}
                                    onSelect={handleMarkerSelect}
                                    onEdit={openEditMarker}
                                    onDelete={handleDeleteMarker}
                                    draggableItems
                                    groupByGroup={false}
                                    filter={markerSearchQuery}
                                />
                            </div>
                        </aside>

                        <div className="min-h-0 min-w-0 h-full overflow-y-auto xl:pl-6">
                            <div className="flex min-h-0 flex-col gap-5 pb-4">
                                <div className="min-w-0">
                                    <VideoPlayer
                                        sourceUrl={sourceUrl}
                                        sourceType={video.type}
                                        onAddMarker={handleOpenCreateModal}
                                        onTimeUpdate={handleTimeUpdate}
                                        initialTimeMs={startAtMs ?? undefined}
                                        onControllerReady={(controller) => {
                                            controllerRef.current = controller;
                                        }}
                                        onFullscreenChange={handleFullscreenChange}
                                        blockEscapeExit={isFullscreen && (floatingModalOpen || modalOpen || !!pendingDeleteMarker)}
                                        sidebar={
                                            <div className="flex h-full min-h-0 flex-col bg-slate-50 dark:bg-slate-900">
                                                <div className="h-1/3 min-h-0 border-b border-slate-200 dark:border-slate-800">
                                                    <GroupsSidebar
                                                        groups={groupsWithMarkers}
                                                        selectedGroup={selectedGroup}
                                                        onSelectGroup={setSelectedGroup}
                                                        className="h-full"
                                                    />
                                                </div>

                                                <div className="h-2/3 min-h-0 flex flex-col">
                                                    <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                                                        <h3 className="font-semibold text-slate-900 dark:text-slate-100">Marcadores do Vídeo</h3>
                                                        <SearchInput value={markerSearchQuery} onChange={setMarkerSearchQuery} placeholder="Buscar marcadores..." ariaLabel="Buscar marcadores" />
                                                        <button
                                                            onClick={() => {
                                                                setModalMode("create");
                                                                setEditingMarker(null);
                                                                setDraftTimeMs(controllerRef.current?.getCurrentTimeMs() ?? 0);
                                                                setFloatingModalOpen(true);
                                                            }}
                                                            className="mt-3 w-full flex items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 py-3 text-sm font-semibold text-white hover:bg-brand-700"
                                                        >
                                                            <svg className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                                                <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                                                            </svg>
                                                            Adicionar Marcador
                                                        </button>
                                                    </div>
                                                    <div className="flex-1 overflow-y-auto min-h-0 p-4 pt-3">
                                                        <MarkerList
                                                            markers={filteredMarkers}
                                                            activeMarkerId={activeMarkerId}
                                                            onSelect={handleMarkerSelect}
                                                            onEdit={(marker) => {
                                                                setModalMode("edit");
                                                                setEditingMarker(marker);
                                                                setFloatingModalOpen(true);
                                                            }}
                                                            onDelete={handleDeleteMarker}
                                                            draggableItems
                                                            groupByGroup={false}
                                                            filter={markerSearchQuery}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        }
                                    >
                                        {isFullscreen && (
                                            <FloatingMarkerModal
                                                open={floatingModalOpen}
                                                visible={floatingModalOpen}
                                                mode={modalMode}
                                                initialTitle={modalMode === "edit" && editingMarker ? editingMarker.title : ""}
                                                initialTimeMs={modalMode === "edit" && editingMarker ? editingMarker.time_ms : draftTimeMs}
                                                initialGroup={modalMode === "edit" && editingMarker ? editingMarker.group_name : null}
                                                initialKeywords={modalMode === "edit" && editingMarker ? editingMarker.keywords : null}
                                                existingGroups={existingGroups}
                                                onClose={() => setFloatingModalOpen(false)}
                                                onSubmit={handleSubmitMarker}
                                            />
                                        )}

                                        {pendingDeleteMarker ? (
                                            <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Confirmar remoção de marcador">
                                                <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
                                                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Remover marcador</h2>
                                                    <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Deseja remover o marcador "{pendingDeleteMarker.title}"?</p>
                                                    <div className="mt-5 flex items-center justify-end gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => setPendingDeleteMarker(null)}
                                                            className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
                                                        >
                                                            Cancelar
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={async () => {
                                                                const markerToDelete = pendingDeleteMarker;
                                                                setPendingDeleteMarker(null);
                                                                try {
                                                                    await removeMarker(markerToDelete);
                                                                } catch (error) {
                                                                    console.error("Delete failed:", error);
                                                                    const message = error instanceof Error ? error.message : "Falha ao remover marcador";
                                                                    pushToast("error", message);
                                                                }
                                                            }}
                                                            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                                                        >
                                                            Remover
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : null}
                                    </VideoPlayer>
                                </div>

                                <div className="xl:hidden">
                                    <MarkerSidebar
                                        markers={filteredMarkers}
                                        activeMarkerId={activeMarkerId}
                                        openMobile={mobileMarkersOpen}
                                        onCloseMobile={() => setMobileMarkersOpen(false)}
                                        onSelect={handleMarkerSelect}
                                        onEdit={openEditMarker}
                                        onDelete={handleDeleteMarker}
                                        draggableMarkers
                                        groupByGroup={false}
                                    />
                                </div>
                                <details className="rounded-xl border border-slate-800/60 bg-slate-900/50" open={isEditing}>
                                    <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-slate-200 transition-all duration-200 ease-in-out hover:text-indigo-400">
                                        Detalhes do vídeo
                                    </summary>
                                    <div className="grid gap-3 border-t border-slate-800/60 p-4">
                                    <div className="grid gap-3 md:grid-cols-2 md:items-center">
                                        <label className="text-sm font-semibold text-slate-200" htmlFor="video-title">
                                            Título
                                        </label>
                                        <input
                                            id="video-title"
                                            value={titleInput}
                                            onChange={(event) => setTitleInput(event.target.value)}
                                            className={`w-full rounded-xl border px-3 py-2 text-sm text-slate-100 outline-none focus:ring-2 ${isEditing ? 'border-slate-600 bg-slate-800 focus:border-indigo-500 focus:ring-indigo-500/40' : 'border-transparent bg-transparent'}`}
                                            maxLength={120}
                                            placeholder="Digite o titulo que sera mostrado"
                                            readOnly={!isEditing}
                                        />
                                    </div>

                                    <div className="grid gap-2">
                                        <label className="text-sm font-semibold text-slate-200" htmlFor="video-description">
                                            Descrição
                                        </label>
                                        <textarea
                                            id="video-description"
                                            value={descriptionInput}
                                            onChange={(event) => setDescriptionInput(event.target.value)}
                                            className={`min-h-[56px] w-full rounded-xl border px-3 py-2 text-sm text-slate-100 outline-none focus:ring-2 ${isEditing ? 'border-slate-600 bg-slate-800 focus:border-indigo-500 focus:ring-indigo-500/40' : 'border-transparent bg-transparent'}`}
                                            maxLength={2000}
                                            placeholder="Resumo curto sobre este vídeo"
                                            readOnly={!isEditing}
                                        />
                                        {isEditing && (
                                            <p className="text-xs text-slate-500">
                                                Esse título e descrição são usados apenas para exibição; o arquivo original não é alterado.
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-end gap-2">
                                        {!isEditing ? (
                                            <button
                                                type="button"
                                                onClick={() => setIsEditing(true)}
                                                className="inline-flex items-center justify-center rounded-xl border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 shadow-sm transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-slate-700 hover:shadow-lg"
                                            >
                                                Editar
                                            </button>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={handleSaveDetails}
                                                disabled={savingDetails}
                                                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
                                            >
                                                {savingDetails ? "Salvando..." : "Salvar detalhes"}
                                            </button>
                                        )}
                                    </div>
                                    </div>
                                </details>
                            </div>
                        </div>
                    </div>
                )
                }
            </section>

            <MarkerModal
                open={modalOpen}
                mode={modalMode}
                initialTitle={modalMode === "edit" && editingMarker ? editingMarker.title : ""}
                initialTimeMs={modalMode === "edit" && editingMarker ? editingMarker.time_ms : draftTimeMs}
                initialGroup={modalMode === "edit" && editingMarker ? editingMarker.group_name : null}
                initialKeywords={modalMode === "edit" && editingMarker ? editingMarker.keywords : null}
                existingGroups={existingGroups}
                onClose={() => setModalOpen(false)}
                onSubmit={handleSubmitMarker}
            />

            <ImportMarkersModal
                open={importModalOpen}
                onClose={() => setImportModalOpen(false)}
                onImport={handleBatchImport}
            />
        </main>
    );
}

export default function VideoDetailPage() {
    return (
        <Suspense fallback={<div className="p-12 text-center text-slate-500">Carregando pagina...</div>}>
            <VideoDetailContent />
        </Suspense>
    );
}
