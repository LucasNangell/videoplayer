import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { createHash } from "node:crypto";

const dbPath = path.resolve(__dirname, "../data/app.db");

console.log(`[Migration] Opening database at: ${dbPath}`);
const db = new DatabaseSync(dbPath);

console.log("[Migration] Initiating data migration to Apogee folder...");

try {
    db.exec("BEGIN");

    const videos = db.prepare("SELECT id, path, type FROM videos").all() as { id: string; path: string; type: string }[];

    let migratedVideosCount = 0;
    let migratedMarkersCount = 0;

    for (const video of videos) {
        // Check if it's already in Apogee (just in case this is run multiple times)
        if (video.path.startsWith("Apogee/")) {
            continue;
        }

        const newPath = `Apogee/${video.path}`;
        const newId = createHash("sha1").update(`${video.type}:${newPath.toLowerCase()}`).digest("hex");

        console.log(`[Migration] Moving video: ${video.path} -> ${newPath}`);

        // Create the new video record with the new ID and path, preserving all other data
        db.prepare(`
        INSERT INTO videos (id, path, type, title, description, transcription_path, duration_ms, size_bytes, thumbnail_path, is_title_custom, created_at, updated_at)
        SELECT ?, ?, type, title, description, transcription_path, duration_ms, size_bytes, thumbnail_path, is_title_custom, created_at, updated_at
        FROM videos WHERE id = ?
    `).run(newId, newPath, video.id);

        // Update all markers associated with this video to use the new video ID
        const updateMarkersResult = db.prepare(`
        UPDATE markers SET video_id = ? WHERE video_id = ?
    `).run(newId, video.id);

        migratedMarkersCount += Number(updateMarkersResult.changes);

        // Delete the old video record
        db.prepare("DELETE FROM videos WHERE id = ?").run(video.id);

        migratedVideosCount++;
    }

    // Set any null folder for marker_groups to 'Apogee'
    // (We check if the column exists first by attempting to update it, ignoring errors if it hasn't been added yet)
    try {
        db.prepare("UPDATE marker_groups SET folder = 'Apogee' WHERE folder IS NULL").run();
        console.log("[Migration] Ensured all marker groups have 'Apogee' as folder");
    } catch (err) {
        console.log("[Migration] Note: marker_groups.folder column update skipped (might need migration 008 to run first)");
    }

    db.exec("COMMIT");
    console.log(`[Migration] Success! Migrated ${migratedVideosCount} videos and ${migratedMarkersCount} markers to 'Apogee' folder.`);

} catch (error) {
    db.exec("ROLLBACK");
    console.error("[Migration] Error during migration. State rolled back.");
    console.error(error);
    process.exit(1);
}

process.exit(0);
