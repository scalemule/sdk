import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  STORAGE_KEYS,
  LEGACY_ANONYMOUS_ID_KEYS,
  ensureAnonymousId,
  readAnonymousId,
  generateAnonymousId
} from './anonymous-id';
import type { StorageAdapter } from './types';
import { ScaleMuleClient } from './client';

function makeStorage(initial: Record<string, string> = {}): StorageAdapter & { dump(): Record<string, string> } {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
    dump: () => Object.fromEntries(data)
  };
}

describe('anonymous-id', () => {
  describe('generateAnonymousId', () => {
    it('returns a UUID-shaped string', () => {
      const id = generateAnonymousId();
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    });

    it('returns a different value each call', () => {
      expect(generateAnonymousId()).not.toBe(generateAnonymousId());
    });
  });

  describe('readAnonymousId', () => {
    it('returns null when no key is set', async () => {
      const storage = makeStorage();
      expect(await readAnonymousId(storage)).toBeNull();
    });

    it('returns canonical value when present', async () => {
      const storage = makeStorage({ [STORAGE_KEYS.ANONYMOUS_ID]: 'canon-1' });
      expect(await readAnonymousId(storage)).toBe('canon-1');
    });

    it('falls back to legacy key when canonical missing', async () => {
      const storage = makeStorage({ [LEGACY_ANONYMOUS_ID_KEYS[0]]: 'legacy-1' });
      expect(await readAnonymousId(storage)).toBe('legacy-1');
    });

    it('does not write when only reading', async () => {
      const storage = makeStorage({ [LEGACY_ANONYMOUS_ID_KEYS[0]]: 'legacy-1' });
      await readAnonymousId(storage);
      expect(storage.dump()[STORAGE_KEYS.ANONYMOUS_ID]).toBeUndefined();
    });
  });

  describe('ensureAnonymousId', () => {
    it('mints a new ID and dual-writes when nothing is stored', async () => {
      const storage = makeStorage();
      const id = await ensureAnonymousId(storage);
      expect(id).toMatch(/^[0-9a-f-]{36}$/i);
      const dump = storage.dump();
      expect(dump[STORAGE_KEYS.ANONYMOUS_ID]).toBe(id);
      // Dual-write: legacy key gets the new value too so any code still
      // reading it doesn't drift from canonical.
      for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
        expect(dump[legacyKey]).toBe(id);
      }
    });

    it('returns canonical when present, without re-minting', async () => {
      const storage = makeStorage({ [STORAGE_KEYS.ANONYMOUS_ID]: 'canon-1' });
      const id = await ensureAnonymousId(storage);
      expect(id).toBe('canon-1');
    });

    it('promotes legacy value to canonical and keeps legacy in sync', async () => {
      const storage = makeStorage({ [LEGACY_ANONYMOUS_ID_KEYS[0]]: 'legacy-1' });
      const id = await ensureAnonymousId(storage);
      expect(id).toBe('legacy-1');
      const dump = storage.dump();
      expect(dump[STORAGE_KEYS.ANONYMOUS_ID]).toBe('legacy-1');
      expect(dump[LEGACY_ANONYMOUS_ID_KEYS[0]]).toBe('legacy-1');
    });

    it('prefers canonical when both keys exist with different values', async () => {
      // This is the "user already on the fixed SDK but a stale tab wrote the
      // legacy key" case — canonical wins, and the legacy gets rewritten so
      // both ends agree.
      const storage = makeStorage({
        [STORAGE_KEYS.ANONYMOUS_ID]: 'canon-1',
        [LEGACY_ANONYMOUS_ID_KEYS[0]]: 'legacy-stale'
      });
      const id = await ensureAnonymousId(storage);
      expect(id).toBe('canon-1');
      expect(storage.dump()[LEGACY_ANONYMOUS_ID_KEYS[0]]).toBe('canon-1');
    });

    it('is idempotent across repeated calls', async () => {
      const storage = makeStorage();
      const first = await ensureAnonymousId(storage);
      const second = await ensureAnonymousId(storage);
      const third = await ensureAnonymousId(storage);
      expect(first).toBe(second);
      expect(second).toBe(third);
    });

    it('single-flights concurrent first calls against the same storage', async () => {
      // Async storage that introduces a microtask gap between get and set,
      // creating the exact window where two callers can race. Without the
      // helper-level WeakMap guard, both calls would observe empty storage,
      // mint different UUIDs, and one of them would persist the "wrong" one.
      const data = new Map<string, string>();
      const asyncStorage: StorageAdapter = {
        getItem: async (k) => {
          await Promise.resolve();
          return data.get(k) ?? null;
        },
        setItem: async (k, v) => {
          await Promise.resolve();
          data.set(k, v);
        },
        removeItem: async (k) => {
          await Promise.resolve();
          data.delete(k);
        }
      };

      const [a, b, c, d] = await Promise.all([
        ensureAnonymousId(asyncStorage),
        ensureAnonymousId(asyncStorage),
        ensureAnonymousId(asyncStorage),
        ensureAnonymousId(asyncStorage)
      ]);

      expect(a).toBe(b);
      expect(b).toBe(c);
      expect(c).toBe(d);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(a);
    });

    it('survives a storage that throws on setItem (returns value anyway)', async () => {
      const throwing: StorageAdapter = {
        getItem: () => null,
        setItem: () => {
          throw new Error('quota exceeded');
        },
        removeItem: () => undefined
      };
      // Must not throw — quota errors / private mode shouldn't crash the
      // first unauthenticated request. Value still returned for the caller
      // to attach to the request header.
      const id = await ensureAnonymousId(throwing);
      expect(id).toMatch(/^[0-9a-f-]{36}$/i);
    });
  });

  describe('one id per browser, whoever asks', () => {
    /** A fresh adapter object over a shared store, like each client instance makes. */
    function adapterOver(data: Map<string, string>): StorageAdapter {
      return {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => {
          data.set(k, v);
        },
        removeItem: (k: string) => {
          data.delete(k);
        }
      };
    }

    /** The helper as shipped up to 0.0.86: it awaits between read and write. */
    async function ensureAsShippedBefore(storage: StorageAdapter): Promise<string> {
      const canonical = await storage.getItem(STORAGE_KEYS.ANONYMOUS_ID);
      if (canonical) return canonical;
      for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
        const legacy = await storage.getItem(legacyKey);
        if (legacy) {
          await storage.setItem(STORAGE_KEYS.ANONYMOUS_ID, legacy);
          return legacy;
        }
      }
      const fresh = generateAnonymousId();
      await storage.setItem(STORAGE_KEYS.ANONYMOUS_ID, fresh);
      for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
        await storage.setItem(legacyKey, fresh);
      }
      return fresh;
    }

    it('gives two adapter objects over one store the same id on a first visit', async () => {
      // The Next.js SDK resolves the id through its client's adapter and
      // through the auth proxy's adapter in the same tick of a first page
      // load. They must agree, and agree with what stays stored.
      const data = new Map<string, string>();
      const ids = await Promise.all([
        ensureAnonymousId(adapterOver(data)),
        ensureAnonymousId(adapterOver(data)),
        ensureAnonymousId(adapterOver(data)),
        ensureAnonymousId(adapterOver(data)),
        ensureAnonymousId(adapterOver(data))
      ]);
      expect(new Set(ids).size).toBe(1);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(ids[0]);
      for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
        expect(data.get(legacyKey)).toBe(ids[0]);
      }
    });

    it('gives two asynchronous adapter objects the same id when the store applies writes in order', async () => {
      const data = new Map<string, string>();
      const asyncAdapter = (): StorageAdapter => ({
        getItem: async (k) => {
          await Promise.resolve();
          return data.get(k) ?? null;
        },
        setItem: async (k, v) => {
          await Promise.resolve();
          data.set(k, v);
        },
        removeItem: async (k) => {
          await Promise.resolve();
          data.delete(k);
        }
      });
      const [a, b] = await Promise.all([ensureAnonymousId(asyncAdapter()), ensureAnonymousId(asyncAdapter())]);
      expect(a).toBe(b);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(a);
    });

    it('agrees with an older copy of the helper that starts first', async () => {
      const data = new Map<string, string>();
      const [older, current] = await Promise.all([
        ensureAsShippedBefore(adapterOver(data)),
        ensureAnonymousId(adapterOver(data))
      ]);
      expect(current).toBe(older);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(current);
    });

    it('agrees with an older copy of the helper that starts second', async () => {
      const data = new Map<string, string>();
      const [current, older] = await Promise.all([
        ensureAnonymousId(adapterOver(data)),
        ensureAsShippedBefore(adapterOver(data))
      ]);
      expect(current).toBe(older);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(current);
    });

    it('adopts the id an older copy writes after having read the store empty', async () => {
      // The worst interleave: the older copy has read both keys empty, this
      // copy then mints, and the older copy writes its own id over it.
      const data = new Map<string, string>();
      let current: Promise<string> | undefined;
      const olderAdapter = adapterOver(data);
      const readThrough = olderAdapter.getItem.bind(olderAdapter);
      olderAdapter.getItem = (k: string) => {
        const value = readThrough(k);
        if (LEGACY_ANONYMOUS_ID_KEYS.includes(k) && !current) {
          current = ensureAnonymousId(adapterOver(data));
        }
        return value;
      };
      const older = await ensureAsShippedBefore(olderAdapter);
      expect(current).toBeDefined();
      expect(await current).toBe(older);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(older);
    });

    it('never throws synchronously when the store cannot be read', async () => {
      const broken: StorageAdapter = {
        getItem: () => {
          throw new Error('storage disabled');
        },
        setItem: () => undefined,
        removeItem: () => undefined
      };
      let pending: Promise<string> | undefined;
      expect(() => {
        pending = ensureAnonymousId(broken);
      }).not.toThrow();
      await expect(pending).rejects.toThrow('storage disabled');
    });

    it('still returns an id when the store drops every write', async () => {
      // Private mode: reads come back empty and writes are dropped. The
      // caller (a client instance) keeps the id for the page.
      const dropping: StorageAdapter = {
        getItem: () => null,
        setItem: () => undefined,
        removeItem: () => undefined
      };
      const id = await ensureAnonymousId(dropping);
      expect(id).toMatch(/^[0-9a-f-]{36}$/i);
    });

    it('keeps a caller that reads a just-minted id in step when an older copy replaces it', async () => {
      // An older copy has read the store empty. Caller A then mints, caller
      // B (another adapter) reads A's id straight away, and the older copy
      // writes its own id over it. All three must end on the stored id.
      const data = new Map<string, string>();
      let a: Promise<string> | undefined;
      let b: Promise<string> | undefined;
      const olderAdapter = adapterOver(data);
      const readThrough = olderAdapter.getItem.bind(olderAdapter);
      olderAdapter.getItem = (k: string) => {
        const value = readThrough(k);
        if (LEGACY_ANONYMOUS_ID_KEYS.includes(k) && !a) {
          a = ensureAnonymousId(adapterOver(data));
          b = ensureAnonymousId(adapterOver(data));
        }
        return value;
      };
      const older = await ensureAsShippedBefore(olderAdapter);
      expect(await a).toBe(older);
      expect(await b).toBe(older);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(older);
    });

    it('gives two callers the legacy id when both promote it at once', async () => {
      const data = new Map<string, string>([[LEGACY_ANONYMOUS_ID_KEYS[0], 'legacy-1']]);
      const [a, b] = await Promise.all([ensureAnonymousId(adapterOver(data)), ensureAnonymousId(adapterOver(data))]);
      expect([a, b]).toEqual(['legacy-1', 'legacy-1']);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe('legacy-1');
    });

    it('needs no timer, for a new id or an existing one', async () => {
      vi.useFakeTimers();
      try {
        const data = new Map<string, string>();
        const minted = await ensureAnonymousId(adapterOver(data));
        expect(await ensureAnonymousId(adapterOver(data))).toBe(minted);
        expect(vi.getTimerCount()).toBe(0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('returns one id from an adapter that reads at once and writes later', async () => {
      // Reads come from a cache that fills only when the write lands.
      const cache = new Map<string, string>();
      const lateWrites: StorageAdapter = {
        getItem: (k) => cache.get(k) ?? null,
        setItem: async (k, v) => {
          await new Promise((resolve) => setTimeout(resolve, 5));
          cache.set(k, v);
        },
        removeItem: () => undefined
      };
      const first = await ensureAnonymousId(lateWrites);
      const second = await ensureAnonymousId(lateWrites);
      expect(second).toBe(first);
      expect(cache.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(first);
      const [third, fourth] = await Promise.all([ensureAnonymousId(lateWrites), ensureAnonymousId(lateWrites)]);
      expect([third, fourth]).toEqual([first, first]);
    });

    it('reads an asynchronous store once per key and reports a failing read once', async () => {
      const reads: string[] = [];
      const healthy: StorageAdapter = {
        getItem: async (k) => {
          reads.push(k);
          return 'canon-1';
        },
        setItem: async () => undefined,
        removeItem: async () => undefined
      };
      expect(await ensureAnonymousId(healthy)).toBe('canon-1');
      expect(reads.slice().sort()).toEqual([STORAGE_KEYS.ANONYMOUS_ID, ...LEGACY_ANONYMOUS_ID_KEYS].sort());

      const unhandled: unknown[] = [];
      const onUnhandled = (reason: unknown) => unhandled.push(reason);
      process.on('unhandledRejection', onUnhandled);
      try {
        let calls = 0;
        const failing: StorageAdapter = {
          getItem: async () => {
            calls += 1;
            throw new Error('store offline');
          },
          setItem: async () => undefined,
          removeItem: async () => undefined
        };
        await expect(ensureAnonymousId(failing)).rejects.toThrow('store offline');
        expect(calls).toBe(1);

        // Synchronous canonical read, failing asynchronous legacy read.
        const mixed: StorageAdapter = {
          getItem: (k) => (k === STORAGE_KEYS.ANONYMOUS_ID ? null : Promise.reject(new Error('legacy offline'))),
          setItem: () => undefined,
          removeItem: () => undefined
        };
        await expect(ensureAnonymousId(mixed)).rejects.toThrow('legacy offline');
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(unhandled).toEqual([]);
      } finally {
        process.off('unhandledRejection', onUnhandled);
      }
    });

    it('waits long enough for an older copy whose write lands several turns late', async () => {
      // The older copy has read the store empty; its write lands eight
      // microtask turns after it starts. A caller that mints in between must
      // still end on the id that stays stored.
      const data = new Map<string, string>();
      let minted: Promise<string> | undefined;
      const slowWrites: StorageAdapter = {
        getItem: (k) => {
          const value = data.get(k) ?? null;
          if (LEGACY_ANONYMOUS_ID_KEYS.includes(k) && !minted) minted = ensureAnonymousId(adapterOver(data));
          return value;
        },
        setItem: async (k, v) => {
          if (k === STORAGE_KEYS.ANONYMOUS_ID) {
            for (let turn = 0; turn < 8; turn += 1) await Promise.resolve();
          }
          data.set(k, v);
        },
        removeItem: () => undefined
      };
      const older = await ensureAsShippedBefore(slowWrites);
      expect(await minted).toBe(older);
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(older);
    });

    describe('the marker shared between copies of this package', () => {
      const marker = Symbol.for('@scalemule/sdk:anonymous-id-settling');
      const host = globalThis as Record<symbol, unknown>;
      afterEach(() => {
        delete host[marker];
      });

      it('is gone once a new id has settled', async () => {
        const first = ensureAnonymousId(adapterOver(new Map()));
        expect(host[marker]).toBe(1);
        const second = ensureAnonymousId(adapterOver(new Map()));
        expect(host[marker]).toBe(2);
        await Promise.all([first, second]);
        expect(marker in host).toBe(false);
      });

      it('never makes a call fail or hang, whatever another copy left there', async () => {
        const rejected = Promise.reject(new Error('left by another copy'));
        rejected.catch(() => undefined);
        for (const left of [rejected, new Promise<void>(() => undefined), 'yes', -3, 7]) {
          host[marker] = left;
          const data = new Map<string, string>();
          const id = await ensureAnonymousId(adapterOver(data));
          expect(id).toMatch(/^[0-9a-f-]{36}$/i);
          expect(await ensureAnonymousId(adapterOver(data))).toBe(id);
        }
      });

      it('still works when the global object refuses the marker', async () => {
        Object.defineProperty(host, marker, {
          configurable: true,
          get: () => {
            throw new Error('sealed');
          },
          set: () => {
            throw new Error('sealed');
          }
        });
        const data = new Map<string, string>();
        const adapter = adapterOver(data);
        const id = await ensureAnonymousId(adapter);
        expect(id).toMatch(/^[0-9a-f-]{36}$/i);
        expect(await ensureAnonymousId(adapter)).toBe(id);
        expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(id);
      });
    });

    it('gives two client instances over one browser store the same id', async () => {
      // What a page does: two clients, each with its own adapter object.
      const data = new Map<string, string>();
      const first = new ScaleMuleClient({ apiKey: 'pk_test', storage: adapterOver(data) });
      const second = new ScaleMuleClient({ apiKey: 'pk_test', storage: adapterOver(data) });
      const [a, b] = await Promise.all([first.ensureAnonymousId(), second.ensureAnonymousId()]);
      expect(a).toBe(b);
      expect(first.getAnonymousId()).toBe(second.getAnonymousId());
      expect(data.get(STORAGE_KEYS.ANONYMOUS_ID)).toBe(a);
    });
  });
});
