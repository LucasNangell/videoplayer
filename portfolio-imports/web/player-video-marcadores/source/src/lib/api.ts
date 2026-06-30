import type { Marker, MarkersResponse, VideoItem, VideoListResponse } from "./types";
import {
  mockCreateGroup,
  mockCreateMarker,
  mockDeleteGroup,
  mockDeleteMarker,
  mockFetchActiveWatchers,
  mockFetchAllMarkers,
  mockFetchFolders,
  mockFetchGroups,
  mockFetchMarkers,
  mockFetchVideo,
  mockFetchVideos,
  mockRegisterWatcher,
  mockReindexVideos,
  mockUpdateMarker,
  mockUpdateVideo,
  mockUploadThumbnail
} from "./demo/mock-store";

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

function withBasePath(path: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  if (!path.startsWith("/")) {
    return `${BASE_PATH}/${path}`;
  }
  return `${BASE_PATH}${path}`;
}

async function request<T>(_path: string, _init?: RequestInit): Promise<T> {
  throw new Error("Modo demonstracao: chamadas de API real desabilitadas.");
}

export interface FetchVideosParams {
  query?: string;
  page?: number;
  pageSize?: number;
  folder?: string | null;
}

export async function fetchVideos(params: FetchVideosParams): Promise<VideoListResponse> {
  if (DEMO_MODE) return mockFetchVideos(params);
  return request<VideoListResponse>("/api/videos");
}

export async function reindexVideos(): Promise<{ indexed: number; removed: number; message: string }> {
  if (DEMO_MODE) return mockReindexVideos();
  return request("/api/reindex", { method: "POST" });
}

export async function fetchVideo(id: string): Promise<VideoItem> {
  if (DEMO_MODE) return mockFetchVideo(id);
  return request<VideoItem>(`/api/videos/${id}`);
}

export async function updateVideo(
  id: string,
  payload: { title?: string; description?: string | null }
): Promise<VideoItem> {
  if (DEMO_MODE) return mockUpdateVideo(id, payload);
  return request<VideoItem>(`/api/videos/${id}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export async function fetchMarkers(videoId: string): Promise<Marker[]> {
  if (DEMO_MODE) return mockFetchMarkers(videoId);
  const response = await request<MarkersResponse>(`/api/videos/${videoId}/markers`);
  return response.items;
}

export async function createMarker(
  videoId: string,
  payload: { title: string; time_ms: number; group_name?: string | null; keywords?: string | null }
): Promise<Marker> {
  if (DEMO_MODE) return mockCreateMarker(videoId, payload);
  return request<Marker>(`/api/videos/${videoId}/markers`, { method: "POST", body: JSON.stringify(payload) });
}

export async function updateMarker(
  markerId: string,
  payload: { title?: string; time_ms?: number; group_name?: string | null; keywords?: string | null }
): Promise<Marker> {
  if (DEMO_MODE) return mockUpdateMarker(markerId, payload);
  return request<Marker>(`/api/markers/${markerId}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export async function deleteMarker(markerId: string): Promise<void> {
  if (DEMO_MODE) return mockDeleteMarker(markerId);
  await request<void>(`/api/markers/${markerId}`, { method: "DELETE" });
}

export interface MarkerWithVideo extends Marker {
  video_title: string;
  video_path: string;
  video_created_at: string;
  video_is_title_custom: boolean;
}

export async function fetchAllMarkers(folder?: string | null): Promise<MarkerWithVideo[]> {
  if (DEMO_MODE) return mockFetchAllMarkers(folder) as Promise<MarkerWithVideo[]>;
  const res = await request<{ items: MarkerWithVideo[] }>(`/api/markers`);
  return res.items;
}

export async function fetchGroups(folder?: string | null): Promise<{ name: string }[]> {
  if (DEMO_MODE) return mockFetchGroups(folder);
  return request<{ name: string }[]>(`/api/groups`);
}

export async function createGroup(name: string, folder?: string | null): Promise<{ name: string }> {
  if (DEMO_MODE) return mockCreateGroup(name, folder);
  return request<{ name: string }>("/api/groups", { method: "POST", body: JSON.stringify({ name, folder }) });
}

export function resolveMediaUrl(playbackUrl: string): string {
  if (DEMO_MODE) {
    return withBasePath(playbackUrl);
  }
  return playbackUrl;
}

export async function deleteGroup(name: string, deleteMarkers: boolean, folder?: string | null): Promise<void> {
  if (DEMO_MODE) return mockDeleteGroup(name, deleteMarkers, folder);
  await request<void>(`/api/groups/${encodeURIComponent(name)}`, { method: "DELETE" });
}

export async function fetchFolders(): Promise<string[]> {
  if (DEMO_MODE) return mockFetchFolders();
  return request<string[]>("/api/folders");
}

export async function uploadThumbnail(videoId: string, file: File): Promise<VideoItem> {
  if (DEMO_MODE) return mockUploadThumbnail(videoId, file);
  throw new Error("Upload indisponivel fora do modo demo mock.");
}

export function getApiBaseUrl(): string {
  return DEMO_MODE ? "demo-local" : "";
}

export async function registerWatcher(videoId: string): Promise<void> {
  if (DEMO_MODE) return mockRegisterWatcher(videoId);
  await request(`/api/videos/${videoId}/watch`, { method: "POST" });
}

export async function fetchActiveWatchers(): Promise<Record<string, string[]>> {
  if (DEMO_MODE) return mockFetchActiveWatchers();
  const result = await request<{ data: Record<string, string[]> }>("/api/videos/watchers");
  return result.data;
}

export const isDemoMode = DEMO_MODE;
