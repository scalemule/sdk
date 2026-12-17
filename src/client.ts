/**
 * ScaleMule Core HTTP Client
 *
 * Fetch-based client with:
 * - { data, error } response contract
 * - Exponential backoff with jitter on retries
 * - Stable x-idempotency-key across mutation attempts
 * - Rate limit queue (auto-queues on 429)
 * - Offline queue with persistence
 * - AbortController / AbortSignal support
 * - Works in browser, Node.js 18+, and edge runtimes
 *
 * Promoted from sdks/scalemule-nextjs and adapted for the base SDK.
 */

import type {
  ApiResponse,
  ApiError,
  ScaleMuleConfig,
  StorageAdapter,
  RequestOptions,
  AccountSwitcherPrivacy,
  KnownAccount,
  KnownAccountDisplay
} from './types';

// ============================================================================
// Constants
// ============================================================================

/** Shape of a raw JSON response before it's narrowed to ApiResponse<T>. */
interface RawApiResponse {
  id?: string;
  collection_id?: string;
  success?: boolean;
  data?: unknown;
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, unknown>;
    field?: string;
    retryable?: boolean;
  };
  meta?: { request_id?: string; trace_id?: string; timestamp?: string };
  code?: string;
  message?: string;
  details?: Record<string, unknown>;
}

import { STORAGE_KEYS, ensureAnonymousId } from './anonymous-id';
import { findUnsafePathReason, INVALID_PATH } from './utils/path';

const SDK_VERSION = '0.0.1';
const DEFAULT_TIMEOUT = 30000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BACKOFF_MS = 300;
const MAX_BACKOFF_MS = 30000;
// Storage key constants below mirror STORAGE_KEYS from ./anonymous-id. They
// stay as local aliases so the diff against existing call sites is minimal;
// new code should prefer STORAGE_KEYS directly.
const SESSION_STORAGE_KEY = STORAGE_KEYS.SESSION;
const USER_ID_STORAGE_KEY = STORAGE_KEYS.USER_ID;
const OFFLINE_QUEUE_KEY = STORAGE_KEYS.OFFLINE_QUEUE;
const WORKSPACE_STORAGE_KEY = STORAGE_KEYS.WORKSPACE_ID;
const SESSION_POOL_KEY = STORAGE_KEYS.SESSION_POOL;
const ACTIVE_ACCOUNT_KEY = STORAGE_KEYS.ACTIVE_ACCOUNT;
const KNOWN_ACCOUNTS_KEY = STORAGE_KEYS.KNOWN_ACCOUNTS;

const GATEWAY_URLS = {
  dev: 'https://api-dev.scalemule.com',
  prod: 'https://api.scalemule.com'
} as const;

/** HTTP status codes that trigger automatic retry */
const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

// ============================================================================
// Utility Functions
// ============================================================================

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Exponential backoff with 30% jitter, capped at MAX_BACKOFF_MS */
function getBackoffDelay(attempt: number, baseDelay: number): number {
  const exponential = baseDelay * Math.pow(2, attempt);
  const jitter = Math.random() * 0.3 * exponential;
  return Math.min(exponential + jitter, MAX_BACKOFF_MS);
}

/** Generate a single idempotency key per logical write */
function generateIdempotencyKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Sanitize filename for multipart uploads (handles Safari/iOS unicode) */
function sanitizeFilename(filename: string): string {
  // eslint-disable-next-line no-control-regex
  let sanitized = filename.replace(/[\x00-\x1f\x7f]/g, '');
  sanitized = sanitized
    .replace(/["\\/\n\r]/g, '_')
    .normalize('NFC')
    .replace(/[\u200b-\u200f\ufeff\u2028\u2029]/g, '');

  if (!sanitized || sanitized.trim() === '') {
    sanitized = 'unnamed';
  }

  if (sanitized.length > 200) {
    const ext = sanitized.split('.').pop();
    const base = sanitized.substring(0, 190);
    sanitized = ext ? `${base}.${ext}` : base;
  }

  return sanitized.trim();
}

/** Map HTTP status to standardized error code */
function statusToErrorCode(status: number): string {
  switch (status) {
    case 400:
      return 'validation_error';
    case 401:
      return 'unauthorized';
    case 403:
      return 'forbidden';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 422:
      return 'validation_error';
    case 429:
      return 'rate_limited';
    default:
      return status >= 500 ? 'internal_error' : `http_${status}`;
  }
}

// ============================================================================
// Account Switcher Privacy Utilities
// ============================================================================

/** Max number of known accounts to store (evicts oldest by lastActiveAt) */
const MAX_KNOWN_ACCOUNTS = 10;

/**
 * Mask an email for privacy display.
 * john.doe@gmail.com -> j***@g***.com
 */
function maskEmail(email: string): string {
  const parts = email.split('@');
  const local = parts[0] ?? '';
  const domain = parts[1];
  if (!domain) return '***@***.***';
  const tldDot = domain.lastIndexOf('.');
  const tld = tldDot > 0 ? domain.slice(tldDot) : '';
  const domainBase = tldDot > 0 ? domain.slice(0, tldDot) : domain;
  return `${local[0] || '*'}***@${domainBase[0] || '*'}***${tld}`;
}

/** Stable color index derived from userId hash (0-7) */
function stableColorIndex(userId: string): number {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash) % 8;
}

/** Apply privacy transforms to a known account */
function applyPrivacy(
  account: KnownAccount | KnownAccountDisplay,
  privacy: AccountSwitcherPrivacy
): KnownAccountDisplay {
  switch (privacy) {
    case 'full':
      return {
        userId: account.userId,
        email: account.email,
        fullName: account.fullName,
        avatarUrl: account.avatarUrl,
        provider: account.provider,
        lastActiveAt: account.lastActiveAt
      };
    case 'masked':
      return {
        userId: account.userId,
        email: account.email ? maskEmail(account.email) : undefined,
        fullName:
          account.fullName && account.fullName.length > 0 ? `${account.fullName[0]!.toUpperCase()}.` : undefined,
        provider: account.provider,
        lastActiveAt: account.lastActiveAt,
        colorIndex: stableColorIndex(account.userId)
      };
    case 'minimal':
      return {
        userId: account.userId,
        provider: account.provider,
        lastActiveAt: account.lastActiveAt,
        displayLabel: 'Account',
        colorIndex: stableColorIndex(account.userId)
      };
  }
}

// ============================================================================
// Default Storage Adapter
// ============================================================================

function createDefaultStorage(): StorageAdapter {
  if (typeof window !== 'undefined' && window.localStorage) {
    return {
      getItem: (key: string) => window.localStorage.getItem(key),
      setItem: (key: string, value: string) => window.localStorage.setItem(key, value),
      removeItem: (key: string) => window.localStorage.removeItem(key)
    };
  }

  const memory = new Map<string, string>();
  return {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memory.set(key, value);
    },
    removeItem: (key: string) => {
      memory.delete(key);
    }
  };
}

// ============================================================================
// Rate Limit Queue
// ============================================================================

interface QueuedRequest<T> {
  execute: () => Promise<ApiResponse<T>>;
  resolve: (value: ApiResponse<T>) => void;
  reject: (reason: unknown) => void;
  priority: number;
}

class RateLimitQueue {
  private queue: QueuedRequest<unknown>[] = [];
  private processing = false;
  private rateLimitedUntil = 0;

  enqueue<T>(execute: () => Promise<ApiResponse<T>>, priority = 0): Promise<ApiResponse<T>> {
    return new Promise((resolve, reject) => {
      this.queue.push({
        execute: execute as () => Promise<ApiResponse<unknown>>,
        resolve: resolve as (value: ApiResponse<unknown>) => void,
        reject,
        priority
      });
      this.queue.sort((a, b) => b.priority - a.priority);
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) return;
    this.processing = true;

    while (this.queue.length > 0) {
      const now = Date.now();
      if (now < this.rateLimitedUntil) {
        await sleep(this.rateLimitedUntil - now);
      }

      const request = this.queue.shift();
      if (!request) continue;

      try {
        const result = await request.execute();
        if (result.error?.code === 'rate_limited') {
          this.queue.unshift(request);
          const retryAfter = (result.error.details?.retryAfter as number) || 60;
          this.rateLimitedUntil = Date.now() + retryAfter * 1000;
        } else {
          request.resolve(result);
        }
      } catch (error) {
        request.reject(error);
      }
    }

    this.processing = false;
  }

  updateFromHeaders(headers: Headers): void {
    const retryAfter = headers.get('Retry-After');
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      if (!isNaN(seconds)) {
        this.rateLimitedUntil = Date.now() + seconds * 1000;
      }
    }
  }

  get length(): number {
    return this.queue.length;
  }
  get isRateLimited(): boolean {
    return Date.now() < this.rateLimitedUntil;
  }
}

// ============================================================================
// Offline Queue
// ============================================================================

interface OfflineQueueItem {
  id: string;
  method: string;
  path: string;
  body?: string;
  timestamp: number;
}

class OfflineQueue {
  private queue: OfflineQueueItem[] = [];
  private onOnlineCallback: (() => void) | null = null;
  private storage: StorageAdapter;

  constructor(storage: StorageAdapter) {
    this.storage = storage;
    this.loadFromStorage();
    this.setupListeners();
  }

  private setupListeners(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('online', () => {
      if (this.onOnlineCallback) this.onOnlineCallback();
    });
  }

  private async loadFromStorage(): Promise<void> {
    try {
      const data = await this.storage.getItem(OFFLINE_QUEUE_KEY);
      if (data) this.queue = JSON.parse(data);
    } catch {
      /* ignore */
    }
  }

  private async save(): Promise<void> {
    try {
      await this.storage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(this.queue));
    } catch {
      /* ignore */
    }
  }

  async add(method: string, path: string, body?: unknown): Promise<void> {
    this.queue.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      method,
      path,
      body: body ? JSON.stringify(body) : undefined,
      timestamp: Date.now()
    });
    await this.save();
  }

  getAll(): OfflineQueueItem[] {
    return [...this.queue];
  }

  async remove(id: string): Promise<void> {
    this.queue = this.queue.filter((item) => item.id !== id);
    await this.save();
  }

  async clear(): Promise<void> {
    this.queue = [];
    await this.save();
  }

  setOnlineCallback(cb: () => void): void {
    this.onOnlineCallback = cb;
  }
  get length(): number {
    return this.queue.length;
  }
  get online(): boolean {
    return typeof navigator === 'undefined' || navigator.onLine;
  }
}

// ============================================================================
// ScaleMule Client
// ============================================================================

export class ScaleMuleClient {
  private apiKey: string;
  private applicationId: string | null = null;
  private baseUrl: string;
  private realtimeUrl?: string;
  private debug: boolean;
  private storage: StorageAdapter;
  private defaultTimeout: number;
  private maxRetries: number;
  private backoffMs: number;
  private sessionToken: string | null = null;
  private userId: string | null = null;
  private rateLimitQueue: RateLimitQueue | null = null;
  private offlineQueue: OfflineQueue | null = null;
  private workspaceId: string | null = null;
  private readonly autoAnonymousId: boolean;
  private anonymousId: string | null = null;
  // Per-client single-flight for the lazy mint. The shared helper has its
  // own WeakMap-keyed guard against concurrent callers; this field caches
  // the resolved value at the instance level so subsequent calls (including
  // those during request bursts) don't even await the helper.
  private anonymousIdPromise: Promise<string> | null = null;
  private multiSessionEnabled: boolean;
  private sessionPool: Map<string, import('./types').SessionPoolEntry> = new Map();
  private accountSwitcherEnabled: boolean;
  private accountSwitcherPrivacy: AccountSwitcherPrivacy;
  private knownAccounts: Map<string, KnownAccountDisplay> = new Map();
  private refreshPromise: Promise<ApiResponse<unknown>> | null = null;
  private onRefreshStart?: () => void;
  private onRefreshEnd?: () => void;
  private onAutoRefreshFailed?: (error: ApiError) => void;

  constructor(config: ScaleMuleConfig) {
    this.apiKey = config.apiKey;
    this.autoAnonymousId = config.autoAnonymousId !== false;
    this.applicationId = config.applicationId || null;
    this.baseUrl = config.baseUrl || GATEWAY_URLS[config.environment || 'prod'];
    this.realtimeUrl = config.realtimeUrl;
    this.debug = config.debug || false;
    this.storage = config.storage || createDefaultStorage();
    this.defaultTimeout = config.timeout || DEFAULT_TIMEOUT;
    this.maxRetries = config.retry?.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.backoffMs = config.retry?.backoffMs ?? DEFAULT_BACKOFF_MS;

    if (config.enableRateLimitQueue) {
      this.rateLimitQueue = new RateLimitQueue();
    }
    if (config.enableOfflineQueue) {
      this.offlineQueue = new OfflineQueue(this.storage);
      this.offlineQueue.setOnlineCallback(() => this.syncOfflineQueue());
    }
    this.multiSessionEnabled = config.enableMultiSession || false;
    this.accountSwitcherEnabled = config.enableAccountSwitcher || false;
    this.accountSwitcherPrivacy = config.accountSwitcherPrivacy || 'full';
    this.onRefreshStart = config.onRefreshStart;
    this.onRefreshEnd = config.onRefreshEnd;
    this.onAutoRefreshFailed = config.onAutoRefreshFailed;
  }

  // --------------------------------------------------------------------------
  // Session Management
  // --------------------------------------------------------------------------

  async initialize(): Promise<void> {
    const token = await this.storage.getItem(SESSION_STORAGE_KEY);
    const userId = await this.storage.getItem(USER_ID_STORAGE_KEY);
    if (token) this.sessionToken = token;
    if (userId) this.userId = userId;
    const wsId = await this.storage.getItem(WORKSPACE_STORAGE_KEY);
    if (wsId) this.workspaceId = wsId;

    // Load or mint anonymous_id via the instance-level single-flight which
    // wraps the shared helper. Reads canonical key first, falls back to the
    // legacy `sm_anonymous_id` left over by older `@scalemule/nextjs`
    // versions, and dual-writes during the migration window. See
    // ./anonymous-id.ts for the full contract.
    if (this.autoAnonymousId) await this.ensureAnonymousId();

    // Load session pool when multi-session is enabled
    if (this.multiSessionEnabled) {
      const poolJson = await this.storage.getItem(SESSION_POOL_KEY);
      if (poolJson) {
        try {
          const entries = JSON.parse(poolJson) as Record<string, import('./types').SessionPoolEntry>;
          this.sessionPool = new Map(Object.entries(entries));
        } catch {
          /* ignore corrupt pool data */
        }
      }
      // Migrate existing single session into pool if it exists
      if (token && userId && !this.sessionPool.has(userId)) {
        this.sessionPool.set(userId, {
          token,
          userId,
          email: '',
          addedAt: new Date().toISOString()
        });
        await this.persistSessionPool();
      }
      // Restore active account
      const activeId = await this.storage.getItem(ACTIVE_ACCOUNT_KEY);
      if (activeId && this.sessionPool.has(activeId)) {
        const entry = this.sessionPool.get(activeId)!;
        this.sessionToken = entry.token;
        this.userId = activeId;
      }
    }

    // Load known accounts when account switcher is enabled
    if (this.accountSwitcherEnabled) {
      const knownJson = await this.storage.getItem(KNOWN_ACCOUNTS_KEY);
      if (knownJson) {
        try {
          const entries = JSON.parse(knownJson) as Record<string, KnownAccountDisplay>;
          this.knownAccounts = new Map(Object.entries(entries));
          // Migration: re-apply privacy to all entries (cleans legacy full-PII data
          // when upgrading from 'full' to 'masked' or 'minimal')
          let changed = false;
          for (const [userId, entry] of this.knownAccounts) {
            const normalized = applyPrivacy(entry, this.accountSwitcherPrivacy);
            if (JSON.stringify(normalized) !== JSON.stringify(entry)) {
              this.knownAccounts.set(userId, normalized);
              changed = true;
            }
          }
          if (changed) {
            await this.persistKnownAccounts();
          }
        } catch {
          /* ignore corrupt data */
        }
      }
    }

    if (this.debug)
      console.log(
        '[ScaleMule] Initialized, session:',
        !!this.sessionToken,
        'anonymousId:',
        this.anonymousId,
        'poolSize:',
        this.sessionPool.size,
        'knownAccounts:',
        this.knownAccounts.size
      );
  }

  async setSession(token: string, userId: string): Promise<void> {
    this.sessionToken = token;
    this.userId = userId;
    await this.storage.setItem(SESSION_STORAGE_KEY, token);
    await this.storage.setItem(USER_ID_STORAGE_KEY, userId);
  }

  async clearSession(): Promise<void> {
    if (this.multiSessionEnabled && this.userId) {
      // Remove only the active account from the pool
      this.sessionPool.delete(this.userId);
      await this.persistSessionPool();
      // Switch to next available account if any
      const next = this.sessionPool.entries().next().value;
      if (next) {
        const [nextUserId, nextEntry] = next;
        this.sessionToken = nextEntry.token;
        this.userId = nextUserId;
        await this.storage.setItem(SESSION_STORAGE_KEY, nextEntry.token);
        await this.storage.setItem(USER_ID_STORAGE_KEY, nextUserId);
        await this.storage.setItem(ACTIVE_ACCOUNT_KEY, nextUserId);
        return;
      }
    }
    this.sessionToken = null;
    this.userId = null;
    this.workspaceId = null;
    await this.storage.removeItem(SESSION_STORAGE_KEY);
    await this.storage.removeItem(USER_ID_STORAGE_KEY);
    await this.storage.removeItem(WORKSPACE_STORAGE_KEY);
    await this.storage.removeItem(ACTIVE_ACCOUNT_KEY);
  }

  setAccessToken(token: string): void {
    this.sessionToken = token;
  }
  clearAccessToken(): void {
    this.sessionToken = null;
  }
  getSessionToken(): string | null {
    return this.sessionToken;
  }
  getApplicationId(): string | null {
    return this.applicationId;
  }
  getUserId(): string | null {
    return this.userId;
  }
  isAuthenticated(): boolean {
    return this.sessionToken !== null;
  }
  /**
   * Sync accessor for the cached anonymous ID. Returns `null` until either
   * `initialize()` has run or `ensureAnonymousId()` has been awaited at
   * least once. Use `ensureAnonymousId()` if you need a guaranteed value.
   */
  getAnonymousId(): string | null {
    return this.anonymousId;
  }

  /**
   * Lazy-mint or cache-then-return the anonymous ID.
   *
   * Always returns a usable string. Callers that need to attach the
   * `x-anonymous-id` header before `initialize()` has completed (rare —
   * usually only the very first unauthenticated request from a freshly
   * constructed client) should `await` this rather than relying on
   * `getAnonymousId()`.
   *
   * Concurrent callers receive the same in-flight promise — no risk of
   * two simultaneous first requests minting two distinct IDs.
   */
  async ensureAnonymousId(): Promise<string> {
    if (this.anonymousId) return this.anonymousId;
    if (!this.anonymousIdPromise) {
      this.anonymousIdPromise = ensureAnonymousId(this.storage)
        .then((id) => {
          this.anonymousId = id;
          return id;
        })
        .finally(() => {
          // Drop the promise reference now that the value is cached on
          // the instance — future calls hit the sync fast path above.
          this.anonymousIdPromise = null;
        });
    }
    return this.anonymousIdPromise;
  }
  isMultiSessionEnabled(): boolean {
    return this.multiSessionEnabled;
  }

  // --------------------------------------------------------------------------
  // Multi-Account Session Pool (Phase 2)
  // --------------------------------------------------------------------------

  /** Get all accounts in the session pool */
  getSessionPool(): import('./types').SessionPoolEntry[] {
    return Array.from(this.sessionPool.values());
  }

  /** Get the active account entry, or null */
  getActiveAccount(): import('./types').SessionPoolEntry | null {
    if (!this.userId) return null;
    return this.sessionPool.get(this.userId) || null;
  }

  /** Add an account to the session pool and set it as active */
  async addAccount(entry: import('./types').SessionPoolEntry): Promise<void> {
    this.sessionPool.set(entry.userId, entry);
    this.sessionToken = entry.token;
    this.userId = entry.userId;
    await this.storage.setItem(SESSION_STORAGE_KEY, entry.token);
    await this.storage.setItem(USER_ID_STORAGE_KEY, entry.userId);
    await this.storage.setItem(ACTIVE_ACCOUNT_KEY, entry.userId);
    await this.persistSessionPool();
  }

  /** Switch to a different account in the pool. Returns false if not found. */
  async switchAccount(userId: string): Promise<boolean> {
    const entry = this.sessionPool.get(userId);
    if (!entry) return false;
    this.sessionToken = entry.token;
    this.userId = userId;
    this.workspaceId = null;
    await this.storage.setItem(SESSION_STORAGE_KEY, entry.token);
    await this.storage.setItem(USER_ID_STORAGE_KEY, userId);
    await this.storage.setItem(ACTIVE_ACCOUNT_KEY, userId);
    await this.storage.removeItem(WORKSPACE_STORAGE_KEY);
    return true;
  }

  /** Remove a specific account from the pool */
  async removeAccount(userId: string): Promise<void> {
    this.sessionPool.delete(userId);
    await this.persistSessionPool();
    // If we removed the active account, switch to next
    if (this.userId === userId) {
      const next = this.sessionPool.entries().next().value;
      if (next) {
        await this.switchAccount(next[0]);
      } else {
        await this.clearSession();
      }
    }
  }

  /** Clear all accounts from the pool */
  async clearAllAccounts(): Promise<void> {
    this.sessionPool.clear();
    await this.storage.removeItem(SESSION_POOL_KEY);
    await this.storage.removeItem(ACTIVE_ACCOUNT_KEY);
    this.sessionToken = null;
    this.userId = null;
    this.workspaceId = null;
    await this.storage.removeItem(SESSION_STORAGE_KEY);
    await this.storage.removeItem(USER_ID_STORAGE_KEY);
    await this.storage.removeItem(WORKSPACE_STORAGE_KEY);
  }

  /** Persist session pool to storage */
  private async persistSessionPool(): Promise<void> {
    const obj: Record<string, import('./types').SessionPoolEntry> = {};
    for (const [k, v] of this.sessionPool) {
      obj[k] = v;
    }
    await this.storage.setItem(SESSION_POOL_KEY, JSON.stringify(obj));
  }

  // --------------------------------------------------------------------------
  // Account Switcher (Secure — metadata only, no tokens)
  // --------------------------------------------------------------------------

  isAccountSwitcherEnabled(): boolean {
    return this.accountSwitcherEnabled;
  }

  getAccountSwitcherPrivacy(): AccountSwitcherPrivacy {
    return this.accountSwitcherPrivacy;
  }

  /** Get all known accounts that have logged in on this device (privacy-transformed) */
  getKnownAccounts(): KnownAccountDisplay[] {
    return Array.from(this.knownAccounts.values());
  }

  /**
   * Record an account as "known" on this device.
   * Applies privacy transforms before storing — full email is never persisted
   * in masked/minimal modes. Evicts oldest accounts if over the cap.
   * Called automatically after successful login/register when account switcher is enabled.
   */
  async addKnownAccount(account: KnownAccount): Promise<void> {
    const display = applyPrivacy(account, this.accountSwitcherPrivacy);
    this.knownAccounts.set(account.userId, display);

    // Evict oldest accounts if over cap
    if (this.knownAccounts.size > MAX_KNOWN_ACCOUNTS) {
      const sorted = Array.from(this.knownAccounts.entries()).sort((a, b) =>
        (a[1].lastActiveAt || '').localeCompare(b[1].lastActiveAt || '')
      );
      while (this.knownAccounts.size > MAX_KNOWN_ACCOUNTS && sorted.length > 0) {
        const oldest = sorted.shift()!;
        this.knownAccounts.delete(oldest[0]);
      }
    }

    await this.persistKnownAccounts();
  }

  /** Remove a specific account from the known accounts list ("forget this account") */
  async removeKnownAccount(userId: string): Promise<void> {
    this.knownAccounts.delete(userId);
    await this.persistKnownAccounts();
  }

  /** Clear all known accounts ("forget all accounts on this device") */
  async clearKnownAccounts(): Promise<void> {
    this.knownAccounts.clear();
    await this.storage.removeItem(KNOWN_ACCOUNTS_KEY);
  }

  /** Persist known accounts to storage */
  private async persistKnownAccounts(): Promise<void> {
    const obj: Record<string, KnownAccountDisplay> = {};
    for (const [k, v] of this.knownAccounts) {
      obj[k] = v;
    }
    await this.storage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(obj));
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }
  getRealtimeUrl(): string {
    return this.realtimeUrl || this.baseUrl;
  }
  requiresRealtimeTicket(): boolean {
    return this.realtimeUrl !== undefined;
  }
  getApiKey(): string {
    return this.apiKey;
  }

  isOnline(): boolean {
    if (this.offlineQueue) return this.offlineQueue.online;
    return typeof navigator === 'undefined' || navigator.onLine;
  }

  getOfflineQueueLength(): number {
    return this.offlineQueue?.length || 0;
  }
  getRateLimitQueueLength(): number {
    return this.rateLimitQueue?.length || 0;
  }
  isRateLimited(): boolean {
    return this.rateLimitQueue?.isRateLimited || false;
  }

  setWorkspaceContext(id: string | null): void {
    this.workspaceId = id;
    if (id) {
      this.storage.setItem(WORKSPACE_STORAGE_KEY, id);
    } else {
      this.storage.removeItem(WORKSPACE_STORAGE_KEY);
    }
  }

  getWorkspaceId(): string | null {
    return this.workspaceId;
  }

  // --------------------------------------------------------------------------
  // Core Request Method
  // --------------------------------------------------------------------------

  async request<T>(
    path: string,
    init: {
      method?: string;
      body?: unknown;
      headers?: Record<string, string>;
      skipAuth?: boolean;
      timeout?: number;
      retries?: number;
      skipRetry?: boolean;
      preserveErrorData?: boolean;
      signal?: AbortSignal;
      isAutoRefresh?: boolean;
      onAutoRefreshFailed?: (error: ApiError) => void;
    } = {}
  ): Promise<ApiResponse<T>> {
    // Defence in depth: refuse traversal before anything is sent with this
    // client's API key. Service methods encode IDs with pathSegment().
    const unsafePath = findUnsafePathReason(path);
    if (unsafePath) {
      return { data: null, error: { code: INVALID_PATH, message: `Refused request: ${unsafePath}`, status: 400 } };
    }
    const url = `${this.baseUrl}${path}`;
    const method = (init.method || 'GET').toUpperCase();
    const timeout = init.timeout || this.defaultTimeout;
    const maxRetries = init.skipRetry ? 0 : (init.retries ?? this.maxRetries);
    const bodyStr =
      init.body !== undefined && init.body !== null
        ? typeof init.body === 'string'
          ? init.body
          : JSON.stringify(init.body)
        : undefined;

    let lastError: ApiError | null = null;
    // Keep private records out of HTTP caches and reject redirects before following them.
    const privateRecord = /^\/v1\/(?:health\/veterinary|insurance\/(?:policies|claims))\//.test(path);
    const commandHeaders = Object.keys(init.headers ?? {}).filter((k) => k.toLowerCase() === 'x-idempotency-key');
    if (commandHeaders.length > 1) throw new Error('Duplicate command key');
    const idempotencyKey =
      commandHeaders.length === 0 && ['POST', 'PUT', 'PATCH'].includes(method) ? generateIdempotencyKey() : null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      // Build headers (inside loop so sessionToken updates between retries)
      const headers: Record<string, string> = {
        'x-api-key': this.apiKey,
        'User-Agent': `ScaleMule-SDK-TypeScript/${SDK_VERSION}`,
        ...init.headers
      };
      // JSON bodies must declare their content type: fetch() defaults string
      // bodies to text/plain, which the platform's strict JSON extractors
      // reject with 400 SM-VAL-TYP-802. Explicit caller headers win.
      if (bodyStr !== undefined && !Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
        headers['Content-Type'] = 'application/json';
      }
      if (!init.skipAuth && this.sessionToken) {
        headers['Authorization'] = `Bearer ${this.sessionToken}`;
      }
      if (this.workspaceId) {
        headers['x-sm-workspace-id'] = this.workspaceId;
      }
      // Include anonymous_id header when not authenticated (for identity linking).
      // Lazy-mint if `initialize()` hasn't been awaited yet — this is the path
      // that fires on a brand-new visitor whose very first action is a register
      // or login call before any other SDK method has touched storage. The
      // instance-level single-flight on `ensureAnonymousId()` guarantees that a
      // burst of concurrent first requests all see the same minted value.
      if (
        this.autoAnonymousId &&
        !init.skipAuth &&
        !this.sessionToken &&
        !Object.keys(headers).some((key) => key.toLowerCase() === 'x-anonymous-id')
      ) {
        if (!this.anonymousId) {
          try {
            await this.ensureAnonymousId();
          } catch {
            /* storage unavailable — proceed without header, backend handles missing */
          }
        }
        if (this.anonymousId) {
          headers['x-anonymous-id'] = this.anonymousId;
        }
      }

      // A caller-owned command key remains unchanged, including on DELETE and refresh.
      if (idempotencyKey) headers['x-idempotency-key'] = idempotencyKey;

      // AbortController for timeout (compose with user signal if provided)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      // If user provided a signal, abort our controller when theirs fires
      if (init.signal) {
        if (init.signal.aborted) {
          clearTimeout(timeoutId);
          return { data: null, error: { code: 'aborted', message: 'Request aborted', status: 0 } };
        }
        init.signal.addEventListener('abort', () => controller.abort(), { once: true });
      }

      try {
        const response = await fetch(url, {
          ...(privateRecord
            ? { cache: 'no-store' as const, redirect: 'error' as const, referrerPolicy: 'no-referrer' as const }
            : {}),
          method,
          headers,
          body: bodyStr,
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        // Consume rotated session token if present
        const rotatedToken = response.headers.get('x-rotated-session-token');
        if (rotatedToken && this.sessionToken && this.userId) {
          this.setSession(rotatedToken, this.userId);
        }

        // Update rate limit queue from response headers
        if (this.rateLimitQueue) {
          this.rateLimitQueue.updateFromHeaders(response.headers);
        }

        // Parse response
        let responseData: RawApiResponse;
        const contentType = response.headers.get('Content-Type') || '';
        if (contentType.includes('application/json')) {
          responseData = await response.json();
        } else {
          const text = await response.text();
          try {
            responseData = JSON.parse(text);
          } catch {
            responseData = { message: text };
          }
        }

        // Handle error responses
        if (!response.ok || responseData?.success === false) {
          const error: ApiError = {
            code: responseData?.error?.code || responseData?.code || statusToErrorCode(response.status),
            message: responseData?.error?.message || responseData?.message || response.statusText,
            status: response.status,
            details: responseData?.error?.details || responseData?.details
          };

          // Additive Signals context. Every field is optional and only set when
          // the backend supplies it, so existing consumers see no shape change.
          const field = responseData?.error?.field;
          if (field !== undefined) error.field = field;

          const requestId = responseData?.meta?.request_id ?? response.headers.get('x-request-id') ?? undefined;
          if (requestId !== undefined) error.requestId = requestId;

          const traceId = responseData?.meta?.trace_id;
          if (traceId !== undefined) error.traceId = traceId;

          const retryable = responseData?.error?.retryable;
          if (retryable !== undefined) error.retryable = retryable;

          if (responseData?.error !== undefined) error.problem = responseData.error;

          // Handle 401 Unauthorized — trigger auto-refresh unless this is already a refresh request
          if (response.status === 401 && this.sessionToken && !init.isAutoRefresh) {
            if (this.debug) console.log('[ScaleMule] 401 received, attempting auto-refresh...');

            // Coalesce multiple 401s into a single refresh promise
            let isPrimaryRefresh = false;
            if (!this.refreshPromise) {
              isPrimaryRefresh = true;
              this.onRefreshStart?.();
              this.refreshPromise = (this as any).auth?.refreshSession
                ? (this as any).auth.refreshSession()
                : this.post('/auth/refresh', {}, { isAutoRefresh: true });
            }

            const currentRefreshPromise = this.refreshPromise;

            try {
              const refreshResult = await (currentRefreshPromise as Promise<ApiResponse<any>>);

              if (!refreshResult || refreshResult.error) {
                if (this.debug) console.log('[ScaleMule] Auto-refresh failed:', refreshResult?.error);
                const apiError = refreshResult?.error || {
                  code: 'refresh_failed',
                  message: 'Auto-refresh failed',
                  status: 400
                };
                init.onAutoRefreshFailed?.(apiError);
                this.onAutoRefreshFailed?.(apiError);
                return { data: null, error };
              }

              // Refresh succeeded — update session and retry the original request once
              if (this.debug) console.log('[ScaleMule] Auto-refresh succeeded, retrying original request...');
              const newToken = refreshResult.data?.session_token || refreshResult.data?.access_token;
              if (newToken) {
                this.sessionToken = newToken;
                if (this.userId) {
                  await this.storage.setItem(SESSION_STORAGE_KEY, newToken);
                }
              }
              // Reset the for-loop but don't count this as a retry attempt
              attempt--;
              continue;
            } finally {
              // Only the "primary" refresh request that created the promise clears it
              if (isPrimaryRefresh && this.refreshPromise === currentRefreshPromise) {
                this.refreshPromise = null;
                this.onRefreshEnd?.();
              }
            }
          }

          // Add retryAfter for rate limiting
          if (response.status === 429) {
            const retryAfter = response.headers.get('Retry-After');
            if (retryAfter) {
              error.details = { ...error.details, retryAfter: parseInt(retryAfter, 10) };
            }
          }

          // Retry on transient failures
          if (attempt < maxRetries && RETRYABLE_STATUS_CODES.has(response.status)) {
            lastError = error;
            const delay = getBackoffDelay(attempt, this.backoffMs);
            if (this.debug) {
              console.log(`[ScaleMule] Retry ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms`);
            }
            await sleep(delay);
            continue;
          }

          // Some refusals intentionally carry structured next-step data (for
          // example a 409 ownership challenge). Callers opt in and still get
          // the original error; ordinary requests retain the existing contract.
          return { data: init.preserveErrorData ? ((responseData?.data ?? null) as T | null) : null, error };
        }

        // Success — extract data from response
        // Backend may return { data: T } or just T at top level
        // The Data service returns bare documents as well as enveloped ones.
        // A document's own data field contains user fields, not the API payload.
        const bareDocument =
          typeof responseData?.id === 'string' &&
          typeof responseData.collection_id === 'string' &&
          responseData.success === undefined &&
          (method === 'GET' || method === 'POST' || method === 'PATCH') &&
          /^\/v1\/data\/[^/?]+\/documents(?:\/[^/?]+(?:\/conditional)?)?(?:\?|$)/.test(path);
        const data = !bareDocument && responseData?.data !== undefined ? responseData.data : responseData;
        return { data: data as T, error: null };
      } catch (err) {
        clearTimeout(timeoutId);

        const isAbort = err instanceof Error && err.name === 'AbortError';
        const error: ApiError = {
          code: isAbort ? (init.signal?.aborted ? 'aborted' : 'timeout') : 'network_error',
          message: err instanceof Error ? err.message : 'Network request failed',
          status: 0
        };

        // Retry on network errors (not user aborts)
        if (attempt < maxRetries && !init.signal?.aborted) {
          lastError = error;
          const delay = getBackoffDelay(attempt, this.backoffMs);
          if (this.debug) {
            console.log(`[ScaleMule] Retry ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms (${error.code})`);
          }
          await sleep(delay);
          continue;
        }

        return { data: null, error };
      }
    }

    return { data: null, error: lastError || { code: 'internal_error', message: 'Request failed', status: 0 } };
  }

  // --------------------------------------------------------------------------
  // HTTP Verb Shortcuts
  // --------------------------------------------------------------------------

  async get<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  async post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'POST', body });
  }

  async put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'PUT', body });
  }

  async patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'PATCH', body });
  }

  async del<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  // --------------------------------------------------------------------------
  // File Upload
  // --------------------------------------------------------------------------

  /**
   * Upload a file using multipart/form-data.
   *
   * Supports progress tracking via XMLHttpRequest (browser only).
   * Supports cancellation via AbortController signal.
   * Retries with exponential backoff on transient failures.
   */
  async upload<T>(
    path: string,
    file: File | Blob,
    additionalFields?: Record<string, string>,
    options?: RequestOptions & { onProgress?: (progress: number) => void }
  ): Promise<ApiResponse<T>> {
    // Sanitize filename
    const fileName = (file as File).name || 'file';
    const sanitizedName = sanitizeFilename(fileName);
    const sanitizedFile = sanitizedName !== fileName ? new File([file], sanitizedName, { type: file.type }) : file;

    const buildFormData = (): FormData => {
      const fd = new FormData();
      fd.append('file', sanitizedFile);
      if (additionalFields) {
        for (const [key, value] of Object.entries(additionalFields)) {
          fd.append(key, value);
        }
      }
      return fd;
    };

    const unsafePath = findUnsafePathReason(path);
    if (unsafePath) {
      return { data: null, error: { code: INVALID_PATH, message: `Refused upload: ${unsafePath}`, status: 400 } };
    }
    const url = `${this.baseUrl}${path}`;
    if (this.debug) console.log(`[ScaleMule] UPLOAD ${path}`);

    // Check if user aborted before starting
    if (options?.signal?.aborted) {
      return { data: null, error: { code: 'aborted', message: 'Upload aborted', status: 0 } };
    }

    // Use XMLHttpRequest for progress support in browser
    if (options?.onProgress && typeof XMLHttpRequest !== 'undefined') {
      return this.uploadWithXHR<T>(url, buildFormData, options.onProgress, options);
    }

    // Fetch-based upload with retry
    const maxRetries = options?.retries ?? this.maxRetries;
    let lastError: ApiError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = await this.uploadHeaders(options);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers,
          body: buildFormData(),
          signal: options?.signal
        });

        const data = await response.json();

        if (!response.ok) {
          const error: ApiError = {
            code: data?.error?.code || statusToErrorCode(response.status),
            message: data?.error?.message || data?.message || response.statusText,
            status: response.status,
            details: data?.error?.details
          };

          if (attempt < maxRetries && RETRYABLE_STATUS_CODES.has(response.status)) {
            lastError = error;
            await sleep(getBackoffDelay(attempt, this.backoffMs));
            continue;
          }
          return { data: null, error };
        }

        const result = data?.data !== undefined ? data.data : data;
        return { data: result as T, error: null };
      } catch (err) {
        if (options?.signal?.aborted) {
          return { data: null, error: { code: 'aborted', message: 'Upload aborted', status: 0 } };
        }
        lastError = {
          code: 'upload_error',
          message: err instanceof Error ? err.message : 'Upload failed',
          status: 0
        };
        if (attempt < maxRetries) {
          await sleep(getBackoffDelay(attempt, this.backoffMs));
          continue;
        }
      }
    }

    return { data: null, error: lastError || { code: 'upload_error', message: 'Upload failed', status: 0 } };
  }

  /** Preserve forwarded reader/auth context for both multipart transports. */
  private async uploadHeaders(options?: RequestOptions): Promise<Record<string, string>> {
    const headers: Record<string, string> = { 'x-api-key': this.apiKey, ...options?.headers };
    // The transport must generate the multipart boundary for the actual body.
    for (const name of Object.keys(headers)) {
      if (name.toLowerCase() === 'content-type') delete headers[name];
    }
    if (this.sessionToken) headers['Authorization'] = `Bearer ${this.sessionToken}`;
    if (this.workspaceId) headers['x-sm-workspace-id'] = this.workspaceId;
    if (
      this.autoAnonymousId &&
      !this.sessionToken &&
      !Object.keys(headers).some((key) => key.toLowerCase() === 'x-anonymous-id')
    ) {
      headers['x-anonymous-id'] = await this.ensureAnonymousId();
    }
    return headers;
  }

  /**
   * Single upload with XMLHttpRequest for progress tracking.
   * Supports abort via AbortSignal.
   */
  private async uploadWithXHR<T>(
    url: string,
    buildFormData: () => FormData,
    onProgress: (progress: number) => void,
    options?: RequestOptions
  ): Promise<ApiResponse<T>> {
    const signal = options?.signal;
    const maxRetries = options?.retries ?? this.maxRetries;
    let lastError: ApiError | null = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = await this.uploadHeaders(options);
      const result = await new Promise<ApiResponse<T>>((res) => {
        const xhr = new XMLHttpRequest();

        // Abort support
        if (signal) {
          if (signal.aborted) {
            res({ data: null, error: { code: 'aborted', message: 'Upload aborted', status: 0 } });
            return;
          }
          signal.addEventListener('abort', () => xhr.abort(), { once: true });
        }

        xhr.upload.addEventListener('progress', (event) => {
          if (event.lengthComputable) {
            onProgress(Math.round((event.loaded / event.total) * 100));
          }
        });

        xhr.addEventListener('load', () => {
          try {
            const data = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              const result = data?.data !== undefined ? data.data : data;
              res({ data: result as T, error: null });
            } else {
              res({
                data: null,
                error: {
                  code: data?.error?.code || statusToErrorCode(xhr.status),
                  message: data?.error?.message || data?.message || 'Upload failed',
                  status: xhr.status,
                  details: data?.error?.details
                }
              });
            }
          } catch {
            res({ data: null, error: { code: 'internal_error', message: 'Failed to parse response', status: 0 } });
          }
        });

        xhr.addEventListener('error', () => {
          res({ data: null, error: { code: 'upload_error', message: 'Upload failed', status: 0 } });
        });

        xhr.addEventListener('abort', () => {
          res({ data: null, error: { code: 'aborted', message: 'Upload aborted', status: 0 } });
        });

        xhr.open('POST', url);
        for (const [name, value] of Object.entries(headers)) {
          xhr.setRequestHeader(name, value);
        }
        xhr.send(buildFormData());
      });

      if (result.error === null) {
        return result;
      }

      // Check if retryable
      const isRetryable =
        result.error.code === 'upload_error' ||
        result.error.code === 'network_error' ||
        RETRYABLE_STATUS_CODES.has(result.error.status);

      if (result.error.code === 'aborted') {
        return result;
      }

      if (attempt < maxRetries && isRetryable) {
        lastError = result.error;
        onProgress(0); // Reset progress for retry
        await sleep(getBackoffDelay(attempt, this.backoffMs));
        continue;
      }

      return result;
    }

    return {
      data: null,
      error: lastError || { code: 'upload_error', message: 'Upload failed', status: 0 }
    };
  }

  // --------------------------------------------------------------------------
  // Offline Queue Sync
  // --------------------------------------------------------------------------

  private async syncOfflineQueue(): Promise<void> {
    if (!this.offlineQueue) return;

    const items = this.offlineQueue.getAll();
    if (this.debug && items.length > 0) {
      console.log(`[ScaleMule] Syncing ${items.length} offline requests`);
    }

    for (const item of items) {
      try {
        await this.request(item.path, {
          method: item.method,
          body: item.body ? JSON.parse(item.body) : undefined,
          skipRetry: true
        });
        await this.offlineQueue.remove(item.id);
      } catch {
        break; // Stop syncing if we hit an error
      }
    }
  }
}
