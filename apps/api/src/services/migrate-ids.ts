import { createHash } from "node:crypto";
import { stat, open } from "node:fs/promises";
import path from "node:path";
import type { SqliteDatabase } from "../db";
import type { FastifyBaseLogger } from "fastify";

async function generateHashId(absolutePath: string): Promise<string> {
    try {
        const fileStat = await stat(absolutePath);
        const size = fileStat.size;

        const fd = await open(absolutePath, "r");
        const buffer = Buffer.alloc(8192);
        const { bytesRead } = await fd.read(buffer, 0, 8192, 0);
        await fd.close();

        const actualBuffer = bytesRead < 8192 ? buffer.subarray(0, bytesRead) : buffer;

        return createHash("sha1")
            .update(actualBuffer)
            .update(size.toString())
            .digest("hex");
    } catch (error) {
        return ""; // File might not exist anymore
    }
}

export async function migrateVideoIds(db: SqliteDatabase, mediaRoot: string, logger: FastifyBaseLogger): Promise<void> {
    logger.info("Verificando se existem videos no formato antigo para migracao...");

    const [videoRows] = await db.execute("SELECT id, path, type FROM videos");
    const videos = videoRows as { id: string; path: string; type: string }[];
    if (videos.length === 0) return;

    let migratedCount = 0;
    const connection = await db.getConnection();

    await connection.execute("SET foreign_key_checks = 0;");
    await connection.beginTransaction();
    try {
        for (const v of videos) {
            const absolutePath = path.join(mediaRoot, v.path);
            const newHash = await generateHashId(absolutePath);

            // If we successfully generated a new hash from the file content and it differs from the database ID
            if (newHash && newHash !== v.id) {
                const [existsRows] = await connection.execute("SELECT id FROM videos WHERE id = ?", [newHash]);
                const exists = (existsRows as any[])[0];

                if (exists) {
                    // If it already exists, map markers to the new hash and delete the old record
                    await connection.execute("UPDATE markers SET video_id = ? WHERE video_id = ?", [newHash, v.id]);
                    await connection.execute("DELETE FROM videos WHERE id = ?", [v.id]);
                } else {
                    // Update the video PK and cascade markers to the new content hash
                    await connection.execute("UPDATE videos SET id = ? WHERE id = ?", [newHash, v.id]);
                    await connection.execute("UPDATE markers SET video_id = ? WHERE video_id = ?", [newHash, v.id]);
                }
                migratedCount++;
            }
        }

        await connection.commit();
        if (migratedCount > 0) {
            logger.info(`Migracao de IDs baseados em Path para Content-Hash concluida com sucesso. Total: ${migratedCount}`);
        }
    } catch (err) {
        await connection.rollback();
        logger.error({ err }, "Erro durante a migracao de Hash IDs");
    } finally {
        await connection.execute("SET foreign_key_checks = 1;");
        connection.release();
    }
}
