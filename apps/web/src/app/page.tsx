"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SVGProps, ChangeEvent, MouseEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createMarker, fetchVideos, reindexVideos, fetchAllMarkers, resolveMediaUrl, updateMarker, fetchGroups, createGroup, deleteGroup, fetchFolders, fetchActiveWatchers, updateVideo, uploadThumbnail, type MarkerWithVideo } from "@/lib/api";
import { formatFileSize, formatTimeMs } from "@/lib/format";
import type { VideoItem } from "@/lib/types";
import { ToastHost, type ToastItem } from "@/components/toast";
import { FoldersSidebar } from "@/components/folders-sidebar";
import { GlobalMarkersSidebar } from "@/components/global-markers-sidebar";
import { GroupsSidebar } from "@/components/groups-sidebar";
import { Header } from "@/components/header";

const PAGE_SIZE = 50;

const SKELETON_PLACEHOLDERS = Array.from({ length: 9 }, (_, index) => index);

function RefreshIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 4.5v5h-5" />
    </svg>
  );
}

function PlayIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.5 6.8 17 12l-8.5 5.2V6.8Z" />
    </svg>
  );
}

function createToast(type: ToastItem["type"], message: string): ToastItem {
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    type,
    message
  };
}

export default function HomePage() {
  const router = useRouter();
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reindexing, setReindexing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [addingMarkerId, setAddingMarkerId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // Global Markers State
  const [globalMarkers, setGlobalMarkers] = useState<MarkerWithVideo[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [groups, setGroups] = useState<string[]>([]);
  const [selectedFolder, setSelectedFolder] = useState<string | null>(null);
  const [folders, setFolders] = useState<string[]>([]);

  // Watchers State
  const [activeWatchers, setActiveWatchers] = useState<Record<string, string[]>>({});

  // Mobile Sidebar State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Selection & batch thumbnail
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedVideoIds, setSelectedVideoIds] = useState<Set<string>>(new Set());
  const [batchUploading, setBatchUploading] = useState(false);
  const batchThumbnailInputRef = useRef<HTMLInputElement>(null);

  // Badge context menu & edit
  const [contextMenu, setContextMenu] = useState<{ videoId: string; x: number; y: number } | null>(null);
  const [badgeEdit, setBadgeEdit] = useState<{ videoId: string; value: string } | null>(null);
  const [savingBadge, setSavingBadge] = useState(false);

  useEffect(() => {
    let mounted = true;
    async function pollWatchers() {
      try {
        const watchers = await fetchActiveWatchers();
        if (mounted) setActiveWatchers(watchers);
      } catch (err) {
        // ignore errors
      }
    }

    pollWatchers();
    const interval = setInterval(pollWatchers, 5000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  // Fetch Global Markers
  useEffect(() => {
    fetchAllMarkers(selectedFolder).then(setGlobalMarkers).catch(console.error);
  }, [selectedFolder]);

  // Fetch Groups
  useEffect(() => {
    fetchGroups(selectedFolder)
      .then((result) => setGroups(result.map((g) => g.name)))
      .catch(console.error);

    setSelectedGroup(null); // Reset selected group whenever folder changes
  }, [selectedFolder]);

  // Fetch Folders
  useEffect(() => {
    fetchFolders().then(setFolders).catch(console.error);
  }, []);

  // Garantir que grupos presentes nos marcadores também apareçam na lista (fallback se ainda não estiverem no cadastro de grupos)
  useEffect(() => {
    setGroups((current) => {
      const merged = new Set(current);
      globalMarkers.forEach((m) => {
        if (m.group_name) {
          merged.add(m.group_name);
        }
      });
      return Array.from(merged).sort();
    });
  }, [globalMarkers]);

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    globalMarkers.forEach((m) => {
      if (!m.group_name) return;
      counts[m.group_name] = (counts[m.group_name] ?? 0) + 1;
    });
    return counts;
  }, [globalMarkers]);

  const filteredMarkers = useMemo(() => {
    let result = globalMarkers;

    if (selectedGroup) {
      result = result.filter((m) => m.group_name === selectedGroup);
    }

    // Sort by video_created_at ASC, then time_ms ASC
    // Note: video_created_at might be missing if backend/indexer didn't populate it yet or for old records?
    // We assume it's there based on our backend change.
    return [...result].sort((a, b) => {
      // Compare video path (Alphabetical A-Z)
      const pathA = a.video_path || "";
      const pathB = b.video_path || "";
      if (pathA !== pathB) {
        return pathA.localeCompare(pathB);
      }

      // Compare marker time (Smallest time to largest time)
      return a.time_ms - b.time_ms;
    });
  }, [globalMarkers, selectedGroup]);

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

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setQuery(queryInput);
    }, 300);

    return () => clearTimeout(timer);
  }, [queryInput]);

  useEffect(() => {
    let canceled = false;

    async function loadVideos() {
      setLoading(true);
      try {
        const response = await fetchVideos({ query, page, pageSize: PAGE_SIZE, folder: selectedFolder });
        if (canceled) {
          return;
        }

        const sortedItems = [...response.items].sort((a, b) => {
          return a.path.localeCompare(b.path);
        });

        setVideos(sortedItems);
        setTotalPages(response.totalPages);
        setTotal(response.total);
      } catch (error) {
        if (!canceled) {
          const message = error instanceof Error ? error.message : "Falha ao carregar videos";
          pushToast("error", message);
        }
      } finally {
        if (!canceled) {
          setLoading(false);
        }
      }
    }

    void loadVideos();

    return () => {
      canceled = true;
    };
  }, [page, pushToast, query, selectedFolder]);

  useEffect(() => {
    if (!contextMenu) {
      return;
    }
    const close = () => setContextMenu(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [contextMenu]);

  const toggleVideoSelection = useCallback((videoId: string) => {
    setSelectedVideoIds((current) => {
      const next = new Set(current);
      if (next.has(videoId)) {
        next.delete(videoId);
      } else {
        next.add(videoId);
      }
      return next;
    });
  }, []);

  const selectAllOnPage = useCallback(() => {
    setSelectedVideoIds(new Set(videos.map((video) => video.id)));
  }, [videos]);

  const clearSelection = useCallback(() => {
    setSelectedVideoIds(new Set());
  }, []);

  const toggleSelectionMode = useCallback(() => {
    setSelectionMode((current) => {
      if (current) {
        setSelectedVideoIds(new Set());
      }
      return !current;
    });
  }, []);

  const openBadgeEdit = useCallback((videoId: string) => {
    const video = videos.find((item) => item.id === videoId);
    setBadgeEdit({ videoId, value: video?.card_badge ?? "" });
  }, [videos]);

  const handleCardContextMenu = useCallback((event: MouseEvent, videoId: string) => {
    event.preventDefault();
    setContextMenu({ videoId, x: event.clientX, y: event.clientY });
  }, []);

  async function handleSaveBadge() {
    if (!badgeEdit) {
      return;
    }

    setSavingBadge(true);
    try {
      const trimmed = badgeEdit.value.trim();
      const updated = await updateVideo(badgeEdit.videoId, { card_badge: trimmed || null });
      setVideos((current) => current.map((video) => (video.id === updated.id ? updated : video)));
      pushToast("success", "Badge atualizado.");
      setBadgeEdit(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao salvar badge";
      pushToast("error", message);
    } finally {
      setSavingBadge(false);
    }
  }

  async function handleRemoveBadge() {
    if (!badgeEdit) {
      return;
    }

    setSavingBadge(true);
    try {
      const updated = await updateVideo(badgeEdit.videoId, { card_badge: null });
      setVideos((current) => current.map((video) => (video.id === updated.id ? updated : video)));
      pushToast("success", "Badge removido.");
      setBadgeEdit(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao remover badge";
      pushToast("error", message);
    } finally {
      setSavingBadge(false);
    }
  }

  async function handleBatchThumbnail(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || selectedVideoIds.size === 0) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      pushToast("error", "Selecione um arquivo de imagem valido.");
      return;
    }

    setBatchUploading(true);
    const ids = Array.from(selectedVideoIds);
    let success = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        await uploadThumbnail(id, file);
        success++;
      } catch {
        failed++;
      }
    }

    try {
      const response = await fetchVideos({ query, page, pageSize: PAGE_SIZE, folder: selectedFolder });
      const sortedItems = [...response.items].sort((a, b) => a.path.localeCompare(b.path));
      setVideos(sortedItems);
    } catch {
      // ignore refresh errors
    }

    setSelectedVideoIds(new Set());
    setBatchUploading(false);
    if (batchThumbnailInputRef.current) {
      batchThumbnailInputRef.current.value = "";
    }

    if (failed > 0) {
      pushToast("error", `Thumbnail aplicada em ${success} video(s). ${failed} falha(s).`);
    } else {
      pushToast("success", `Thumbnail aplicada em ${success} video(s).`);
    }
  }



  const handleSearch = useCallback(() => {
    const trimmed = queryInput.trim();
    setPage(1);
    setQuery(trimmed);
  }, [queryInput]);

  async function handleReindex() {
    setReindexing(true);
    try {
      const result = await reindexVideos();

      // Also refresh folders after reindex
      const newFolders = await fetchFolders().catch(() => []);
      if (newFolders.length > 0) setFolders(newFolders);

      pushToast("success", `Reindexacao concluida. ${result.indexed} videos indexados.`);
      const refreshed = await fetchVideos({ query, page, pageSize: PAGE_SIZE, folder: selectedFolder });
      const sortedItems = [...refreshed.items].sort((a, b) => {
        return a.path.localeCompare(b.path);
      });
      setVideos(sortedItems);
      setTotalPages(refreshed.totalPages);
      setTotal(refreshed.total);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha na reindexacao";
      pushToast("error", message);
    } finally {
      setReindexing(false);
    }
  }

  const handleAddGroup = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;

    if (groups.some((g) => g.toLowerCase() === trimmed.toLowerCase())) {
      pushToast("error", "Grupo ja existe.");
      return;
    }

    try {
      await createGroup(trimmed, selectedFolder);
      setGroups((current) => [...current, trimmed]);
      pushToast("success", "Grupo criado.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao criar grupo";
      pushToast("error", message);
    }
  }, [groups, pushToast]);

  const handleDeleteGroup = useCallback(async (name: string) => {
    const markersInGroup = globalMarkers.filter((m) => m.group_name === name);
    let deleteMarkers = false;

    if (markersInGroup.length > 0) {
      const confirmDelete = window.confirm(`O grupo "${name}" possui ${markersInGroup.length} marcador(es).\n\nOK = excluir grupo e marcadores.\nCancelar = manter marcadores (ficarao sem grupo).`);
      deleteMarkers = confirmDelete;
    }

    try {
      await deleteGroup(name, deleteMarkers, selectedFolder);

      setGroups((current) => current.filter((g) => g !== name));

      if (deleteMarkers) {
        setGlobalMarkers((current) => current.filter((m) => m.group_name !== name));
      } else {
        setGlobalMarkers((current) => current.map((m) => m.group_name === name ? { ...m, group_name: null } : m));
      }

      if (selectedGroup === name) {
        setSelectedGroup(null);
      }

      pushToast("success", "Grupo excluido.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Falha ao excluir grupo";
      pushToast("error", message);
    }
  }, [globalMarkers, selectedGroup, pushToast]);

  const handleMarkerDrop = useCallback(async (markerId: string, targetGroup: string | null) => {
    try {
      await updateMarker(markerId, { group_name: targetGroup });
      setGlobalMarkers((current) =>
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





  const headerSubtitle = useMemo(() => {
    if (loading) {
      return "Carregando biblioteca...";
    }
    return `${total} video(s) encontrado(s)`;
  }, [loading, total]);

  return (
    <div className="flex h-screen w-full flex-col bg-slate-950 text-slate-50 transition-colors duration-300">
      <ToastHost toasts={toasts} onDismiss={dismissToast} />

      <Header
        title={selectedFolder || "Todas as Pastas"}
        subtitle={headerSubtitle}
        queryInput={queryInput}
        setQueryInput={setQueryInput}
        onSearch={handleSearch}
        onToggleSidebar={() => setIsSidebarOpen(true)}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">

      {/* Sidebars Container */}
      <div className={`
        ${isSidebarOpen ? "fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm xl:hidden" : "hidden"} 
        xl:static xl:z-auto xl:flex xl:shrink-0 xl:bg-transparent border-r border-slate-800/60
      `} onClick={() => setIsSidebarOpen(false)}>
        <div 
          className="flex h-full overflow-x-auto bg-slate-950 shadow-2xl xl:shadow-none"
          onClick={(e) => e.stopPropagation()}
        >
          <FoldersSidebar
            folders={folders}
            selectedFolder={selectedFolder}
            onSelectFolder={setSelectedFolder}
            className="border-r border-slate-800/60"
          />
          <GroupsSidebar
            groups={groups}
            selectedGroup={selectedGroup}
            onSelectGroup={setSelectedGroup}
            onMarkerDrop={handleMarkerDrop}
            onAddGroup={handleAddGroup}
            onDeleteGroup={handleDeleteGroup}
            groupCounts={groupCounts}
            className="border-r border-slate-800/60"
          />
          <GlobalMarkersSidebar
            markers={filteredMarkers}
            className="w-72 shrink-0"
            groupByVideo={true}
          />
        </div>
        {isSidebarOpen && (
          <button 
            type="button"
            className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 xl:hidden"
            onClick={() => setIsSidebarOpen(false)}
            aria-label="Fechar menu"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 overflow-y-auto">
          <section className="px-4 pb-6 pt-5 sm:px-6">

            {!loading && videos.length > 0 && (
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSelectionMode}
                  className="rounded-full bg-slate-900/60 px-3 py-2 text-sm font-semibold text-slate-200 shadow-sm ring-1 ring-slate-800/60 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-indigo-500/40"
                >
                  {selectionMode ? "Cancelar selecao" : "Selecionar videos"}
                </button>
                {selectionMode && (
                  <>
                    <button
                      type="button"
                      onClick={selectAllOnPage}
                      className="rounded-full bg-slate-900/60 px-3 py-2 text-sm font-semibold text-slate-200 shadow-sm ring-1 ring-slate-800/60 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-indigo-500/40"
                    >
                      Selecionar todos
                    </button>
                    <button
                      type="button"
                      onClick={clearSelection}
                      disabled={selectedVideoIds.size === 0}
                      className="rounded-full bg-slate-900/60 px-3 py-2 text-sm font-semibold text-slate-200 shadow-sm ring-1 ring-slate-800/60 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Limpar
                    </button>
                  </>
                )}
                {selectionMode && selectedVideoIds.size > 0 && (
                  <button
                    type="button"
                    disabled={batchUploading}
                    onClick={() => batchThumbnailInputRef.current?.click()}
                    className="rounded-full bg-indigo-600 px-3 py-2 text-sm font-semibold text-white shadow-sm ring-1 ring-indigo-500/60 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:bg-indigo-500 hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {batchUploading ? "Aplicando..." : `Aplicar thumbnail (${selectedVideoIds.size})`}
                  </button>
                )}
                <input
                  ref={batchThumbnailInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleBatchThumbnail}
                />
              </div>
            )}

            {loading ? (
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
                {SKELETON_PLACEHOLDERS.map((index) => (
                  <div
                    key={index}
                    className="animate-cascade overflow-hidden rounded-2xl bg-slate-900/60 shadow-sm ring-1 ring-slate-800/60"
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <div className="aspect-video w-full shimmer" />
                    <div className="space-y-2 p-3">
                      <div className="h-4 w-full rounded-full bg-slate-800" />
                      <div className="h-3 w-1/3 rounded-full bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            ) : videos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-800/60 bg-slate-900/60 px-6 py-12 text-center text-sm text-slate-400 shadow-sm backdrop-blur">
                Nenhum vídeo encontrado. Verifique o MEDIA_ROOT e clique em Reindexar.
              </div>
            ) : (
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(240px,1fr))]">
                {videos.map((video, index) => (
                  <div
                    key={video.id}
                    className={`group relative flex flex-col overflow-hidden rounded-2xl bg-slate-900/60 shadow-sm ring-1 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-indigo-500/50 ${selectionMode && selectedVideoIds.has(video.id) ? "ring-indigo-500/70" : "ring-slate-800/60"}`}
                    style={{ animation: "cascadeFade 0.55s ease both", animationDelay: `${index * 60}ms` }}
                    onContextMenu={(event) => handleCardContextMenu(event, video.id)}
                  >
                    {selectionMode && (
                      <label
                        className="absolute left-2 top-2 z-30 flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-slate-900/90 ring-1 ring-slate-700/80"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={selectedVideoIds.has(video.id)}
                          onChange={() => toggleVideoSelection(video.id)}
                          className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-indigo-500 focus:ring-indigo-500/40"
                        />
                      </label>
                    )}

                    <button
                      type="button"
                      className={`absolute left-2 z-30 flex h-7 w-7 items-center justify-center rounded-md bg-slate-900/90 text-sm font-bold text-slate-200 opacity-0 ring-1 ring-slate-700/80 transition-opacity hover:bg-slate-800 group-hover:opacity-100 ${selectionMode ? "top-11" : "top-2"}`}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        setContextMenu({ videoId: video.id, x: event.clientX, y: event.clientY });
                      }}
                      aria-label="Menu do video"
                    >
                      ⋯
                    </button>

                    <Link
                      href={`/video?id=${video.id}`}
                      className="flex flex-col"
                    >
                    <div className="relative aspect-video w-full shrink-0 overflow-hidden bg-slate-950">
                      {video.thumbnail_url ? (
                        <img
                          src={resolveMediaUrl(video.thumbnail_url)}
                          alt={video.title}
                          className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <>
                          <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950" />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-800/90 shadow-lg ring-1 ring-slate-600/80 transition-transform duration-200 group-hover:scale-110">
                              <PlayIcon className="h-6 w-6 text-slate-300" aria-hidden />
                            </div>
                          </div>
                        </>
                      )}

                      {video.card_badge ? (
                        <span className="absolute right-2 top-2 z-20 max-w-[calc(100%-1rem)] truncate rounded-md bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-900 shadow-sm">
                          {video.card_badge}
                        </span>
                      ) : null}

                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />
                      <div className="absolute bottom-2 left-2 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-200 ring-1 ring-white/10 backdrop-blur-sm">
                          {video.type === "hls" ? "HLS" : "MP4"}
                        </span>
                        {video.duration_ms ? (
                          <span className="inline-flex rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-slate-200 ring-1 ring-white/10 backdrop-blur-sm">
                            {formatTimeMs(video.duration_ms)}
                          </span>
                        ) : null}
                      </div>

                      {activeWatchers[video.id] && activeWatchers[video.id].length > 0 && (
                        <div className={`absolute right-2 z-10 flex flex-col items-end gap-1.5 pointer-events-none ${video.card_badge ? "top-9" : "top-2"}`}>
                          <div className="inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-500/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-md ring-1 ring-white/20 backdrop-blur-md">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-200 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                            </span>
                            {activeWatchers[video.id].length}
                          </div>
                          <div className="flex flex-col items-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            {activeWatchers[video.id].map(ip => (
                              <span key={ip} className="rounded-md bg-slate-900/90 px-1.5 py-0.5 text-[9px] font-mono text-slate-100 backdrop-blur">
                                {ip}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 p-3">
                      <h2 className="line-clamp-2 text-sm font-semibold leading-snug text-slate-200 transition-colors group-hover:text-indigo-400">
                        {video.title}
                      </h2>
                      <span className="inline-flex rounded-full bg-slate-800/60 px-2 py-0.5 text-[10px] font-medium text-slate-400 ring-1 ring-slate-700/60">
                        {formatFileSize(video.size_bytes)}
                      </span>
                    </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}

            {videos.length > 0 && (
              <footer className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    className="rounded-full bg-slate-900/60 px-3 py-2 text-sm font-semibold text-slate-200 shadow-sm ring-1 ring-slate-800/60 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                    className="rounded-full bg-slate-900/60 px-3 py-2 text-sm font-semibold text-slate-200 shadow-sm ring-1 ring-slate-800/60 transition-all duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-lg hover:ring-indigo-500/40 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Próxima
                  </button>
                </div>

                <span className="inline-flex items-center justify-center rounded-full bg-slate-900/60 px-4 py-2 text-sm font-medium text-slate-400 shadow-sm ring-1 ring-slate-800/60">
                  Página {page} de {totalPages}
                </span>
              </footer>
            )}

          </section>
        </main>

      {contextMenu && (
        <div
          className="fixed z-50 min-w-[140px] rounded-lg bg-slate-800 py-1 shadow-lg ring-1 ring-slate-700"
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onClick={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            className="block w-full px-4 py-2 text-left text-sm text-slate-200 hover:bg-slate-700"
            onClick={() => {
              openBadgeEdit(contextMenu.videoId);
              setContextMenu(null);
            }}
          >
            Editar badge
          </button>
        </div>
      )}

      {badgeEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setBadgeEdit(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-slate-100">Badge do card</h3>
            <p className="mt-1 text-xs text-slate-400">Texto exibido no canto superior direito do card.</p>
            <input
              type="text"
              value={badgeEdit.value}
              maxLength={50}
              onChange={(event) => setBadgeEdit({ ...badgeEdit, value: event.target.value })}
              placeholder="Ex: Novo, Destaque..."
              className="mt-3 w-full rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/40"
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={savingBadge}
                onClick={handleSaveBadge}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {savingBadge ? "Salvando..." : "Salvar"}
              </button>
              <button
                type="button"
                disabled={savingBadge}
                onClick={handleRemoveBadge}
                className="rounded-xl border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-800 disabled:opacity-50"
              >
                Remover
              </button>
              <button
                type="button"
                disabled={savingBadge}
                onClick={() => setBadgeEdit(null)}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-400 hover:text-slate-200 disabled:opacity-50"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}
