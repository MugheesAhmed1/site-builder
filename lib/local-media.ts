// The person's own files for their site (videos and 3D scenes), kept in this browser's IndexedDB:
// too big for the saved spec, which only holds "local:<id>". The preview gets them by message
// (engine-files), the download writes them into the zip. Photos stay small enough to live in the
// spec itself as JPEG data URLs.

const DB = "site-builder-media";
const STORE = "files";

let opened: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  return (opened ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

async function run<T>(mode: IDBTransactionMode, job: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = job(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Keeps a file (a video Blob, or a 3D scene's HTML) and returns its "local:<id>" address. */
export async function keepFile(value: Blob | string): Promise<string> {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  await run("readwrite", (s) => s.put(value, id));
  return "local:" + id;
}

/** The file behind a "local:<id>" address, or undefined when this browser no longer has it. */
export async function readFile(src: string): Promise<Blob | string | undefined> {
  if (!src.startsWith("local:")) return undefined;
  try {
    return (await run("readonly", (s) => s.get(src.slice(6)))) as Blob | string | undefined;
  } catch {
    return undefined;
  }
}

/** Forgets the files the site no longer uses. */
export async function keepOnly(srcs: string[]): Promise<void> {
  try {
    const ids = new Set(srcs.filter((x) => x.startsWith("local:")).map((x) => x.slice(6)));
    const all = (await run("readonly", (s) => s.getAllKeys())) as IDBValidKey[];
    await Promise.all(all.filter((k) => !ids.has(String(k))).map((k) => run("readwrite", (s) => s.delete(k))));
  } catch {
    /* nothing kept, nothing to forget */
  }
}

export const isLocal = (src: string) => src.startsWith("local:");
