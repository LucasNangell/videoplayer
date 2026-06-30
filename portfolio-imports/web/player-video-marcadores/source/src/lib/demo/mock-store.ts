import type { Marker, VideoItem, VideoListResponse } from "../types";
import seedVideos from "./seed/videos.json";
import seedMarkers from "./seed/markers.json";
import seedGroups from "./seed/groups.json";
import seedFolders from "./seed/folders.json";

const STORAGE_KEY = "player-video-marcadores-demo-state-v1";

interface DemoGroup {
  id: string;
  name: string;
  folder: string;
}

interface DemoState {
  videos: VideoItem[];
  markers: Array<Marker & {
    video_title?: string;
    video_path?: string;
    video_created_at?: string;
    video_is_title_custom?: boolean;
  }>;
  groups: DemoGroup[];
  folders: string[];
  watchers: Record<string, string[]>;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function buildInitialState(): DemoState {
  const videos = clone(seedVideos.items) as VideoItem[];
  const markers = clone(seedMarkers.items);
  const groups = (seedGroups as Array<{ name: string; folder: string }>).map((group, index) => ({
    id: `demo-grp-${index + 1}`,
    name: group.name,
    folder: group.folder
  }));
  const folders = clone(seedFolders) as string[];

  return { videos, markers, groups, folders, watchers: {} };
}

function loadState(): DemoState {
  if (typeof window === "undefined") {
    return buildInitialState();
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = buildInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as DemoState;
  } catch {
    return buildInitialState();
  }
}

function saveState(state: DemoState): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function nowIso(): string {
  return new Date().toISOString();
}

function randomId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

function getVideoById(state: DemoState, id: string): VideoItem | undefined {
  return state.videos.find((video) => video.id === id);
}

function syncMarkerVideoFields(state: DemoState): void {
  state.markers = state.markers.map((marker) => {
    const video = getVideoById(state, marker.video_id);
    if (!video) {
      return marker;
    }
    return {
      ...marker,
      video_title: video.title,
      video_path: video.path,
      video_created_at: video.created_at,
      video_is_title_custom: video.is_title_custom
    };
  });
}

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function mockFetchVideos(params: {
  query?: string;
  page?: number;
  pageSize?: number;
  folder?: string | null;
}): Promise<VideoListResponse> {
  await delay();
  const state = loadState();
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 50;
  const query = (params.query ?? "").trim().toLowerCase();
  const folder = params.folder;

  let items = [...state.videos];

  if (folder) {
    items = items.filter((video) => video.path.startsWith(`${folder}/`));
  }

  if (query) {
    items = items.filter((video) => {
      const haystack = `${video.title} ${video.path} ${video.description ?? ""}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  items.sort((a, b) => a.path.localeCompare(b.path));

  const total = items.length;
  const totalPages = total === 0 ? 1 : Math.ceil(total / pageSize);
  const offset = (page - 1) * pageSize;

  return {
    page,
    pageSize,
    total,
    totalPages,
    items: items.slice(offset, offset + pageSize)
  };
}

export async function mockReindexVideos(): Promise<{ indexed: number; removed: number; message: string }> {
  await delay(300);
  return {
    message: "Reindexacao simulada (modo demonstracao)",
    indexed: loadState().videos.length,
    removed: 0
  };
}

export async function mockFetchVideo(id: string): Promise<VideoItem> {
  await delay();
  const video = getVideoById(loadState(), id);
  if (!video) {
    throw new Error("Video nao encontrado");
  }
  return clone(video);
}

export async function mockUpdateVideo(
  id: string,
  payload: { title?: string; description?: string | null }
): Promise<VideoItem> {
  await delay();
  const state = loadState();
  const video = getVideoById(state, id);
  if (!video) {
    throw new Error("Video nao encontrado");
  }

  if (payload.title !== undefined) {
    video.title = payload.title.trim();
    video.is_title_custom = true;
  }
  if (payload.description !== undefined) {
    video.description = payload.description?.trim() || null;
  }
  video.updated_at = nowIso();

  syncMarkerVideoFields(state);
  saveState(state);
  return clone(video);
}

export async function mockFetchMarkers(videoId: string): Promise<Marker[]> {
  await delay();
  const state = loadState();
  if (!getVideoById(state, videoId)) {
    throw new Error("Video nao encontrado");
  }
  return state.markers
    .filter((marker) => marker.video_id === videoId)
    .map((marker) => clone(marker));
}

export async function mockCreateMarker(
  videoId: string,
  payload: { title: string; time_ms: number; group_name?: string | null; keywords?: string | null }
): Promise<Marker> {
  await delay();
  const state = loadState();
  const video = getVideoById(state, videoId);
  if (!video) {
    throw new Error("Video nao encontrado");
  }

  const duplicate = state.markers.find(
    (marker) =>
      marker.video_id === videoId &&
      marker.time_ms === payload.time_ms &&
      marker.title.trim() === payload.title.trim()
  );
  if (duplicate) {
    throw new Error("Marcador duplicado para o mesmo video");
  }

  const marker: Marker = {
    id: randomId("demo-mrk"),
    video_id: videoId,
    time_ms: payload.time_ms,
    title: payload.title.trim(),
    group_name: payload.group_name ?? null,
    keywords: payload.keywords ?? null,
    created_at: nowIso(),
    updated_at: nowIso()
  };

  state.markers.push({
    ...marker,
    video_title: video.title,
    video_path: video.path,
    video_created_at: video.created_at,
    video_is_title_custom: video.is_title_custom
  });
  saveState(state);
  return clone(marker);
}

export async function mockUpdateMarker(
  markerId: string,
  payload: { title?: string; time_ms?: number; group_name?: string | null; keywords?: string | null }
): Promise<Marker> {
  await delay();
  const state = loadState();
  const index = state.markers.findIndex((marker) => marker.id === markerId);
  if (index < 0) {
    throw new Error("Marcador nao encontrado");
  }

  const existing = state.markers[index];
  const next = {
    ...existing,
    title: payload.title?.trim() ?? existing.title,
    time_ms: payload.time_ms ?? existing.time_ms,
    group_name: payload.group_name === undefined ? existing.group_name : payload.group_name,
    keywords: payload.keywords === undefined ? existing.keywords : payload.keywords,
    updated_at: nowIso()
  };

  state.markers[index] = next;
  saveState(state);
  return clone(next);
}

export async function mockDeleteMarker(markerId: string): Promise<void> {
  await delay();
  const state = loadState();
  const before = state.markers.length;
  state.markers = state.markers.filter((marker) => marker.id !== markerId);
  if (state.markers.length === before) {
    throw new Error("Marcador nao encontrado");
  }
  saveState(state);
}

export async function mockFetchAllMarkers(folder?: string | null) {
  await delay();
  const state = loadState();
  let items = [...state.markers];

  if (folder) {
    items = items.filter((marker) => marker.video_path?.startsWith(`${folder}/`));
  }

  return items.map((marker) => clone(marker));
}

export async function mockFetchGroups(folder?: string | null): Promise<{ name: string }[]> {
  await delay();
  const state = loadState();
  const groups = folder
    ? state.groups.filter((group) => group.folder === folder)
    : state.groups;
  return groups.map((group) => ({ name: group.name }));
}

export async function mockCreateGroup(name: string, folder?: string | null): Promise<{ name: string }> {
  await delay();
  const state = loadState();
  const folderName = folder ?? "Treinamentos";
  const exists = state.groups.some(
    (group) => group.name.toLowerCase() === name.trim().toLowerCase() && group.folder === folderName
  );
  if (exists) {
    throw new Error("Grupo ja existe nesta pasta");
  }

  state.groups.push({
    id: randomId("demo-grp"),
    name: name.trim(),
    folder: folderName
  });
  saveState(state);
  return { name: name.trim() };
}

export async function mockDeleteGroup(
  name: string,
  deleteMarkers: boolean,
  folder?: string | null
): Promise<void> {
  await delay();
  const state = loadState();
  const folderName = folder ?? undefined;
  const groupIndex = state.groups.findIndex(
    (group) => group.name === name && (!folderName || group.folder === folderName)
  );
  if (groupIndex < 0) {
    throw new Error("Grupo nao encontrado");
  }

  const folderPrefix = folderName ? `${folderName}/` : null;
  if (deleteMarkers) {
    state.markers = state.markers.filter((marker) => {
      if (marker.group_name !== name) return true;
      if (folderPrefix && !marker.video_path?.startsWith(folderPrefix)) return true;
      return false;
    });
  } else {
    state.markers = state.markers.map((marker) => {
      if (marker.group_name !== name) return marker;
      if (folderPrefix && !marker.video_path?.startsWith(folderPrefix)) return marker;
      return { ...marker, group_name: null };
    });
  }

  state.groups.splice(groupIndex, 1);
  saveState(state);
}

export async function mockFetchFolders(): Promise<string[]> {
  await delay();
  return [...loadState().folders].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export async function mockUploadThumbnail(videoId: string, _file: File): Promise<VideoItem> {
  await delay(400);
  const state = loadState();
  const video = getVideoById(state, videoId);
  if (!video) {
    throw new Error("Video nao encontrado");
  }
  video.thumbnail_url = video.thumbnail_url ?? "/demo-thumbnails/placeholder.jpg";
  video.updated_at = nowIso();
  saveState(state);
  return clone(video);
}

export async function mockRegisterWatcher(videoId: string): Promise<void> {
  await delay(50);
  const state = loadState();
  if (!getVideoById(state, videoId)) {
    throw new Error("Video nao encontrado");
  }
  const demoIp = "visitante.demo";
  const current = state.watchers[videoId] ?? [];
  if (!current.includes(demoIp)) {
    state.watchers[videoId] = [...current, demoIp];
  }
  saveState(state);
}

export async function mockFetchActiveWatchers(): Promise<Record<string, string[]>> {
  await delay(50);
  const state = loadState();
  const result: Record<string, string[]> = {};
  for (const [videoId, ips] of Object.entries(state.watchers)) {
    result[videoId] = ips.map((ip) => (ip === "visitante.demo" ? "192.168.0.demo" : ip));
  }
  return result;
}

export function resetDemoState(): void {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.removeItem(STORAGE_KEY);
}
