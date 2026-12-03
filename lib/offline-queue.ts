// Saves made without internet wait here (IndexedDB on the phone) until they can be synced.
export type QueuedSave = { id?: number; url: string; note: string; tags: string[]; remind_at: string; queued_at: string };
const DB = "mindspace", STORE = "queue";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true }); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise<T>((res, rej) => {
    const t = db.transaction(STORE, mode);
    const rq = fn(t.objectStore(STORE));
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error);
    t.oncomplete = () => db.close();
  });
}
export const enqueue = (q: Omit<QueuedSave, "id">) => tx("readwrite", (s) => s.add(q));
export const allQueued = () => tx<QueuedSave[]>("readonly", (s) => s.getAll());
export const removeQueued = (id: number) => tx("readwrite", (s) => s.delete(id));
