-- Add is_title_custom column to videos table
ALTER TABLE videos ADD COLUMN is_title_custom INTEGER NOT NULL DEFAULT 0;
