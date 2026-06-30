import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';
import path from 'path';

const markers = JSON.parse(fs.readFileSync('recovered_markers.json', 'utf8'));
const db = new DatabaseSync('apps/api/data/app.db');

// Enable foreign keys explicitly in this connection, but we can temporarily disable to insert safely and check
db.exec('PRAGMA foreign_keys = OFF;');

// First, let's index the videos using the new root to ensure videos exist
const { scanMediaLibrary } = await import('./apps/api/dist/services/indexer.js');

const root = "G:\\Administração\\Videos";
let scanned = [];
try {
    scanned = await scanMediaLibrary(root);
} catch (e) {
    console.error("Scanner failed", e);
}

// Insert / Upsert the videos to ensure they are present!
// This acts as a manual trigger of what PM2 / app.ts does.
console.log(`Scanned ${scanned.length} videos from ${root}`);
try {
    db.exec('BEGIN');
    const upsert = db.prepare(`
        INSERT INTO videos (id, path, type, title, description, transcription_path, duration_ms, size_bytes, is_title_custom)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET path=excluded.path
  `);
    for (const v of scanned) {
        upsert.run(v.id, v.path, v.type, v.title, null, null, v.duration_ms, v.size_bytes, 0);
    }
    db.exec('COMMIT');
} catch (e) {
    db.exec('ROLLBACK');
    console.error(e);
}

// Ensure the group_name and keywords columns are created
try { db.exec("ALTER TABLE markers ADD COLUMN group_name TEXT;"); } catch (e) { }
try { db.exec("ALTER TABLE markers ADD COLUMN keywords TEXT;"); } catch (e) { }

// Now we need to map the recovered marker's video_id.
// It could be the new ID, or the old ID!
// Let's create a mapping of OLD ID => NEW ID
const oldIdToNewId = new Map();
for (const v of scanned) {
    // The old path was just the basename, basically "filename.mp4"
    // Wait, the old path was exactly the relative path from G:\Laboratorio...
    // Which happens to be just "2025 Mes06..."
    // Since v.path is "Apogee/2025 Mes06..."
    if (v.path.includes("/")) {
        const oldPath = v.path.split("/").pop(); // remove folder prefix (e.g. Apogee or Teste)
        const oldId = crypto.createHash("sha1").update(`${v.type}:${oldPath.toLowerCase()}`).digest("hex");
        oldIdToNewId.set(oldId, v.id);
    }
}

console.log("Old ID Mapping size: " + oldIdToNewId.size);

let i = 0;
for (const m of markers) {
    let vid = m.video_id;
    // If the marker has an OLD video_id, upgrade it to the new one!
    if (oldIdToNewId.has(vid)) {
        vid = oldIdToNewId.get(vid);
    }

    // Check if the video EXISTS before inserting
    const vCheck = db.prepare("SELECT 1 FROM videos WHERE id = ?").get(vid);
    if (!vCheck) {
        console.log(`Skipping marker ${m.id} - video does not exist (ID: ${vid})`);
        continue;
    }

    try {
        db.prepare(`
         INSERT INTO markers (id, video_id, time_ms, title, group_name, keywords)
         VALUES (?, ?, ?, ?, ?, ?)
       `).run(m.id, vid, m.time_ms || 0, m.title, m.group_name || null, m.keywords || null);
        i++;
    } catch (e) {
        // Ignore unique constraints
    }
}
console.log(`Inserted ${i} markers successfully!`);

// Turn on foreign keys
db.exec('PRAGMA foreign_keys = ON;');
