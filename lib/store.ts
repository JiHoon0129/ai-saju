import "server-only";

/**
 * 관리자 주문·홈페이지 설정을 저장하는 공용 저장소.
 *
 * - Upstash Redis(Vercel Marketplace)가 연결되면 KV_REST_API_URL / KV_REST_API_TOKEN 로 동작
 * - 연결된 DB가 없고 Vercel Blob(BLOB_READ_WRITE_TOKEN)만 있으면 Blob 저장소를 사용
 * - 둘 다 없으면(로컬 개발 등) 메모리 저장소로 동작하며, 재시작하면 사라집니다.
 *
 * 어느 백엔드든 키는 "settings/site", "orders/DS-20261216-ABC123" 같은 문자열을 사용합니다.
 */

export type StoreBackend = "upstash" | "blob" | "memory";

function env(name: string) {
  const value = process.env[name];
  return typeof value === "string" ? value.trim() : "";
}

function kvConfig() {
  return {
    url: env("KV_REST_API_URL") || env("UPSTASH_REDIS_REST_URL"),
    token: env("KV_REST_API_TOKEN") || env("UPSTASH_REDIS_REST_TOKEN"),
  };
}

export function getStoreBackend(): StoreBackend {
  const kv = kvConfig();
  if (kv.url && kv.token) return "upstash";
  if (env("BLOB_READ_WRITE_TOKEN")) return "blob";
  return "memory";
}

export function isPersistentStore() {
  return getStoreBackend() !== "memory";
}

/* ------------------------------------------------------------------ */
/* 메모리 fallback                                                     */
/* ------------------------------------------------------------------ */

type MemoryStore = Map<string, string>;

function memoryStore(): MemoryStore {
  const globalRef = globalThis as typeof globalThis & {
    __aiSajuStore?: MemoryStore;
  };

  if (!globalRef.__aiSajuStore) {
    globalRef.__aiSajuStore = new Map<string, string>();
  }

  return globalRef.__aiSajuStore;
}

/* ------------------------------------------------------------------ */
/* Upstash Redis REST                                                  */
/* ------------------------------------------------------------------ */

function kvKey(key: string) {
  return `aisaju:${key}`;
}

function kvIndexKey(prefix: string) {
  return `aisaju:index:${prefix}`;
}

async function kvCommand(command: (string | number)[]) {
  const { url, token } = kvConfig();
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`저장소 응답 오류 (${response.status})`);
  }

  const data = (await response.json()) as {
    result?: unknown;
    error?: string;
  };

  if (data.error) {
    throw new Error(`저장소 오류: ${data.error}`);
  }

  return data.result;
}

async function kvPipeline(commands: (string | number)[][]) {
  if (commands.length === 0) return [] as unknown[];

  const { url, token } = kvConfig();
  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`저장소 응답 오류 (${response.status})`);
  }

  const data = (await response.json()) as { result?: unknown; error?: string }[];

  if (!Array.isArray(data)) {
    throw new Error("저장소 응답을 해석할 수 없습니다.");
  }

  return data.map((item) => item?.result ?? null);
}

/* ------------------------------------------------------------------ */
/* Blob 저장소                                                         */
/* ------------------------------------------------------------------ */

function blobPathname(key: string) {
  return `${key}.json`;
}

async function blobModule() {
  return import("@vercel/blob");
}

/* ------------------------------------------------------------------ */
/* 공용 API                                                            */
/* ------------------------------------------------------------------ */

export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const backend = getStoreBackend();

    if (backend === "upstash") {
      const raw = await kvCommand(["GET", kvKey(key)]);
      if (typeof raw !== "string" || !raw) return null;
      return JSON.parse(raw) as T;
    }

    if (backend === "blob") {
      const { get } = await blobModule();
      const found = await get(blobPathname(key), {
        access: "private",
        useCache: false,
      });
      if (!found) return null;
      const text = await new Response(found.stream).text();
      if (!text.trim()) return null;
      return JSON.parse(text) as T;
    }

    const raw = memoryStore().get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (error) {
    console.error("store read error", key, error);
    return null;
  }
}

export async function writeJson(key: string, value: unknown): Promise<boolean> {
  const raw = JSON.stringify(value);

  try {
    const backend = getStoreBackend();

    if (backend === "upstash") {
      const prefix = key.split("/")[0];
      await kvPipeline([
        ["SET", kvKey(key), raw],
        ["SADD", kvIndexKey(prefix), key],
      ]);
      return true;
    }

    if (backend === "blob") {
      const { put } = await blobModule();
      await put(blobPathname(key), raw, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
      return true;
    }

    memoryStore().set(key, raw);
    return true;
  } catch (error) {
    console.error("store write error", key, error);
    return false;
  }
}

export async function deleteJson(key: string): Promise<boolean> {
  try {
    const backend = getStoreBackend();

    if (backend === "upstash") {
      const prefix = key.split("/")[0];
      await kvPipeline([
        ["DEL", kvKey(key)],
        ["SREM", kvIndexKey(prefix), key],
      ]);
      return true;
    }

    if (backend === "blob") {
      const { del } = await blobModule();
      await del(blobPathname(key));
      return true;
    }

    memoryStore().delete(key);
    return true;
  } catch (error) {
    console.error("store delete error", key, error);
    return false;
  }
}

export async function listKeys(prefix: string): Promise<string[]> {
  try {
    const backend = getStoreBackend();

    if (backend === "upstash") {
      const members = await kvCommand(["SMEMBERS", kvIndexKey(prefix)]);
      if (!Array.isArray(members)) return [];
      return members
        .filter((item): item is string => typeof item === "string")
        .filter((key) => key.startsWith(`${prefix}/`));
    }

    if (backend === "blob") {
      const { list } = await blobModule();
      const keys: string[] = [];
      let cursor: string | undefined;

      do {
        const result = await list({
          prefix: `${prefix}/`,
          limit: 1000,
          cursor,
        });

        for (const blob of result.blobs) {
          keys.push(blob.pathname.replace(/\.json$/, ""));
        }

        cursor = result.hasMore ? result.cursor : undefined;
      } while (cursor);

      return keys;
    }

    return [...memoryStore().keys()].filter((key) =>
      key.startsWith(`${prefix}/`)
    );
  } catch (error) {
    console.error("store list error", prefix, error);
    return [];
  }
}

export async function listJson<T>(
  prefix: string
): Promise<Array<{ key: string; value: T }>> {
  const keys = await listKeys(prefix);

  const entries = await Promise.all(
    keys.map(async (key) => ({ key, value: await readJson<T>(key) }))
  );

  const results: Array<{ key: string; value: T }> = [];

  for (const entry of entries) {
    if (entry.value !== null) {
      results.push({ key: entry.key, value: entry.value });
    }
  }

  return results;
}
