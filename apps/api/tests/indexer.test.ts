import { writeFile, mkdtemp, mkdir } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import { describe, expect, it } from "vitest";
import { scanMediaLibrary } from "../src/services/indexer";

describe("media indexer", () => {
  it("indexes mp4 variants and hls playlists", async () => {
    const mediaRoot = await mkdtemp(path.join(tmpdir(), "lan-video-indexer-"));
    const hlsDir = path.join(mediaRoot, "curso", "aula-hls");
    await mkdir(hlsDir, { recursive: true });

    await writeFile(path.join(mediaRoot, "intro.mp4"), "");
    await writeFile(path.join(mediaRoot, "aula.m4v"), "");
    await writeFile(path.join(mediaRoot, "extra.mov"), "");
    await writeFile(path.join(hlsDir, "index.m3u8"), "#EXTM3U\n#EXT-X-ENDLIST\n");
    await writeFile(path.join(mediaRoot, "not-video.txt"), "ignore");

    const fakeProbe = async (filePath: string): Promise<number | null> => {
      if (filePath.endsWith(".m3u8")) {
        return 75000;
      }
      return 60000;
    };

    const indexed = await scanMediaLibrary(mediaRoot, fakeProbe);
    expect(indexed).toHaveLength(4);

    const types = indexed.map((item) => item.type).sort();
    expect(types).toEqual(["hls", "mp4", "mp4", "mp4"]);

    const hlsVideo = indexed.find((item) => item.type === "hls");
    expect(hlsVideo?.path).toBe("curso/aula-hls/index.m3u8");
    expect(hlsVideo?.title).toBe("aula hls");
  });
});
