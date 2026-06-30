import type { Marker, MarkersResponse, VideoItem, VideoListResponse } from "./types";

function getRuntimeApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }

  if (typeof window !== "undefined") {
    const { pathname, protocol, hostname } = window.location;
    if (pathname.startsWith("/apogee")) {
      return "/apogee";
    }
    return `${protocol}//${hostname}:4000`;
  }

  // Node.js SSR Environment (Next.js server-side)
  // Ensures Next.js can reach the API running on the same machine during SSR
  return "http://localhost:4000";
}

function makeUrl(path: string): string {
  const apiBaseUrl = getRuntimeApiBaseUrl();
  if (/^https?:\/\//i.test(path)) {
    return path;
  }

  if (!path.startsWith("/")) {
    return `${apiBaseUrl}/${path}`;
  }

  return `${apiBaseUrl}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> ?? {})
  };

  if (init?.body && !headers["Content-Type"] && !(init.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(makeUrl(path), {
    ...init,
    headers,
    cache: "no-store"
  });

  if (!response.ok) {
    const errorPayload = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(errorPayload.message ?? "Falha na comunicacao com a API");
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export interface FetchVideosParams {
  query?: string;
  page?: number;
  pageSize?: number;
  folder?: string | null;
}

export async function fetchVideos(params: FetchVideosParams): Promise<VideoListResponse> {
  const query = new URLSearchParams();
  if (params.query) {
    query.set("query", params.query);
  }
  if (params.page) {
    query.set("page", String(params.page));
  }
  if (params.pageSize) {
    query.set("pageSize", String(params.pageSize));
  }
  if (params.folder) {
    query.set("folder", params.folder);
  }

  const suffix = query.toString();
  return request<VideoListResponse>(`/api/videos${suffix ? `?${suffix}` : ""}`);
}

export async function reindexVideos(): Promise<{ indexed: number; removed: number; message: string }> {
  return request<{ indexed: number; removed: number; message: string }>("/api/reindex", {
    method: "POST"
  });
}

export async function fetchVideo(id: string): Promise<VideoItem> {
  return request<VideoItem>(`/api/videos/${id}`);
}

export async function updateVideo(
  id: string,
  payload: { title?: string; description?: string | null; card_badge?: string | null }
): Promise<VideoItem> {
  return request<VideoItem>(`/api/videos/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export async function fetchMarkers(videoId: string): Promise<Marker[]> {
  const response = await request<MarkersResponse>(`/api/videos/${videoId}/markers`);
  return response.items;
}

export async function createMarker(
  videoId: string,
  payload: { title: string; time_ms: number; group_name?: string | null; keywords?: string | null }
): Promise<Marker> {
  return request<Marker>(`/api/videos/${videoId}/markers`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export async function updateMarker(
  markerId: string,
  payload: { title?: string; time_ms?: number; group_name?: string | null; keywords?: string | null }
): Promise<Marker> {
  return request<Marker>(`/api/markers/${markerId}`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}

export async function deleteMarker(markerId: string): Promise<void> {
  await request<void>(`/api/markers/${markerId}`, {
    method: "DELETE"
  });
}

export interface MarkerWithVideo extends Marker {
  video_title: string;
  video_path: string;
  video_created_at: string;
  video_is_title_custom: boolean;
}

export async function fetchAllMarkers(folder?: string | null): Promise<MarkerWithVideo[]> {
  const urlParams = new URLSearchParams();
  if (folder) urlParams.set("folder", folder);

  const res = await request<{ items: MarkerWithVideo[] }>(`/api/markers?${urlParams.toString()}`);
  return res.items;
}

export async function fetchGroups(folder?: string | null): Promise<{ name: string }[]> {
  const urlParams = newSearchParams();
  if (folder) urlParams.set("folder", folder);

  return request<{ name: string }[]>(`/api/groups?${urlParams.toString()}`);
}

export async function createGroup(name: string, folder?: string | null): Promise<{ name: string }> {
  return request<{ name: string }>("/api/groups", {
    method: "POST",
    body: JSON.stringify({ name, folder })
  });
}

function newSearchParams() {
  return new URLSearchParams();
}

export function resolveMediaUrl(playbackUrl: string): string {
  // Use a proxy em produção para evitar bloqueios de firewall na porta 4000
  // O Next.js 'start' lida bem com streams parciais (206)
  if (process.env.NODE_ENV === "production") {
    return makeUrl(playbackUrl);
  }

  // Em desenvolvimento local, se estivermos no navegador, usamos a porta 4000 direta
  // para evitar o overhead/buffer incompleto do Turbopack Dev Server.
  if (typeof window !== "undefined") {
    const { protocol, hostname } = window.location;
    return `${protocol}//${hostname}:4000${playbackUrl}`;
  }

  return `http://localhost:4000${playbackUrl}`;
}

export async function deleteGroup(name: string, deleteMarkers: boolean, folder?: string | null): Promise<void> {
  const urlParams = new URLSearchParams();
  urlParams.set("deleteMarkers", deleteMarkers ? "true" : "false");
  if (folder) urlParams.set("folder", folder);

  await request<void>(`/api/groups/${encodeURIComponent(name)}?${urlParams.toString()}`, {
    method: "DELETE"
  });
}

export async function fetchFolders(): Promise<string[]> {
  return request<string[]>("/api/folders");
}

export async function uploadThumbnail(videoId: string, file: File): Promise<VideoItem> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(makeUrl(`/api/videos/${videoId}/thumbnail`), {
    method: "POST",
    body: formData
  });

  if (!response.ok) {
    const errorPayload = (await response.json().catch(() => ({}))) as { message?: string };
    throw new Error(errorPayload.message ?? "Falha ao enviar thumbnail");
  }

  return response.json();
}

export function getApiBaseUrl(): string {
  return getRuntimeApiBaseUrl();
}

export async function registerWatcher(videoId: string): Promise<void> {
  await request<{ success: boolean; ip: string }>(`/api/videos/${videoId}/watch`, {
    method: "POST"
  });
}

export async function fetchActiveWatchers(): Promise<Record<string, string[]>> {
  const result = await request<{ data: Record<string, string[]> }>("/api/videos/watchers");
  return result.data;
}
