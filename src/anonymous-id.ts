/**
 * Anonymous-ID Contract (Shared)
 *
 * Single source of truth for the visitor's anonymous ID across every
 * ScaleMule client package (`@scalemule/sdk`, `@scalemule/nextjs`, future
 * react-native, etc).
 *
 * Why this lives here, in `@scalemule/sdk`:
 *   The platform contract is the HTTP header `x-anonymous-id`. The backend
 *   (`ms/scalemule-auth/src/handlers/register.rs`, `login.rs`, `oauth.rs`)
 *   reads that header to link anonymous activity to a newly registered user.
 *   If two packages disagree on the localStorage key they read/write, the
 *   visitor's analytics events and their `x-anonymous-id` header don't
 *   match, and the link pipeline attributes events to the wrong identity.
 *   Past drift: `@scalemule/nextjs` minted its own ID under `sm_anonymous_id`
 *   while this package wrote `scalemule_anonymous_id`. This module collapses
 *   that into one helper everyone calls.
 *
 * Migration:
 *   `ensureAnonymousId()` reads canonical first, falls back to the legacy
 *   key, and dual-writes both during the rollout window. The dual-write +
 *   legacy-read can be retired once every maintained `@scalemule/nextjs`
 *   consumer has been on a fixed version in production for two release
 *   cycles. Tracked in code by the comment near `LEGACY_ANONYMOUS_ID_KEYS`.
 */

import type { StorageAdapter } from './types';

/**
 * Canonical browser storage keys owned by `@scalemule/sdk`. Other packages
 * MUST import these rather than redeclare their own strings.
 */
export const STORAGE_KEYS = {
  SESSION: 'scalemule_session',
  USER_ID: 'scalemule_user_id',
  WORKSPACE_ID: 'scalemule_workspace_id',
  ANONYMOUS_ID: 'scalemule_anonymous_id',
  SESSION_POOL: 'scalemule_session_pool',
  ACTIVE_ACCOUNT: 'scalemule_active_account',
  KNOWN_ACCOUNTS: 'scalemule_known_accounts',
  OFFLINE_QUEUE: 'scalemule_offline_queue'
} as const;

/**
 * Legacy anonymous-ID keys read for migration. Drop entries from this list
 * once we're confident no shipping client still writes them.
 *
 * - `sm_anonymous_id`: previously minted by the `useAnalytics` hook in
 *   `@scalemule/nextjs` versions prior to the consolidation.
 */
export const LEGACY_ANONYMOUS_ID_KEYS: readonly string[] = ['sm_anonymous_id'];

/** UUIDv4 generator with a graceful fallback for environments without `crypto.randomUUID`. */
export function generateAnonymousId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Math.random fallback — fine for analytics IDs, not used as a security token.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Sync-style read of the canonical anonymous-ID without minting.
 *
 * Returns `null` if storage hasn't been touched yet. Useful when you want
 * to check "is there already a cached ID" without triggering an async
 * write. For the create-if-missing path, use `ensureAnonymousId()`.
 */
export async function readAnonymousId(storage: StorageAdapter): Promise<string | null> {
  const canonical = await storage.getItem(STORAGE_KEYS.ANONYMOUS_ID);
  if (canonical) return canonical;
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    const legacy = await storage.getItem(legacyKey);
    if (legacy) return legacy;
  }
  return null;
}

/**
 * Per-storage in-flight promise cache. `StorageAdapter` may be async, so the
 * read-then-mint sequence inside `ensureAnonymousId` is interleavable —
 * without this guard, two concurrent first calls can both observe empty
 * storage, mint distinct UUIDs, and persist whichever write lands last,
 * leaving one in-flight request with a header value that no longer matches
 * stored state. The WeakMap collapses concurrent calls to a single resolve.
 *
 * Keyed by the storage object identity, so it only helps callers that share
 * one adapter object. Two adapter objects over the same synchronous store
 * (two client instances on a page, or two bundled copies of this package)
 * are kept in step by the synchronous path and the settle read below.
 */
const inFlight = new WeakMap<StorageAdapter, Promise<string>>();

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return !!value && typeof (value as { then?: unknown }).then === 'function';
}

/** A dropped promise must not surface as an unhandled rejection. */
function ignore(value: unknown): void {
  if (isThenable(value)) {
    Promise.resolve(value).catch(() => {
      /* read again on the asynchronous path */
    });
  }
}

/**
 * Start a write; a failing or rejecting write is non-fatal. Returns the
 * pending write of an adapter that writes asynchronously.
 */
function write(storage: StorageAdapter, key: string, value: string): Promise<void> | undefined {
  try {
    const result = storage.setItem(key, value);
    if (isThenable(result)) {
      return Promise.resolve(result).then(
        () => undefined,
        () => undefined
      );
    }
  } catch {
    /* storage unavailable — non-fatal */
  }
  return undefined;
}

/**
 * How many microtask turns a freshly minted id waits before it is read back.
 * A copy of this package from before the synchronous path writes its own id
 * two turns after it has read the store empty; the margin costs nothing.
 */
const SETTLE_TURNS = 10;

/**
 * Shared across every copy of this package on the page: set while a freshly
 * minted id is settling, so a caller that reads the new id in that window
 * waits for the same read-back instead of keeping an id that may be replaced.
 */
const SETTLING_KEY = Symbol.for('@scalemule/sdk:anonymous-id-settling');
type SettlingHost = { [SETTLING_KEY]?: Promise<void> };

function settlingNow(): Promise<void> | undefined {
  return (globalThis as SettlingHost)[SETTLING_KEY];
}

function startSettling(): Promise<void> {
  const host = globalThis as SettlingHost;
  const turns = (async () => {
    for (let turn = 0; turn < SETTLE_TURNS; turn += 1) {
      await Promise.resolve();
    }
  })();
  const all = Promise.all([host[SETTLING_KEY], turns]).then(() => undefined);
  host[SETTLING_KEY] = all;
  all.then(() => {
    if (host[SETTLING_KEY] === all) delete host[SETTLING_KEY];
  });
  return all;
}

type SyncOutcome =
  | { id: string; minted: boolean; writes: Array<Promise<void>> }
  /** The adapter reads asynchronously; `canonical` is its first read, already started. */
  | { canonical: PromiseLike<string | null> | undefined };

/**
 * Read-or-create in ONE tick, for adapters whose reads are synchronous
 * (`localStorage`). Nothing can run between the read and the write, so two
 * callers holding two different adapter objects over the same store cannot
 * both see it empty: the second one reads what the first one wrote.
 */
function resolveSynchronously(storage: StorageAdapter): SyncOutcome {
  let canonical: string | null | Promise<string | null>;
  try {
    canonical = storage.getItem(STORAGE_KEYS.ANONYMOUS_ID);
  } catch {
    // The asynchronous path reads again and reports the failure as before.
    return { canonical: undefined };
  }
  if (isThenable(canonical)) return { canonical };
  const legacyValues: Array<string | null> = [];
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    let legacy: string | null | Promise<string | null>;
    try {
      legacy = storage.getItem(legacyKey);
    } catch {
      return { canonical: undefined };
    }
    if (isThenable(legacy)) {
      ignore(legacy);
      return { canonical: undefined };
    }
    legacyValues.push(legacy);
  }
  const writes: Array<Promise<void>> = [];
  const put = (key: string, value: string) => {
    const pending = write(storage, key, value);
    if (pending) writes.push(pending);
  };
  if (canonical) {
    LEGACY_ANONYMOUS_ID_KEYS.forEach((legacyKey, at) => {
      if (legacyValues[at] !== canonical) put(legacyKey, canonical as string);
    });
    return { id: canonical, minted: false, writes };
  }
  const promoted = legacyValues.find((value) => !!value);
  if (promoted) {
    put(STORAGE_KEYS.ANONYMOUS_ID, promoted);
    return { id: promoted, minted: false, writes };
  }
  const fresh = generateAnonymousId();
  put(STORAGE_KEYS.ANONYMOUS_ID, fresh);
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    put(legacyKey, fresh);
  }
  return { id: fresh, minted: true, writes };
}

/** What the store holds now, else the id this caller has. */
async function readBack(storage: StorageAdapter, held: string): Promise<string> {
  try {
    return (await storage.getItem(STORAGE_KEYS.ANONYMOUS_ID)) || held;
  } catch {
    return held;
  }
}

/**
 * Read-or-create the anonymous ID with legacy-key migration and dual-write.
 *
 * Algorithm:
 *   1. Read canonical key — if present, return it (no writes).
 *   2. Read any legacy key — if present, promote it: write to canonical AND
 *      keep the legacy key in step with it so a stale tab running old code
 *      doesn't desync. Return the value.
 *   3. No ID exists — mint a new UUID, dual-write canonical + legacy keys,
 *      then return the id the store holds.
 *
 * Over a synchronous store (`localStorage`) one browser gets one id however
 * many callers ask at once, through however many adapter objects or copies
 * of this package: the store is read and written in one tick, and a freshly
 * minted id is read back before anyone uses it. Callers sharing an adapter
 * object always share one promise. Two DIFFERENT adapter objects over one
 * asynchronous store are best effort: each reads back after writing, which
 * agrees when the store applies operations in order.
 *
 * Idempotent. Safe to call on every request that needs the header. If you
 * cache the result in memory on the client, you can avoid the storage
 * round-trip after the first call.
 */
export function ensureAnonymousId(storage: StorageAdapter): Promise<string> {
  const existing = inFlight.get(storage);
  if (existing) return existing;
  const sync = resolveSynchronously(storage);
  if ('id' in sync && !sync.minted && sync.writes.length === 0 && !settlingNow()) {
    return Promise.resolve(sync.id);
  }
  const promise = (async () => {
    try {
      if (!('id' in sync)) return await resolveAnonymousId(storage, sync.canonical);
      // An adapter that writes asynchronously has stored the id before the
      // next caller reads.
      if (sync.writes.length > 0) await Promise.all(sync.writes);
      const settling = sync.minted ? startSettling() : settlingNow();
      if (!settling) return sync.id;
      await settling;
      return await readBack(storage, sync.id);
    } finally {
      // Release the slot so callers that arrive after the resolve don't
      // pin a stale promise. By the time we get here the value is already
      // persisted; the next caller will hit a fast canonical-read path.
      inFlight.delete(storage);
    }
  })();
  inFlight.set(storage, promise);
  return promise;
}

async function resolveAnonymousId(storage: StorageAdapter, firstRead?: PromiseLike<string | null>): Promise<string> {
  const canonical = await (firstRead ?? storage.getItem(STORAGE_KEYS.ANONYMOUS_ID));
  if (canonical) {
    // Best-effort: keep the legacy key in sync so any code still reading it
    // sees the same value. Cheap; ignore errors (private mode, quota, etc).
    for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
      const legacy = await storage.getItem(legacyKey);
      if (legacy !== canonical) {
        try {
          await storage.setItem(legacyKey, canonical);
        } catch {
          /* storage unavailable — non-fatal */
        }
      }
    }
    return canonical;
  }

  // No canonical value — try legacy, promote if found.
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    const legacy = await storage.getItem(legacyKey);
    if (legacy) {
      try {
        await storage.setItem(STORAGE_KEYS.ANONYMOUS_ID, legacy);
      } catch {
        /* storage unavailable — non-fatal */
      }
      return legacy;
    }
  }

  // Nothing anywhere — mint and dual-write.
  const fresh = generateAnonymousId();
  try {
    await storage.setItem(STORAGE_KEYS.ANONYMOUS_ID, fresh);
  } catch {
    /* storage unavailable — non-fatal, value is still returned */
  }
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    try {
      await storage.setItem(legacyKey, fresh);
    } catch {
      /* storage unavailable — non-fatal */
    }
  }
  // Another adapter object over the same store may have written meanwhile.
  return readBack(storage, fresh);
}
