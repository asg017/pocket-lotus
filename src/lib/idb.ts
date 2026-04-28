/**
 * Tiny promise-flavoured IndexedDB wrapper. Two stores:
 *   workbooks  (keyPath: "id")  → StoredWorkbook
 *   meta       (key-value)      → primitives like lastOpenedWorkbookId
 */

const DB_NAME = "pocket-lotus";
const DB_VERSION = 1;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("workbooks")) {
        db.createObjectStore("workbooks", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

/** Close any open connection. Used by the test setup before
 *  ``indexedDB.deleteDatabase`` so the delete doesn't hang on an
 *  open connection. */
export async function closeDb(): Promise<void> {
  if (!dbPromise) return;
  try {
    const db = await dbPromise;
    db.close();
  } catch {
    // already closed / never opened
  }
  dbPromise = null;
}

function tx<T>(
  store: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T> | IDBRequest<T[]>,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const t = db.transaction(store, mode);
        const req = fn(t.objectStore(store));
        req.onsuccess = () => resolve(req.result as T);
        req.onerror = () => reject(req.error);
      }),
  );
}

export const idb = {
  // workbooks store (object with keyPath "id")
  putWorkbook<T extends { id: string }>(value: T): Promise<IDBValidKey> {
    return tx("workbooks", "readwrite", (s) => s.put(value));
  },
  getWorkbook<T>(id: string): Promise<T | undefined> {
    return tx("workbooks", "readonly", (s) => s.get(id));
  },
  deleteWorkbook(id: string): Promise<undefined> {
    return tx("workbooks", "readwrite", (s) => s.delete(id));
  },
  listWorkbooks<T>(): Promise<T[]> {
    return tx("workbooks", "readonly", (s) => s.getAll());
  },
  // meta store (raw key-value)
  setMeta<T>(key: string, value: T): Promise<IDBValidKey> {
    return tx("meta", "readwrite", (s) => s.put(value, key));
  },
  getMeta<T>(key: string): Promise<T | undefined> {
    return tx("meta", "readonly", (s) => s.get(key));
  },
};
