const DB_NAME = 'AnantLibraryDB'; // Apne IndexedDB naam se match karein agar alag ho

/**
 * Safely read all non-binary records from IndexedDB if present
 */
async function dumpIndexedDBMetadata() {
  if (!window.indexedDB) return {};

  return new Promise((resolve) => {
    const req = window.indexedDB.open(DB_NAME);

    req.onerror = () => resolve({});
    req.onsuccess = (event) => {
      const db = event.target.result;
      const storeNames = Array.from(db.objectStoreNames);

      if (storeNames.length === 0) {
        db.close();
        resolve({});
        return;
      }

      const dump = {};
      let pending = storeNames.length;

      storeNames.forEach((storeName) => {
        try {
          const tx = db.transaction(storeName, 'readonly');
          const store = tx.objectStore(storeName);
          const getAllReq = store.getAll();

          getAllReq.onsuccess = () => {
            const records = getAllReq.result || [];
            // Strip heavy binary blobs/ArrayBuffers so cloud JSON stays lightweight
            dump[storeName] = records.map((item) => {
              if (!item || typeof item !== 'object') return item;
              const cleanItem = {};
              for (const [k, v] of Object.entries(item)) {
                if (
                  v instanceof ArrayBuffer ||
                  v instanceof Blob ||
                  ArrayBuffer.isView(v)
                ) {
                  continue;
                }
                cleanItem[k] = v;
              }
              return cleanItem;
            });

            pending -= 1;
            if (pending === 0) {
              db.close();
              resolve(dump);
            }
          };

          getAllReq.onerror = () => {
            pending -= 1;
            if (pending === 0) {
              db.close();
              resolve(dump);
            }
          };
        } catch {
          pending -= 1;
          if (pending === 0) {
            db.close();
            resolve(dump);
          }
        }
      });
    };
  });
}

/**
 * Export complete local state (localStorage + IndexedDB metadata)
 */
export async function exportAnantLibrarySnapshot() {
  const localData = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (key) {
      localData[key] = localStorage.getItem(key);
    }
  }

  const idbData = await dumpIndexedDBMetadata();

  return {
    app: 'AnantLibrary',
    version: 1,
    exportedAt: new Date().toISOString(),
    localStorage: localData,
    indexedDB: idbData,
  };
}

/**
 * Restore cloud backup snapshot into localStorage & IndexedDB
 */
export async function importAnantLibrarySnapshot(snapshot) {
  if (!snapshot || snapshot.app !== 'AnantLibrary') {
    throw new Error('Invalid AnantLibrary backup file.');
  }

  // 1. Restore localStorage keys
  if (snapshot.localStorage && typeof snapshot.localStorage === 'object') {
    for (const [key, value] of Object.entries(snapshot.localStorage)) {
      if (typeof value === 'string') {
        localStorage.setItem(key, value);
      }
    }
  }

  // 2. Merge IndexedDB metadata records (preserves existing local binary files if already present)
  if (snapshot.indexedDB && typeof snapshot.indexedDB === 'object' && window.indexedDB) {
    await new Promise((resolve) => {
      const req = window.indexedDB.open(DB_NAME);
      req.onerror = () => resolve();
      req.onsuccess = (event) => {
        const db = event.target.result;
        const availableStores = Array.from(db.objectStoreNames);
        const targetStores = Object.keys(snapshot.indexedDB).filter((s) =>
          availableStores.includes(s)
        );

        if (targetStores.length === 0) {
          db.close();
          resolve();
          return;
        }

        const tx = db.transaction(targetStores, 'readwrite');
        targetStores.forEach((storeName) => {
          const store = tx.objectStore(storeName);
          const items = snapshot.indexedDB[storeName] || [];
          items.forEach((record) => {
            if (record && typeof record === 'object') {
              try {
                store.put(record);
              } catch {
                // Ignore records missing inline keyPath
              }
            }
          });
        });

        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      };
    });
  }
}