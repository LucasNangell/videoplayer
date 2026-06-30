CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  path TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('mp4', 'hls')),
  title TEXT NOT NULL,
  duration_ms INTEGER,
  size_bytes INTEGER,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS markers (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL REFERENCES videos(id) ON DELETE CASCADE,
  time_ms INTEGER NOT NULL CHECK (time_ms >= 0),
  title TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CONSTRAINT markers_unique_exact UNIQUE (video_id, time_ms, title)
);

CREATE INDEX IF NOT EXISTS idx_markers_video_time ON markers(video_id, time_ms);
CREATE INDEX IF NOT EXISTS idx_videos_created_at ON videos(created_at);
