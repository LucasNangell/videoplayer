export interface VideoItem {
  id: string;
  path: string;
  type: "mp4" | "hls";
  title: string;
  description: string | null;
  transcription_path?: string | null;
  duration_ms: number | null;
  size_bytes: number | null;
  thumbnail_path?: string | null;
  thumbnail_url?: string | null;
  card_badge?: string | null;
  playback_url: string;
  is_title_custom: boolean;
  created_at: string;
  updated_at: string;
}

export interface Marker {
  id: string;
  video_id: string;
  title: string;
  group_name?: string | null;
  keywords?: string | null;
  time_ms: number;
  created_at: string;
  updated_at: string;
}

export interface VideoListResponse {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: VideoItem[];
}

export interface MarkersResponse {
  items: Marker[];
}
