import { describe, it, expect, beforeEach, afterEach } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../src/app";
import type { SqliteDatabase } from "../src/db";
import { createTempMediaRoot, createTestDb, makeTestConfig } from "./helpers";

describe("markers CRUD API", () => {
  let db: SqliteDatabase | undefined;
  let app: FastifyInstance | undefined;

  beforeEach(async () => {
    db = await createTestDb();
    const mediaRoot = await createTempMediaRoot();
    const config = makeTestConfig(mediaRoot);

    app = buildApp({ db, config, loggerLevel: "error" });
    await app.ready();

    db.prepare(`
      INSERT INTO videos (id, path, type, title, duration_ms, size_bytes)
      VALUES ('video-1', 'aula.mp4', 'mp4', 'Aula', 120000, 1000)
    `).run();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
      app = undefined;
    }

    if (db) {
      db.close();
      db = undefined;
    }
  });

  it("creates, reads, updates and deletes marker", async () => {
    const createResponse = await app!.inject({
      method: "POST",
      url: "/api/videos/video-1/markers",
      payload: {
        title: "Primeiro topico",
        time_ms: 30000
      }
    });

    expect(createResponse.statusCode).toBe(201);
    const created = createResponse.json<{ id: string; title: string; time_ms: number }>();
    expect(created.title).toBe("Primeiro topico");
    expect(created.time_ms).toBe(30000);

    const listResponse = await app!.inject({
      method: "GET",
      url: "/api/videos/video-1/markers"
    });
    expect(listResponse.statusCode).toBe(200);

    const listPayload = listResponse.json<{ items: Array<{ id: string }> }>();
    expect(listPayload.items).toHaveLength(1);

    const patchResponse = await app!.inject({
      method: "PATCH",
      url: `/api/markers/${created.id}`,
      payload: {
        title: "Topico atualizado",
        time_ms: 40000
      }
    });

    expect(patchResponse.statusCode).toBe(200);
    const patched = patchResponse.json<{ title: string; time_ms: number }>();
    expect(patched.title).toBe("Topico atualizado");
    expect(patched.time_ms).toBe(40000);

    const deleteResponse = await app!.inject({
      method: "DELETE",
      url: `/api/markers/${created.id}`
    });

    expect(deleteResponse.statusCode).toBe(204);

    const listAfterDelete = await app!.inject({
      method: "GET",
      url: "/api/videos/video-1/markers"
    });

    expect(listAfterDelete.statusCode).toBe(200);
    const payloadAfterDelete = listAfterDelete.json<{ items: unknown[] }>();
    expect(payloadAfterDelete.items).toHaveLength(0);
  });

  it("rejects marker beyond video duration", async () => {
    const response = await app!.inject({
      method: "POST",
      url: "/api/videos/video-1/markers",
      payload: {
        title: "Invalido",
        time_ms: 200000
      }
    });

    expect(response.statusCode).toBe(422);
  });
});
