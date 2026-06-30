import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync('apps/api/data/app.db');
const result = db.exec("UPDATE markers SET group_name = NULL WHERE group_name LIKE '2026-%' OR group_name LIKE '2025-%';");
console.log('Cleaned up group_name offsets.');
