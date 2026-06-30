import fs from 'fs';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'crypto';
import path from 'path';

const markers = JSON.parse(fs.readFileSync('recovered_markers.json', 'utf8'));
const db = new DatabaseSync('apps/api/data/app.db');

const oldIdToNewId = new Map();
const videos = db.prepare('SELECT id, path, type FROM videos').all();

const markerVidSet = new Set(markers.map(m => m.video_id));

// 1. Build the mapping
for (const v of videos) {
    const base = v.path.split('/').pop().toLowerCase();

    const hashA = crypto.createHash('sha1').update(`${v.type}:${base}`).digest('hex');
    const hashB = crypto.createHash('sha1').update(`${v.type}:apogee/${base}`).digest('hex');
    const hashC = crypto.createHash('sha1').update(`${v.type}:${v.path.toLowerCase()}`).digest('hex');

    if (markerVidSet.has(hashA)) oldIdToNewId.set(hashA, v.id);
    else if (markerVidSet.has(hashB)) oldIdToNewId.set(hashB, v.id);
    else if (markerVidSet.has(hashC)) oldIdToNewId.set(hashC, v.id);
}

console.log(`Mapped ${oldIdToNewId.size} old video IDs to new content-hash IDs.`);

// 2. Safely insert markers
let insertedCount = 0;
let skippedCount = 0;

db.exec('PRAGMA foreign_keys = OFF;');
db.exec('BEGIN');

const insertStmt = db.prepare(`
  INSERT INTO markers (id, video_id, time_ms, title, group_name, keywords)
  VALUES (?, ?, ?, ?, ?, ?)
`);

for (const m of markers) {
    let vid = m.video_id;

    // Upgrade ID if mapped
    if (oldIdToNewId.has(vid)) {
        vid = oldIdToNewId.get(vid);
    }

    // Check if target video actually exists in DB
    const vCheck = db.prepare("SELECT 1 FROM videos WHERE id = ?").get(vid);
    if (!vCheck) {
        skippedCount++;
        continue;
    }

    try {
        insertStmt.run(m.id, vid, m.time_ms || 0, m.title, m.group_name || null, m.keywords || null);
        insertedCount++;
    } catch (e) {
        if (e.code === 'ERR_SQLITE_ERROR' && e.message.includes('UNIQUE constraint failed')) {
            // Marker already exists (maybe from the 4 successfully migrated videos)
            skippedCount++;
        } else {
            console.error(e);
        }
    }
}

db.exec('COMMIT');
db.exec('PRAGMA foreign_keys = ON;');

console.log(`Successfully recovered ${insertedCount} markers! (Skipped ${skippedCount} duplicates/orphans)`);
