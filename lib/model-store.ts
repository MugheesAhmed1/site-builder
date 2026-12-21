// Files made in this browser (a living photo from the owner's picture and its depth map) are kept
// in IndexedDB, not in the saved site: they are megabytes, far over what localStorage holds. The
// site keeps only the file's id; the
// preview gets the bytes by message, and the download packs them as a file.

const DB = "site-builder-models";
const STORE = "glb";

export interface StoredModel {
  id: string;
  bytes: ArrayBuffer;
  name: string;
  credit: string;
  made: number;
}

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => ok(req.result);
    req.onerror = () => no(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((ok, no) => {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => ok(req.result);
      req.onerror = () => no(req.error);
    });
  } finally {
    db.close();
  }
}

export async function putModel(m: StoredModel): Promise<void> {
  await run("readwrite", (s) => s.put(m));
  // Keep the six newest, so made models do not pile up in the browser.
  try {
    const all = await run<StoredModel[]>("readonly", (s) => s.getAll());
    for (const old of all.sort((a, b) => b.made - a.made).slice(6)) await run("readwrite", (s) => s.delete(old.id));
  } catch {
    /* tidying is best effort */
  }
}

export async function getModel(id: string): Promise<StoredModel | undefined> {
  try {
    return await run<StoredModel | undefined>("readonly", (s) => s.get(id));
  } catch {
    return undefined;
  }
}
