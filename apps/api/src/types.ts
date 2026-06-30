export type VideoType = "mp4" | "hls";

export interface VideoRecord {
  id: string;
  path: string;
  type: VideoType;
  title: string;
  description: string | null;
  transcription_path: string | null;
  duration_ms: number | null;
  size_bytes: number | null;
  created_at: string;
  updated_at: string;
}

export interface MarkerRecord {
  id: string;
  video_id: string;
  time_ms: number;
  title: string;
  created_at: string;
  updated_at: string;
}
