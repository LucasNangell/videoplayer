"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SVGProps } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createMarker, fetchVideos, reindexVideos, fetchAllMarkers, resolveMediaUrl, updateMarker, fetchGroups, createGroup, deleteGroup, fetchFolders, fetchActiveWatchers, type MarkerWithVideo } from "@/lib/api";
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
  const [selectedFolder, setSelectedFolder] = useState<string | null>("Treinamentos");
  const [folders, setFolders] = useState<string[]>([]);

  // Watchers State
  const [activeWatchers, setActiveWatchers] = useState<Record<string, string[]>>({});

  // Mobile Sidebar State
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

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
    <div className="flex h-screen w-full flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50 transition-colors duration-300">
      <ToastHost toasts={toasts} onDismiss={dismissToast} />

      {/* Main Content & Sidebar Layout */}
      <div className="flex flex-1 overflow-hidden">

      {/* Sidebars Container */}
      <div className={`
        ${isSidebarOpen ? "fixed inset-0 z-50 flex bg-black/50 lg:hidden" : "hidden"} 
        xl:static xl:z-auto xl:flex xl:bg-transparent border-r border-slate-200 dark:border-slate-800
      `} onClick={() => setIsSidebarOpen(false)}>
        <div 
          className="flex h-full bg-white dark:bg-slate-950 overflow-x-auto shadow-2xl xl:shadow-none"
          onClick={(e) => e.stopPropagation()}
        >
          <FoldersSidebar
            folders={folders}
            selectedFolder={selectedFolder}
            onSelectFolder={setSelectedFolder}
            className="w-56 shrink-0 border-r border-slate-200 dark:border-slate-800"
          />
          <GroupsSidebar
            groups={groups}
            selectedGroup={selectedGroup}
            onSelectGroup={setSelectedGroup}
            onMarkerDrop={handleMarkerDrop}
            onAddGroup={handleAddGroup}
            onDeleteGroup={handleDeleteGroup}
            groupCounts={groupCounts}
            className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800"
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
      <main className="flex-1 overflow-y-auto">
        <Header
          title={selectedFolder || "Treinamentos"}
          subtitle={headerSubtitle}
          queryInput={queryInput}
          setQueryInput={setQueryInput}
          onSearch={handleSearch}
          onToggleSidebar={() => setIsSidebarOpen(true)}
        />

          <section className="mx-auto max-w-6xl px-5 pb-6 pt-8 sm:px-8">


            {loading ? (
              <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
                {SKELETON_PLACEHOLDERS.map((index) => (
                  <div
                    key={index}
                    className="animate-cascade overflow-hidden rounded-2xl bg-white/70 p-4 shadow-sm ring-1 ring-slate-100/80 backdrop-blur dark:bg-slate-900/70 dark:ring-slate-800/80"
                    style={{ animationDelay: `${index * 60}ms` }}
                  >
                    <div className="mb-3 h-40 overflow-hidden rounded-xl shimmer dark:opacity-20" />
                    <div className="h-4 w-3/4 rounded-full bg-slate-200/80 dark:bg-slate-800" />
                    <div className="mt-2 h-3 w-1/2 rounded-full bg-slate-200/70 dark:bg-slate-800" />
                    <div className="mt-4 flex items-center gap-2">
                      <div className="h-3 w-16 rounded-full bg-slate-200/70 dark:bg-slate-800" />
                      <div className="h-3 w-14 rounded-full bg-slate-200/70 dark:bg-slate-800" />
                    </div>
                  </div>
                ))}
              </div>
            ) : videos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200/70 bg-white/70 px-6 py-12 text-center text-sm text-slate-600 shadow-sm backdrop-blur">
                Nenhum vídeo encontrado nesta pasta. Tente outra pasta ou refine a busca.
              </div>
            ) : (
              <div className="grid gap-7 sm:grid-cols-2 xl:grid-cols-3">
                {videos.map((video, index) => (
                  <Link
                    key={video.id}
                    href={`/video?id=${video.id}`}
                    className="group relative overflow-hidden rounded-2xl bg-white/80 shadow-sm ring-1 ring-slate-100/80 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl hover:ring-indigo-200 dark:bg-slate-900/80 dark:ring-slate-800/80 dark:hover:ring-indigo-500/50"
                    style={{ animation: "cascadeFade 0.55s ease both", animationDelay: `${index * 60}ms` }}
                  >
                    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black cursor-pointer">
                      {video.thumbnail_url ? (
                        <img
                          src={resolveMediaUrl(video.thumbnail_url)}
                          alt={video.title}
                          className="absolute inset-0 h-full w-full object-contain transition duration-500"
                          loading="lazy"
                        />
                      ) : (
                        <>
                          <div className="absolute inset-0 bg-gradient-to-br from-slate-100 via-slate-200 to-slate-50" />
                          <div className="absolute inset-0 flex items-center justify-center text-slate-500">
                            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/80 shadow-sm ring-1 ring-slate-200/80">
                              <PlayIcon className="h-5 w-5" aria-hidden />
                            </div>
                          </div>
                        </>
                      )}
                      <div className="absolute left-4 top-4 inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-[11px] font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200/80 backdrop-blur">
                        {video.type === "hls" ? "HLS" : "MP4"}
                      </div>

                      {activeWatchers[video.id] && activeWatchers[video.id].length > 0 && (
                        <div className="absolute right-4 top-4 z-10 flex flex-col items-end gap-1.5 pointer-events-none">
                          <div className="inline-flex items-center justify-center gap-1.5 rounded-full bg-indigo-500/95 px-2.5 py-1 text-[11px] font-bold text-white shadow-md ring-1 ring-white/20 backdrop-blur-md transition-all">
                            <span className="relative flex h-2 w-2">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-200 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                            </span>
                            Assistindo: {activeWatchers[video.id].length}
                          </div>

                          <div className="flex flex-col items-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                            {activeWatchers[video.id].map(ip => (
                              <span key={ip} className="rounded-md bg-slate-900/80 px-2 py-0.5 text-[9px] font-mono font-medium text-slate-100 shadow-sm backdrop-blur">
                                {ip}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="relative space-y-3 p-4">
                      <div className="space-y-1">
                        <h2 className="line-clamp-2 text-lg font-semibold tracking-tight text-slate-900 transition-colors duration-200 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-400">
                          {video.title}
                        </h2>
                        <p className="line-clamp-1 text-[11px] uppercase tracking-wide text-slate-500 transition duration-200 group-hover:text-slate-600">
                          {video.path}
                        </p>
                        <p className="line-clamp-2 text-sm text-slate-600 transition duration-200 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-300">
                          {video.description && video.description.trim().length > 0
                            ? video.description
                            : "Sem descrição cadastrada."}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-slate-600">
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-1 font-semibold text-slate-700 ring-1 ring-slate-200/90">
                          {video.duration_ms ? formatTimeMs(video.duration_ms) : "Duração --"}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2 py-1 font-semibold text-slate-700 ring-1 ring-slate-200/90">
                          {formatFileSize(video.size_bytes)}
                        </span>
                      </div>
                    </div>
                  </Link>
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
                    className="rounded-full bg-white/70 px-3 py-2 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-[1px] hover:ring-indigo-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((current) => current + 1)}
                    className="rounded-full bg-white/70 px-3 py-2 text-sm font-semibold text-slate-800 shadow-sm ring-1 ring-slate-200/80 transition hover:-translate-y-[1px] hover:ring-indigo-200 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Próxima
                  </button>
                </div>

                <span className="inline-flex items-center justify-center rounded-full bg-white/70 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm ring-1 ring-slate-200/80">
                  Página {page} de {totalPages}
                </span>
              </footer>
            )}

          </section>
        </main>



      </div>
    </div>
  );
}
