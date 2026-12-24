// The browser's two stores as the host's `KeyStore`s (docs/systems/host.md#the-browsers-stores). Both are
// reached inside the call: even naming them can throw (private windows, blocked site data).
import type { KeyStore } from '@ww/host';

const DATABASE = 'the_walking_world';
const TABLE = 'texts';
/** An IndexedDB that has not answered by now counts as unavailable: the game does not wait for it. */
const PATIENCE_MS = 2000;

export const localStore: KeyStore = {
  async read(key) {
    return localStorage.getItem(key);
  },
  async write(key, text) {
    localStorage.setItem(key, text);
  },
};

let database: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(TABLE);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const forget = () => {
        database = null;
      };
      db.onclose = forget;
      db.onversionchange = () => {
        db.close();
        forget();
      };
      resolve(db);
    };
  });
  return database;
}

async function transact<T>(
  mode: IDBTransactionMode,
  ask: (table: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(TABLE, mode);
    const request = ask(transaction.objectStore(TABLE));
    transaction.oncomplete = () => resolve(request.result);
    // A full disk shows only here, after the request itself went well.
    transaction.onabort = () => reject(transaction.error ?? request.error);
  });
}

function inTime<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('IndexedDB does not answer')), PATIENCE_MS);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

export const databaseStore: KeyStore = {
  async read(key) {
    const text: unknown = await inTime(transact('readonly', (table) => table.get(key)));
    return typeof text === 'string' ? text : null;
  },
  async write(key, text) {
    await inTime(transact('readwrite', (table) => table.put(text, key)));
  },
};
