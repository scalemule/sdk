export { PHONE_COUNTRIES, PhoneCountry, PhoneNormalizationResult, composePhoneNumber, countryFlag, detectCountryFromE164, findPhoneCountryByCode, findPhoneCountryByDialCode, isValidE164Phone, normalizeAndValidatePhone, normalizePhoneNumber } from '@scalemule/ui/phone';
import { E as ExperimentAssignment } from './experiments-RH_CTd1R.mjs';
export { a as EXPERIMENTS_PROPERTY, b as EXPERIMENT_EXPOSED_EVENT, c as ExperimentAssignments, d as ExperimentEvaluationLike, M as MAX_EXPERIMENTS_PER_EVENT, e as experimentVariant, f as exposureEvent, g as exposureStorageKey, i as isExperimentKey, h as isVariantKey, n as normalizeExperiments, w as withExperiments } from './experiments-RH_CTd1R.mjs';
import { ScaleMuleAi, SummarizeInput, SummarizeOptions, AiResult, SummarizeResult, AiRequestOptions, AiRun } from '@scalemule/ai';
export { CreateRunInput as AiCreateRunInput, EventsOptions as AiEventsOptions, AiError as AiFacadeErrorShape, AiRequestOptions, AiResult, AiRun, AiRunError, AiRunEvent, AiRunStatus, WaitOptions as AiWaitOptions, SummarizeInput, SummarizeOptions, SummarizeOutput, SummarizeResult } from '@scalemule/ai';
import { D as DailyAppPick } from './pick-Bu1cmYx-.mjs';

/**
 * ScaleMule SDK Types
 *
 * Core type definitions for the { data, error } response contract,
 * standardized error codes, and pagination.
 */
/**
 * Universal response type for all SDK methods.
 *
 * On success: { data: T, error: null }
 * On failure: { data: null, error: ApiError }
 *
 * Error is always present in the type (null when success).
 * Data is always present in the type (null when failure).
 * No exceptions thrown for expected API errors (4xx).
 */
type ApiResponse<T> = {
    data: T | null;
    error: ApiError | null;
};
/**
 * Standardized API error with machine-readable code.
 *
 * Codes are lowercase, underscore-separated identifiers.
 * The `details` field carries context-specific data like
 * field-level validation errors or rate limit reset times.
 */
type ApiError = {
    /** Machine-readable error code (e.g., 'not_found', 'rate_limited') */
    code: string;
    /** Human-readable error message */
    message: string;
    /** HTTP status code */
    status: number;
    /** Additional context (field errors, retryAfter, etc.) */
    details?: Record<string, unknown>;
    /**
     * Name of the input field this error is about, when the backend
     * attributes it to one (e.g., 'email'). Used by ScaleMule Signals to
     * route the message to the owning form control instead of a toast.
     */
    field?: string;
    /**
     * Correlation id for this request. Taken from the response envelope
     * (`meta.request_id`) and falling back to the `x-request-id` response
     * header echoed by the gateway.
     */
    requestId?: string;
    /** Distributed-trace id, when the backend supplies `meta.trace_id`. */
    traceId?: string;
    /** Backend hint that retrying the same request may succeed. */
    retryable?: boolean;
    /**
     * The raw `error` object from the response body, unmodified. Escape hatch
     * for consumers (such as `@scalemule/signals` `fromError`) that need
     * fields the SDK does not model yet.
     */
    problem?: unknown;
};
/**
 * Paginated response envelope.
 * Used by all methods that return lists.
 */
type PaginatedResponse<T> = {
    data: T[];
    metadata: PaginationMetadata;
    error: ApiError | null;
};
/**
 * Pagination metadata returned with every list response.
 */
type PaginationMetadata = {
    total: number;
    totalPages: number;
    page: number;
    perPage: number;
    /** Reserved for future cursor-based pagination */
    nextCursor?: string;
};
/**
 * Pagination request parameters.
 * Accepted by any paginated method.
 */
type PaginationParams = {
    page?: number;
    perPage?: number;
};
/**
 * Standardized error codes used across all services.
 *
 * These are the machine-readable `code` values on ApiError.
 * Services may also return service-specific codes beyond these.
 */
declare const ErrorCodes: {
    readonly UNAUTHORIZED: "unauthorized";
    readonly FORBIDDEN: "forbidden";
    readonly NOT_FOUND: "not_found";
    readonly CONFLICT: "conflict";
    readonly VALIDATION_ERROR: "validation_error";
    readonly RATE_LIMITED: "rate_limited";
    readonly QUOTA_EXCEEDED: "quota_exceeded";
    readonly INTERNAL_ERROR: "internal_error";
    readonly NETWORK_ERROR: "network_error";
    readonly TIMEOUT: "timeout";
    readonly ABORTED: "aborted";
    readonly FILE_SCANNING: "file_scanning";
    readonly FILE_THREAT: "file_threat";
    readonly FILE_QUARANTINED: "file_quarantined";
    readonly UPLOAD_ERROR: "upload_error";
};
type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];
/**
 * Storage adapter interface for session persistence.
 * Supports both sync (localStorage) and async (AsyncStorage) implementations.
 */
interface StorageAdapter {
    getItem(key: string): string | null | Promise<string | null>;
    setItem(key: string, value: string): void | Promise<void>;
    removeItem(key: string): void | Promise<void>;
}
/**
 * Configuration for the ScaleMule client.
 */
interface ScaleMuleConfig {
    /** API key (publishable key for browser, secret key for server) */
    apiKey: string;
    /** Application ID — required for realtime features (WebSocket auth, notifications) */
    applicationId?: string;
    /** Base URL for API requests. Overrides environment preset. */
    baseUrl?: string;
    /** Public gateway for WebSockets when HTTP uses a same-origin cookie proxy.
     * When set, realtime requires a successful ticket exchange; bearer fallback is disabled. */
    realtimeUrl?: string;
    /** Environment preset ('dev' or 'prod'). Defaults to 'prod'. */
    environment?: 'dev' | 'prod';
    /** Set false for shared server clients. Explicit reader headers still pass through. */
    autoAnonymousId?: boolean;
    /** Retry configuration for transient failures */
    retry?: {
        /** Max retry attempts (default: 2) */
        maxRetries?: number;
        /** Base delay between retries in ms (default: 300) */
        backoffMs?: number;
    };
    /** Request timeout in ms (default: 30000) */
    timeout?: number;
    /** Enable debug logging to console */
    debug?: boolean;
    /** Custom storage adapter for session persistence */
    storage?: StorageAdapter;
    /** Enable rate limit queue — auto-queues requests when rate limited */
    enableRateLimitQueue?: boolean;
    /** Enable offline queue — queues requests when offline, syncs on reconnect */
    enableOfflineQueue?: boolean;
    /** Enable multi-account session pool (Google Account Chooser style). Default: false */
    enableMultiSession?: boolean;
    /**
     * Enable the account switcher — remembers which accounts have logged in on
     * this device so users can pick an account and re-authenticate.
     *
     * Unlike enableMultiSession, this stores **no tokens** for inactive accounts.
     * Only display metadata (email, name, avatar) is persisted.
     * Switching accounts always requires re-authentication.
     *
     * Default: false
     */
    enableAccountSwitcher?: boolean;
    /**
     * Privacy level for the account switcher.
     *
     * Controls how much identifying information is stored for inactive accounts:
     * - `'full'`    — Full email, name, avatar stored (like Google). Default.
     * - `'masked'`  — Email masked (j***@g***.com), name shows initial only, no avatar.
     *                  Masked at write time — the full email is never persisted.
     * - `'minimal'` — Only userId and provider stored. No PII at all.
     *
     * Privacy downgrades are lossy: switching from minimal/masked to full cannot
     * recover stripped fields for existing entries until those accounts log in again.
     */
    accountSwitcherPrivacy?: AccountSwitcherPrivacy;
    /** Callback when a 401 auto-refresh starts */
    onRefreshStart?: () => void;
    /** Callback when a 401 auto-refresh finishes */
    onRefreshEnd?: () => void;
    /** Callback when a 401 auto-refresh fails */
    onAutoRefreshFailed?: (error: ApiError) => void;
}
/**
 * A session entry in the multi-account session pool.
 */
interface SessionPoolEntry {
    token: string;
    userId: string;
    email: string;
    fullName?: string;
    avatarUrl?: string;
    expiresAt?: string;
    addedAt: string;
}
/**
 * A remembered account for the account switcher.
 *
 * Contains display metadata only — NO tokens or session data.
 * Switching to a known account requires re-authentication.
 * This is the secure alternative to SessionPoolEntry which stores tokens.
 */
interface KnownAccount {
    /** User ID */
    userId: string;
    /** Email address (used for login pre-fill) */
    email: string;
    /** Display name */
    fullName?: string;
    /** Avatar URL */
    avatarUrl?: string;
    /** How the user last authenticated ('email', 'google', 'apple', etc.) */
    provider?: string;
    /** ISO timestamp of last successful login on this device */
    lastActiveAt: string;
}
/**
 * Privacy level for the account switcher.
 */
type AccountSwitcherPrivacy = 'full' | 'masked' | 'minimal';
/**
 * A known account after privacy transforms have been applied.
 *
 * This is what gets stored and returned to the UI. In 'masked' mode, email
 * is partially masked and avatarUrl is stripped. In 'minimal' mode, all PII
 * is stripped and only userId/provider/displayLabel/colorIndex remain.
 */
interface KnownAccountDisplay {
    userId: string;
    /** Masked or full email, absent in 'minimal' mode */
    email?: string;
    /** Full name, first initial, or absent depending on privacy mode */
    fullName?: string;
    /** Avatar URL, absent in 'masked' and 'minimal' modes */
    avatarUrl?: string;
    /** Authentication provider ('email', 'google', etc.) */
    provider?: string;
    /** ISO timestamp of last successful login on this device */
    lastActiveAt: string;
    /** Display label for 'minimal' mode (constant "Account") */
    displayLabel?: string;
    /** Stable color index derived from userId hash (0-7), for avatar circles */
    colorIndex?: number;
}
/**
 * Per-request options that override client defaults.
 */
interface RequestOptions {
    /** Skip adding auth headers (for public endpoints) */
    skipAuth?: boolean;
    /** Custom timeout in ms for this request */
    timeout?: number;
    /** Number of retry attempts for this request */
    retries?: number;
    /** Skip retries entirely for this request */
    skipRetry?: boolean;
    /** Retain the API envelope's data alongside an error (for ownership/MFA challenges). Errors still require handling. */
    preserveErrorData?: boolean;
    /** User-provided AbortSignal for cancellation */
    signal?: AbortSignal;
    /** Additional headers for this request */
    headers?: Record<string, string>;
    /** Client context to forward end-user info (IP, UA, etc.) in server-to-server calls */
    clientContext?: ClientContext;
    /** Internal flag to prevent infinite refresh loops */
    isAutoRefresh?: boolean;
}
/**
 * End-user context for server-to-server calls.
 *
 * When your server proxies requests to ScaleMule (e.g., from a Next.js API route),
 * pass this so ScaleMule records the real end-user's information instead of your
 * server's IP and user agent.
 *
 * Use `extractClientContext()` to build this from an incoming request.
 */
interface ClientContext {
    /** End-user IP address */
    ip?: string;
    /** End-user browser User-Agent */
    userAgent?: string;
    /** End-user device fingerprint */
    deviceFingerprint?: string;
    /** HTTP Referer header from the end-user's request */
    referrer?: string;
    /**
     * End-user anonymous visitor ID, forwarded as `x-anonymous-id`. Set on
     * unauthenticated requests so the backend can link the visitor's pre-auth
     * activity to a registered user on login/register. Populated automatically
     * by `extractClientContext()` when the upstream request carries the header.
     */
    anonymousId?: string;
}

declare class ScaleMuleClient {
    private apiKey;
    private applicationId;
    private baseUrl;
    private realtimeUrl?;
    private debug;
    private storage;
    private defaultTimeout;
    private maxRetries;
    private backoffMs;
    private sessionToken;
    private userId;
    private rateLimitQueue;
    private offlineQueue;
    private workspaceId;
    private readonly autoAnonymousId;
    private anonymousId;
    private anonymousIdPromise;
    private multiSessionEnabled;
    private sessionPool;
    private accountSwitcherEnabled;
    private accountSwitcherPrivacy;
    private knownAccounts;
    private refreshPromise;
    private onRefreshStart?;
    private onRefreshEnd?;
    private onAutoRefreshFailed?;
    constructor(config: ScaleMuleConfig);
    initialize(): Promise<void>;
    setSession(token: string, userId: string): Promise<void>;
    clearSession(): Promise<void>;
    setAccessToken(token: string): void;
    clearAccessToken(): void;
    getSessionToken(): string | null;
    getApplicationId(): string | null;
    getUserId(): string | null;
    isAuthenticated(): boolean;
    /**
     * Sync accessor for the cached anonymous ID. Returns `null` until either
     * `initialize()` has run or `ensureAnonymousId()` has been awaited at
     * least once. Use `ensureAnonymousId()` if you need a guaranteed value.
     */
    getAnonymousId(): string | null;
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
    ensureAnonymousId(): Promise<string>;
    isMultiSessionEnabled(): boolean;
    /** Get all accounts in the session pool */
    getSessionPool(): SessionPoolEntry[];
    /** Get the active account entry, or null */
    getActiveAccount(): SessionPoolEntry | null;
    /** Add an account to the session pool and set it as active */
    addAccount(entry: SessionPoolEntry): Promise<void>;
    /** Switch to a different account in the pool. Returns false if not found. */
    switchAccount(userId: string): Promise<boolean>;
    /** Remove a specific account from the pool */
    removeAccount(userId: string): Promise<void>;
    /** Clear all accounts from the pool */
    clearAllAccounts(): Promise<void>;
    /** Persist session pool to storage */
    private persistSessionPool;
    isAccountSwitcherEnabled(): boolean;
    getAccountSwitcherPrivacy(): AccountSwitcherPrivacy;
    /** Get all known accounts that have logged in on this device (privacy-transformed) */
    getKnownAccounts(): KnownAccountDisplay[];
    /**
     * Record an account as "known" on this device.
     * Applies privacy transforms before storing — full email is never persisted
     * in masked/minimal modes. Evicts oldest accounts if over the cap.
     * Called automatically after successful login/register when account switcher is enabled.
     */
    addKnownAccount(account: KnownAccount): Promise<void>;
    /** Remove a specific account from the known accounts list ("forget this account") */
    removeKnownAccount(userId: string): Promise<void>;
    /** Clear all known accounts ("forget all accounts on this device") */
    clearKnownAccounts(): Promise<void>;
    /** Persist known accounts to storage */
    private persistKnownAccounts;
    getBaseUrl(): string;
    getRealtimeUrl(): string;
    requiresRealtimeTicket(): boolean;
    getApiKey(): string;
    isOnline(): boolean;
    getOfflineQueueLength(): number;
    getRateLimitQueueLength(): number;
    isRateLimited(): boolean;
    setWorkspaceContext(id: string | null): void;
    getWorkspaceId(): string | null;
    request<T>(path: string, init?: {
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
    }): Promise<ApiResponse<T>>;
    get<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>>;
    post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>>;
    put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>>;
    patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>>;
    del<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>>;
    /**
     * Upload a file using multipart/form-data.
     *
     * Supports progress tracking via XMLHttpRequest (browser only).
     * Supports cancellation via AbortController signal.
     * Retries with exponential backoff on transient failures.
     */
    upload<T>(path: string, file: File | Blob, additionalFields?: Record<string, string>, options?: RequestOptions & {
        onProgress?: (progress: number) => void;
    }): Promise<ApiResponse<T>>;
    /** Preserve forwarded reader/auth context for both multipart transports. */
    private uploadHeaders;
    /**
     * Single upload with XMLHttpRequest for progress tracking.
     * Supports abort via AbortSignal.
     */
    private uploadWithXHR;
    private syncOfflineQueue;
}

type PrivateDomain = 'health/veterinary' | 'insurance/policies' | 'insurance/claims';
interface RecordScope {
    id: string;
    subject: string;
    revision: number;
}
interface PrivateEntry {
    title: string;
    kind: string;
    fields: Record<string, string>;
}
interface EntryVersion {
    id: string;
    revision: number;
    etag: string;
    entry: PrivateEntry;
}
interface RecordPage {
    scope: RecordScope;
    entries: EntryVersion[];
    next: string | null;
}
interface CommandResult {
    id: string;
    scope_id: string;
    revision: number;
    etag: string;
}
interface RecordCapabilities {
    mode: 'disabled' | 'read_only' | 'read_write';
    contract: number;
    documents: string;
    releases: string;
}
/** Persist the result before issuing a mutation. Reuse only for the identical command. */
declare function privateCommandId(): string;
declare class PrivateRecordsService {
    private readonly client;
    private readonly root;
    private readonly base;
    constructor(client: ScaleMuleClient, domain: PrivateDomain);
    capabilities(): Promise<ApiResponse<RecordCapabilities>>;
    find(subject: string): Promise<ApiResponse<{
        scope: RecordScope | null;
    }>>;
    lookup(operation: string): Promise<ApiResponse<CommandResult>>;
    private mutate;
    private veterinary;
    receivingCode(): Promise<ApiResponse<{
        code: string;
        valid_seconds: number;
    }>>;
    inbox(): Promise<ApiResponse<{
        items: {
            id: string;
            tag: string;
        }[];
    }>>;
    openSummary(release: string): Promise<ApiResponse<{
        label: string;
        day: string;
        due: string;
        tag: string;
        source: string;
    }>>;
    shareVaccine(scope: string, record: EntryVersion, recipient: string, minutes: 15 | 60 | 1440, key: string): Promise<ApiResponse<CommandResult>>;
    activeShares(scope: string): Promise<ApiResponse<{
        items: {
            id: string;
            entry: string;
            tag: string;
            expires: string;
            opened: string | null;
            opens: number;
        }[];
    }>>;
    revokeVaccine(scope: string, release: string, key: string): Promise<ApiResponse<CommandResult>>;
    create(subject: string, key: string): Promise<ApiResponse<CommandResult>>;
    page(scope: RecordScope, after?: string): Promise<ApiResponse<RecordPage>>;
    history(scope: string, record: string): Promise<ApiResponse<RecordPage>>;
    save(scope: string, record: string, entry: PrivateEntry, key: string, revision?: number): Promise<ApiResponse<CommandResult>>;
    remove(scope: string, record: string, revision: number, key: string): Promise<ApiResponse<CommandResult>>;
    erase(scope: string, revision: number, key: string): Promise<ApiResponse<CommandResult>>;
}

/**
 * Client Context Utilities (Framework-Agnostic)
 *
 * Extract end-user context from incoming HTTP requests and convert it
 * to X-Client-* headers for forwarding to ScaleMule.
 *
 * Works with any server framework: Express, Fastify, Hono, raw Node.js
 * http.IncomingMessage, Next.js, etc.
 *
 * For Next.js-specific helpers (App Router `NextRequest`, Pages Router
 * `NextApiRequest`), see `@scalemule/nextjs/server` which re-exports
 * these utilities plus Next.js-typed wrappers.
 */

/**
 * Minimal interface for an incoming HTTP request.
 *
 * Covers Node.js `http.IncomingMessage`, Express `Request`, Fastify
 * `FastifyRequest`, and similar. Headers are a plain object where values
 * can be `string`, `string[]`, or `undefined` (Node.js convention).
 */
interface IncomingRequestLike {
    headers: Record<string, string | string[] | undefined>;
    socket?: {
        remoteAddress?: string;
    };
}
/**
 * Accept one bare address, as required by the gateway. Keep this portable
 * across Node, edge and browser bundles. Reject hostnames, ports and zones.
 */
declare function validateIP(ip: string | undefined | null): string | undefined;
/**
 * Extract end-user context from an incoming HTTP request.
 *
 * IP extraction priority (same chain as `@scalemule/nextjs`):
 *   1. CF-Connecting-IP       (Cloudflare)
 *   2. DO-Connecting-IP       (DigitalOcean)
 *   3. X-Real-IP              (nginx / DO K8s ingress)
 *   4. X-Forwarded-For        (first IP — standard proxy header)
 *   5. X-Vercel-Forwarded-For (Vercel)
 *   6. True-Client-IP         (Akamai / Cloudflare Enterprise)
 *   7. socket.remoteAddress   (direct connection fallback)
 *
 * @example
 * ```typescript
 * // Express
 * import { extractClientContext } from '@scalemule/sdk'
 * app.post('/upload', async (req, res) => {
 *   const ctx = extractClientContext(req)
 *   const result = await sm.storage.upload(file, { clientContext: ctx })
 * })
 * ```
 */
declare function extractClientContext(request: IncomingRequestLike): ClientContext;
/**
 * Convert a `ClientContext` into request headers for ScaleMule.
 *
 * `x-sm-forwarded-client-ip` is the authenticated server-side forwarding header
 * consumed by the gateway to derive trusted downstream IP context.
 *
 * We also keep the legacy `X-Client-*` headers during rollout for backward
 * compatibility with older gateway/service deployments.
 *
 * Used internally by `ServiceModule.resolveOptions()`. You normally don't
 * need to call this directly — just pass `clientContext` in `RequestOptions`.
 */
declare function buildClientContextHeaders(context: ClientContext | undefined): Record<string, string>;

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

/**
 * Canonical browser storage keys owned by `@scalemule/sdk`. Other packages
 * MUST import these rather than redeclare their own strings.
 */
declare const STORAGE_KEYS: {
    readonly SESSION: "scalemule_session";
    readonly USER_ID: "scalemule_user_id";
    readonly WORKSPACE_ID: "scalemule_workspace_id";
    readonly ANONYMOUS_ID: "scalemule_anonymous_id";
    readonly SESSION_POOL: "scalemule_session_pool";
    readonly ACTIVE_ACCOUNT: "scalemule_active_account";
    readonly KNOWN_ACCOUNTS: "scalemule_known_accounts";
    readonly OFFLINE_QUEUE: "scalemule_offline_queue";
};
/**
 * Legacy anonymous-ID keys read for migration. Drop entries from this list
 * once we're confident no shipping client still writes them.
 *
 * - `sm_anonymous_id`: previously minted by the `useAnalytics` hook in
 *   `@scalemule/nextjs` versions prior to the consolidation.
 */
declare const LEGACY_ANONYMOUS_ID_KEYS: readonly string[];
/** UUIDv4 generator with a graceful fallback for environments without `crypto.randomUUID`. */
declare function generateAnonymousId(): string;
/**
 * Sync-style read of the canonical anonymous-ID without minting.
 *
 * Returns `null` if storage hasn't been touched yet. Useful when you want
 * to check "is there already a cached ID" without triggering an async
 * write. For the create-if-missing path, use `ensureAnonymousId()`.
 */
declare function readAnonymousId(storage: StorageAdapter): Promise<string | null>;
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
declare function ensureAnonymousId(storage: StorageAdapter): Promise<string>;

/**
 * ServiceModule Base Class
 *
 * Abstract base that all service modules (auth, storage, etc.) extend.
 * Provides typed HTTP methods that delegate to ScaleMuleClient and
 * auto-normalize responses into the { data, error } contract.
 *
 * Pagination: The `list()` method normalizes backend pagination responses
 * into the standard PaginatedResponse<T> envelope.
 */

declare abstract class ServiceModule {
    protected client: ScaleMuleClient;
    protected abstract basePath: string;
    constructor(client: ScaleMuleClient);
    /**
     * Merge `clientContext` from RequestOptions into `headers`.
     * Explicit headers take precedence over context-derived ones.
     */
    private resolveOptions;
    protected _get<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>>;
    protected post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>>;
    protected put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>>;
    protected patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<ApiResponse<T>>;
    protected del<T>(path: string, options?: RequestOptions): Promise<ApiResponse<T>>;
    /**
     * Fetch a paginated list from the backend.
     *
     * Normalizes varying backend pagination shapes into the standard
     * PaginatedResponse<T> envelope. Supports backends that return:
     *   - { data: T[], metadata: { total, ... } }           (preferred)
     *   - { items: T[], total, page, per_page }              (legacy)
     *   - T[]                                                (bare array)
     *
     * Extra params beyond page/perPage are forwarded as query string parameters.
     */
    protected _list<T>(path: string, params?: Record<string, unknown>, options?: RequestOptions): Promise<PaginatedResponse<T>>;
    protected _upload<T>(path: string, file: File | Blob, additionalFields?: Record<string, string>, options?: RequestOptions & {
        onProgress?: (progress: number) => void;
    }): Promise<ApiResponse<T>>;
    /**
     * Append query parameters to a relative path.
     * Use with verb methods: `this.get(this.withQuery('/items', { status: 'active' }))`
     * Does NOT add basePath — the verb methods handle that.
     */
    protected withQuery(path: string, params?: Record<string, unknown>): string;
}

/** Thrown (before any network call) when an ID cannot be a single path segment. */
declare class ScaleMulePathError extends Error {
    readonly code = "invalid_path_segment";
    readonly status = 400;
    constructor(message: string);
}
/**
 * Validate one ID / name and return it percent-encoded as a single path segment.
 *
 * Refused: non-string (finite integers are allowed), empty, `.`, `..`, and any
 * value containing `/`, `\`, `%` (so pre-encoded `%2F`, `%2E`, `%5C` and
 * double-encoded `%252F` cannot smuggle a separator), `?`, `#` or a control
 * character. Unicode IDs are allowed and encoded.
 *
 * @throws ScaleMulePathError
 */
declare function pathSegment(value: unknown, name?: string): string;
/**
 * Return why a request path is unsafe, or null when it is fine.
 *
 * Only the path part (before `?` / `#`) is checked. Refuses `.` / `..`
 * segments, backslashes, control characters, and encoded dot, slash or
 * backslash (`%2e`, `%2f`, `%5c`, also double-encoded `%252e` ...), none of
 * which `pathSegment()` ever produces.
 */
declare function findUnsafePathReason(path: string): string | null;

/**
 * Auth Service Module
 *
 * Full auth service with nested sub-APIs:
 *   auth.mfa.*          — Multi-factor authentication
 *   auth.sessions.*     — Session management
 *   auth.devices.*      — Device trust/block
 *   auth.loginHistory.* — Login history & activity
 */

interface AuthUser {
    id: string;
    email: string;
    email_verified: boolean;
    phone?: string;
    phone_verified: boolean;
    full_name?: string;
    username?: string;
    avatar_url?: string;
    status: string;
    created_at: string;
}
interface LoginDeviceInfo {
    id: string;
    name: string;
    trust_level: string;
    is_new: boolean;
}
interface LoginRiskInfo {
    score: number;
    action: string;
    factors: string[];
    action_required?: boolean;
}
interface AuthSession {
    session_token: string;
    user: AuthUser;
    expires_at: string;
    absolute_expires_at: string;
    access_token?: string;
    refresh_token?: string;
    access_token_expires_in?: number;
    device?: LoginDeviceInfo;
    risk?: LoginRiskInfo;
}
interface SessionInfo {
    id: string;
    ip_address?: string;
    user_agent?: string;
    device: string;
    created_at: string;
    last_active_at: string;
    is_current: boolean;
}
interface DeviceInfo {
    id: string;
    device_name?: string;
    trust_level: string;
    successful_logins: number;
    last_successful_login?: string;
    last_ip?: string;
    last_country?: string;
    last_city?: string;
    is_blocked: boolean;
    is_current: boolean;
    created_at: string;
}
interface MfaStatus {
    mfa_enabled: boolean;
    mfa_method?: string;
    totp_configured: boolean;
    sms_configured: boolean;
    email_configured: boolean;
    backup_codes_remaining: number;
    allowed_methods: string[];
    mfa_required: boolean;
    requirement_source: string;
}
interface TotpSetup {
    secret: string;
    qr_code_uri: string;
    issuer: string;
    account_name: string;
}
interface BackupCodes {
    backup_codes: string[];
    message: string;
}
interface LoginHistoryEntry {
    id: string;
    login_method: string;
    success: boolean;
    failure_reason?: string;
    risk_score: number;
    risk_action: string;
    device?: {
        id?: string;
        name: string;
        user_agent?: string;
    };
    location?: {
        ip_address: string;
        country?: string;
        city?: string;
    };
    created_at: string;
}
interface LoginActivitySummary {
    total_logins_30d: number;
    successful_logins_30d: number;
    failed_logins_30d: number;
    unique_devices: number;
    unique_locations: number;
    high_risk_logins_30d: number;
    last_login?: string;
    last_failed_login?: string;
}
interface OAuthUrl {
    url: string;
    state?: string;
}
interface OAuthProvider {
    provider: string;
    provider_email?: string;
    linked_at: string;
}
interface DataExport {
    user: {
        id: string;
        email: string;
        email_verified: boolean;
        phone?: string;
        phone_verified: boolean;
        full_name?: string;
        username?: string;
        avatar_url?: string;
        status: string;
        created_at: string;
    };
    sessions: Array<{
        id: string;
        ip_address?: string;
        user_agent?: string;
        created_at: string;
        expires_at: string;
    }>;
    oauth_providers: Array<{
        provider: string;
        provider_email?: string;
        linked_at: string;
    }>;
    exported_at: string;
}
/** Summary fields returned by the user-directory list endpoint. */
interface DirectoryUser {
    id: string;
    sm_application_id: string;
    email?: string;
    email_verified: boolean;
    phone?: string;
    phone_verified: boolean;
    full_name?: string;
    avatar_url?: string;
    status: string;
    created_at: string;
    last_login_at?: string;
    login_count: number;
    auth_methods: string[];
}
/** Detailed user record returned by the user-directory get-by-id endpoint. */
interface DirectoryUserDetail {
    id: string;
    sm_application_id: string;
    email?: string;
    email_verified: boolean;
    phone?: string;
    phone_verified: boolean;
    full_name?: string;
    username?: string;
    avatar_url?: string;
    status: string;
    created_at: string;
    locale?: string;
    time_zone?: string;
    auth_methods: string[];
}
interface DirectoryUsersListResponse {
    users: DirectoryUser[];
    total: number;
}
interface SearchUsersParams {
    /** Substring match against email or full_name. */
    search?: string;
    /** Filter by user status (e.g. "active"). */
    status?: string;
    /** Filter by email verification state. */
    email_verified?: boolean;
    /** Filter by phone verification state. */
    phone_verified?: boolean;
    /** 1-indexed page. Server returns 50 results per page (non-configurable). */
    page?: number;
}
declare class AuthMfaApi extends ServiceModule {
    protected basePath: string;
    getStatus(): Promise<ApiResponse<MfaStatus>>;
    setupTotp(): Promise<ApiResponse<TotpSetup>>;
    verifySetup(data: {
        code: string;
    }): Promise<ApiResponse<{
        success: boolean;
        backup_codes: string[];
        message: string;
    }>>;
    enableSms(): Promise<ApiResponse<{
        success: boolean;
        message: string;
        phone_last_digits: string;
    }>>;
    enableEmail(): Promise<ApiResponse<{
        success: boolean;
        message: string;
        email_masked: string;
    }>>;
    disable(data: {
        password: string;
        code?: string;
    }): Promise<ApiResponse<{
        success: boolean;
        message: string;
    }>>;
    regenerateBackupCodes(): Promise<ApiResponse<BackupCodes>>;
    sendCode(data: {
        pending_token: string;
        method: 'sms' | 'email';
    }): Promise<ApiResponse<{
        success: boolean;
        message: string;
        expires_in_seconds: number;
    }>>;
    verify(data: {
        pending_token: string;
        code: string;
        method?: 'totp' | 'sms' | 'email' | 'backup_code';
    }): Promise<ApiResponse<AuthSession>>;
}
declare class AuthSessionsApi extends ServiceModule {
    protected basePath: string;
    list(): Promise<ApiResponse<SessionInfo[]>>;
    revoke(sessionId: string): Promise<ApiResponse<{
        revoked: boolean;
    }>>;
    revokeAll(): Promise<ApiResponse<{
        revoked_count: number;
    }>>;
}
declare class AuthDevicesApi extends ServiceModule {
    protected basePath: string;
    list(): Promise<ApiResponse<DeviceInfo[]>>;
    trust(deviceId: string): Promise<ApiResponse<DeviceInfo>>;
    block(deviceId: string): Promise<ApiResponse<DeviceInfo>>;
    delete(deviceId: string): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
}
declare class AuthLoginHistoryApi extends ServiceModule {
    protected basePath: string;
    list(params?: PaginationParams & {
        success?: boolean;
    }): Promise<ApiResponse<LoginHistoryEntry[]>>;
    getSummary(): Promise<ApiResponse<LoginActivitySummary>>;
}
declare class AuthService extends ServiceModule {
    protected basePath: string;
    /** MFA sub-API: sm.auth.mfa.getStatus(), .setupTotp(), .verify(), etc. */
    readonly mfa: AuthMfaApi;
    /** Session sub-API: sm.auth.sessions.list(), .revoke(), .revokeAll() */
    readonly sessions: AuthSessionsApi;
    /** Device sub-API: sm.auth.devices.list(), .trust(), .block(), .delete() */
    readonly devices: AuthDevicesApi;
    /** Login history sub-API: sm.auth.loginHistory.list(), .getSummary() */
    readonly loginHistory: AuthLoginHistoryApi;
    constructor(client: ScaleMuleClient);
    private sanitizePhoneField;
    register(data: {
        email: string;
        password: string;
        name?: string;
        full_name?: string;
        username?: string;
        phone?: string;
        session_id?: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    login(data: {
        challenge_token?: string;
        challenge_code?: string;
        email: string;
        password: string;
        remember_me?: boolean;
        device_fingerprint?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    logout(options?: RequestOptions): Promise<ApiResponse<{
        logged_out: boolean;
    }>>;
    me(options?: RequestOptions): Promise<ApiResponse<AuthUser>>;
    /**
     * Search users within the caller's application.
     *
     * Results are automatically scoped to the caller's application via the
     * x-app-id header injected by the gateway. Server-side page size is fixed
     * at 50 (the `per_page` query param is not honored upstream).
     *
     * @example
     *   const res = await sm.auth.searchUsers({ search: 'alice' });
     *   res.data?.users.forEach(u => console.log(u.email));
     */
    searchUsers(params?: SearchUsersParams, options?: RequestOptions): Promise<ApiResponse<DirectoryUsersListResponse>>;
    /**
     * Fetch a single user by ID within the caller's application.
     *
     * Returns 404 if the user is not in the caller's application — cross-tenant
     * reads are blocked at the gateway via the x-app-id header scope.
     */
    getUser(userId: string, options?: RequestOptions): Promise<ApiResponse<DirectoryUserDetail>>;
    /** Refresh the session. Alias: refreshToken() */
    refreshSession(data?: {
        refresh_token?: string;
        session_token?: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    /** @deprecated Use refreshSession() */
    refreshToken(data?: {
        refresh_token?: string;
        session_token?: string;
    }): Promise<ApiResponse<AuthSession>>;
    /**
     * Send a one-time password for passwordless sign-in.
     * @experimental Endpoint availability depends on backend deployment.
     */
    signInWithOtp(data: {
        email?: string;
        phone?: string;
        channel?: 'email' | 'sms';
    }, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /**
     * Verify OTP code and create a session.
     * @experimental Endpoint availability depends on backend deployment.
     */
    verifyOtp(data: {
        email?: string;
        phone?: string;
        code: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    /**
     * Send a magic link for passwordless sign-in.
     * @experimental Endpoint availability depends on backend deployment.
     */
    signInWithMagicLink(data: {
        email: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /**
     * Verify a magic link token and create a session.
     * @experimental Endpoint availability depends on backend deployment.
     */
    verifyMagicLink(data: {
        token: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    sendPhoneOtp(data: {
        phone: string;
        purpose?: 'verify_phone' | 'login' | 'password_reset' | 'change_phone';
    }, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    verifyPhoneOtp(data: {
        phone: string;
        code: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        verified: boolean;
    }>>;
    resendPhoneOtp(data: {
        phone: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /** Login with phone OTP (sends + verifies in one flow) */
    loginWithPhone(data: {
        phone: string;
        code: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    forgotPassword(data: {
        email: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    resetPassword(data: {
        token: string;
        password?: string;
        new_password?: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        reset: boolean;
    }>>;
    changePassword(data: {
        current_password: string;
        new_password: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        changed: boolean;
    }>>;
    /**
     * Verify an email with a link token or a 6-digit code. Pass `email` (the
     * address the code was sent to) with codes: ScaleMule then matches the code
     * only against that account; code-only verification has a tight per-app
     * attempt budget.
     */
    verifyEmail(data: {
        token: string;
        email?: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        verified: boolean;
    }>>;
    /** Resend email verification. Alias: resendEmailVerification() */
    resendVerification(data?: {
        email?: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /** @deprecated Use resendVerification() */
    resendEmailVerification(data?: {
        email?: string;
    }): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    changeEmail(data: {
        new_email: string;
        password: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        changed: boolean;
    }>>;
    changePhone(data: {
        new_phone: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        changed: boolean;
    }>>;
    deleteAccount(options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    exportData(options?: RequestOptions): Promise<ApiResponse<DataExport>>;
    getOAuthUrl(provider: string, redirectUri: string, options?: RequestOptions): Promise<ApiResponse<OAuthUrl>>;
    handleOAuthCallback(data: {
        provider: string;
        code: string;
        state?: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    listOAuthProviders(options?: RequestOptions): Promise<ApiResponse<OAuthProvider[]>>;
    unlinkOAuthProvider(provider: string, options?: RequestOptions): Promise<ApiResponse<{
        unlinked: boolean;
    }>>;
    refreshAccessToken(data?: {
        refresh_token?: string;
    }, options?: RequestOptions): Promise<ApiResponse<AuthSession>>;
    revokeRefreshToken(data: {
        refresh_token: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        revoked: boolean;
    }>>;
    /** @deprecated Use auth.sessions.list() */
    listSessions(): Promise<ApiResponse<SessionInfo[]>>;
    /** @deprecated Use auth.sessions.revoke() */
    revokeSession(sessionId: string): Promise<ApiResponse<{
        revoked: boolean;
    }>>;
    /** @deprecated Use auth.sessions.revokeAll() */
    revokeOtherSessions(): Promise<ApiResponse<{
        revoked_count: number;
    }>>;
    /** @deprecated Use auth.devices.list() */
    listDevices(): Promise<ApiResponse<DeviceInfo[]>>;
    /** @deprecated Use auth.devices.trust() */
    trustDevice(deviceId: string): Promise<ApiResponse<DeviceInfo>>;
    /** @deprecated Use auth.devices.block() */
    blockDevice(deviceId: string): Promise<ApiResponse<DeviceInfo>>;
    /** @deprecated Use auth.devices.delete() */
    deleteDevice(deviceId: string): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    /** @deprecated Use auth.loginHistory.list() */
    getLoginHistory(params?: {
        success?: boolean;
        page?: number;
        per_page?: number;
    }): Promise<ApiResponse<LoginHistoryEntry[]>>;
    /** @deprecated Use auth.loginHistory.getSummary() */
    getLoginActivitySummary(): Promise<ApiResponse<LoginActivitySummary>>;
    /** @deprecated Use auth.mfa.getStatus() */
    getMfaStatus(): Promise<ApiResponse<MfaStatus>>;
    /** @deprecated Use auth.mfa.setupTotp() */
    setupTotp(): Promise<ApiResponse<TotpSetup>>;
    /** @deprecated Use auth.mfa.verifySetup() */
    verifyTotpSetup(data: {
        code: string;
    }): Promise<ApiResponse<{
        success: boolean;
        backup_codes: string[];
        message: string;
    }>>;
    /** @deprecated Use auth.mfa.enableSms() */
    enableSmsMfa(): Promise<ApiResponse<{
        success: boolean;
        message: string;
        phone_last_digits: string;
    }>>;
    /** @deprecated Use auth.mfa.enableEmail() */
    enableEmailMfa(): Promise<ApiResponse<{
        success: boolean;
        message: string;
        email_masked: string;
    }>>;
    /** @deprecated Use auth.mfa.disable() */
    disableMfa(data: {
        password: string;
        code?: string;
    }): Promise<ApiResponse<{
        success: boolean;
        message: string;
    }>>;
    /** @deprecated Use auth.mfa.regenerateBackupCodes() */
    regenerateBackupCodes(): Promise<ApiResponse<BackupCodes>>;
    /** @deprecated Use auth.mfa.sendCode() */
    sendMfaCode(data: {
        pending_token: string;
        method: 'sms' | 'email';
    }): Promise<ApiResponse<{
        success: boolean;
        message: string;
        expires_in_seconds: number;
    }>>;
    /** @deprecated Use auth.mfa.verify() */
    verifyMfa(data: {
        pending_token: string;
        code: string;
        method?: 'totp' | 'sms' | 'email' | 'backup_code';
    }): Promise<ApiResponse<AuthSession>>;
}

/**
 * Tri-state file visibility — replaces the overloaded `isPublic`
 * boolean. Three modes, ordered most-restrictive to most-permissive:
 *
 *   - `'private'`           — signed/private access only. Owner +
 *                             app members only.
 *   - `'app_public'`        — readable by ANY authenticated end-user
 *                             inside the same application. Same
 *                             semantics the legacy `isPublic: true`
 *                             flag has always carried — NOT
 *                             world-readable.
 *   - `'anonymous_visible'` — world-readable on a separate public
 *                             CDN with no auth at request time.
 *                             Suitable for direct `<img src="…">` use
 *                             on a logged-out marketing or blog page.
 *                             Must be requested explicitly — never
 *                             derived from `isPublic`.
 *
 * The storage service backs `anonymous_visible` with a separate S3
 * bucket fronted by an unsigned CloudFront distribution. When the
 * environment hasn't provisioned that bucket, `anonymous_visible`
 * uploads fail loud with HTTP 503 `ANONYMOUS_DELIVERY_NOT_CONFIGURED`
 * — the SDK never silently demotes them to `app_public`.
 */
type Visibility = 'private' | 'app_public' | 'anonymous_visible';
interface UploadOptions {
    /** Display filename (sanitized automatically) */
    filename?: string;
    /**
     * Tri-state visibility (preferred — see {@link Visibility}).
     * If both `visibility` and `isPublic` are provided, `visibility`
     * wins. If neither is provided, the storage service defaults to
     * `app_public` (matching the historical pre-tristate wire
     * contract). Callers wanting world-visible uploads MUST pass
     * `'anonymous_visible'` explicitly — `isPublic: true` only ever
     * means `app_public`.
     */
    visibility?: Visibility;
    /**
     * Legacy two-state visibility flag.
     *
     * - `true`  → `app_public`  (NOT `anonymous_visible`)
     * - `false` → `private`
     *
     * Prefer the {@link visibility} field for new code. Kept for
     * back-compat with apps that haven't migrated.
     */
    isPublic?: boolean;
    /** Custom metadata attached to the file */
    metadata?: Record<string, unknown>;
    /** Upload progress callback (0-100) */
    onProgress?: (percent: number) => void;
    /** AbortSignal for cancellation */
    signal?: AbortSignal;
    /** Client context to forward end-user info (IP, UA, etc.) in server-to-server calls */
    clientContext?: ClientContext;
    /** Skip client-side image compression (default: false) */
    skipCompression?: boolean;
    /** Compression configuration */
    compression?: Partial<CompressionConfig>;
    /** Force multipart upload regardless of file size */
    forceMultipart?: boolean;
    /** Resume behavior: 'auto' resumes from IndexedDB, 'off' disables (default: 'auto' in browser) */
    resume?: 'auto' | 'off';
    /** Chunk size in bytes for multipart upload */
    chunkSize?: number;
    /** Max concurrent part uploads */
    maxConcurrency?: number;
    /** Enable upload telemetry (default: true) */
    telemetry?: boolean;
}
interface CompressionConfig {
    /** Max width in pixels */
    maxWidth: number;
    /** Max height in pixels */
    maxHeight: number;
    /** JPEG/WebP quality 0-1 (default: 0.8) */
    quality: number;
    /** Max file size in MB to target */
    maxSizeMB: number;
}
interface PresignedUploadResponse {
    file_id: string;
    upload_url: string;
    completion_token: string;
    expires_at: string;
    method: string;
    /**
     * Resolved visibility for this upload — may differ from the value
     * the caller sent (e.g. legacy `is_public: true` → `app_public`).
     * Returned by storage so the SDK can surface back to callers.
     */
    visibility?: Visibility;
    /**
     * Stable unsigned CDN URL the file will be served at after upload
     * completion. Populated only when `visibility === 'anonymous_visible'`.
     * Safe to embed directly in `<img src>` on a logged-out page.
     */
    cdn_url?: string;
}
interface UploadCompleteResponse {
    file_id: string;
    filename: string;
    size_bytes: number;
    content_type: string;
    url: string;
    already_completed: boolean;
    scan_queued: boolean;
    /** Resolved visibility (see {@link PresignedUploadResponse.visibility}). */
    visibility?: Visibility;
    /** Unsigned CDN URL — populated only for `anonymous_visible` files. */
    cdn_url?: string;
}
interface UploadFailureReport {
    fileId: string;
    completionToken: string;
    step: string;
    errorCode: string;
    errorMessage?: string;
    httpStatus?: number;
    attempt?: number;
    diagnostics?: Record<string, unknown>;
}
interface UploadFailureReportResponse {
    file_id: string;
    recorded: boolean;
    upload_status: string;
}
interface MultipartStartResponse {
    upload_session_id: string;
    file_id: string;
    completion_token: string;
    part_size_bytes: number;
    total_parts: number;
    part_urls: PartUrl[];
    expires_at: string;
}
interface PartUrl {
    part_number: number;
    url: string;
    expires_at: string;
}
interface MultipartPartUrlsResponse {
    part_urls: PartUrl[];
}
interface MultipartCompleteResponse {
    file_id: string;
    filename: string;
    size_bytes: number;
    content_type: string;
    url: string;
    scan_queued: boolean;
    /** Resolved visibility — present on multipart_complete responses. */
    visibility?: Visibility;
    /** Unsigned CDN URL — populated only for `anonymous_visible` files. */
    cdn_url?: string;
}
interface FileInfo {
    id: string;
    filename: string;
    content_type: string;
    size_bytes: number;
    is_public?: boolean;
    /**
     * Tri-state visibility from the storage service. Preferred over
     * `is_public` — `is_public: true` covers both `app_public` and
     * `anonymous_visible`, which have very different delivery
     * contracts.
     */
    visibility?: Visibility;
    /**
     * Bucket the file's bytes live in. For `anonymous_visible` files
     * this is the storage anonymous bucket; otherwise the standard
     * `scalemule-storage*` bucket. Empty string when older storage
     * instances don't return it — callers should treat that as
     * "primary bucket".
     */
    bucket_name?: string;
    /**
     * Stable unsigned public-CDN URL — populated only when
     * `visibility === 'anonymous_visible'`. Drop directly into
     * `<img src>` on logged-out pages. For private/app_public files
     * use {@link StorageService.getViewUrl} or
     * {@link StorageService.getDownloadUrl} instead.
     */
    cdn_url?: string;
    url?: string;
    scan_status?: string;
    scanned_at?: string;
    checksum?: string;
    created_at: string;
}
interface SignedUrlResponse {
    url: string;
    expires_at: string;
}
/**
 * Per-app media-pipeline policy. Drives release-gating + processing
 * behavior. Orthogonal to `is_public`. Five modes — see
 * `docs/MEDIA-UPLOADS.md` and ADR-2026-04-26 for the full taxonomy.
 */
type MediaPolicy = 'fast_trusted' | 'safe_visible' | 'safe_public' | 'moderated' | 'compliance';
/** Content-type allow/block policy for uploads. */
interface ContentPolicy {
    mode: 'allow' | 'block' | 'none';
    allowed_types?: string[];
    blocked_extensions?: string[];
}
/**
 * Per-app storage + media settings. Returned by {@link StorageService.getSettings}
 * and accepted by {@link StorageService.updateSettings}.
 */
interface StorageSettings {
    content_policy?: ContentPolicy;
    media_policy?: MediaPolicy;
    default_retention_hours?: number | null;
    max_retention_hours?: number | null;
    max_file_size_bytes?: number | null;
}
/**
 * Aggregate file status — returned by {@link StorageService.getFileStatus}.
 *
 * Foundational primitive for the chat / progressive media read side.
 * `optimize` and `transcode` are reserved for Phase 3 enrichment; until
 * filled, callers should attempt the constructed `urls.optimized` /
 * `urls.hls` directly (404 means pipeline still running).
 */
interface FileStatus {
    file_id: string;
    mime_type: string;
    scan: {
        /** pending | scanning | clean | threat | error | quarantined */
        status: string;
        scanned_at?: string;
    };
    optimize: {
        status: string;
        breakpoints?: number[];
    } | null;
    transcode: {
        status: string;
        manifest_url?: string;
    } | null;
    urls: {
        /**
         * Direct-to-CDN view URL (CloudFront-signed where configured,
         * S3-presigned otherwise). Absent when scan is `threat` /
         * `quarantined` / `error` — consumers render a blocked
         * placeholder when this is null + scan is non-clean.
         *
         * For `visibility = anonymous_visible` files, this field is
         * ALSO null until scan has flipped to `clean` — the
         * release-async carve-out only applies to auth-gated tiers,
         * since for anon files any URL is world-readable. Use
         * {@link cdn_url} (which has the same gate but is typed
         * specifically for the public-CDN case) to branch reliably.
         */
        original?: string;
        /** Gateway path for the photo transform — present only when the
         *  photo pipeline reports `optimize.status === 'done'` (image only). */
        optimized?: string;
        /** Gateway path for the HLS master playlist — present only when the
         *  transcode worker reports `transcode.status === 'done'` (video only). */
        hls?: string;
        /**
         * **Typed** unsigned public CDN URL — populated only when
         * `visibility === 'anonymous_visible'` AND scan has flipped to
         * `clean` (or admin-released). Lets polling consumers
         * (`useFileStatus()`) surface the public URL the moment it
         * becomes available without a separate `getInfo()` /
         * `list()` call. Mirrors the contract on
         * {@link FileInfo.cdn_url} and the upload-complete response.
         *
         * Polling pattern:
         * ```ts
         * while (true) {
         *   const r = await sm.storage.getFileStatus(fileId);
         *   if (r.data.urls.cdn_url) break;       // safe to publish
         *   if (['threat','quarantined','error'].includes(r.data.scan.status))
         *     break;                              // failed terminal
         *   await sleep(1000);
         * }
         * ```
         */
        cdn_url?: string;
    };
}
declare class StorageService extends ServiceModule {
    protected basePath: string;
    private telemetry;
    /**
     * Upload a file using the optimal strategy.
     *
     * Small files (< 8MB): 3-step presigned URL flow with retry + stall guard.
     * Large files (>= 8MB): Multipart with windowed presigns, resumable.
     *
     * @returns The completed file record with id, url, etc.
     */
    upload(file: File | Blob, options?: UploadOptions): Promise<ApiResponse<FileInfo>>;
    /**
     * Upload a file as a private attachment (e.g. chat / DM attachment).
     *
     * Same browser→S3 pipeline as {@link upload}, but enforces:
     *   - `is_public: false` — caller cannot opt out
     *   - no client-side compression — preserve the original bytes
     *   - fail-closed if storage returns `is_public: true` for any reason
     *
     * The shared primitive used by `@scalemule/chat`'s chat-attachment uploader
     * and by `@scalemule/nextjs`'s `useMedia()` when an app's media policy is
     * `fast_trusted`. Both packages call this method via `@scalemule/sdk` —
     * `@scalemule/nextjs` does not depend on `@scalemule/chat`.
     *
     * See ADR-2026-04-26 (realtime-chat media pipeline) and
     * docs/MEDIA-UPLOADS.md for the full pattern.
     */
    uploadPrivate(file: File | Blob, options?: Omit<UploadOptions, 'isPublic' | 'skipCompression'>): Promise<ApiResponse<FileInfo>>;
    /**
     * Upload a file as world-readable on the anonymous public CDN.
     *
     * Same browser→S3 pipeline as {@link upload}, but pins
     * `visibility: 'anonymous_visible'` — caller cannot opt out.
     *
     * Use this for media meant to render on logged-out marketing
     * pages, blog posts, embed snippets — anywhere a customer needs
     * to drop a URL into `<img src>` without an authenticated
     * session. For everything else (chat attachments, private
     * uploads, app-internal galleries) prefer {@link upload} or
     * {@link uploadPrivate}.
     *
     * **`cdn_url` may be `null` on the immediate response.** Storage
     * intentionally withholds the public CDN URL until the AV scan
     * has flipped to `clean` — exposing the URL pre-scan would let a
     * customer embed the bytes in a logged-out page before the
     * platform has verified them. The upload itself succeeds
     * regardless; consumers should check `result.data.cdn_url` and:
     *   - if non-null → it's safe to publish
     *   - if null → poll {@link getFileStatus} on a small backoff
     *     until `urls.cdn_url` populates (or `scan.status` flips to
     *     `threat` / `quarantined` / `error` — terminal failure)
     *
     * Requires the operator to have provisioned the anonymous
     * delivery bucket + CDN. When they haven't, the storage service
     * returns 503 `ANONYMOUS_DELIVERY_NOT_CONFIGURED` (an error
     * propagated through this helper) — it never silently demotes
     * to `app_public`.
     */
    uploadAnonymous(file: File | Blob, options?: Omit<UploadOptions, 'visibility' | 'isPublic'>): Promise<ApiResponse<FileInfo>>;
    private uploadDirect;
    private uploadMultipart;
    private abortMultipart;
    /**
     * Get a presigned URL for direct upload to S3.
     * Use this when the browser uploads directly (with progress tracking)
     * and the server only brokers the URLs.
     *
     * Flow: server calls getUploadUrl() → returns URL to client → client PUTs to S3 → server calls completeUpload()
     */
    getUploadUrl(filename: string, contentType: string, options?: {
        /** Tri-state visibility (preferred). See {@link Visibility}. */
        visibility?: Visibility;
        /** Legacy boolean. `true` → app_public, `false` → private. */
        isPublic?: boolean;
        expiresIn?: number;
        sizeBytes?: number;
        metadata?: Record<string, unknown>;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<PresignedUploadResponse>>;
    /**
     * Complete a presigned upload after the file has been uploaded to S3.
     * Triggers scan and makes the file available.
     */
    completeUpload(fileId: string, completionToken: string, options?: {
        sizeBytes?: number;
        checksum?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<UploadCompleteResponse>>;
    /**
     * Persist a structured client-side upload failure against a file record.
     * Best used by split-upload clients that call getUploadUrl() manually.
     */
    reportUploadFailure(params: UploadFailureReport, requestOptions?: RequestOptions): Promise<ApiResponse<UploadFailureReportResponse>>;
    /**
     * Start a multipart upload session.
     *
     * Accepts both the typed `visibility` field (preferred) and the
     * legacy `is_public` boolean for back-compat. If both are sent the
     * storage service uses `visibility`. `'anonymous_visible'` requires
     * the operator to have provisioned the anonymous bucket — the
     * service returns 503 `ANONYMOUS_DELIVERY_NOT_CONFIGURED`
     * otherwise (the SDK never silently demotes).
     */
    startMultipartUpload(params: {
        filename: string;
        content_type: string;
        size_bytes: number;
        visibility?: Visibility;
        is_public?: boolean;
        metadata?: Record<string, unknown>;
        chunk_size?: number;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<MultipartStartResponse>>;
    /** Get presigned URLs for specific part numbers. */
    getMultipartPartUrls(uploadSessionId: string, partNumbers: number[], completionToken?: string, requestOptions?: RequestOptions): Promise<ApiResponse<MultipartPartUrlsResponse>>;
    /** Complete a multipart upload. */
    completeMultipartUpload(params: {
        upload_session_id: string;
        file_id: string;
        completion_token: string;
        parts: Array<{
            part_number: number;
            etag: string;
        }>;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<MultipartCompleteResponse>>;
    /** Abort a multipart upload. */
    abortMultipartUpload(uploadSessionId: string, completionToken?: string, requestOptions?: RequestOptions): Promise<ApiResponse<{
        aborted: boolean;
    }>>;
    /** Get file metadata (no signed URL). */
    getInfo(fileId: string, options?: RequestOptions): Promise<ApiResponse<FileInfo>>;
    /**
     * Get the calling app's storage + media settings — content policy,
     * retention, max upload size, and the per-app `media_policy`.
     *
     * `media_policy` drives release-gating in the SDK upload helpers:
     * `fast_trusted` / `safe_visible` resolve immediately on upload; the
     * `safe_public` / `moderated` / `compliance` modes await pipeline
     * completion before resolving the upload promise.
     */
    getSettings(options?: RequestOptions): Promise<ApiResponse<StorageSettings>>;
    /**
     * Update the calling app's storage + media settings. Admin-only on the
     * platform side (callers without the right role get 403).
     */
    updateSettings(settings: StorageSettings, options?: RequestOptions): Promise<ApiResponse<StorageSettings>>;
    /**
     * Aggregate status for a file — single call returns scan + reserved
     * optimize/transcode slots + the canonical view URL paths for image
     * (transform endpoint) and video (HLS playlist) MIME types.
     *
     * Foundational primitive for the chat / progressive media read side.
     * `useFileStatus()` (in `@scalemule/nextjs`) consumes this for both
     * first-paint and refresh-on-demand scenarios.
     *
     * `optimize` and `transcode` are reserved for Phase 3 enrichment. Until
     * the photo/video services expose internal status endpoints, callers
     * should attempt the constructed URLs directly to discover readiness
     * (404 means the pipeline is still running).
     *
     * @example
     * ```ts
     * const r = await client.storage.getFileStatus(fileId);
     * if (r.data?.scan.status === 'clean' && r.data.urls.optimized) {
     *   // image: try transform URL for an optimized variant
     * }
     * ```
     */
    getFileStatus(fileId: string, options?: RequestOptions): Promise<ApiResponse<FileStatus>>;
    /**
     * Read the application's active media policy. Lightweight endpoint
     * (`GET /v1/storage/policy`) used by the SDK on boot to pick up the
     * platform-default `media_policy` without requiring app-admin auth.
     *
     * @example
     * ```ts
     * const { data } = await client.storage.getPolicy();
     * console.log(data?.media_policy); // 'safe_visible'
     * ```
     */
    getPolicy(options?: RequestOptions): Promise<ApiResponse<{
        media_policy: MediaPolicy;
    }>>;
    /**
     * Get a signed view URL for inline display (img src, thumbnails).
     * Returns CloudFront signed URL (fast, ~1us) or S3 presigned fallback.
     */
    getViewUrl(fileId: string, options?: RequestOptions): Promise<ApiResponse<SignedUrlResponse>>;
    /**
     * Get signed view URLs for multiple files (batch, up to 100).
     * Single network call, returns all URLs.
     * The shared `expires_at` is a conservative lower bound — reflects the shortest-lived
     * URL in the batch. Individual URLs may remain valid longer if their files are public.
     */
    getViewUrls(fileIds: string[], options?: RequestOptions): Promise<ApiResponse<Record<string, SignedUrlResponse>>>;
    /**
     * Get a signed download URL (Content-Disposition: attachment).
     */
    getDownloadUrl(fileId: string, options?: RequestOptions): Promise<ApiResponse<SignedUrlResponse>>;
    /** Delete a file (soft delete). */
    delete(fileId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    /** List the current user's files (paginated). */
    list(params?: PaginationParams, options?: RequestOptions): Promise<PaginatedResponse<FileInfo>>;
    /** Check file view/access status. */
    getViewStatus(fileId: string, options?: RequestOptions): Promise<ApiResponse<{
        status: string;
        url?: string;
    }>>;
    /**
     * Update a file's visibility.
     *
     * Accepts either:
     *   - a tri-state {@link Visibility} string (preferred), or
     *   - a legacy boolean (`true` → `app_public`, `false` → `private`).
     *
     * Only the file owner / app member can toggle this. Same-bucket
     * transitions (`private` ↔ `app_public`) succeed and the service
     * keeps the legacy `is_public` column in sync via a DB trigger.
     * Cross-bucket transitions (any flip into or out of
     * `'anonymous_visible'`) currently return 409
     * `VISIBILITY_TRANSITION_UNSUPPORTED` — the bytes would need to
     * move between S3 buckets and that orchestration is not yet
     * shipped. Re-upload the file with the desired visibility instead.
     */
    updateVisibility(fileId: string, visibility: Visibility | boolean, options?: RequestOptions): Promise<ApiResponse<{
        file_id: string;
        visibility: Visibility;
        is_public: boolean;
    }>>;
    /** @deprecated Use upload() instead */
    uploadFile(file: File | Blob, options?: {
        is_public?: boolean;
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }): Promise<ApiResponse<FileInfo>>;
    /** @deprecated Use getInfo() instead */
    getFile(id: string): Promise<ApiResponse<FileInfo>>;
    /** @deprecated Use delete() instead */
    deleteFile(id: string): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    /** @deprecated Use list() instead */
    listFiles(params?: PaginationParams & {
        folder?: string;
    }): Promise<PaginatedResponse<FileInfo>>;
    private uploadToPresignedUrlWithRetry;
    /**
     * Upload file directly to S3 presigned URL.
     * Uses XHR for progress tracking in browser, fetch otherwise.
     * Includes stall detection.
     */
    private uploadToPresignedUrl;
    private uploadWithXHR;
    private uploadPartWithRetry;
    private shouldUseMultipart;
    private defaultChunkSize;
    private defaultConcurrency;
    private maybeCompress;
    private reportUploadFailureBestEffort;
    private getOrCreateTelemetry;
    /** Build RequestOptions with X-Upload-Session-Id header for cross-boundary correlation */
    private withSessionHeader;
    /**
     * Use ServiceModule's list method but with a cleaner name internally
     * (can't call protected `list` from public method with same name).
     */
    private listMethod;
}

/**
 * Upload Telemetry Module
 *
 * Best-effort upload lifecycle telemetry that never blocks upload success.
 * Events are buffered and flushed every 2s via analytics batch.
 * Error/warn/info events are also sent immediately via LoggerService.
 * Debug events are buffered and sent via logBatch on flush.
 *
 * Payload excludes filename/body/PII; only operational metadata is emitted.
 */

type UploadTelemetryEvent = 'upload.started' | 'upload.progress' | 'upload.completed' | 'upload.failed' | 'upload.aborted' | 'upload.retried' | 'upload.resumed' | 'upload.stalled' | 'upload.compression.started' | 'upload.compression.completed' | 'upload.compression.skipped' | 'upload.multipart.started' | 'upload.multipart.part_completed' | 'upload.multipart.part_failed' | 'upload.multipart.url_refreshed' | 'upload.multipart.completed' | 'upload.multipart.aborted';
interface TelemetryPayload {
    /** Upload session correlation ID */
    upload_session_id: string;
    /** Event name */
    event: UploadTelemetryEvent;
    /** Timestamp in ISO 8601 */
    timestamp: string;
    /** Operational metadata (no PII) */
    metadata: Record<string, unknown>;
}
interface UploadTelemetryConfig {
    /** Enable/disable telemetry (default: true) */
    enabled: boolean;
    /** Flush interval in ms (default: 2000) */
    flushIntervalMs: number;
    /** Max buffer size before forced flush (default: 50) */
    maxBufferSize: number;
}
declare class UploadTelemetry {
    private buffer;
    private debugLogBuffer;
    private flushTimer;
    private client;
    private logger;
    private config;
    private flushing;
    constructor(client: ScaleMuleClient, config?: Partial<UploadTelemetryConfig>);
    /** Emit a telemetry event. Never throws. */
    emit(sessionId: string, event: UploadTelemetryEvent, metadata?: Record<string, unknown>): void;
    /** Flush buffered events immediately. Never throws. */
    flush(): Promise<void>;
    /** Stop the flush timer and drain remaining events. */
    destroy(): Promise<void>;
    private startFlushTimer;
    /** Send a log entry to the logger service (fire-and-forget) */
    private sendToLogger;
}
/** Generate a unique upload session ID */
declare function generateUploadSessionId(): string;

/**
 * Upload Resume Module
 *
 * Provides cross-reload resume for multipart uploads using IndexedDB.
 * Browser-only; gracefully no-ops in non-browser runtimes.
 *
 * Store: sm_upload_sessions_v1 (IndexedDB)
 * Key: hash of app_id + user_id + filename + size + lastModified
 */
interface CompletedPart {
    part_number: number;
    etag: string;
}
interface ResumeSession {
    upload_session_id: string;
    file_id: string;
    completion_token: string;
    total_parts: number;
    part_size_bytes: number;
    completed_parts: CompletedPart[];
    created_at: number;
}
declare class UploadResumeStore {
    private db;
    /** Generate a deterministic resume key from upload identity */
    static generateResumeKey(appId: string, userId: string, filename: string, size: number, lastModified?: number): Promise<string>;
    /** Open the IndexedDB store. No-ops if IndexedDB is unavailable. */
    open(): Promise<void>;
    /** Get a resume session by key. Returns null if not found or stale. */
    get(key: string): Promise<ResumeSession | null>;
    /** Save a new resume session. */
    save(key: string, session: ResumeSession): Promise<void>;
    /** Update a single completed part in an existing session. */
    updatePart(key: string, partNumber: number, etag: string): Promise<void>;
    /** Remove a resume session (e.g., after successful completion). */
    remove(key: string): Promise<void>;
    /** Purge all stale entries (older than MAX_AGE_MS). */
    purgeStale(): Promise<number>;
    /** Close the database connection. */
    close(): void;
}

/**
 * Upload Strategy Module
 *
 * Determines the optimal upload strategy (direct PUT vs. multipart)
 * based on file size, network conditions, and user preferences.
 *
 * Also provides adaptive chunk size and concurrency defaults.
 */
type UploadStrategy = 'direct' | 'multipart';
type NetworkClass = 'slow-2g' | '2g' | '3g' | '4g' | 'unknown';
interface StrategyResult {
    strategy: UploadStrategy;
    chunkSize: number;
    concurrency: number;
    stallTimeoutMs: number;
}
/**
 * Determine the optimal upload strategy for a file.
 */
declare function resolveStrategy(fileSize: number, overrides?: {
    forceMultipart?: boolean;
    chunkSize?: number;
    concurrency?: number;
}): StrategyResult;
/** Detect the current network class from the Network Information API. */
declare function detectNetworkClass(): NetworkClass;
/** Estimate measured bandwidth (Mbps) from the Network Information API. */
declare function getMeasuredBandwidthMbps(): number | null;

/**
 * Upload Engine Module
 *
 * Orchestrates the complete upload lifecycle:
 * - Strategy selection (direct vs multipart)
 * - Compression (browser images)
 * - Retry with backoff
 * - Stall detection
 * - Multipart with windowed presigns
 * - Cross-reload resume (IndexedDB)
 * - Telemetry (best-effort)
 * - Feature flag gating
 *
 * This module is the orchestrator consumed by StorageService.upload().
 * It delegates to upload-strategy, upload-compression, upload-resume,
 * and upload-telemetry for their respective concerns.
 */

interface UploadEngineConfig {
    /** Feature flag: enable multipart upload path (default: true) */
    multipartEnabled: boolean;
    /** Application allowlist for multipart (empty = all allowed) */
    multipartAllowlist: string[];
    /** Telemetry configuration */
    telemetry: Partial<UploadTelemetryConfig>;
}
interface UploadPlan {
    /** Selected strategy */
    strategy: UploadStrategy;
    /** Chunk size in bytes (for multipart) */
    chunkSize: number;
    /** Max concurrent part uploads */
    concurrency: number;
    /** Stall timeout in ms */
    stallTimeoutMs: number;
    /** Whether compression should be attempted */
    shouldCompress: boolean;
    /** Whether resume should be attempted */
    shouldResume: boolean;
    /** Total number of parts (multipart only) */
    totalParts: number;
}
/**
 * Create an upload plan based on file characteristics, user options, and runtime context.
 *
 * The plan determines strategy, chunk sizing, concurrency, compression,
 * and resume eligibility. The caller (StorageService) executes the plan.
 */
declare function createUploadPlan(fileSize: number, contentType: string, options?: {
    forceMultipart?: boolean;
    skipCompression?: boolean;
    resume?: 'auto' | 'off';
    chunkSize?: number;
    maxConcurrency?: number;
    appId?: string;
}, engineConfig?: Partial<UploadEngineConfig>): UploadPlan;
/**
 * Calculate the total number of parts needed for a multipart upload.
 */
declare function calculateTotalParts(fileSize: number, chunkSize: number): number;
/**
 * Get the byte range for a specific part number (1-indexed).
 */
declare function getPartRange(partNumber: number, chunkSize: number, totalSize: number): {
    start: number;
    end: number;
    size: number;
};

/**
 * Standalone S3 upload utilities for browser environments.
 *
 * These functions handle the client-side portion of presigned URL uploads:
 * - Single PUT for small files (with retry + stall detection)
 * - Multipart chunked upload for large files (parallel parts, per-chunk retry, ETag collection)
 *
 * Used by any app that gets presigned URLs from the server and needs to upload to S3.
 * The server-side proxy routes are app-specific; these utilities are app-agnostic.
 */
interface S3UploadProgress {
    loaded: number;
    total: number;
    percentage: number;
}
interface S3SingleUploadOptions {
    onProgress?: (progress: S3UploadProgress) => void;
    signal?: AbortSignal;
    /** Max retries per attempt (default: 3) */
    maxRetries?: number;
    /** Stall timeout in ms — abort if no progress for this long (default: 45000) */
    stallTimeoutMs?: number;
}
/** Structured failure code emitted by uploadSingleToS3 / uploadMultipartToS3. */
type S3UploadErrorCode = 's3_signature_error' | 's3_client_error' | 's3_server_error' | 's3_transient_error' | 's3_missing_etag' | 'network_error' | 'stalled' | 'aborted' | 'aborted_unexpected';
interface S3SingleUploadResult {
    success: boolean;
    error?: string;
    /** S3 HTTP status (when failure originated from S3) */
    status?: number;
    /** Structured failure code — see S3UploadErrorCode for the full enum. */
    code?: S3UploadErrorCode;
    /** Truncated S3 response body — invaluable for diagnosing SignatureDoesNotMatch vs RequestTimeout etc. */
    s3ErrorBody?: string;
}
interface MultipartPartUrl {
    partNumber: number;
    url: string;
}
interface MultipartConfig {
    partSizeBytes: number;
    totalParts: number;
    partUrls: MultipartPartUrl[];
    /** Fetch fresh URLs when needed (e.g., on 403 expiry). App provides this via its proxy route. */
    fetchMoreUrls?: (partNumbers: number[]) => Promise<MultipartPartUrl[] | null>;
}
interface S3MultipartOptions {
    onProgress?: (progress: S3UploadProgress) => void;
    signal?: AbortSignal;
    /** Max concurrent part uploads (default: 3) */
    concurrency?: number;
    /** Max retries per part (default: 3) */
    maxRetries?: number;
    /** Stall timeout in ms — retry part if no progress for this long (default: none) */
    stallTimeoutMs?: number;
}
interface PartResult {
    partNumber: number;
    etag: string;
}
interface S3MultipartResult {
    success: boolean;
    parts?: PartResult[];
    error?: string;
    status?: number;
    /** Structured failure code — see S3UploadErrorCode for the full enum. */
    code?: S3UploadErrorCode;
    s3ErrorBody?: string;
}
/**
 * Upload a file to S3 via a single presigned PUT.
 * Includes retry on 5xx/network errors and stall detection.
 */
declare function uploadSingleToS3(url: string, file: File | Blob, options?: S3SingleUploadOptions): Promise<S3SingleUploadResult>;
/**
 * Upload a file to S3 using multipart chunked upload.
 * Splits the file into chunks, uploads in parallel with per-chunk retry,
 * collects ETags for completion.
 */
declare function uploadMultipartToS3(file: File | Blob, config: MultipartConfig, options?: S3MultipartOptions): Promise<S3MultipartResult>;

/**
 * Realtime Service Module
 *
 * WebSocket client with:
 *   - Lazy connection (connects on first subscribe)
 *   - Auto-reconnect with exponential backoff + jitter
 *   - Auto re-subscribe on reconnect
 *   - Re-auth on reconnect (sends fresh session token)
 *   - Heartbeat detection
 *   - Presence support (join/leave/state)
 *
 * WebSocket protocol (JSON messages with `type` discriminator):
 *   Client → Server: auth, subscribe, unsubscribe, publish, presence_join, presence_leave
 *   Server → Client: auth_success, subscribed, message, error, presence_*
 *
 * HTTP endpoints for server-side broadcast:
 *   POST /broadcast              → all connections
 *   POST /broadcast/channel/{c}  → channel subscribers
 *   POST /broadcast/user/{uid}   → specific user
 */

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';
type MessageCallback = (data: unknown, channel: string) => void;
type StatusCallback = (status: ConnectionStatus) => void;
type PresenceCallback = (event: PresenceEvent) => void;
interface PresenceEvent {
    type: 'join' | 'leave' | 'state';
    channel: string;
    user_id?: string;
    user?: {
        user_id: string;
        user_data?: unknown;
        joined_at?: string;
    };
    members?: Array<{
        user_id: string;
        user_data?: unknown;
        joined_at?: string;
    }>;
}
declare class RealtimeService extends ServiceModule {
    protected basePath: string;
    private ws;
    private usedTicketAuth;
    private subscriptions;
    private presenceCallbacks;
    private statusCallbacks;
    private _status;
    private reconnectAttempt;
    private reconnectTimer;
    private heartbeatTimer;
    private connectWatchdogTimer;
    private authenticated;
    private lastInboundAt;
    private wakeHandler;
    private visibilityHandler;
    /** Current connection status */
    get status(): ConnectionStatus;
    /**
     * Subscribe to a channel. Connects WebSocket on first call.
     * Returns an unsubscribe function.
     */
    subscribe(channel: string, callback: MessageCallback): () => void;
    /** Publish data to a channel via WebSocket. */
    publish(channel: string, data: unknown): void;
    /** Join a presence channel with optional user data. */
    joinPresence(channel: string, userData?: unknown): void;
    /** Leave a presence channel. */
    leavePresence(channel: string): void;
    /** Listen for presence events on a channel. Returns unsubscribe function. */
    onPresence(channel: string, callback: PresenceCallback): () => void;
    /** Broadcast to all connections for this application. */
    broadcast(event: string, data: unknown, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /** Broadcast to a specific channel. */
    broadcastToChannel(channel: string, event: string, data: unknown, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /** Send to a specific user's connections. */
    sendToUser(userId: string, event: string, data: unknown, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    /** Listen for connection status changes. */
    onStatusChange(callback: StatusCallback): () => void;
    /** Disconnect and clean up all subscriptions. */
    disconnect(): void;
    private connect;
    private fetchTicketAndConnect;
    private authenticate;
    private handleMessage;
    private dispatchMessage;
    private dispatchPresence;
    private sendWs;
    private scheduleReconnect;
    /** Drop the current socket without triggering its onclose reconnect path. */
    private teardownSocket;
    /** Tear down a dead-but-open socket and reconnect. */
    private forceReconnect;
    /**
     * Browsers suspend timers and silently kill sockets during sleep or network
     * changes. When the page wakes (tab visible, window focused, network back),
     * verify the connection instead of waiting for the next heartbeat tick.
     */
    private installWakeListeners;
    private removeWakeListeners;
    private handleWake;
    private getReconnectDelay;
    private startHeartbeat;
    private clearHeartbeat;
    private clearTimers;
    private clearConnectWatchdog;
    private setStatus;
}

/**
 * Video Service Module
 *
 * 3-step chunked upload flow (hidden from developer):
 *   1. POST /upload-start              → get video_id, upload_id, s3_key
 *   2. POST /{id}/upload-part (×N)     → upload chunks, get etags
 *   3. POST /{id}/upload-complete      → finalize, trigger transcode
 *
 * Streaming:
 *   GET /{id}/playlist.m3u8            → HLS master playlist
 *   GET /{id}/stream/{q}/index.m3u8   → quality-specific playlist
 *
 * Analytics:
 *   POST /{id}/track                   → playback events
 *   GET  /{id}/analytics               → video metrics
 */

interface VideoUploadOptions {
    /** Custom filename */
    filename?: string;
    /** Video title */
    title?: string;
    /** Video description */
    description?: string;
    /** Custom metadata */
    metadata?: Record<string, unknown>;
    /** Upload progress callback (0-100) */
    onProgress?: (percent: number) => void;
    /** AbortSignal for cancellation */
    signal?: AbortSignal;
    /** Chunk size in bytes (default: 5MB) */
    chunkSize?: number;
}
interface VideoInfo {
    id: string;
    title?: string;
    description?: string;
    status: string;
    duration_seconds?: number;
    width?: number;
    height?: number;
    content_type: string;
    size_bytes: number;
    qualities?: string[];
    thumbnail_url?: string;
    created_at: string;
    updated_at: string;
}
/** Request body for {@link VideoService.register}. */
interface RegisterVideoRequest {
    /** Storage file_id of the previously-uploaded video. */
    fileId: string;
    /** Optional override; defaults to the gateway-injected x-user-id. */
    userId?: string;
}
/** Response shape from POST /v1/videos/register. */
interface RegisterVideoResponse {
    video_id: string;
    file_id: string;
    /** `registering` (scan was clean) | `pending_scan` (scan in progress) */
    status: 'registering' | 'pending_scan';
    original_view_url: string;
}
/** Result of {@link VideoService.uploadViaStorage}. */
interface VideoUploadViaStorageResult {
    /** Storage file_id — store this in chat-attachment metadata. */
    file_id: string;
    /** Video service id. Equals `file_id` for storage-backed videos. */
    video_id: string;
    /**
     * Short-lived signed URL to the original bytes. Usable immediately on the
     * recipient side, before HLS transcoding completes.
     */
    original_view_url: string | null;
    /**
     * Resolves once the transcode worker finishes (or times out at 30s).
     * On resolution: an HLS master playlist URL. On timeout: `null` — caller
     * should fall back to `original_view_url` and try the playlist later.
     */
    hls_url_promise: Promise<string | null>;
}
declare class VideoService extends ServiceModule {
    private readonly storage;
    protected basePath: string;
    /**
     * @param storage Required for {@link uploadViaStorage}. Wired up by the
     *   top-level {@link ScaleMule} constructor.
     */
    constructor(client: ScaleMuleClient, storage: StorageService);
    /**
     * Upload a video file using chunked multipart upload.
     *
     * Internally:
     *   1. Starts a multipart upload session
     *   2. Uploads chunks sequentially with progress tracking
     *   3. Completes the upload, triggering transcoding
     *
     * @returns The video record with id, status, etc.
     */
    upload(file: File | Blob, options?: VideoUploadOptions, requestOptions?: RequestOptions): Promise<ApiResponse<VideoInfo>>;
    /** Get video metadata and status. */
    get(videoId: string, options?: RequestOptions): Promise<ApiResponse<VideoInfo>>;
    /**
     * Register a video from a file already uploaded to scalemule-storage.
     *
     * The synchronous handshake for storage-uploaded videos. Verifies the
     * caller's app owns the storage `file_id` and reads scan status:
     *   - clean   → 201, video record created with status='uploading',
     *               transcode worker advances on `scan.file.completed`
     *   - pending → 202, video record created with status='pending_scan',
     *               worker advances when scan completes
     *   - threat  → 409 (rejected; row not created)
     *
     * Idempotent: calling twice with the same file_id returns the existing
     * row's data (the underlying INSERT uses ON DUPLICATE KEY UPDATE).
     *
     * For storage-backed videos `video_id == file_id` — the response's
     * `video_id` and `file_id` are identical, and either can be used with
     * `getStreamUrl()` / `get()`.
     *
     * Most callers should use {@link uploadViaStorage} which composes
     * `storage.uploadPrivate()` + `register()` in a single call.
     */
    register(request: RegisterVideoRequest, options?: RequestOptions): Promise<ApiResponse<RegisterVideoResponse>>;
    /**
     * Upload a video to storage (browser → S3 direct, private, no
     * compression) and register it with the video service so transcoding
     * + HLS streaming work.
     *
     * The canonical chat-attachment / progressive-video upload primitive.
     * Same private-direct-to-S3 path as `storage.uploadPrivate()`, plus a
     * follow-up `video.register()` call so HLS playback URLs become live
     * once the transcoder finishes.
     *
     * The returned `hls_url_promise` resolves once the video's status
     * flips to `ready` (or after a 30s timeout — caller can still serve
     * `original_view_url` as the fallback). Phase 3 of the realtime-chat
     * media pipeline ADR replaces the poll with a realtime subscription.
     *
     * If `register()` fails after a successful storage upload, the file
     * is *not* lost: the returned `file_id` is still valid as a generic
     * storage file. SDK logs a warning and resolves `hls_url_promise`
     * to `null`.
     */
    uploadViaStorage(file: File | Blob, uploadOptions?: {
        userId?: string;
        filename?: string;
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<VideoUploadViaStorageResult>>;
    /**
     * Poll {@link get} until the video's status is `ready` or the 30s
     * timeout fires. Resolves to the HLS master playlist URL on success;
     * `null` on timeout (caller should fall back to `original_view_url`).
     */
    private pollTranscodeComplete;
    /**
     * Get the HLS master playlist URL for streaming.
     * Returns the playlist URL that can be passed to a video player.
     */
    getStreamUrl(videoId: string): Promise<ApiResponse<{
        url: string;
    }>>;
    /**
     * Track a playback event (view, play, pause, seek, complete, etc.).
     */
    trackPlayback(videoId: string, event: {
        event_type: string;
        position_seconds?: number;
        quality?: string;
        duration_seconds?: number;
    }, options?: RequestOptions): Promise<ApiResponse<{
        tracked: boolean;
    }>>;
    /** Get video analytics (views, watch time, etc.). */
    getAnalytics(videoId: string, options?: RequestOptions): Promise<ApiResponse<{
        views: number;
        watch_time_seconds: number;
        completions?: number;
    }>>;
    /**
     * Update a video's access mode (public/private).
     * Public videos get 7-day signed URLs; private get 1-hour signed URLs.
     */
    updateAccessMode(videoId: string, accessMode: 'public' | 'private', options?: RequestOptions): Promise<ApiResponse<{
        video_id: string;
        access_mode: string;
    }>>;
    /** @deprecated Use upload() instead */
    uploadVideo(file: File | Blob, options?: {
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }): Promise<ApiResponse<VideoInfo>>;
    /** @deprecated Use get() instead */
    getVideo(id: string): Promise<ApiResponse<VideoInfo>>;
    private uploadPart;
}

/**
 * Data Service Module
 *
 * Document-oriented data storage with collections, CRUD, query, and aggregation.
 *
 * Routes:
 *   POST   /collections                    → create collection
 *   GET    /collections                    → list collections
 *   DELETE /collections/{name}             → delete collection
 *   POST   /{collection}/documents         → create document
 *   GET    /{collection}/documents/{id}    → get document
 *   PATCH  /{collection}/documents/{id}    → update document
 *   DELETE /{collection}/documents/{id}    → delete document
 *   POST   /{collection}/query             → query documents
 *   POST   /{collection}/aggregate         → aggregate
 *   GET    /{collection}/my-documents      → user's documents
 */

interface Collection {
    id: string;
    collection_name: string;
    schema_definition?: unknown;
    indexes?: unknown;
    created_at: string;
}
interface Document {
    id: string;
    collection_id: string;
    sm_user_id?: string;
    data: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface QueryFilter {
    operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains';
    field: string;
    value: unknown;
    /** For 'in' operator */
    values?: unknown[];
}
interface QuerySort {
    field: string;
    direction?: 'asc' | 'desc';
}
interface QueryOptions extends PaginationParams {
    filters?: QueryFilter[];
    sort?: QuerySort[];
}
interface AggregateOptions {
    pipeline: Array<Record<string, unknown>>;
}
interface AggregateResult {
    results: Array<Record<string, unknown>>;
}
declare class DataService extends ServiceModule {
    protected basePath: string;
    createCollection(name: string, schema?: unknown, options?: RequestOptions): Promise<ApiResponse<Collection>>;
    listCollections(options?: RequestOptions): Promise<ApiResponse<Collection[]>>;
    deleteCollection(name: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    create(collection: string, data: unknown, options?: RequestOptions): Promise<ApiResponse<Document>>;
    get(collection: string, docId: string, options?: RequestOptions): Promise<ApiResponse<Document>>;
    update(collection: string, docId: string, data: unknown, options?: RequestOptions): Promise<ApiResponse<Document>>;
    delete(collection: string, docId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    query(collection: string, options?: QueryOptions, requestOptions?: RequestOptions): Promise<PaginatedResponse<Document>>;
    aggregate(collection: string, options: AggregateOptions, requestOptions?: RequestOptions): Promise<ApiResponse<AggregateResult>>;
    myDocuments(collection: string, options?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Document>>;
    /** @deprecated Use create() instead */
    createDocument(collection: string, data: unknown): Promise<ApiResponse<Document>>;
    /** @deprecated Use get() instead */
    getDocument(collection: string, id: string): Promise<ApiResponse<Document>>;
    /** @deprecated Use update() instead */
    updateDocument(collection: string, id: string, data: unknown): Promise<ApiResponse<Document>>;
    /** @deprecated Use delete() instead */
    deleteDocument(collection: string, id: string): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    /** @deprecated Use query() instead */
    queryDocuments(collection: string, options?: QueryOptions): Promise<PaginatedResponse<Document>>;
}

interface AlertObservation {
    source: string;
    check: string;
    resource: string;
    /** Stable for retries of the same observation. */
    eventId: string;
    /** Monotonically increasing per check, including across restarts. */
    sequence: number;
    observedAt: string;
    state: 'healthy' | 'firing' | 'unknown';
    /** Short machine-readable code. Never include customer data. */
    reason: string;
    metrics?: {
        pending?: number;
        oldestSeconds?: number;
    };
}
interface AlertReceipt {
    receipt_id: string;
    incident_id: string | null;
    outcome: 'opened' | 'updated' | 'resolved' | 'healthy' | 'stale';
}
declare class AlertsService extends ServiceModule {
    protected basePath: string;
    /** Server only. A receipt confirms ingestion. Delivery runs independently. */
    report(input: AlertObservation): Promise<ApiResponse<AlertReceipt>>;
}

/**
 * Chat Service Module
 *
 * Conversations, messages, typing indicators, read receipts, reactions.
 *
 * Routes:
 *   POST   /conversations                           → create conversation
 *   GET    /conversations                            → list conversations
 *   GET    /conversations/{id}                       → get conversation
 *   POST   /conversations/{id}/participants          → add participant
 *   DELETE /conversations/{id}/participants/{userId} → remove participant
 *   POST   /conversations/{id}/messages              → send message
 *   GET    /conversations/{id}/messages              → get messages
 *   PATCH  /messages/{id}                            → edit message
 *   DELETE /messages/{id}                            → delete message
 *   POST   /messages/{id}/reactions                  → add reaction
 *   POST   /messages/{id}/pin                        → pin message
 *   DELETE /messages/{id}/pin                        → unpin message
 *   GET    /conversations/{id}/pins                  → list pinned messages
 *   POST   /conversations/{id}/typing                → send typing indicator
 *   POST   /conversations/{id}/read                  → mark as read
 *   GET    /conversations/{id}/read-status            → get read status
 */

interface Participant {
    user_id: string;
    role: string;
    joined_at: string;
}
interface Conversation {
    id: string;
    conversation_type: 'direct' | 'group';
    name?: string;
    created_by?: string;
    participant_count: number;
    last_message_at?: string;
    unread_count?: number;
    created_at: string;
    updated_at?: string;
    participants?: Participant[];
}
interface Attachment {
    file_id: string;
    file_name: string;
    file_size: number;
    mime_type: string;
}
interface ChatMessage {
    id: string;
    content: string;
    message_type: 'text' | 'image' | 'file' | 'system';
    sender_id: string;
    sender_type: string;
    sender_agent_model?: string;
    attachments?: Attachment[];
    is_edited: boolean;
    created_at: string;
    thread_id?: string;
    reply_count?: number;
    latest_reply_at?: string;
    reply_user_ids?: string[];
    is_thread_broadcast?: boolean;
    is_pinned?: boolean;
    pinned_at?: string;
}
interface ReadStatus {
    user_id: string;
    last_read_at?: string;
}
interface ChatReaction {
    emoji: string;
    user_id: string;
    message_id: string;
    created_at: string;
}
interface MessagePin {
    message_id: string;
    conversation_id: string;
    pinned_by_user_id: string;
    pinned_at: string;
}
interface PinnedMessagesResponse {
    pins: MessagePin[];
}
interface IntegrationMessage {
    installationId: string;
    targetApplicationId: string;
    text: string;
    idempotencyKey: string;
}
declare class ChatService extends ServiceModule {
    protected basePath: string;
    /** Server-only, write-only grants. Monitor installations cannot post arbitrary text. */
    readonly integrations: {
        post: (input: IntegrationMessage) => Promise<ApiResponse<{
            message_id: string;
        }>>;
    };
    createConversation(data: {
        name?: string;
        participant_ids: string[];
    }, options?: RequestOptions): Promise<ApiResponse<Conversation>>;
    listConversations(params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Conversation>>;
    getConversation(id: string, options?: RequestOptions): Promise<ApiResponse<Conversation>>;
    addParticipant(conversationId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<{
        added: boolean;
    }>>;
    removeParticipant(conversationId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<{
        removed: boolean;
    }>>;
    sendMessage(conversationId: string, data: {
        content: string;
        type?: string;
        thread_id?: string;
        is_thread_broadcast?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<ChatMessage>>;
    getThreadReplies(messageId: string, params?: {
        limit?: number;
        before?: string;
        after?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<ChatMessage[]>>;
    getMessages(conversationId: string, options?: {
        limit?: number;
        before?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<ChatMessage[]>>;
    editMessage(messageId: string, data: {
        content: string;
    }, options?: RequestOptions): Promise<ApiResponse<ChatMessage>>;
    deleteMessage(messageId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    addReaction(messageId: string, data: {
        emoji: string;
    }, options?: RequestOptions): Promise<ApiResponse<ChatReaction>>;
    pinMessage(messageId: string, options?: RequestOptions): Promise<ApiResponse<MessagePin>>;
    unpinMessage(messageId: string, options?: RequestOptions): Promise<ApiResponse<{
        unpinned: boolean;
    }>>;
    getPinnedMessages(conversationId: string, options?: RequestOptions): Promise<ApiResponse<PinnedMessagesResponse>>;
    sendTyping(conversationId: string, options?: RequestOptions): Promise<ApiResponse<{
        sent: boolean;
    }>>;
    markRead(conversationId: string, options?: RequestOptions): Promise<ApiResponse<{
        marked: boolean;
    }>>;
    getReadStatus(conversationId: string, options?: RequestOptions): Promise<ApiResponse<ReadStatus[]>>;
    /** @deprecated Use createConversation() instead */
    createChat(data: {
        participant_ids: string[];
        name?: string;
    }): Promise<ApiResponse<Conversation>>;
}

/**
 * Conference Service Module
 *
 * Audio/video conferencing: call lifecycle, participants, recording, settings, stats.
 *
 * Routes:
 *   POST   /calls                          -> create call
 *   GET    /calls/{id}                     -> get call
 *   GET    /calls                          -> list calls
 *   POST   /calls/{id}/end                 -> end call
 *   POST   /calls/{id}/join               -> join call
 *   POST   /calls/{id}/leave              -> leave call
 *   GET    /calls/{id}/participants        -> list participants
 *   POST   /calls/{id}/recording/start    -> start recording
 *   POST   /calls/{id}/recording/stop     -> stop recording
 *   POST   /calls/{id}/recording/consent  -> consent to recording
 *   GET    /settings                       -> get settings
 *   PUT    /settings                       -> update settings
 *   POST   /calls/{id}/stats              -> submit WebRTC stats
 */

interface CallSession {
    id: string;
    conversation_id?: string;
    call_type: 'audio' | 'video' | 'screen_share';
    status: 'created' | 'active' | 'ended';
    created_by: string;
    started_at?: string;
    ended_at?: string;
    duration_seconds?: number;
    participant_count?: number;
    max_concurrent_participants?: number;
    metadata?: Record<string, unknown>;
    created_at: string;
}
interface CallParticipant {
    id: string;
    user_id: string;
    role: 'host' | 'participant' | 'viewer';
    status: 'invited' | 'joined' | 'left' | 'kicked';
    joined_at?: string;
    left_at?: string;
    duration_seconds?: number;
    has_audio: boolean;
    has_video: boolean;
}
interface JoinCallResponse {
    call_id: string;
    livekit_url: string;
    livekit_token: string;
    participant: CallParticipant;
}
interface ConferenceSettings {
    max_participants_per_call: number;
    max_concurrent_calls: number;
    max_call_duration_seconds: number;
    max_recording_storage_gb: number;
    recording_enabled: boolean;
    recording_auto_start: boolean;
    video_enabled: boolean;
    screen_share_enabled: boolean;
}
interface WebrtcStats {
    bitrate_kbps?: number;
    packet_loss_pct?: number;
    jitter_ms?: number;
    round_trip_ms?: number;
    audio_level?: number;
    video_resolution?: string;
    connection_quality?: 'excellent' | 'good' | 'poor' | 'lost';
}
declare class ConferenceService extends ServiceModule {
    protected basePath: string;
    createCall(data: {
        conversation_id?: string;
        call_type?: 'audio' | 'video' | 'screen_share';
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<CallSession>>;
    getCall(callId: string, options?: RequestOptions): Promise<ApiResponse<CallSession>>;
    listCalls(params?: {
        conversation_id?: string;
        status?: string;
        page?: number;
        per_page?: number;
    }, options?: RequestOptions): Promise<ApiResponse<{
        data: CallSession[];
        pagination: {
            page: number;
            per_page: number;
            total: number;
        };
    }>>;
    endCall(callId: string, options?: RequestOptions): Promise<ApiResponse<CallSession>>;
    joinCall(callId: string, options?: RequestOptions): Promise<ApiResponse<JoinCallResponse>>;
    leaveCall(callId: string, options?: RequestOptions): Promise<ApiResponse<{
        left: boolean;
    }>>;
    listParticipants(callId: string, options?: RequestOptions): Promise<ApiResponse<CallParticipant[]>>;
    startRecording(callId: string, options?: RequestOptions): Promise<ApiResponse<{
        recording_id: string;
        status: string;
    }>>;
    stopRecording(callId: string, options?: RequestOptions): Promise<ApiResponse<{
        recording_id: string;
        status: string;
    }>>;
    consentToRecording(callId: string, options?: RequestOptions): Promise<ApiResponse<{
        granted: boolean;
    }>>;
    getSettings(options?: RequestOptions): Promise<ApiResponse<ConferenceSettings>>;
    updateSettings(data: Partial<ConferenceSettings>, options?: RequestOptions): Promise<ApiResponse<ConferenceSettings>>;
    submitStats(callId: string, stats: WebrtcStats, options?: RequestOptions): Promise<ApiResponse<{
        success: boolean;
    }>>;
}

/**
 * Social Service Module
 *
 * Follow/unfollow, posts, feed, likes, comments, activity feed.
 *
 * Routes:
 *   POST   /users/{id}/follow        → follow user
 *   DELETE /users/{id}/follow        → unfollow user
 *   GET    /users/{id}/followers     → get followers
 *   GET    /users/{id}/following     → get following
 *   GET    /users/{id}/follow-status → check follow status
 *   POST   /posts                    → create post
 *   GET    /posts/{id}               → get post
 *   DELETE /posts/{id}               → delete post
 *   GET    /users/{id}/posts         → user's posts
 *   GET    /feed                     → user's feed
 *   POST   /{type}/{id}/like         → like content
 *   DELETE /{type}/{id}/like         → unlike content
 *   GET    /{type}/{id}/likes        → get likes
 *   POST   /posts/{id}/comments      → comment on post
 *   GET    /posts/{id}/comments      → get comments
 *   GET    /activity                 → activity feed
 *   PATCH  /activity/{id}/read       → mark activity read
 *   PATCH  /activity/read-all        → mark all read
 */

interface SocialPost {
    id: string;
    user_id: string;
    content: string;
    media_urls?: string[];
    visibility: 'public' | 'followers' | 'private';
    likes_count: number;
    comments_count: number;
    shares_count: number;
    created_at: string;
}
/** A canonical app record projected into Social after the app's moderation workflow. */
interface SocialContentProjectionInput {
    author_user_id: string;
    source_kind: string;
    source_id: string;
    distribution_state: 'published' | 'hidden' | 'unpublished' | 'moderated_removed' | 'deleted';
    access_policy?: 'public' | 'followers' | 'premium' | 'private' | 'subscribers';
    content_type?: 'image' | 'video' | 'audio' | 'mixed' | 'text';
    preview_mode?: 'clear' | 'blurred' | 'none';
    title?: string;
    caption?: string;
    preview_photo_id?: string;
    published_at?: string;
}
interface SocialContentProjection extends SocialContentProjectionInput {
    id: string;
    created_at: string;
    updated_at: string;
}
interface SocialDiscoveryCreatorInput {
    creator_user_id: string;
    username: string;
    display_name?: string;
    primary_category?: string;
    avatar_asset_ref?: string;
    is_discoverable: boolean;
}
interface Comment {
    id: string;
    post_id: string;
    user_id: string;
    parent_comment_id?: string;
    content: string;
    likes_count: number;
    created_at: string;
}
interface FollowStatus {
    is_following: boolean;
    is_followed_by: boolean;
}
interface ActivityItem {
    id: string;
    activity_type: string;
    actor_user_id: string;
    target_type?: string;
    target_id?: string;
    metadata?: string;
    is_read: boolean;
    created_at: string;
}
/** Follower/following entry */
interface SocialUser {
    user_id: string;
    followed_at: string;
}
interface Like {
    user_id: string;
    created_at: string;
}
/**
 * Bipolar vote state. Score = up_count - down_count.
 *
 * `value` is the *caller's* current vote on the target:
 *   1 = upvote, -1 = downvote, 0 = no vote.
 */
interface VoteState {
    value: 1 | -1 | 0;
    up_count: number;
    down_count: number;
    score: number;
}
/**
 * View counters for a target.
 *
 * `view_count` is total recorded views. `unique_viewer_count` is the
 * count of distinct (viewer, day) buckets — i.e. how many distinct
 * people viewed across all time, deduped per day.
 */
interface ViewState {
    view_count: number;
    unique_viewer_count: number;
}
declare class SocialService extends ServiceModule {
    protected basePath: string;
    /** Client API-key route; never send an internal platform token from an app. */
    upsertContentPost(input: SocialContentProjectionInput, options?: RequestOptions): Promise<ApiResponse<SocialContentProjection>>;
    upsertDiscoveryCreator(input: SocialDiscoveryCreatorInput, options?: RequestOptions): Promise<ApiResponse<unknown>>;
    follow(userId: string, options?: RequestOptions): Promise<ApiResponse<{
        followed: boolean;
    }>>;
    unfollow(userId: string, options?: RequestOptions): Promise<ApiResponse<{
        unfollowed: boolean;
    }>>;
    getFollowers(userId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<SocialUser>>;
    getFollowing(userId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<SocialUser>>;
    getFollowStatus(userId: string, options?: RequestOptions): Promise<ApiResponse<FollowStatus>>;
    createPost(data: {
        content: string;
        visibility?: string;
    }, options?: RequestOptions): Promise<ApiResponse<SocialPost>>;
    getPost(postId: string, options?: RequestOptions): Promise<ApiResponse<SocialPost>>;
    deletePost(postId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    getUserPosts(userId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<SocialPost>>;
    getFeed(options?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<SocialPost>>;
    like(targetType: string, targetId: string, options?: RequestOptions): Promise<ApiResponse<{
        liked: boolean;
    }>>;
    unlike(targetType: string, targetId: string, options?: RequestOptions): Promise<ApiResponse<{
        unliked: boolean;
    }>>;
    getLikes(targetType: string, targetId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Like>>;
    /**
     * Cast, change, or clear the caller's vote on a target.
     *
     * `value`: 1 = upvote, -1 = downvote, 0 = clear.
     *
     * Idempotent: re-casting the same value is a no-op; clearing when no
     * vote exists is a no-op. Server validates `target_type` matches
     * `[a-z0-9_]{1,64}`. Convention: prefix per app (`weekmob_post`,
     * `gistyo_gist`).
     *
     * Requires an authenticated session; anonymous calls return 401.
     */
    vote(targetType: string, targetId: string, value: 1 | -1 | 0, options?: RequestOptions): Promise<ApiResponse<VoteState>>;
    /**
     * Read the caller's current vote on a target plus the aggregate counts.
     * `value` is 0 when the caller has no vote.
     *
     * Requires an authenticated session.
     */
    getVote(targetType: string, targetId: string, options?: RequestOptions): Promise<ApiResponse<VoteState>>;
    /**
     * Record a view of a target. Increments the total counter
     * unconditionally; increments the unique-viewer counter once per
     * (viewer, UTC day).
     *
     * Authenticated callers don't need to pass `viewerFingerprint` — the
     * user_id is used. Anonymous callers may pass a 64-hex-char
     * fingerprint hash to participate in unique-viewer dedupe; without
     * one, only the total counter moves.
     */
    recordView(targetType: string, targetId: string, viewerFingerprint?: string, options?: RequestOptions): Promise<ApiResponse<ViewState>>;
    /**
     * Read view counters for a target.
     */
    getViews(targetType: string, targetId: string, options?: RequestOptions): Promise<ApiResponse<ViewState>>;
    comment(postId: string, data: {
        content: string;
    }, options?: RequestOptions): Promise<ApiResponse<Comment>>;
    getComments(postId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Comment>>;
    getActivity(params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<ActivityItem>>;
    markActivityRead(activityId: string, options?: RequestOptions): Promise<ApiResponse<ActivityItem>>;
    markAllRead(options?: RequestOptions): Promise<ApiResponse<{
        marked_count: number;
    }>>;
    /** @deprecated Use comment() instead */
    addComment(postId: string, data: {
        content: string;
    }): Promise<ApiResponse<Comment>>;
}

/**
 * Social Policy Service Module
 *
 * Thin SDK wrapper for scalemule-social-policy. The SDK exposes decisions,
 * settings, relationships, contact requests, blocks, mutes, reports, and
 * policy packs; policy rules remain server-owned.
 */

type SocialPolicyIdentityType = 'person' | 'business' | 'workspace' | 'customer' | string;
interface SocialPolicyIdentity {
    identity_id: string;
    identity_type: SocialPolicyIdentityType;
    user_id?: string | null;
    account_id?: string | null;
}
interface SocialPolicyContext {
    context_type?: string | null;
    context_id?: string | null;
    workspace_id?: string | null;
    conversation_id?: string | null;
    customer_space_id?: string | null;
    content_id?: string | null;
}
type SocialPolicyAction = 'message_direct' | 'message_request' | 'connect_request' | 'business_inquiry' | 'view_profile' | 'search_discover' | 'space_invite' | 'follow' | 'block' | 'report' | 'mute' | string;
type SocialPolicyDecision = 'allow' | 'allow_with_warning' | 'route_to_requests' | 'route_to_business_inbox' | 'request_required' | 'deny_blocked' | 'throttle' | 'deny_policy' | string;
interface SocialPolicyDecisionRequest {
    app_key?: string | null;
    account_id?: string | null;
    policy_pack?: string | null;
    actor: SocialPolicyIdentity;
    target: SocialPolicyIdentity;
    action: SocialPolicyAction;
    context?: SocialPolicyContext;
    metadata?: Record<string, unknown> | null;
}
interface SocialPolicyBatchDecisionTarget {
    identity_id: string;
    identity_type: SocialPolicyIdentityType;
    context?: SocialPolicyContext;
}
interface SocialPolicyBatchDecisionRequest {
    app_key?: string | null;
    account_id?: string | null;
    policy_pack?: string | null;
    actor: SocialPolicyIdentity;
    actions: SocialPolicyAction[];
    targets: SocialPolicyBatchDecisionTarget[];
    metadata?: Record<string, unknown> | null;
}
interface SocialPolicyDecisionLimits {
    remaining_today: number;
    reset_at: string;
}
interface SocialPolicyDecisionResponse {
    decision: SocialPolicyDecision;
    effective_decision: SocialPolicyDecision;
    allowed: boolean;
    effective_allowed: boolean;
    reason: string;
    policy_pack: string;
    policy_version: string;
    rollout_mode: 'shadow' | 'report_only' | 'enforce' | string;
    would_have_denied: boolean;
    route?: string | null;
    ui_message?: string | null;
    limits?: SocialPolicyDecisionLimits | null;
    requirements: string[];
    audit_id: string;
}
interface SocialPolicyBatchDecisionItem {
    action: SocialPolicyAction;
    target_identity_id: string;
    decision: SocialPolicyDecisionResponse;
}
interface SocialPolicyBatchDecisionResponse {
    decisions: SocialPolicyBatchDecisionItem[];
}
interface SocialPolicySettings {
    identity_id: string;
    policy_pack: string;
    profile_visibility: string;
    search_visibility: string;
    direct_message_policy: string;
    contact_request_policy: string;
    follow_policy: string;
    business_contact_policy: string;
    presence_visibility: string;
}
interface SocialPolicyUpdateSettingsRequest {
    account_id?: string | null;
    policy_pack?: string | null;
    profile_visibility?: string | null;
    search_visibility?: string | null;
    direct_message_policy?: string | null;
    contact_request_policy?: string | null;
    follow_policy?: string | null;
    business_contact_policy?: string | null;
    presence_visibility?: string | null;
    relationship_visibility?: string | null;
    mention_policy?: string | null;
    comment_policy?: string | null;
    invite_policy?: string | null;
}
interface SocialPolicyRelationshipRequest {
    account_id?: string | null;
    actor_identity_id: string;
    target_identity_id: string;
    relationship_type: string;
    direction?: string | null;
    status?: string | null;
    source_context_type?: string | null;
    source_context_id?: string | null;
    metadata?: Record<string, unknown> | null;
}
interface SocialPolicyRelationship {
    id: string;
    actor_identity_id: string;
    target_identity_id: string;
    relationship_type: string;
    status: string;
}
interface SocialPolicyRelationshipQuery {
    account_id?: string | null;
    identity_id?: string | null;
    relationship_type?: string | null;
}
interface SocialPolicyContactRequestRequest {
    account_id?: string | null;
    actor_identity_id: string;
    target_identity_id: string;
    request_type: string;
    intro_message?: string | null;
    context_type?: string | null;
    context_id?: string | null;
    metadata?: Record<string, unknown> | null;
}
interface SocialPolicyContactRequest {
    id: string;
    status: string;
}
interface SocialPolicyContactRequestQuery {
    account_id?: string | null;
    identity_id: string;
    status?: string | null;
}
interface SocialPolicyContactRequestListItem {
    id: string;
    actor_identity_id: string;
    target_identity_id: string;
    request_type: string;
    intro_message?: string | null;
    context_type?: string | null;
    context_id?: string | null;
    status: string;
    created_at: string;
}
interface SocialPolicyBlockRequest {
    account_id?: string | null;
    blocker_identity_id: string;
    blocked_identity_id: string;
    scope?: string | null;
    reason?: string | null;
    metadata?: Record<string, unknown> | null;
}
interface SocialPolicyUnblockRequest {
    account_id?: string | null;
    blocker_identity_id: string;
    blocked_identity_id: string;
    scope?: string | null;
}
interface SocialPolicyMuteRequest {
    account_id?: string | null;
    actor_identity_id: string;
    target_identity_id: string;
    context_type?: string | null;
    context_id?: string | null;
    metadata?: Record<string, unknown> | null;
}
interface SocialPolicyReportRequest {
    account_id?: string | null;
    reporter_identity_id: string;
    reported_identity_id: string;
    context_type?: string | null;
    context_id?: string | null;
    reason: string;
    details?: string | null;
}
interface SocialPolicyPolicyPack {
    id: string;
    version: string;
    rollout_mode: string;
}
declare class SocialPolicyService extends ServiceModule {
    protected basePath: string;
    decide(request: SocialPolicyDecisionRequest, options?: RequestOptions): Promise<ApiResponse<SocialPolicyDecisionResponse>>;
    batchDecide(request: SocialPolicyBatchDecisionRequest, options?: RequestOptions): Promise<ApiResponse<SocialPolicyBatchDecisionResponse>>;
    decideAction(action: SocialPolicyAction, actor: SocialPolicyIdentity, target: SocialPolicyIdentity, options?: {
        appKey?: string | null;
        accountId?: string | null;
        policyPack?: string | null;
        context?: SocialPolicyContext;
        metadata?: Record<string, unknown> | null;
        requestOptions?: RequestOptions;
    }): Promise<ApiResponse<SocialPolicyDecisionResponse>>;
    decideFollow(actor: SocialPolicyIdentity, target: SocialPolicyIdentity, options?: Parameters<SocialPolicyService['decideAction']>[3]): Promise<ApiResponse<SocialPolicyDecisionResponse>>;
    decideDirectMessage(actor: SocialPolicyIdentity, target: SocialPolicyIdentity, options?: Parameters<SocialPolicyService['decideAction']>[3]): Promise<ApiResponse<SocialPolicyDecisionResponse>>;
    decideContactRequest(actor: SocialPolicyIdentity, target: SocialPolicyIdentity, options?: Parameters<SocialPolicyService['decideAction']>[3]): Promise<ApiResponse<SocialPolicyDecisionResponse>>;
    getSettings(identityId: string, options?: RequestOptions): Promise<ApiResponse<SocialPolicySettings>>;
    updateSettings(identityId: string, request: SocialPolicyUpdateSettingsRequest, options?: RequestOptions): Promise<ApiResponse<SocialPolicySettings>>;
    createRelationship(request: SocialPolicyRelationshipRequest, options?: RequestOptions): Promise<ApiResponse<SocialPolicyRelationship>>;
    listRelationships(params?: SocialPolicyRelationshipQuery, options?: RequestOptions): Promise<ApiResponse<SocialPolicyRelationship[]>>;
    deleteRelationship(relationshipId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    createContactRequest(request: SocialPolicyContactRequestRequest, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequest>>;
    listContactRequestInbox(params: SocialPolicyContactRequestQuery, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequestListItem[]>>;
    listContactRequestSent(params: SocialPolicyContactRequestQuery, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequestListItem[]>>;
    acceptContactRequest(requestId: string, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequest>>;
    ignoreContactRequest(requestId: string, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequest>>;
    declineContactRequest(requestId: string, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequest>>;
    reportContactRequest(requestId: string, options?: RequestOptions): Promise<ApiResponse<SocialPolicyContactRequest>>;
    block(request: SocialPolicyBlockRequest, options?: RequestOptions): Promise<ApiResponse<{
        blocked: boolean;
    }>>;
    unblock(request: SocialPolicyUnblockRequest, options?: RequestOptions): Promise<ApiResponse<{
        unblocked: boolean;
    }>>;
    mute(request: SocialPolicyMuteRequest, options?: RequestOptions): Promise<ApiResponse<{
        muted: boolean;
    }>>;
    unmute(request: SocialPolicyMuteRequest, options?: RequestOptions): Promise<ApiResponse<{
        unmuted: boolean;
    }>>;
    report(request: SocialPolicyReportRequest, options?: RequestOptions): Promise<ApiResponse<{
        reported: boolean;
    }>>;
    listPolicyPacks(options?: RequestOptions): Promise<ApiResponse<SocialPolicyPolicyPack[]>>;
}

/**
 * Referrals Service Module
 *
 * Referral program management — share links, campaigns, attribution, rewards.
 *
 * Routes:
 *   GET    /me            → current user's referral profile + stats
 *   GET    /me/analytics  → referral analytics over time
 *   POST   /links         → create tracked share link (records channel)
 *   GET    /public        → resolve referral code to campaign info (no auth)
 *   GET    /campaign      → get campaign config
 */

interface ReferralProfile {
    referral_code: string;
    share_link: string;
    campaign: ReferralCampaign;
    stats: ReferralStats;
}
interface ReferralCampaign {
    id: string;
    name: string;
    status: 'active' | 'inactive';
    reward_referrer_cents: number;
    reward_friend_cents: number;
    starts_at: string | null;
    ends_at: string | null;
}
interface ReferralStats {
    clicks: number;
    signups: number;
    paid: number;
    rewarded: number;
}
interface ShareLink {
    channel: string;
    share_link: string;
    referral_code: string;
}
interface ReferralAnalytics {
    daily: Array<{
        date: string;
        clicks: number;
        signups: number;
        paid: number;
    }>;
    totals: ReferralStats;
}
interface ResolvedReferral {
    referral_code: string;
    campaign: ReferralCampaign;
}
declare class ReferralsService extends ServiceModule {
    protected basePath: string;
    /**
     * Get current user's referral code, share link, campaign, and stats.
     * Requires member auth.
     */
    getMyReferral(options?: RequestOptions): Promise<ApiResponse<ReferralProfile>>;
    /**
     * Generate a tracked share link. The `channel` param records where
     * the share was initiated (e.g., 'whatsapp', 'email', 'copy').
     * Requires member auth.
     */
    createShareLink(channel?: string, options?: RequestOptions): Promise<ApiResponse<ShareLink>>;
    /**
     * Get referral analytics for the current user over the last N days.
     * Requires member auth.
     */
    getMyAnalytics(days?: number, options?: RequestOptions): Promise<ApiResponse<ReferralAnalytics>>;
    /**
     * Resolve a referral code to its campaign info.
     * Public endpoint — no member auth required, only API key.
     */
    resolveCode(code: string, options?: RequestOptions): Promise<ApiResponse<ResolvedReferral>>;
}

/**
 * Leads Service Module
 *
 * Sales lead capture — e.g. the "Contact us" form on a custom/enterprise plan.
 * Callable by a not-logged-in visitor (only the app's API key is required).
 *
 * Routes:
 *   POST /   → create a lead (tenant-scoped by the app credential)
 *
 * The leads table has native contact fields (name/email/phone) plus a free-form
 * `metadata` JSON. Enterprise-form extras (company, job title, employees,
 * country, message) and the plan context are placed into `metadata`.
 */

interface CreateLeadInput {
    /** Required. Full contact name (e.g. `${firstName} ${lastName}`). */
    contactName: string;
    /** Required. */
    contactEmail: string;
    contactPhone?: string;
    /** Defaults to 'sales_inquiry'. */
    serviceCategory?: string;
    /** Defaults to 'form'. */
    leadSource?: string;
    /** Free-text "how can sales help you?". Stored in metadata. */
    message?: string;
    company?: string;
    jobTitle?: string;
    employees?: string;
    country?: string;
    /** The plan the enquiry is about (custom/enterprise tier). */
    planId?: string;
    planName?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    /** Extra fields merged into the lead's metadata. */
    metadata?: Record<string, unknown>;
}
interface Lead {
    id: string;
    contact_name: string;
    contact_email: string;
    contact_phone?: string;
    service_category: string;
    lead_source: string;
    lead_status: string;
    created_at: string;
}
declare class LeadsService extends ServiceModule {
    protected basePath: string;
    /**
     * Submit a sales lead. Enterprise-form extras and the plan context are folded
     * into `metadata` (the leads table has no native company/employees columns).
     */
    create(input: CreateLeadInput, options?: RequestOptions): Promise<ApiResponse<Lead>>;
}

/**
 * Billing Service Module
 *
 * Compatibility wrapper for the remaining `/v1/money/billing/*` endpoints.
 *
 * Routes:
 *   POST   /customers                    → create customer
 *   POST   /payment-methods              → add payment method
 *   GET    /invoices                       → list invoices
 *   GET    /invoices/{id}                  → get invoice
 *   POST   /invoices/{id}/pay              → pay invoice
 *   GET    /invoices/{id}/pdf              → invoice PDF
 *   POST   /connected-accounts             → create connected account
 *   GET    /connected-accounts/me          → get own connected account
 *   GET    /connected-accounts/{id}        → get connected account
 *   POST   /connected-accounts/{id}/onboarding-link → create onboarding link
 *   POST   /connected-accounts/{id}/account-session → create account session (embedded onboarding)
 *   GET    /connected-accounts/{id}/payout-schedule → get payout schedule
 *   PUT    /connected-accounts/{id}/payout-schedule → set payout schedule
 *   POST   /setup-sessions                 → create setup session
 *
 * Subscription lifecycle, usage, ledger, payment creation, and marketplace
 * settlement moved out of `money-billing` during the April 10, 2026 cutover.
 * Use `@scalemule/money` for the full money-service family.
 */

interface Customer {
    id: string;
    sm_application_id?: string;
    account_id?: string;
    sm_user_id?: string;
    billing_mode?: 'test' | 'live';
    stripe_customer_id?: string;
    stripe_account_id?: string | null;
    email: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}
interface Subscription {
    id: string;
    customer_id: string;
    stripe_subscription_id?: string;
    plan_id: string;
    status: string;
    current_period_start: string;
    current_period_end: string;
    cancel_at?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}
interface Invoice {
    id: string;
    customer_id: string;
    sm_application_id?: string;
    account_id?: string;
    billing_mode?: 'test' | 'live';
    stripe_account_id?: string | null;
    stripe_invoice_id?: string;
    amount_due: number;
    amount_paid: number;
    currency: string;
    status: string;
    due_date?: string;
    paid_at?: string;
    created_at: string;
}
interface UsageSummary$1 {
    customer_id: string;
    event_type: string;
    total_quantity: number;
    total_cost: number;
    event_count: number;
}
interface PaymentMethod {
    id: string;
    customer_id: string;
    sm_application_id?: string;
    account_id?: string;
    billing_mode?: 'test' | 'live';
    stripe_account_id?: string | null;
    stripe_payment_method_id?: string;
    type: string;
    last4?: string;
    brand?: string;
    exp_month?: number;
    exp_year?: number;
    is_default: boolean;
    created_at: string;
}
/**
 * Identifies the target account for an account-scoped billing call.
 * `billing_mode` defaults to the application's configured mode if omitted.
 */
interface AccountScopedBillingRequest {
    account_id: string;
    billing_mode?: 'test' | 'live';
}
interface PortalSession {
    url: string;
    expires_at: string;
}
interface AttachPaymentMethodRequest {
    stripe_payment_method_id: string;
    set_default?: boolean;
}
interface InvoiceListParams {
    limit?: number;
    cursor?: string;
}
interface InvoiceListResponse {
    data: Invoice[];
    next_cursor?: string | null;
}
interface ConnectedAccount {
    id: string;
    email: string;
    country: string;
    status: 'pending' | 'onboarding' | 'active' | 'restricted' | 'disabled';
    charges_enabled: boolean;
    payouts_enabled: boolean;
    onboarding_complete: boolean;
    details_submitted: boolean;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface AccountBalance {
    currency: string;
    available_cents: number;
    pending_cents: number;
    reserved_cents: number;
}
interface Payment {
    id: string;
    customer_id: string;
    connected_account_id?: string;
    amount_cents: number;
    currency: string;
    platform_fee_cents: number;
    provider_fee_cents: number;
    creator_net_cents: number;
    status: string;
    payment_type?: string;
    client_secret?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}
interface Refund {
    id: string;
    payment_id: string;
    amount_cents: number;
    platform_fee_reversal_cents: number;
    reason?: string;
    status: string;
    created_at: string;
}
interface Payout {
    id: string;
    amount_cents: number;
    currency: string;
    status: string;
    arrival_date?: string;
    created_at: string;
}
interface PayoutSchedule {
    schedule_interval: string;
    minimum_amount_cents: number;
    day_of_week?: number;
    day_of_month?: number;
}
interface Transaction {
    id: string;
    entry_type: string;
    account_type: string;
    amount_cents: number;
    currency: string;
    category: string;
    reference_type: string;
    description?: string;
    created_at: string;
}
interface TransactionSummary {
    gross_cents: number;
    platform_fee_cents: number;
    net_cents: number;
    payout_cents: number;
    refund_cents: number;
}
interface PaymentListParams extends PaginationParams {
    status?: string;
    connected_account_id?: string;
    payment_type?: string;
}
interface TransactionListParams extends PaginationParams {
    account_id?: string;
    category?: string;
    date_from?: string;
    date_to?: string;
}
interface TransactionSummaryParams {
    account_id?: string;
    date_from?: string;
    date_to?: string;
}
interface Product {
    id: string;
    connected_account_id: string;
    external_product_id: string;
    name: string;
    description?: string;
    active: boolean;
    created_at: string;
}
interface Price {
    id: string;
    connected_account_id: string;
    product_id: string;
    external_price_id: string;
    unit_amount_cents: number;
    currency: string;
    recurring_interval?: string;
    active: boolean;
    created_at: string;
}
interface ConnectedAccountSubscription {
    id: string;
    connected_account_id: string;
    price_id: string;
    external_subscription_id: string;
    external_account_id: string;
    status: string;
    current_period_start?: string;
    current_period_end?: string;
    cancel_at_period_end: boolean;
    created_at: string;
}
interface Transfer {
    id: string;
    connected_account_id: string;
    payment_id?: string;
    amount_cents: number;
    currency: string;
    status: 'created' | 'processing' | 'succeeded' | 'failed' | 'needs_reconciliation';
    external_transfer_id?: string;
    idempotency_key: string;
    created_at: string;
}
interface ConnectedSetupIntentResponse {
    client_secret: string;
    external_account_id: string;
}
interface PaymentStatusResponse extends Payment {
    updated_at: string;
}
interface ConnectedSubscriptionListParams extends PaginationParams {
    connected_account_id?: string;
}
declare class BillingService extends ServiceModule {
    protected basePath: string;
    private retiredSurface;
    /** @deprecated Use `getAccountCustomer({ account_id })`. Targets the user-scoped legacy endpoint. */
    createCustomer(data: {
        email: string;
        name?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Customer>>;
    /** @deprecated Use `attachAccountPaymentMethod({ account_id }, ...)`. Targets the user-scoped legacy endpoint. */
    addPaymentMethod(data: {
        type: string;
        token: string;
    }, options?: RequestOptions): Promise<ApiResponse<PaymentMethod>>;
    private accountBase;
    getAccountCustomer(req: AccountScopedBillingRequest, options?: RequestOptions): Promise<ApiResponse<Customer>>;
    listAccountPaymentMethods(req: AccountScopedBillingRequest, options?: RequestOptions): Promise<ApiResponse<PaymentMethod[]>>;
    attachAccountPaymentMethod(req: AccountScopedBillingRequest, body: AttachPaymentMethodRequest, options?: RequestOptions): Promise<ApiResponse<PaymentMethod>>;
    detachAccountPaymentMethod(req: AccountScopedBillingRequest, paymentMethodId: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    setDefaultAccountPaymentMethod(req: AccountScopedBillingRequest, paymentMethodId: string, options?: RequestOptions): Promise<ApiResponse<PaymentMethod>>;
    listAccountInvoices(req: AccountScopedBillingRequest, params?: InvoiceListParams, options?: RequestOptions): Promise<ApiResponse<InvoiceListResponse>>;
    getAccountInvoice(req: AccountScopedBillingRequest, invoiceId: string, options?: RequestOptions): Promise<ApiResponse<Invoice>>;
    createAccountPortalSession(req: AccountScopedBillingRequest, body?: {
        return_url?: string;
    }, options?: RequestOptions): Promise<ApiResponse<PortalSession>>;
    subscribe(data: {
        customer_id: string;
        plan_id: string;
    }, options?: RequestOptions): Promise<ApiResponse<Subscription>>;
    listSubscriptions(params?: PaginationParams, options?: RequestOptions): Promise<PaginatedResponse<Subscription>>;
    cancelSubscription(id: string, options?: RequestOptions): Promise<ApiResponse<Subscription>>;
    resumeSubscription(id: string, options?: RequestOptions): Promise<ApiResponse<Subscription>>;
    upgradeSubscription(id: string, data: {
        plan_id: string;
    }, options?: RequestOptions): Promise<ApiResponse<Subscription>>;
    reportUsage(data: {
        metric: string;
        quantity: number;
    }, options?: RequestOptions): Promise<ApiResponse<{
        recorded: boolean;
    }>>;
    getUsageSummary(options?: RequestOptions): Promise<ApiResponse<UsageSummary$1[]>>;
    listInvoices(params?: PaginationParams, options?: RequestOptions): Promise<PaginatedResponse<Invoice>>;
    getInvoice(id: string, options?: RequestOptions): Promise<ApiResponse<Invoice>>;
    payInvoice(id: string, options?: RequestOptions): Promise<ApiResponse<Invoice>>;
    getInvoicePdf(id: string, options?: RequestOptions): Promise<ApiResponse<{
        url: string;
    }>>;
    createConnectedAccount(data: {
        email: string;
        country?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ConnectedAccount>>;
    getConnectedAccount(id: string, options?: RequestOptions): Promise<ApiResponse<ConnectedAccount>>;
    getMyConnectedAccount(options?: RequestOptions): Promise<ApiResponse<ConnectedAccount>>;
    createOnboardingLink(id: string, data: {
        return_url: string;
        refresh_url: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        url: string;
    }>>;
    getAccountBalance(id: string, options?: RequestOptions): Promise<ApiResponse<AccountBalance>>;
    createAccountSession(id: string, options?: RequestOptions): Promise<ApiResponse<{
        client_secret: string;
    }>>;
    getPublishableKey(options?: RequestOptions): Promise<ApiResponse<{
        publishable_key: string;
    }>>;
    createPayment(data: {
        amount_cents: number;
        currency?: string;
        connected_account_id?: string;
        platform_fee_percent?: number;
        platform_fee_cents?: number;
        payment_type?: string;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Payment>>;
    getPayment(id: string, options?: RequestOptions): Promise<ApiResponse<Payment>>;
    listPayments(params?: PaymentListParams, options?: RequestOptions): Promise<PaginatedResponse<Payment>>;
    refundPayment(id: string, data?: {
        amount_cents?: number;
        reason?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Refund>>;
    getPayoutHistory(accountId: string, params?: PaginationParams, options?: RequestOptions): Promise<PaginatedResponse<Payout>>;
    getPayoutSchedule(accountId: string, options?: RequestOptions): Promise<ApiResponse<PayoutSchedule>>;
    setPayoutSchedule(accountId: string, data: {
        schedule_interval: string;
        minimum_amount_cents?: number;
        day_of_week?: number;
        day_of_month?: number;
    }, options?: RequestOptions): Promise<ApiResponse<PayoutSchedule>>;
    getTransactions(params?: TransactionListParams, options?: RequestOptions): Promise<PaginatedResponse<Transaction>>;
    getTransactionSummary(params?: TransactionSummaryParams, options?: RequestOptions): Promise<ApiResponse<TransactionSummary>>;
    createSetupSession(data: {
        return_url: string;
        cancel_url: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        client_secret: string;
    }>>;
    createProduct(data: {
        connected_account_id: string;
        name: string;
        description?: string;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Product>>;
    createPrice(data: {
        connected_account_id: string;
        product_id: string;
        unit_amount_cents: number;
        currency?: string;
        recurring_interval?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Price>>;
    deactivatePrice(id: string, options?: RequestOptions): Promise<ApiResponse<Price>>;
    createConnectedSubscription(data: {
        connected_account_id: string;
        price_id: string;
        email: string;
        payment_method_id?: string;
        setup_intent_id?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ConnectedAccountSubscription>>;
    cancelConnectedSubscription(id: string, data?: {
        at_period_end?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<ConnectedAccountSubscription>>;
    listConnectedSubscriptions(params?: ConnectedSubscriptionListParams, options?: RequestOptions): Promise<PaginatedResponse<ConnectedAccountSubscription>>;
    createConnectedSetupIntent(data: {
        connected_account_id: string;
        return_url: string;
    }, options?: RequestOptions): Promise<ApiResponse<ConnectedSetupIntentResponse>>;
    createTransfer(data: {
        connected_account_id: string;
        amount_cents: number;
        currency?: string;
        payment_id?: string;
        idempotency_key: string;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Transfer>>;
    syncPaymentStatus(id: string, options?: RequestOptions): Promise<ApiResponse<PaymentStatusResponse>>;
    /** @removed Use subscribe() instead. */
    createSubscription(data: {
        customer_id: string;
        plan_id: string;
    }): Promise<never>;
    /** @removed Use listInvoices() instead. */
    getInvoices(params?: PaginationParams): Promise<never>;
}

/**
 * Analytics Service Module
 *
 * Event tracking (v2 JetStream-buffered), page views, funnels, metrics.
 *
 * Routes:
 *   POST /v2/events            → track event (JetStream buffered)
 *   POST /v2/events/batch      → batch track events
 *   POST /page-view            → track page view
 *   POST /identify             → identify user
 *   POST /alias                → alias anonymous to user
 *   GET  /events               → query events
 *   GET  /aggregations         → get aggregations
 *   GET  /top-events           → top events
 *   GET  /users/active         → active users
 *   POST /funnels              → create funnel
 *   GET  /funnels              → list funnels
 *   GET  /funnels/{id}/conversions → funnel conversions
 *   POST /metrics              → track metric
 *   GET  /metrics/query        → query metrics
 */

interface CounterCell {
    day: string;
    listing?: string | null;
    channel: 'untagged' | 'unknown' | 'owned' | 'search' | 'community' | 'partner' | 'referral' | 'qr' | 'paid' | 'google_ads' | 'facebook_ads';
    outcome: 'landing' | 'missing' | 'unavailable' | 'throttled' | 'prefetch' | 'automated' | 'store_approved' | 'store_failed';
    count: number;
}
interface BatchEvent {
    event: string;
    properties?: Record<string, unknown>;
    user_id?: string;
    anonymous_id?: string;
    session_id?: string;
    client_event_id?: string;
    client_timestamp?: string;
    /** @deprecated use client_timestamp */
    timestamp?: string;
}
interface BatchReceipt {
    tracked: number;
    retry_indices?: number[];
    event_id?: string | null;
    session_id?: string | null;
    /** Compatibility alias for tracked. A receipt acknowledges queueing only. */
    count: number;
}
interface AnalyticsEvent {
    id: string;
    event_name: string;
    user_id?: string;
    anonymous_id?: string;
    properties?: Record<string, unknown>;
    created_at: string;
}
interface Funnel {
    id: string;
    funnel_name: string;
    steps: string;
    created_at: string;
}
interface FunnelConversion {
    date_bucket: string;
    step_index: number;
    step_name: string;
    users_entered: number;
    users_completed: number;
    conversion_rate?: number;
}
interface ActiveUsers {
    active_users: number;
    period: string;
}
interface EventAggregation {
    time_bucket: string;
    event_name: string;
    count: number;
}
interface TopEvent {
    event_name: string;
    count: number;
}
interface MetricDataPoint {
    timestamp: string;
    value: number;
    dimensions?: Record<string, unknown>;
}
declare class AnalyticsService extends ServiceModule {
    protected basePath: string;
    track(event: string, properties?: Record<string, unknown>, userId?: string, options?: RequestOptions): Promise<ApiResponse<{
        tracked: boolean;
        event_id?: string;
        session_id?: string;
    }>>;
    /**
     * Track that a visitor saw an experiment variant. Send it once per visitor and flag; the event
     * carries `properties.experiments` so the experiment report attributes it.
     */
    trackExposure(flagKey: string, variant: string, userId?: string, options?: RequestOptions): Promise<ApiResponse<{
        tracked: boolean;
    }>>;
    trackBatch(events: BatchEvent[], options?: RequestOptions): Promise<ApiResponse<BatchReceipt>>;
    trackPageView(data?: {
        path?: string;
        title?: string;
        referrer?: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        tracked: boolean;
    }>>;
    identify(userId: string, traits?: Record<string, unknown>, anonymousId?: string, options?: RequestOptions): Promise<ApiResponse<{
        identified: boolean;
    }>>;
    alias(userId: string, anonymousId: string, options?: RequestOptions): Promise<ApiResponse<{
        aliased: boolean;
    }>>;
    queryEvents(filters?: PaginationParams & Record<string, unknown>): Promise<PaginatedResponse<AnalyticsEvent>>;
    getAggregations(filters?: Record<string, unknown>): Promise<ApiResponse<EventAggregation[]>>;
    getTopEvents(filters?: Record<string, unknown>): Promise<ApiResponse<TopEvent[]>>;
    getActiveUsers(): Promise<ApiResponse<ActiveUsers>>;
    createFunnel(data: {
        name: string;
        steps: string[];
    }): Promise<ApiResponse<Funnel>>;
    listFunnels(): Promise<ApiResponse<Funnel[]>>;
    getFunnelConversions(id: string): Promise<ApiResponse<FunnelConversion[]>>;
    /** Server only. Retain one batch UUID across retries of the same cells. */
    trackCounters(batchId: string, cells: CounterCell[]): Promise<ApiResponse<{
        applied: boolean;
        cells: number;
    }>>;
    /** UTC dates, exclusive end. Empty results do not establish zero traffic. */
    readCounters(start: string, end: string): Promise<ApiResponse<CounterCell[]>>;
    trackMetric(data: {
        name: string;
        value: number;
        tags?: Record<string, string>;
        timestamp?: string;
    } | {
        metric_name: string;
        value: number;
        dimensions?: Record<string, string>;
        timestamp?: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        tracked: boolean;
    }>>;
    queryMetrics(filters?: Record<string, unknown>): Promise<ApiResponse<MetricDataPoint[]>>;
    /** @deprecated Use queryEvents() instead */
    query(filters?: Record<string, unknown>): Promise<ApiResponse<AnalyticsEvent[]>>;
}

interface FlagDefinition {
    id: string;
    application_id: string;
    flag_key: string;
    name: string;
    description?: string | null;
    flag_type: 'boolean' | 'string' | 'number' | 'json';
    default_value: unknown;
    status: 'active' | 'inactive' | 'archived';
    tags: string[];
    created_by?: string | null;
    created_at: string;
    updated_at: string;
}
interface FlagEnvironment {
    id: string;
    application_id: string;
    flag_id: string;
    environment: string;
    enabled: boolean;
    default_value?: unknown;
}
interface FlagCondition {
    attribute: string;
    operator: 'eq' | 'neq' | 'in' | 'not_in' | 'contains' | 'starts_with' | 'ends_with' | 'gt' | 'gte' | 'lt' | 'lte' | 'regex' | 'semver_eq' | 'semver_neq' | 'semver_gt' | 'semver_gte' | 'semver_lt' | 'semver_lte' | 'exists' | 'not_exists' | string;
    value?: unknown;
    values?: unknown[];
}
interface TargetingRule {
    id: string;
    application_id: string;
    flag_id: string;
    environment: string;
    name: string;
    priority: number;
    serve_value: unknown;
    rollout_percentage?: number | null;
    conditions: FlagCondition[];
    enabled: boolean;
    created_at: string;
    updated_at: string;
}
interface FlagVariant {
    id: string;
    application_id: string;
    flag_id: string;
    variant_key: string;
    value: unknown;
    weight: number;
    created_at: string;
    updated_at: string;
}
interface FlagSegment {
    id: string;
    application_id: string;
    segment_key: string;
    name: string;
    description?: string | null;
    conditions: FlagCondition[];
    included_users: string[];
    excluded_users: string[];
    created_at: string;
    updated_at: string;
}
interface FlagAuditEntry {
    id: string;
    application_id: string;
    flag_id?: string | null;
    actor_type: string;
    actor_id: string;
    actor_email?: string | null;
    action: string;
    before_value?: unknown;
    after_value?: unknown;
    metadata?: unknown;
    created_at: string;
}
interface FlagDetail {
    flag: FlagDefinition;
    environments: FlagEnvironment[];
    rules: TargetingRule[];
    variants: FlagVariant[];
}
interface FlagEvaluation<T = unknown> {
    flag_id: string;
    flag_key: string;
    environment: string;
    value: T;
    reason: 'disabled' | 'rule_match' | 'variant' | 'default' | string;
    matched_rule_id?: string | null;
    variant_key?: string | null;
    bucket?: number | null;
}
interface CreateFlagRequest {
    flag_key: string;
    name: string;
    description?: string;
    flag_type?: 'boolean' | 'string' | 'number' | 'json';
    default_value?: unknown;
    tags?: string[];
}
interface UpdateFlagRequest {
    flag_key?: string;
    name?: string;
    description?: string | null;
    flag_type?: 'boolean' | 'string' | 'number' | 'json';
    default_value?: unknown;
    tags?: string[];
    status?: 'active' | 'inactive' | 'archived';
}
interface CreateRuleRequest {
    environment: string;
    name: string;
    priority?: number;
    serve_value: unknown;
    rollout_percentage?: number | null;
    conditions?: FlagCondition[];
    enabled?: boolean;
}
interface UpdateRuleRequest extends Partial<CreateRuleRequest> {
}
interface CreateVariantRequest {
    variant_key: string;
    value: unknown;
    weight: number;
}
interface UpdateVariantRequest extends Partial<CreateVariantRequest> {
}
interface CreateSegmentRequest {
    segment_key: string;
    name: string;
    description?: string;
    conditions?: FlagCondition[];
    included_users?: string[];
    excluded_users?: string[];
}
interface UpdateSegmentRequest extends Partial<CreateSegmentRequest> {
}
interface UpsertEnvironmentRequest {
    enabled: boolean;
    default_value?: unknown;
}
declare class FlagsService extends ServiceModule {
    protected basePath: string;
    evaluate<T = unknown>(flagKey: string, context?: Record<string, unknown>, environment?: string, options?: RequestOptions): Promise<ApiResponse<FlagEvaluation<T>>>;
    /**
     * Assign a visitor to an experiment: a flag with weighted variants, evaluated with a stable
     * identifier (`session_id` or `user_id`) so the assignment is sticky. Attach the result to
     * analytics events with `withExperiments` and track one exposure with `analytics.trackExposure`.
     */
    experiment<T = unknown>(flagKey: string, context?: Record<string, unknown>, environment?: string, options?: RequestOptions): Promise<ApiResponse<ExperimentAssignment<T>>>;
    evaluateBatch(flagKeys: string[], context?: Record<string, unknown>, environment?: string, options?: RequestOptions): Promise<ApiResponse<Record<string, FlagEvaluation>>>;
    evaluateAll(context?: Record<string, unknown>, environment?: string, options?: RequestOptions): Promise<ApiResponse<Record<string, FlagEvaluation>>>;
    list(params?: {
        applicationId?: string;
        status?: string;
        search?: string;
    }, options?: RequestOptions): Promise<ApiResponse<FlagDefinition[]>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<FlagDetail>>;
    create(data: CreateFlagRequest, params?: {
        applicationId?: string;
    }, options?: RequestOptions): Promise<ApiResponse<FlagDetail>>;
    update(id: string, data: UpdateFlagRequest, options?: RequestOptions): Promise<ApiResponse<FlagDetail>>;
    archive(id: string, options?: RequestOptions): Promise<ApiResponse<FlagDetail>>;
    activate(id: string, options?: RequestOptions): Promise<ApiResponse<FlagDetail>>;
    deactivate(id: string, options?: RequestOptions): Promise<ApiResponse<FlagDetail>>;
    listRules(id: string, options?: RequestOptions): Promise<ApiResponse<TargetingRule[]>>;
    createRule(id: string, data: CreateRuleRequest, options?: RequestOptions): Promise<ApiResponse<TargetingRule>>;
    updateRule(id: string, data: UpdateRuleRequest, options?: RequestOptions): Promise<ApiResponse<TargetingRule>>;
    deleteRule(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    listVariants(id: string, options?: RequestOptions): Promise<ApiResponse<FlagVariant[]>>;
    createVariant(id: string, data: CreateVariantRequest, options?: RequestOptions): Promise<ApiResponse<FlagVariant>>;
    updateVariant(id: string, data: UpdateVariantRequest, options?: RequestOptions): Promise<ApiResponse<FlagVariant>>;
    deleteVariant(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    listSegments(params?: {
        applicationId?: string;
    }, options?: RequestOptions): Promise<ApiResponse<FlagSegment[]>>;
    createSegment(data: CreateSegmentRequest, params?: {
        applicationId?: string;
    }, options?: RequestOptions): Promise<ApiResponse<FlagSegment>>;
    updateSegment(id: string, data: UpdateSegmentRequest, options?: RequestOptions): Promise<ApiResponse<FlagSegment>>;
    deleteSegment(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    listEnvironments(id: string, options?: RequestOptions): Promise<ApiResponse<FlagEnvironment[]>>;
    upsertEnvironment(id: string, environment: string, data: UpsertEnvironmentRequest, options?: RequestOptions): Promise<ApiResponse<FlagEnvironment>>;
    listAudit(id: string, limit?: number, options?: RequestOptions): Promise<ApiResponse<FlagAuditEntry[]>>;
}

/**
 * Communication Service Module
 *
 * Email, SMS, push notifications with template support.
 *
 * Routes:
 *   POST   /email/send                         → send email
 *   POST   /email/templates/{name}/send        → send templated email
 *   POST   /sms/send                           → send SMS
 *   POST   /sms/templates/{name}/send          → send templated SMS
 *   POST   /push/send                          → send push notification
 *   POST   /push/register                      → register push token
 *   DELETE /push/tokens/{token}                → unregister push token (legacy)
 *   DELETE /push/tokens/by-id/{id}             → unregister push token by ID
 *   PUT    /push/tokens/by-id/{id}/user        → associate token with authenticated user
 *   DELETE /push/tokens/by-id/{id}/user        → disassociate user (logout)
 *   GET    /push/settings/me                   → get push settings for current app
 *   GET    /push/topics                        → list notification topics
 *   POST   /push/topics/{id}/subscribe         → subscribe to topic
 *   DELETE /push/topics/{id}/subscribe         → unsubscribe from topic
 *   GET    /push/subscriptions                 → list subscriptions
 *   GET    /push/preferences                   → get push preferences
 *   PUT    /push/preferences                   → update push preferences
 *   GET    /messages/{id}                      → get message status
 */

interface MessageStatus {
    id: string;
    channel: string;
    recipient: string;
    status: string;
    provider: string;
    provider_message_id?: string;
    sent_at?: string;
    delivered_at?: string;
    opened_at?: string;
    clicked_at?: string;
    failed_at?: string;
    error_message?: string;
}
interface PushToken {
    id: string;
    platform: 'ios' | 'android' | 'web';
    user_id?: string;
    is_active: boolean;
    created_at: string;
}
interface PushTokenAssociationResult {
    id: string;
    user_id: string;
    subscriptions_copied: number;
}
interface PushSettings {
    push_enabled: boolean;
    webpush_enabled: boolean;
    vapid_public_key: string | null;
    fcm_enabled: boolean;
    apns_enabled: boolean;
    silent_push_enabled: boolean;
    rich_media_enabled: boolean;
    broadcast_enabled: boolean;
    max_per_user_per_hour: number;
    max_per_user_per_day: number;
}
interface PushTopic {
    id: string;
    name: string;
    display_name: string;
    description: string | null;
    is_default: boolean;
    is_visible: boolean;
    subscriber_count?: number;
}
interface PushSubscriptionInfo {
    id: string;
    topic_id: string;
    topic_name?: string;
}
interface PushPreferences {
    marketing_enabled: boolean;
    transactional_enabled: boolean;
    alert_enabled: boolean;
    quiet_hours_enabled: boolean;
    quiet_hours_start: string | null;
    quiet_hours_end: string | null;
    quiet_hours_tz: string | null;
}
interface WebPushSubscriptionData {
    endpoint: string;
    keys: {
        p256dh: string;
        auth: string;
    };
}
interface RegisterPushTokenData {
    token: string;
    platform: 'ios' | 'android' | 'web';
    device_id?: string;
    subscription?: WebPushSubscriptionData;
    app_version?: string;
    os_version?: string;
    device_model?: string;
    timezone?: string;
    language?: string;
    browser?: string;
    registration_source?: string;
}
declare class CommunicationService extends ServiceModule {
    protected basePath: string;
    sendEmail(data: {
        to: string;
        subject: string;
        html_body: string;
        text_body?: string;
        message_type?: string;
    }, options?: RequestOptions): Promise<ApiResponse<MessageStatus>>;
    sendEmailTemplate(template: string, data: {
        to: string;
        variables?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<MessageStatus>>;
    sendSms(data: {
        to: string;
        message: string;
    }, options?: RequestOptions): Promise<ApiResponse<MessageStatus>>;
    sendSmsTemplate(template: string, data: {
        to: string;
        variables?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<MessageStatus>>;
    sendPush(data: {
        user_id: string;
        title: string;
        body: string;
        data?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<MessageStatus>>;
    registerPushToken(data: RegisterPushTokenData, options?: RequestOptions): Promise<ApiResponse<PushToken>>;
    /** @deprecated Use unregisterPushTokenById() for web push tokens */
    unregisterPushToken(token: string, options?: RequestOptions): Promise<ApiResponse<{
        unregistered: boolean;
    }>>;
    unregisterPushTokenById(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    associatePushTokenUserById(id: string, options?: RequestOptions): Promise<ApiResponse<PushTokenAssociationResult>>;
    disassociatePushTokenUser(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    getMyPushSettings(options?: RequestOptions): Promise<ApiResponse<PushSettings>>;
    listTopics(options?: RequestOptions): Promise<ApiResponse<PushTopic[]>>;
    subscribeTopic(topicId: string, data?: {
        push_token_id?: string;
    }, options?: RequestOptions): Promise<ApiResponse<void>>;
    unsubscribeTopic(topicId: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    listSubscriptions(options?: RequestOptions): Promise<ApiResponse<PushSubscriptionInfo[]>>;
    getPushPreferences(options?: RequestOptions): Promise<ApiResponse<PushPreferences>>;
    updatePushPreferences(data: Partial<PushPreferences>, options?: RequestOptions): Promise<ApiResponse<PushPreferences>>;
    getMessageStatus(id: string, options?: RequestOptions): Promise<ApiResponse<MessageStatus>>;
    /** @deprecated Use sendSms() instead */
    sendSMS(data: {
        to: string;
        message: string;
    }): Promise<ApiResponse<MessageStatus>>;
    /** @deprecated Use sendPush() instead */
    sendPushNotification(data: {
        user_id: string;
        title: string;
        body: string;
        data?: Record<string, unknown>;
    }): Promise<ApiResponse<MessageStatus>>;
}

/**
 * Notifications Service
 *
 * In-app notification management — list, read, dismiss.
 * Notifications are created server-side by the notification pipeline
 * and delivered in real-time via WebSocket or fetched via these endpoints.
 */

interface Notification {
    id: string;
    kind: string;
    title: string;
    body: string;
    icon_url?: string;
    action_url?: string;
    data: unknown;
    priority: 'high' | 'normal' | 'low';
    is_read: boolean;
    read_at?: string;
    created_at: string;
}
interface NotificationListResponse {
    notifications: Notification[];
    has_more: boolean;
}
interface UnreadCountResponse {
    count: number;
}
interface ListNotificationsParams {
    /** Only return unread notifications */
    unread_only?: boolean;
    /** Filter by notification kind (e.g., 'video.ready') */
    kind?: string;
    /** ISO 8601 timestamp — return notifications created after this time */
    since?: string;
    /** Max results per page (default: 20, max: 100) */
    limit?: number;
    /** Cursor for pagination (created_at of last item) */
    cursor?: string;
}
declare class NotificationsService extends ServiceModule {
    protected basePath: string;
    /**
     * List notifications for the authenticated user.
     *
     * @example
     * ```ts
     * // All unread
     * const { data } = await sm.notifications.list({ unread_only: true })
     *
     * // With pagination
     * const { data } = await sm.notifications.list({ limit: 10, cursor: lastCreatedAt })
     *
     * // Since last seen (reconnect catch-up)
     * const { data } = await sm.notifications.list({ unread_only: true, since: '2026-03-25T00:00:00Z' })
     * ```
     */
    list(params?: ListNotificationsParams, options?: RequestOptions): Promise<ApiResponse<NotificationListResponse>>;
    /**
     * Get the count of unread notifications.
     *
     * @example
     * ```ts
     * const { data } = await sm.notifications.unreadCount()
     * console.log(`${data.count} unread`)
     * ```
     */
    unreadCount(options?: RequestOptions): Promise<ApiResponse<UnreadCountResponse>>;
    /**
     * Mark a single notification as read.
     */
    markRead(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    /**
     * Mark all notifications as read.
     */
    markAllRead(options?: RequestOptions): Promise<ApiResponse<void>>;
    /**
     * Dismiss a notification (soft delete).
     */
    dismiss(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
}

/**
 * WebPushManager — Browser push notification subscription manager
 *
 * Handles service worker registration, Notification permission prompts,
 * PushManager.subscribe(), and backend token registration.
 *
 * All HTTP calls go through an injectable PushApiFetcher — this lets
 * the NextJS hook inject a fetcher that routes through /api/push/* proxy,
 * while the React hook injects one that calls the gateway directly.
 */

interface PushApiFetcher {
    getSettings(): Promise<PushSettings>;
    registerToken(data: RegisterPushTokenData): Promise<{
        id: string;
    }>;
    unregisterToken(tokenId: string): Promise<void>;
    associateUser(tokenId: string): Promise<void>;
    disassociateUser(tokenId: string): Promise<void>;
}
interface WebPushManagerOptions {
    /** Service worker URL (default: '/sw.js') */
    serviceWorkerUrl?: string;
    /** Required: HTTP transport abstraction */
    fetcher: PushApiFetcher;
    /** Where the user subscribed (e.g., 'landing_prompt', 'post_signup', 'settings') */
    registrationSource?: string;
}
declare class WebPushManager {
    private fetcher;
    private swUrl;
    private registrationSource?;
    private state;
    private registration;
    constructor(options: WebPushManagerOptions);
    /** Whether the browser supports Web Push */
    isSupported(): boolean;
    /** Current notification permission state */
    getPermissionState(): NotificationPermission | 'unsupported';
    /** Request notification permission from the user */
    requestPermission(): Promise<NotificationPermission>;
    /**
     * Full subscribe flow:
     * 1. Check browser support
     * 2. Request notification permission
     * 3. Register service worker
     * 4. Fetch VAPID public key from backend
     * 5. PushManager.subscribe() with VAPID key
     * 6. Register token with backend
     *
     * @param deviceId Optional device identifier for anonymous users.
     *                 If not provided, generates a random UUID stored in localStorage.
     */
    subscribe(deviceId?: string): Promise<{
        tokenId: string;
        endpoint: string;
    } | null>;
    /** Unsubscribe from browser push and deregister token */
    unsubscribe(): Promise<void>;
    /** Link push token to the currently authenticated user (call after login) */
    associateUser(): Promise<void>;
    /** Clear user association from push token (call before logout) */
    disassociateUser(): Promise<void>;
    /** Check if currently subscribed to push notifications */
    isSubscribed(): Promise<boolean>;
    /** Get the active PushSubscription from the service worker */
    getSubscription(): Promise<PushSubscription | null>;
    /** Get the stored token ID (for external use) */
    getTokenId(): string | null;
    private persistState;
    private clearState;
}

/**
 * Web Push Service Worker Template
 *
 * Exports a JavaScript string that can be served as a service worker.
 * Customers can either:
 * 1. Use this string with a Next.js API route to serve dynamically
 * 2. Copy the content into their own public/sw.js
 *
 * The service worker handles:
 * - push events: parse JSON, show notification
 * - notificationclick: open/focus app window
 * - message posting to client pages for foreground handling
 */
declare const WEB_PUSH_SERVICE_WORKER = "\n// ScaleMule Push Notification Service Worker\n\nself.addEventListener('push', function(event) {\n  if (!event.data) return;\n\n  var data;\n  try {\n    data = event.data.json();\n  } catch (e) {\n    data = { title: 'New Notification', body: event.data.text() };\n  }\n\n  var title = data.title || 'Notification';\n  var options = {\n    body: data.body || '',\n    icon: data.icon || undefined,\n    image: data.image || undefined,\n    badge: data.badge || undefined,\n    data: data.data || data,\n    tag: data.tag || undefined,\n    actions: data.actions || undefined,\n    requireInteraction: data.requireInteraction || false,\n  };\n\n  // Show the notification\n  event.waitUntil(\n    self.registration.showNotification(title, options)\n      .then(function() {\n        // Post message to all client pages for foreground handling\n        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });\n      })\n      .then(function(clients) {\n        clients.forEach(function(client) {\n          client.postMessage({\n            type: 'push-received',\n            payload: data,\n          });\n        });\n      })\n  );\n});\n\nself.addEventListener('notificationclick', function(event) {\n  event.notification.close();\n\n  var url = '/';\n  if (event.notification.data && event.notification.data.url) {\n    url = event.notification.data.url;\n  }\n\n  // Handle action button clicks\n  if (event.action && event.notification.data && event.notification.data.actions) {\n    var action = event.notification.data.actions.find(function(a) {\n      return a.action === event.action;\n    });\n    if (action && action.url) {\n      url = action.url;\n    }\n  }\n\n  event.waitUntil(\n    self.clients.matchAll({ type: 'window', includeUncontrolled: true })\n      .then(function(clientList) {\n        // Try to focus an existing window\n        for (var i = 0; i < clientList.length; i++) {\n          var client = clientList[i];\n          if (client.url.indexOf(self.registration.scope) !== -1 && 'focus' in client) {\n            client.focus();\n            client.navigate(url);\n            return;\n          }\n        }\n        // Open a new window if none exists\n        if (self.clients.openWindow) {\n          return self.clients.openWindow(url);\n        }\n      })\n  );\n});\n";

/**
 * Scheduler Service Module
 *
 * Cron jobs with pause/resume, execution history, and on-demand runs.
 *
 * Routes:
 *   POST   /jobs                 → create job
 *   GET    /jobs                  → list jobs
 *   GET    /jobs/{id}             → get job
 *   PATCH  /jobs/{id}             → update job
 *   DELETE /jobs/{id}             → delete job
 *   POST   /jobs/{id}/pause       → pause job
 *   POST   /jobs/{id}/resume      → resume job
 *   POST   /jobs/{id}/run-now     → trigger immediate run
 *   GET    /jobs/{id}/executions  → execution history
 *   GET    /jobs/{id}/stats       → job statistics
 */

interface SchedulerJob {
    id: string;
    name: string;
    job_name?: string;
    schedule_type: string;
    cron_expression?: string;
    interval_seconds?: number;
    scheduled_at?: string;
    timezone: string;
    target_type: string;
    target_config: unknown;
    is_enabled: boolean;
    status: string;
    next_run_at?: string;
    last_run_at?: string;
    run_count: number;
    created_at: string;
    updated_at: string;
}
interface JobExecution {
    id: string;
    scheduled_job_id: string;
    started_at: string;
    completed_at?: string;
    status: string;
    result?: string;
    error?: string;
    execution_time_ms?: number;
}
interface JobStats {
    id: string;
    scheduled_job_id: string;
    total_executions: number;
    successful_executions: number;
    failed_executions: number;
    avg_execution_time_ms?: number;
    last_success_at?: string;
    last_failure_at?: string;
    updated_at: string;
}
declare class SchedulerService extends ServiceModule {
    protected basePath: string;
    createJob(data: {
        name: string;
        cron: string;
        type: string;
        config: unknown;
    }, options?: RequestOptions): Promise<ApiResponse<SchedulerJob>>;
    listJobs(params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<SchedulerJob>>;
    getJob(id: string, options?: RequestOptions): Promise<ApiResponse<SchedulerJob>>;
    updateJob(id: string, data: Partial<{
        name: string;
        cron: string;
        config: unknown;
    }>, options?: RequestOptions): Promise<ApiResponse<SchedulerJob>>;
    deleteJob(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    pauseJob(id: string, options?: RequestOptions): Promise<ApiResponse<SchedulerJob>>;
    resumeJob(id: string, options?: RequestOptions): Promise<ApiResponse<SchedulerJob>>;
    runNow(id: string, options?: RequestOptions): Promise<ApiResponse<JobExecution>>;
    getExecutions(jobId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<JobExecution>>;
    getStats(jobId: string, options?: RequestOptions): Promise<ApiResponse<JobStats>>;
}

/**
 * Decisions Service Module — ScaleMule Business Logic Plane
 *
 * Deterministic, explainable business decisions evaluated on the tenant's
 * active sealed release. Evaluation returns proposed actions and a signed
 * receipt; it never dispatches side effects.
 *
 * Routes (gateway prefix /v1/decisions, evaluate role):
 *   POST   /evaluate/{key}          → evaluate one decision
 *   POST   /evaluate/batch          → up to 100 evaluations
 *   GET    /receipts/{id}           → signed receipt (audience-gated)
 *   POST   /receipts/{id}/verify    → verify with the receipt-ring public keys
 *
 * Workspace scope: pass `headers: { 'x-requested-account-id': accountId }`
 * (the gateway validates membership and forwards the effective account),
 * the same convention as other account-scoped services.
 */

type DecisionOutcome = 'value' | 'denied' | 'unavailable';
type DecisionTraceLevel = 'none' | 'summary' | 'full';
interface DecisionEvaluateOptions {
    /** Trace verbosity (audience `max_trace` still applies). */
    trace?: DecisionTraceLevel;
    /**
     * Idempotency key: the same key + same inputs replays the stored receipt
     * (`replayed: true`); the same key with different inputs is a 409
     * `IDEMPOTENCY_KEY_REUSED`.
     */
    idempotency_key?: string;
}
interface DecisionReceipt {
    id: string;
    content_hash: string;
    /** Ed25519 signature, hex, over `SM-DECISION-RECEIPT-v1\0` + content_hash. */
    signature: string;
    signature_kid: string;
    issued_at: string;
    expires_at: string;
    has_snapshot: boolean;
    /** The exact signed document — pass it whole to domain services (bookings). */
    signed_document: Record<string, unknown>;
}
interface DecisionVersions {
    release_id: string;
    release_number?: number;
    activation_version?: number;
    registry_revision: number;
    schema_revision: number;
    artifact_hash: string;
    compiler_version: string;
    evaluator_semantics_version: string;
    ir_version?: string;
}
interface DecisionProposedAction {
    action_key: string;
    params: Record<string, unknown>;
}
interface DecisionResult<TValue = unknown> {
    decision_key: string;
    outcome: DecisionOutcome;
    value: TValue | null;
    reason_codes: string[];
    violations: {
        rule_key: string;
        reason_codes: string[];
    }[];
    recommendations: {
        rule_key: string;
        reason_codes: string[];
    }[];
    proposed_actions: DecisionProposedAction[];
    versions: DecisionVersions;
    facts_hash: string;
    fact_sources: Record<string, string>;
    trace: Record<string, unknown> | null;
    receipt: DecisionReceipt | null;
    record_class: string;
    replayed: boolean;
    diverged: boolean;
    latency_us: number;
    resolve_us: number;
}
interface DecisionBatchItem {
    decision_key: string;
    inputs: Record<string, unknown>;
    options?: DecisionEvaluateOptions;
}
interface DecisionBatchResult {
    decision_key: string;
    success: boolean;
    data?: DecisionResult;
    error?: string;
}
/** `appointment.deposit` (home_services pack) result value. */
interface AppointmentDepositValue {
    required: boolean;
    percent_bps: number;
    amount_minor: number;
}
interface ReceiptVerification {
    receipt_id: string;
    verified: boolean;
    error: string | null;
    content_hash: string;
    signature_kid: string;
    expired: boolean;
}
declare class DecisionsService extends ServiceModule {
    protected basePath: string;
    /**
     * Evaluate a decision on the tenant's active release.
     *
     * @example
     * const { data } = await sm.decisions.evaluate<AppointmentDepositValue>(
     *   'appointment.deposit',
     *   { appointment: { quote_id }, customer: { ref: customerRef } },
     *   { idempotency_key: `event:${eventId}` },
     *   { headers: { 'x-requested-account-id': accountId } },
     * );
     */
    evaluate<TValue = unknown>(decisionKey: string, inputs: Record<string, unknown>, options?: DecisionEvaluateOptions, requestOptions?: RequestOptions): Promise<ApiResponse<DecisionResult<TValue>>>;
    /** Evaluate up to 100 decisions in one call (per-item success/error). */
    evaluateBatch(items: DecisionBatchItem[], requestOptions?: RequestOptions): Promise<ApiResponse<DecisionBatchResult[]>>;
    /** Fetch a stored receipt (end users only see their own). */
    getReceipt(receiptId: string, requestOptions?: RequestOptions): Promise<ApiResponse<Record<string, unknown>>>;
    /** Server-side verification of a stored receipt against the receipt ring. */
    verifyReceipt(receiptId: string, requestOptions?: RequestOptions): Promise<ApiResponse<ReceiptVerification>>;
}

/**
 * AI Service Module — ScaleMule AI facade (`sm.ai`)
 *
 * Thin adapter over `@scalemule/ai`: the same typed client, wired to this
 * SDK's credentials (API key, session token, active workspace).
 *
 * Routes (gateway prefix /v1/ai):
 *   POST   /runs                → create a run (idempotent)
 *   GET    /runs/{id}           → read a run
 *   GET    /runs/{id}/events    → lifecycle events (SSE)
 *   POST   /runs/{id}/cancel    → cancel
 *   GET    /operations                          → catalog with options
 *   PUT    /operations/{op}/preference          → own preference
 *   DELETE /operations/{op}/preference          → clear own preference
 *   GET    /operations/{op}/settings            → account settings (admins)
 *   PUT    /operations/{op}/settings            → change account settings (admins)
 *
 * Account scope: the active workspace (`sm.setWorkspaceContext`) is sent as
 * `x-requested-account-id`; the gateway verifies membership. A publishable
 * key with a signed-in user runs as that member; a server-side secret key
 * runs in service mode.
 */

interface AiServiceOptions {
    /** Custom fetch (tests, polyfills). Defaults to `globalThis.fetch`. */
    fetch?: typeof fetch;
}
declare class AiService {
    private readonly ai;
    constructor(client: ScaleMuleClient, options?: AiServiceOptions);
    /** Low-level run API: `create`, `get`, `wait`, `cancel`, `events`. */
    get runs(): ScaleMuleAi['runs'];
    /**
     * Operation selection: `list`, `setPreference`, `clearPreference`,
     * `getSettings`, `updateSettings`. Option keys only; never agent or model ids.
     */
    get operations(): ScaleMuleAi['operations'];
    /** Summarize text and wait for the typed result. */
    summarize(input: SummarizeInput, options?: SummarizeOptions): Promise<AiResult<SummarizeResult>>;
    /** Read one run (alias of `runs.get`). */
    getRun<TOutput = unknown>(runId: string, options?: AiRequestOptions): Promise<AiResult<AiRun<TOutput>>>;
}

type CareService = 'boarding' | 'daycare' | 'house_sitting' | 'drop_in' | 'dog_walking' | 'training' | 'grooming';
type CareChannel = 'rover' | 'wag';
type CareReport = 'identity' | 'unsafe' | 'incorrect' | 'link';
interface DirectoryPolicy {
    revision: number;
    accepting: boolean;
    direct?: boolean;
    published: boolean;
    rover: boolean;
    wag: boolean;
}
interface CareRate {
    service: CareService;
    cents: number;
    active: boolean;
}
interface CareProfile {
    kind: 'individual' | 'facility' | 'business';
    experience: number;
    qualifications: string;
    environment: string;
    rates: CareRate[];
    direct: boolean;
    photo_id?: string | null;
}
interface CareSlot {
    id: string;
    service: CareService | 'meet';
    starts: number;
    ends: number;
    capacity: number;
    revision: number;
}
interface CareCalendar {
    slots: CareSlot[];
    reviews: {
        service: CareService;
        stars: number;
        highlight: string;
    }[];
}
interface CareThread {
    id: string;
    page: string;
    service: CareSlot['service'];
    kind: 'meet' | 'inquiry' | 'booking';
    state: string;
    cents: number;
    pets: number;
    provider: boolean;
    starts?: number | null;
    ends?: number | null;
    hold_until?: number | null;
    reviewed: boolean;
    blocked: boolean;
    messages: {
        from_provider: boolean;
        body: string;
        sent: number;
    }[];
}
interface CareCommand {
    action: 'slot' | 'remove_slot' | 'request' | 'inquire' | 'cancel' | 'accept' | 'decline' | 'block' | 'checkout' | 'refresh_payment' | 'message' | 'finish' | 'complete' | 'review' | 'refund';
    key: string;
    id?: string;
    starts?: number;
    ends?: number;
    capacity?: number;
    pets?: number;
    cents?: number;
    service?: CareSlot['service'];
    independent?: boolean;
    message?: string;
    stars?: number;
    highlight?: string;
}
interface AppointmentChange {
    page: string;
    revision?: number;
    command: CareCommand;
}
interface CareDetails {
    profile?: CareProfile | null;
    display_name: string;
    town: string;
    introduction: string;
    service: CareService;
    cents: number;
    accepts_new: boolean;
}
interface CareOffer extends CareDetails {
    rover?: string | null;
    wag?: string | null;
}
interface PageVersion {
    id: string;
    revision: number;
}
interface ProviderCard extends PageVersion, CareDetails {
    rover: boolean;
    wag: boolean;
}
interface ProviderDraft extends PageVersion {
    state: 'pending' | 'approved' | 'rejected' | 'paused' | 'expired' | 'held' | 'closed';
    offer: CareOffer;
}
interface ProviderDirectory {
    policy: DirectoryPolicy;
    pages: ProviderCard[];
    next: string | null;
}
interface ProviderFilters {
    town?: string;
    service?: CareService;
    after?: string;
    id?: string;
    new_clients?: boolean;
}
type ProviderAction = {
    key: string;
} & ({
    action: 'submit';
    publication_consent: true;
    id?: string;
    revision: number;
    offer: CareOffer;
} | (PageVersion & {
    action: 'pause' | 'close' | 'save' | 'unsave';
}) | (PageVersion & {
    action: 'report';
    reason: CareReport;
}));
type ProviderReview = PageVersion & {
    key: string;
    evidence_ref: string;
} & ({
    action: 'approve';
    verification_method: 'live_demonstration' | 'independent_challenge';
} | {
    action: 'reject' | 'hold' | 'release' | 'dismiss';
    verification_method?: never;
});
declare class ProviderDirectoryService extends ServiceModule {
    protected basePath: string;
    calendar(page: PageVersion, options?: RequestOptions): Promise<ApiResponse<CareCalendar>>;
    portrait(page: PageVersion, options?: RequestOptions): Promise<ApiResponse<{
        data: string;
    }>>;
    uploadPortrait(data: string, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
    }>>;
    inbox(options?: RequestOptions): Promise<ApiResponse<{
        items: CareThread[];
    }>>;
    appointment(change: AppointmentChange, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        url?: string;
    }>>;
    policy(options?: RequestOptions): Promise<ApiResponse<DirectoryPolicy>>;
    configure(policy: DirectoryPolicy, key: string, evidence_ref: string, options?: RequestOptions): Promise<ApiResponse<DirectoryPolicy>>;
    search(filters?: ProviderFilters, options?: RequestOptions): Promise<ApiResponse<ProviderDirectory>>;
    saved(filters?: ProviderFilters, options?: RequestOptions): Promise<ApiResponse<ProviderDirectory>>;
    mine(options?: RequestOptions): Promise<ApiResponse<{
        page: ProviderDraft | null;
    }>>;
    resolve(page: PageVersion, channel: CareChannel, options?: RequestOptions): Promise<ApiResponse<{
        url: string;
    }>>;
    /** Reuse the same key for an uncertain result. Never mint a second key on retry. */
    act(input: ProviderAction, options?: RequestOptions): Promise<ApiResponse<PageVersion>>;
    reviewQueue(after?: string, options?: RequestOptions): Promise<ApiResponse<{
        page: ProviderDraft;
        reasons: CareReport[];
    }[]>>;
    reviewedPages(after?: string, options?: RequestOptions): Promise<ApiResponse<{
        page: ProviderDraft;
        reasons: CareReport[];
    }[]>>;
    moderate(input: ProviderReview, options?: RequestOptions): Promise<ApiResponse<PageVersion>>;
}
interface CarePayoutStatus {
    state: 'disabled' | 'new' | 'ready' | 'incomplete' | 'onboarding';
    url?: string | null;
}
declare class CarePayoutService extends ServiceModule {
    protected basePath: string;
    payouts(enroll: boolean, email?: string, options?: RequestOptions): Promise<ApiResponse<CarePayoutStatus>>;
}

/**
 * Bookings Service Module — quotes, customer stats and booking completion
 * (the appointment system of record for Business Logic Plane decisions).
 *
 * Routes (gateway prefix /v1/bookings):
 *   POST   /quotes                          → create an offered quote (workspace-scoped)
 *   GET    /quotes/{id}                     → get a quote
 *   POST   /quotes/{id}/accept              → accept with a verified `appointment.deposit` receipt
 *   GET    /customers/{ref}/stats           → customer stats projection
 *   POST   /dashboard/bookings/{id}/complete → mark completed (host/admin; updates stats)
 *   POST   /dashboard/bookings/{id}/no-show  → mark no-show (host/admin; updates stats)
 *
 * Workspace scope: pass `headers: { 'x-requested-account-id': accountId }`.
 */

type QuoteState = 'draft' | 'offered' | 'accepted' | 'expired' | 'cancelled';
interface CreateQuoteInput {
    /** Customer-space / user reference (opaque; also `customer.ref` for decisions). */
    customer_ref: string;
    total_minor: number;
    /** ISO-4217. */
    currency: string;
    event_type_id?: string;
    location_ref?: string;
    expires_at?: string;
    metadata?: Record<string, unknown>;
}
interface QuoteDeposit {
    required: boolean;
    amount_minor: number;
    percent_bps: number;
    currency: string;
    receipt_id: string;
    receipt_hash: string;
    decided_at: string;
}
interface Quote {
    id: string;
    account_id: string;
    event_type_id: string | null;
    customer_ref: string;
    location_ref: string | null;
    total_minor: number;
    currency: string;
    state: QuoteState;
    expires_at: string | null;
    version: number;
    decision_receipt_id: string | null;
    decision_receipt_hash: string | null;
    metadata: (Record<string, unknown> & {
        deposit?: QuoteDeposit;
    }) | null;
    created_at: string;
    updated_at: string;
}
interface AcceptQuoteInput {
    /** The quote version last seen (optimistic concurrency). */
    expected_version: number;
    /** The `receipt` object returned by `sm.decisions.evaluate('appointment.deposit', …)`. */
    decision_receipt: Pick<DecisionReceipt, 'id' | 'content_hash' | 'signature' | 'signature_kid' | 'signed_document'>;
}
interface CustomerStats {
    customer_ref: string;
    completed_count: number;
    no_show_count: number;
    cancelled_count: number;
    last_completed_at: string | null;
}
interface BookingCompletionResult {
    ok: boolean;
    status: 'completed' | 'no_show';
    customer_stats: CustomerStats | null;
}
declare class BookingsService extends ServiceModule {
    protected basePath: string;
    /** Create an offered quote for a customer in the active workspace. */
    createQuote(input: CreateQuoteInput, requestOptions?: RequestOptions): Promise<ApiResponse<Quote>>;
    getQuote(quoteId: string, requestOptions?: RequestOptions): Promise<ApiResponse<Quote>>;
    /**
     * Accept a quote with a verified deposit receipt. Bookings re-verifies the
     * receipt signature and binding server-side and commits the receipt id/hash
     * and deposit on the quote.
     */
    acceptQuote(quoteId: string, input: AcceptQuoteInput, requestOptions?: RequestOptions): Promise<ApiResponse<Quote>>;
    getCustomerStats(customerRef: string, requestOptions?: RequestOptions): Promise<ApiResponse<CustomerStats>>;
    /** Host/admin: mark a booking completed (maintains the customer stats projection). */
    completeBooking(bookingId: string, reason?: string, requestOptions?: RequestOptions): Promise<ApiResponse<BookingCompletionResult>>;
    /** Host/admin: mark a booking as a no-show (maintains the customer stats projection). */
    markNoShow(bookingId: string, reason?: string, requestOptions?: RequestOptions): Promise<ApiResponse<BookingCompletionResult>>;
}

/**
 * Permissions Service Module
 *
 * RBAC: roles, permissions, policies, checks.
 *
 * Routes:
 *   POST /roles                      → create role
 *   GET  /roles                       → list roles
 *   POST /roles/{id}/permissions      → assign permissions to role
 *   POST /users/{id}/roles            → assign role to user
 *   POST /check                       → check single permission
 *   POST /batch-check                 → check multiple permissions
 *   GET  /users/{id}/permissions      → get user's permissions
 *   POST /policies                    → create policy
 *   GET  /policies                    → list policies
 *   POST /evaluate                    → evaluate policy
 */

type IdentityType = 'member' | 'user';
interface Role {
    id: string;
    role_name: string;
    description?: string;
    role_level?: number;
    created_at: string;
}
interface PermissionCheck {
    granted: boolean;
    permission: string;
    resource_type?: string;
    resource_id?: string;
    reason: string;
}
interface Policy {
    id: string;
    policy_name: string;
    description?: string;
    effect: string;
    resource_pattern: string;
    action_pattern: string;
    conditions?: Record<string, unknown>;
    priority: number;
    is_active: boolean;
    principals: Array<{
        principal_type: string;
        principal_id: string;
    }>;
    created_at: string;
}
/** Full permission matrix for an identity — single request, no N+1 */
interface PermissionMatrix {
    identityId: string;
    identityType: IdentityType;
    role?: string;
    roleLevel?: number;
    policyVersion: number;
    permissions: Record<string, Record<string, 'allow' | 'deny'>>;
}
/** Check if a specific resource:action is allowed in the matrix */
declare function canPerform(matrix: PermissionMatrix | null, resource: string, action: string): boolean;
/** Check if the matrix identity has at least the given role level */
declare function hasMinRoleLevel(matrix: PermissionMatrix | null, minLevel: number): boolean;
declare class PermissionsService extends ServiceModule {
    protected basePath: string;
    createRole(data: {
        name: string;
        description?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Role>>;
    listRoles(options?: RequestOptions): Promise<ApiResponse<Role[]>>;
    assignPermissions(roleId: string, permissions: string[], options?: RequestOptions): Promise<ApiResponse<Role>>;
    assignRole(userId: string, roleId: string, options?: RequestOptions): Promise<ApiResponse<{
        assigned: boolean;
    }>>;
    /** Check a single permission. Supports identity_type for unified model. */
    check(identityId: string, permission: string, options?: RequestOptions & {
        identityType?: IdentityType;
        resourceType?: string;
        resourceId?: string;
    }): Promise<ApiResponse<PermissionCheck>>;
    /** Batch check multiple permissions for an identity. */
    batchCheck(identityId: string, permissions: string[], options?: RequestOptions & {
        identityType?: IdentityType;
    }): Promise<ApiResponse<PermissionCheck[]>>;
    /** Fetch the full permission matrix for an identity (single request, no N+1). */
    getMatrix(identityId: string, identityType?: IdentityType, options?: RequestOptions): Promise<ApiResponse<PermissionMatrix>>;
    getUserPermissions(userId: string, options?: RequestOptions): Promise<ApiResponse<string[]>>;
    createPolicy(data: {
        name: string;
        effect: 'allow' | 'deny';
        actions: string[];
        resources: string[];
        conditions?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Policy>>;
    listPolicies(options?: RequestOptions): Promise<ApiResponse<Policy[]>>;
    evaluate(data: {
        user_id: string;
        action: string;
        resource: string;
        context?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<{
        allowed: boolean;
        reason?: string;
    }>>;
    /** @deprecated Use assignPermissions() instead */
    assignPermission(roleId: string, permission: string): Promise<ApiResponse<Role>>;
    /** @deprecated Use check() instead */
    checkPermission(userId: string, permission: string): Promise<ApiResponse<PermissionCheck>>;
}

/**
 * Workspaces Service Module
 *
 * Workspace CRUD, members, invitations, SSO.
 * Workspaces are resource containers (own projects, goals, settings, people, agents).
 *
 * Routes (via /v1/workspaces):
 *   POST   /                              → create workspace
 *   GET    /                               → list workspaces
 *   GET    /mine                           → list my workspaces
 *   GET    /{id}                           → get workspace
 *   PATCH  /{id}                           → update workspace
 *   DELETE /{id}                           → delete workspace
 *   GET    /{id}/members                   → list members
 *   POST   /{id}/members                   → add member
 *   PATCH  /{id}/members/{userId}          → update member role
 *   DELETE /{id}/members/{userId}          → remove member
 *   POST   /{id}/invitations               → invite
 *   GET    /{id}/invitations               → list invitations
 *   POST   /invitations/{token}/accept     → accept invitation
 *   DELETE /invitations/{id}               → cancel invitation
 *   POST   /{id}/sso/configure             → configure SSO
 *   GET    /{id}/sso                        → get SSO config
 */

interface Workspace$1 {
    id: string;
    kind: 'workspace';
    name: string;
    description?: string;
    owner_user_id: string;
    plan_type?: string;
    member_limit?: number;
    created_at: string;
}
interface WorkspaceMember {
    id: string;
    container_id: string;
    sm_user_id: string;
    role: string;
    joined_at: string;
    full_name?: string;
    email?: string;
    avatar_url?: string;
}
interface WorkspaceInvitation {
    id: string;
    container_id: string;
    email: string;
    invited_by: string;
    role: string;
    token?: string;
    status: string;
    expires_at: string;
    created_at: string;
}
interface SsoConfig {
    id: string;
    container_id: string;
    provider_type: string;
    provider_name?: string;
    saml_idp_entity_id?: string;
    saml_idp_sso_url?: string;
    oauth_client_id?: string;
    oauth_authorize_url?: string;
    oauth_token_url?: string;
    oauth_userinfo_url?: string;
    allowed_domains?: string[];
    attribute_mapping?: Record<string, unknown>;
    is_enabled: boolean;
    is_enforced: boolean;
    jit_provisioning_enabled: boolean;
    default_role: string;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
declare class WorkspacesService extends ServiceModule {
    protected basePath: string;
    create(data: {
        name: string;
        description?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Workspace$1>>;
    list(params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Workspace$1>>;
    mine(params?: PaginationParams, options?: RequestOptions): Promise<PaginatedResponse<Workspace$1>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<Workspace$1>>;
    update(id: string, data: Partial<{
        name: string;
        description: string;
    }>, options?: RequestOptions): Promise<ApiResponse<Workspace$1>>;
    delete(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    listMembers(workspaceId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<WorkspaceMember>>;
    addMember(workspaceId: string, data: {
        user_id: string;
        role: string;
    }, options?: RequestOptions): Promise<ApiResponse<WorkspaceMember>>;
    updateMember(workspaceId: string, userId: string, data: {
        role: string;
    }, options?: RequestOptions): Promise<ApiResponse<WorkspaceMember>>;
    removeMember(workspaceId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<{
        removed: boolean;
    }>>;
    invite(workspaceId: string, data: {
        email: string;
        role: string;
    }, options?: RequestOptions): Promise<ApiResponse<WorkspaceInvitation>>;
    listInvitations(workspaceId: string, options?: RequestOptions): Promise<ApiResponse<WorkspaceInvitation[]>>;
    acceptInvitation(token: string, options?: RequestOptions): Promise<ApiResponse<WorkspaceInvitation>>;
    cancelInvitation(id: string, options?: RequestOptions): Promise<ApiResponse<{
        cancelled: boolean;
    }>>;
    configureSso(workspaceId: string, data: {
        provider: string;
        domain: string;
        metadata_url?: string;
    }, options?: RequestOptions): Promise<ApiResponse<SsoConfig>>;
    getSso(workspaceId: string, options?: RequestOptions): Promise<ApiResponse<SsoConfig>>;
}

/**
 * Teams Service Module
 *
 * Team CRUD, members, invitations.
 * Teams are membership/coordination groups (group people and agents; do not own resources).
 * SSO is NOT available for teams — use workspaces for SSO.
 *
 * Routes (via /v1/teams):
 *   POST   /                              → create team
 *   GET    /                               → list teams
 *   GET    /mine                           → list my teams
 *   GET    /{id}                           → get team
 *   PATCH  /{id}                           → update team
 *   DELETE /{id}                           → delete team
 *   GET    /{id}/members                   → list members
 *   POST   /{id}/members                   → add member
 *   PATCH  /{id}/members/{userId}          → update member role
 *   DELETE /{id}/members/{userId}          → remove member
 *   POST   /{id}/invitations               → invite
 *   GET    /{id}/invitations               → list invitations
 *   POST   /invitations/{token}/accept     → accept invitation
 *   DELETE /invitations/{id}               → cancel invitation
 */

interface Team {
    id: string;
    kind: 'team';
    name: string;
    description?: string;
    owner_user_id: string;
    plan_type?: string;
    member_limit?: number;
    created_at: string;
}
interface TeamMember {
    id: string;
    container_id: string;
    sm_user_id: string;
    role: string;
    joined_at: string;
    full_name?: string;
    email?: string;
    avatar_url?: string;
}
interface TeamInvitation {
    id: string;
    container_id: string;
    email: string;
    invited_by: string;
    role: string;
    token?: string;
    status: string;
    expires_at: string;
    created_at: string;
}
declare class TeamsService extends ServiceModule {
    protected basePath: string;
    create(data: {
        name: string;
        description?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Team>>;
    list(params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Team>>;
    mine(params?: PaginationParams, options?: RequestOptions): Promise<PaginatedResponse<Team>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<Team>>;
    update(id: string, data: Partial<{
        name: string;
        description: string;
    }>, options?: RequestOptions): Promise<ApiResponse<Team>>;
    delete(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    listMembers(teamId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<TeamMember>>;
    addMember(teamId: string, data: {
        user_id: string;
        role: string;
    }, options?: RequestOptions): Promise<ApiResponse<TeamMember>>;
    updateMember(teamId: string, userId: string, data: {
        role: string;
    }, options?: RequestOptions): Promise<ApiResponse<TeamMember>>;
    removeMember(teamId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<{
        removed: boolean;
    }>>;
    invite(teamId: string, data: {
        email: string;
        role: string;
    }, options?: RequestOptions): Promise<ApiResponse<TeamInvitation>>;
    listInvitations(teamId: string, options?: RequestOptions): Promise<ApiResponse<TeamInvitation[]>>;
    acceptInvitation(token: string, options?: RequestOptions): Promise<ApiResponse<TeamInvitation>>;
    cancelInvitation(id: string, options?: RequestOptions): Promise<ApiResponse<{
        cancelled: boolean;
    }>>;
}

/**
 * Graph Service Module
 *
 * Graph database: nodes, edges, traversal, algorithms.
 *
 * Routes:
 *   POST /nodes                           → create node
 *   PATCH /nodes/{id}                     → update node
 *   POST /edges                           → create edge
 *   GET  /nodes/{id}/edges                → get edges for node
 *   GET  /nodes/{id}/traverse             → traverse graph
 *   POST /shortest-path                   → shortest path
 *   GET  /nodes/{id}/neighbors            → neighbors
 *   POST /algorithms/pagerank             → PageRank
 *   POST /algorithms/centrality           → centrality
 *   POST /algorithms/connected-components → connected components
 */

interface GraphNode {
    node_id: string;
    node_type: string;
    properties: Record<string, unknown>;
    created_at: string;
}
interface GraphEdge {
    edge_id: string;
    from_node_id: string;
    to_node_id: string;
    edge_type: string;
    properties?: Record<string, unknown>;
    weight: number;
    created_at: string;
}
interface TraversalResult {
    nodes: GraphNode[];
    edges: GraphEdge[];
    depth: number;
}
interface ShortestPathResult {
    path: string[];
    distance: number;
    edges: GraphEdge[];
}
declare class GraphService extends ServiceModule {
    protected basePath: string;
    createNode(data: {
        label: string;
        properties?: Record<string, unknown>;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<GraphNode>>;
    updateNode(nodeId: string, data: {
        properties: Record<string, unknown>;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<GraphNode>>;
    createEdge(data: {
        from_id: string;
        to_id: string;
        type: string;
        properties?: Record<string, unknown>;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<GraphEdge>>;
    getEdges(nodeId: string, options?: {
        type?: string;
        direction?: 'in' | 'out' | 'both';
    }, requestOptions?: RequestOptions): Promise<ApiResponse<GraphEdge[]>>;
    traverse(nodeId: string, options?: {
        depth?: number;
        direction?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<TraversalResult>>;
    shortestPath(options: {
        from: string;
        to: string;
        max_depth?: number;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<ShortestPathResult>>;
    neighbors(nodeId: string, options?: {
        depth?: number;
        type?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<GraphNode[]>>;
    pageRank(options?: {
        iterations?: number;
        damping?: number;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<Record<string, number>>>;
    centrality(options?: {
        algorithm?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<Record<string, number>>>;
    connectedComponents(options?: RequestOptions): Promise<ApiResponse<string[][]>>;
}

/**
 * Functions Service Module
 *
 * Serverless functions: deploy, invoke, logs, executions, metrics.
 *
 * Routes:
 *   POST   /                    → deploy function
 *   GET    /                    → list functions
 *   GET    /{name}              → get function
 *   PATCH  /{name}              → update function
 *   DELETE /{name}              → delete function
 *   POST   /{name}/invoke       → invoke synchronously
 *   POST   /{name}/invoke-async → invoke asynchronously
 *   GET    /{name}/logs         → function logs
 *   GET    /{name}/executions   → execution history
 *   GET    /{name}/metrics      → function metrics
 */

interface ServerlessFunction {
    name: string;
    runtime: string;
    status: string;
    memory_mb?: number;
    timeout_seconds?: number;
    environment?: Record<string, string>;
    created_at: string;
    updated_at: string;
}
interface FunctionExecution {
    id: string;
    function_name: string;
    status: string;
    started_at: string;
    completed_at?: string;
    duration_ms?: number;
    result?: unknown;
    error?: string;
}
interface FunctionMetrics {
    invocations: number;
    errors: number;
    avg_duration_ms: number;
    p99_duration_ms: number;
}
declare class FunctionsService extends ServiceModule {
    protected basePath: string;
    deploy(data: {
        name: string;
        runtime: string;
        code: string;
    }, options?: RequestOptions): Promise<ApiResponse<ServerlessFunction>>;
    list(options?: RequestOptions): Promise<ApiResponse<ServerlessFunction[]>>;
    get(name: string, options?: RequestOptions): Promise<ApiResponse<ServerlessFunction>>;
    update(name: string, data: {
        code?: string;
        config?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<ServerlessFunction>>;
    delete(name: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    invoke(name: string, payload?: unknown, options?: RequestOptions): Promise<ApiResponse<unknown>>;
    invokeAsync(name: string, payload?: unknown, options?: RequestOptions): Promise<ApiResponse<{
        execution_id: string;
    }>>;
    getLogs(name: string, options?: RequestOptions): Promise<ApiResponse<unknown[]>>;
    getExecutions(name: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<FunctionExecution>>;
    getMetrics(name: string, options?: RequestOptions): Promise<ApiResponse<FunctionMetrics>>;
    /** @deprecated Use deploy() instead */
    deployFunction(data: {
        name: string;
        runtime: string;
        code: string;
    }): Promise<ApiResponse<ServerlessFunction>>;
    /** @deprecated Use invoke() instead */
    invokeFunction(name: string, payload?: unknown): Promise<ApiResponse<unknown>>;
}

/**
 * Listings Service Module
 *
 * Marketplace listings: CRUD, search, nearby, favorites.
 *
 * Routes:
 *   POST   /                      → create listing
 *   GET    /{id}                  → get listing
 *   PATCH  /{id}                  → update listing
 *   DELETE /{id}                  → delete listing
 *   GET    /search                → search listings
 *   GET    /nearby                → nearby listings
 *   GET    /categories/{category} → by category
 *   POST   /{id}/favorite         → favorite
 *   DELETE /{id}/favorite         → unfavorite
 *   GET    /favorites             → user's favorites
 *   POST   /{id}/view             → track view
 */

interface Listing {
    id: string;
    title: string;
    description: string;
    price?: number;
    category?: string;
    location?: {
        lat: number;
        lng: number;
    };
    images?: string[];
    status: string;
    view_count?: number;
    favorite_count?: number;
    created_at: string;
    updated_at: string;
}
declare class ListingsService extends ServiceModule {
    protected basePath: string;
    create(data: {
        title: string;
        description: string;
        price?: number;
        category?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Listing>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<Listing>>;
    update(id: string, data: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<Listing>>;
    delete(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    search(query: string, filters?: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<Listing[]>>;
    nearby(nearbyOptions: {
        lat: number;
        lng: number;
        radius: number;
        category?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Listing[]>>;
    getByCategory(category: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Listing>>;
    favorite(listingId: string, options?: RequestOptions): Promise<ApiResponse<{
        favorited: boolean;
    }>>;
    unfavorite(listingId: string, options?: RequestOptions): Promise<ApiResponse<{
        unfavorited: boolean;
    }>>;
    getFavorites(params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Listing>>;
    trackView(listingId: string, options?: RequestOptions): Promise<ApiResponse<{
        tracked: boolean;
    }>>;
    /** @deprecated Use create() instead */
    createListing(data: {
        title: string;
        description: string;
        price?: number;
        category?: string;
    }): Promise<ApiResponse<Listing>>;
    /** @deprecated Use search() instead */
    searchListings(query: string, filters?: Record<string, unknown>): Promise<ApiResponse<Listing[]>>;
    /** @deprecated Use get() instead */
    getListing(id: string): Promise<ApiResponse<Listing>>;
}

type CommunityMapPosition = [longitude: number, latitude: number];
type CommunityMapGeometry = {
    type: 'Point';
    coordinates: CommunityMapPosition;
} | {
    type: 'LineString';
    coordinates: CommunityMapPosition[];
} | {
    type: 'Polygon';
    coordinates: CommunityMapPosition[][];
};
type CommunityMapPrecision = 'CITY' | 'NEIGHBORHOOD' | 'STREET' | 'INTERSECTION' | 'GENERALIZED' | 'EXACT_PUBLIC';
interface CommunityMapSource {
    title: string;
    url: string | null;
    attribution: string;
}
interface CommunityMapArea {
    id: string;
    slug: string;
    name: string;
    kind: string;
    country_code: string | null;
    geometry: CommunityMapGeometry | null;
}
interface CommunityMapReactionDefinition {
    key: string;
    label: string;
    icon: string;
}
interface CommunityMapCollectionConfig {
    voting_enabled?: boolean;
    comments_enabled?: boolean;
    title: string;
    description: string;
    kind: string;
    timezone: string;
    starts_at: string | null;
    ends_at: string | null;
    submissions_open: boolean;
    categories: {
        key: string;
        label: string;
    }[];
    reactions: CommunityMapReactionDefinition[];
    presentation: {
        accent?: string | null;
        season?: string | null;
        map_style_url?: string | null;
    };
}
interface CommunityMapSubmissionPolicy {
    version: string;
    text: string;
    guidelines: string;
}
interface CommunityMapConsent extends CommunityMapSubmissionPolicy {
    accepted: true;
    accepted_at: string;
}
interface CommunityMapCollection {
    submission_policy?: CommunityMapSubmissionPolicy;
    id: string;
    slug: string;
    revision: number;
    config: CommunityMapCollectionConfig;
    areas: CommunityMapArea[];
}
/** Explicit public projection; submitted addresses, contacts and notes are absent. */
interface CommunityMapPublicContent {
    title: string;
    description: string;
    location_label: string;
    precision: CommunityMapPrecision;
    residential: boolean;
    geometry: CommunityMapGeometry;
    external_url: string | null;
    hours: string | null;
    admission: string | null;
    accessibility: string | null;
    family_friendly: boolean | null;
    sources: CommunityMapSource[];
    related_story_urls: string[];
    metadata: Record<string, string | number | boolean | null>;
}
interface CommunityMapMedia {
    content_type?: string;
    id: string;
    caption: string;
    attribution: string;
}
/**
 * Where the contributor's device was when a photo was taken (`camera`, read as the
 * reader form took it) or when they confirmed they were standing at the display
 * (`at-display`). Sent privately with each attachment; editors see it beside the
 * photo's own metadata capture and the public guide never shows it.
 */
type CommunityMapDevicePositionMethod = 'camera' | 'at-display';
interface CommunityMapDevicePosition {
    latitude: number;
    longitude: number;
    /** Radius the device reported, in metres. */
    accuracy_m: number;
    /** When the device read the position (RFC 3339). */
    read_at: string;
    method: CommunityMapDevicePositionMethod;
}
/** Where/when a photo was taken according to its own metadata; coordinates are null when the file had no usable GPS. Editorial-only. */
interface CommunityMapPhotoCapture {
    source: string;
    latitude: number | null;
    longitude: number | null;
    taken_at?: string | null;
    camera?: string | null;
}
interface CommunityMapMediaReceipt {
    id: string;
    status: string;
    /** Whether the uploaded file itself carried a position (never the coordinates). Absent on replayed receipts. */
    position_captured?: boolean;
    device_position_recorded?: boolean;
}
interface CommunityMapFeature {
    id: string;
    slug: string;
    area_id: string;
    category: string;
    revision: number;
    featured: boolean;
    verified: boolean;
    content: CommunityMapPublicContent;
    starts_at: string | null;
    ends_at: string | null;
    media: CommunityMapMedia[];
    reactions: Record<string, number>;
}
interface CommunityMapPage<T> {
    items: T[];
    next_cursor: string | null;
}
interface CommunityMapVote {
    value: -1 | 0 | 1;
    up_count: number;
    down_count: number;
    score: number;
    can_vote: boolean;
}
interface CommunityMapComment {
    id: string;
    body: string;
    author_name: string | null;
    parent_comment_id: string | null;
    depth: number;
    status: 'approved';
    created_at: string;
    updated_at: string;
}
interface CommunityMapCommentInput {
    body: string;
    author_name: string;
    parent_comment_id?: string | null;
    consent: {
        version: string;
        accepted: boolean;
    };
}
interface CommunityMapCommentPage<T = CommunityMapComment> {
    items: T[];
    next_page: number | null;
}
interface CommunityMapEditorialComment extends Omit<CommunityMapComment, 'status'> {
    status: 'pending' | 'approved' | 'spam' | 'deleted';
    revision: number;
    thread_id: string;
    target_type: 'community_map_collection' | 'community_map_feature';
    target_id: string;
    scope_type: 'community_map_collection';
    scope_id: string;
    author_user_id: string | null;
    author_email: string | null;
    consent?: CommunityMapConsent | null;
}
interface CommunityMapFeatureQuery {
    after?: string;
    limit?: number;
    area_id?: string;
    category?: string;
    geometry_type?: CommunityMapGeometry['type'];
    featured?: boolean;
    verified?: boolean;
    active_at?: string;
    bbox?: string;
}
interface CommunityMapProposal {
    title: string;
    description: string;
    location_text: string;
    exact_geometry?: CommunityMapGeometry | null;
    contact_email?: string | null;
    contact_name?: string | null;
    contributor_claim: 'resident' | 'owner' | 'visitor' | 'organizer' | 'other';
    category: string;
    hours?: string | null;
    starts_at?: string | null;
    ends_at?: string | null;
    correction_for?: string | null;
}
interface CommunityMapSubmissionInput {
    consent: {
        version: string;
        accepted: boolean;
    };
    area_id: string;
    idempotency_key: string;
    proposal: CommunityMapProposal;
}
interface CommunityMapOwnSubmission {
    id: string;
    area_id: string;
    status: CommunityMapSubmissionStatus;
    revision: number;
    editable: boolean;
    proposal: CommunityMapProposal;
    feature_id: string | null;
    created_at: string;
    media: {
        id: string;
        caption: string;
        attribution: string;
        content_type: string;
        status: string;
    }[];
}
interface CommunityMapOwnSubmissionPage extends CommunityMapPage<CommunityMapOwnSubmission> {
    reader_key: string;
}
interface CommunityMapSubmissionUpdate {
    expected_revision: number;
    proposal: CommunityMapProposal;
    consent: {
        version: string;
        accepted: boolean;
    };
}
type CommunityMapReportReason = 'no-longer-exists' | 'incorrect-location' | 'incorrect-information' | 'inappropriate-media' | 'duplicate' | 'safety' | 'privacy-removal' | 'other';
interface CommunityMapReportInput {
    reason: CommunityMapReportReason;
    details: string;
    contact_email?: string | null;
    idempotency_key: string;
}
interface CommunityMapReceipt {
    id: string;
    received: boolean;
}
type CommunityMapFeatureStatus = 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'ARCHIVED' | 'REMOVED';
type CommunityMapSubmissionStatus = 'SUBMITTED' | 'REVIEWING' | 'NEEDS_INFO' | 'APPROVED' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED' | 'REMOVED';
interface CommunityMapRevision {
    id: string;
    revision: number;
    status: string;
}
interface CommunityMapFeatureDraft {
    expected_revision?: number;
    area_id: string;
    slug: string;
    category: string;
    featured: boolean;
    verified: boolean;
    content: CommunityMapPublicContent;
    starts_at: string | null;
    ends_at: string | null;
}
interface CommunityMapEditorialFeature extends Omit<CommunityMapFeature, 'media' | 'reactions'> {
    status: CommunityMapFeatureStatus;
    merged_into: string | null;
}
/** Returned only by editorial endpoints after server-side authorization. */
interface CommunityMapPrivateSubmission {
    consent?: CommunityMapConsent | null;
    id: string;
    area_id: string;
    feature_id: string | null;
    status: CommunityMapSubmissionStatus;
    revision: number;
    proposal: CommunityMapProposal;
    created_at: string;
    notes: {
        actor_id: string;
        note: string;
        created_at: string;
    }[];
}
interface CommunityMapEditorialCollection {
    id: string;
    publication_id: string | null;
    slug: string;
    status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    revision: number;
    config: CommunityMapCollectionConfig;
    area_ids?: string[];
    areas?: CommunityMapArea[];
}
interface CommunityMapView {
    id: string;
    collection_id: string;
    publication_id: string | null;
    slug: string;
    enabled: boolean;
    revision: number;
    allow_submissions: boolean;
}
interface CommunityMapPrivateReport {
    id: string;
    feature_id: string;
    reason: CommunityMapReportReason;
    priority: number;
    status: string;
    revision: number;
    report: CommunityMapReportInput & {
        resolution_note?: string;
    };
    created_at: string;
}
interface CommunityMapEditorialMedia extends CommunityMapMedia {
    consent?: CommunityMapConsent | null;
    submission_id: string | null;
    feature_id: string | null;
    status: string;
    revision: number;
    /** From the photo's own metadata. Editorial-only. */
    capture?: CommunityMapPhotoCapture | null;
    /** From the contributor's device. Editorial-only. */
    device_position?: (CommunityMapDevicePosition & {
        source: string;
    }) | null;
}
interface CommunityMapQueueQuery {
    after?: string;
    limit?: number;
    status?: string;
}
/** Only the documented fields travel; the service rejects unknown keys. */
declare function devicePositionPayload(p: CommunityMapDevicePosition): CommunityMapDevicePosition;
/** Reusable collection APIs; use your application's normal SDK credential/context. */
declare class CommunityMapsService extends ServiceModule {
    protected basePath: string;
    readonly editorial: CommunityMapsEditorialService;
    readonly geography: CommunityMapsGeographyService;
    constructor(client: ScaleMuleClient);
    listCollections(query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapCollection>>>;
    getCollection(slug: string, options?: RequestOptions): Promise<ApiResponse<CommunityMapCollection>>;
    listFeatures(slug: string, query?: CommunityMapFeatureQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapFeature>>>;
    getFeature(slug: string, id: string, options?: RequestOptions): Promise<ApiResponse<CommunityMapFeature>>;
    createSubmission(slug: string, data: CommunityMapSubmissionInput, options?: RequestOptions): Promise<ApiResponse<CommunityMapReceipt>>;
    listOwnSubmissions(slug: string, after?: string, options?: RequestOptions): Promise<ApiResponse<CommunityMapOwnSubmissionPage>>;
    updateOwnSubmission(slug: string, id: string, data: CommunityMapSubmissionUpdate, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    uploadMedia(slug: string, submission: string, file: File | Blob, fields: {
        caption: string;
        attribution: string;
        rights_confirmed: boolean;
        idempotency_key?: string;
        consent_version: string;
        device_position?: CommunityMapDevicePosition | null;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapMediaReceipt>>;
    /** @deprecated Use uploadMedia for photos, video and audio. Explicit publication permission is required. */
    uploadPhoto(slug: string, submission: string, file: File | Blob, fields: {
        caption: string;
        attribution: string;
        rights_confirmed: boolean;
        consent_version?: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        status: string;
    }>>;
    /** Read public totals and the signed-in reader's current vote. */
    getVote(slug: string, feature: string, options?: RequestOptions): Promise<ApiResponse<CommunityMapVote>>;
    /** One vote per signed-in reader: 1 up, -1 down, 0 clear. */
    vote(slug: string, feature: string, value: -1 | 0 | 1, options?: RequestOptions): Promise<ApiResponse<CommunityMapVote>>;
    listComments(slug: string, query?: {
        feature_id?: string;
        page?: number;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapCommentPage>>;
    /** All Community Maps comments require editorial review, including authenticated replies. */
    createComment(slug: string, data: CommunityMapCommentInput, featureId?: string, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        status: 'pending';
    }>>;
    react(slug: string, feature: string, reaction: string, active?: boolean, options?: RequestOptions): Promise<ApiResponse<{
        reaction: string;
        active: boolean;
        count: number;
    }>>;
    report(slug: string, feature: string, data: CommunityMapReportInput, options?: RequestOptions): Promise<ApiResponse<CommunityMapReceipt>>;
    /** Proxy this path through your server; never append a secret API key to an image URL. */
    mediaPath(slug: string, media: string): string;
}
/** Editorial identity is required. Selecting a scope never grants permission. */
declare class CommunityMapsEditorialService extends ServiceModule {
    private readonly applicationId?;
    protected basePath: string;
    constructor(client: ScaleMuleClient, applicationId?: string | undefined);
    forApplication(id: string): CommunityMapsEditorialService;
    private path;
    listComments(collection: string, query?: {
        feature_id?: string;
        page?: number;
        status?: CommunityMapEditorialComment['status'];
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapCommentPage<CommunityMapEditorialComment>>>;
    reviewComment(collection: string, comment: string, data: {
        status: CommunityMapEditorialComment['status'];
        expected_revision: number;
        guidelines_reviewed?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapEditorialComment>>;
    listCollections(query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapEditorialCollection>>>;
    getCollection(id: string, options?: RequestOptions): Promise<ApiResponse<CommunityMapEditorialCollection>>;
    createCollection(data: {
        slug: string;
        publication_id?: string | null;
        config: CommunityMapCollectionConfig;
        area_ids: string[];
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    updateCollection(id: string, data: {
        expected_revision: number;
        config: CommunityMapCollectionConfig;
        status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    listFeatures(collection: string, query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapEditorialFeature>>>;
    getFeature(collection: string, id: string, options?: RequestOptions): Promise<ApiResponse<CommunityMapEditorialFeature>>;
    createFeature(collection: string, data: CommunityMapFeatureDraft, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    updateFeature(collection: string, id: string, data: CommunityMapFeatureDraft & {
        expected_revision: number;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    featureCommand(collection: string, id: string, data: {
        expected_revision: number;
        action: 'approve' | 'publish' | 'unpublish' | 'archive' | 'remove' | 'merge';
        public_location_reviewed?: boolean;
        merge_into?: string;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    listSubmissions(collection: string, query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapPrivateSubmission>>>;
    reviewSubmission(collection: string, id: string, data: {
        expected_revision: number;
        status: Exclude<CommunityMapSubmissionStatus, 'PUBLISHED'>;
        feature_id?: string;
        note?: string;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    duplicates(collection: string, submission: string, options?: RequestOptions): Promise<ApiResponse<{
        items: {
            id: string;
            content: CommunityMapPublicContent;
            reasons: string[];
        }[];
        automatic_merge: false;
    }>>;
    listReports(collection: string, query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapPrivateReport>>>;
    reviewReport(collection: string, id: string, data: {
        expected_revision: number;
        status: 'REVIEWING' | 'RESOLVED' | 'REJECTED';
        note: string;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    listMedia(collection: string, query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapEditorialMedia>>>;
    reviewMedia(collection: string, id: string, data: {
        expected_revision: number;
        status: 'APPROVED' | 'PUBLISHED' | 'REJECTED' | 'REMOVED';
        guidelines_reviewed?: boolean;
        feature_id?: string | null;
        caption: string;
        attribution: string;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapRevision>>;
    inviteView(collection: string, data: {
        recipient_application_id: string;
        publication_id?: string | null;
        slug: string;
        allow_submissions: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        enabled: boolean;
        revision: number;
    }>>;
    listViews(query?: CommunityMapQueueQuery, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapView>>>;
    acceptView(id: string, data: {
        expected_revision: number;
        enabled: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        revision: number;
        enabled: boolean;
    }>>;
    revokeView(collection: string, view: string, options?: RequestOptions): Promise<ApiResponse<{
        revoked: boolean;
    }>>;
    getCoverage(publication: string, options?: RequestOptions): Promise<ApiResponse<{
        publication_id: string;
        area_ids: string[];
        revision: number;
    }>>;
    setCoverage(publication: string, areaIds: string[], expectedRevision: number, options?: RequestOptions): Promise<ApiResponse<{
        publication_id: string;
        area_ids: string[];
    }>>;
}
interface CommunityMapCanonicalArea extends CommunityMapArea {
    source_key: string;
    provenance: CommunityMapSource;
    revision: number;
}
/** Platform administrators maintain shared canonical references. Public areas are in getCollection(). */
declare class CommunityMapsGeographyService extends ServiceModule {
    protected basePath: string;
    list(query?: {
        q?: string;
        after?: string;
        limit?: number;
    }, options?: RequestOptions): Promise<ApiResponse<CommunityMapPage<CommunityMapCanonicalArea>>>;
    save(data: Omit<CommunityMapCanonicalArea, 'id' | 'revision'> & {
        expected_revision?: number;
        relationships?: {
            related_area_id: string;
            relationship: 'WITHIN' | 'REGION_MEMBER' | 'AFFILIATED';
        }[];
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        revision: number;
    }>>;
    referencePlaces(query: {
        q: string;
        region: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        items: {
            country: string;
            geoid: string;
            region: string;
            name: string;
            lsad: string;
            latitude: number;
            longitude: number;
        }[];
    }>>;
}

/** BaseNews delivery through the existing News service and ScaleMule identity.
 * Records are evidence-backed projections; a release is not an article.
 * Honor refresh_after and removals. Never use this API as a source-text archive.
 */

type IntelligenceKind = 'event' | 'development' | 'community_story' | 'opportunity' | 'public_notice';
type IntelligenceStatus = 'proposed' | 'approved' | 'scheduled' | 'ongoing' | 'completed' | 'canceled' | 'postponed' | 'disputed';
type IntelligenceVerification = 'unverified' | 'community_submitted' | 'supported' | 'officially_confirmed' | 'independently_verified' | 'disputed';
type IntelligenceSection = 'important' | 'around_you' | 'people' | 'discover' | 'participate';
type CommunityValueOutcome = 'understand' | 'discover' | 'decide' | 'participate' | 'not_relevant';
interface IntelligenceEvent {
    starts_at: string;
    ends_at: string;
    time_zone: string;
    place_entity_id: string | null;
    organizer_entity_id: string | null;
    series_entity_id: string | null;
    cost: string | null;
    accessibility: string | null;
}
interface IntelligenceAction {
    label: string;
    url: string;
    deadline: string | null;
}
interface IntelligenceSource {
    id: string;
    title: string;
    publisher: string;
    url: string;
    published_at: string | null;
    retrieved_at: string | null;
    kind: string;
    distance: string;
    interested_party: boolean | null;
}
interface IntelligenceClaim {
    id: string;
    text: string;
    verification: 'UNVERIFIED' | 'SUPPORTED' | 'VERIFIED' | 'DISPUTED';
    attribution: string | null;
    evidence: {
        source_id: string;
        role: 'DIRECT' | 'CORROBORATING' | 'CONTEXT' | 'CONTRADICTING' | 'ATTRIBUTED_CLAIM';
    }[];
}
interface LocalIntelligenceRecord {
    contract_version: 'basenews/1';
    id: string;
    revision: number;
    title: string;
    why_it_matters: string;
    kind: IntelligenceKind;
    status: IntelligenceStatus;
    section: IntelligenceSection;
    civic_importance: boolean;
    geography_ids: string[];
    related_entity_ids: string[];
    issue_entity_ids: string[];
    topics: string[];
    event: IntelligenceEvent | null;
    actions: IntelligenceAction[];
    claims: IntelligenceClaim[];
    sources: IntelligenceSource[];
    verification: IntelligenceVerification;
    last_verified_at: string | null;
    observed_at: string;
    effective_at: string | null;
    review_due_at: string;
    published_at: string;
    original_reporting_url: string | null;
    original_byline: string;
    originating_publication_id: string;
    license: string;
    supersedes_revision: number | null;
    canonical_references: {
        reporting_package_id: string;
        reporting_revision: number;
        event_id: string | null;
        event_version: number | null;
    };
    /** Refresh or remove the record after this time. Access may have been revoked. */
    refresh_after: string;
    relevance_reasons?: string[];
}
interface LocalIntelligencePreferences {
    personalized: boolean;
    geography_ids: string[];
    topic_codes: string[];
    entity_ids: string[];
    issue_ids: string[];
    record_ids: string[];
}
interface IntelligenceRecordPage {
    contract_version: 'basenews/1';
    items: LocalIntelligenceRecord[];
    next_cursor: string | null;
    /** Keep the FIRST page's checkpoint while bootstrapping the inventory. */
    changes_cursor: string;
    /** Initialize IntelligenceCache.sequence from the FIRST page's value. */
    changes_sequence: string;
}
interface IntelligenceChangePage {
    contract_version: 'basenews/1';
    scope: {
        application_id: string;
        publication_id: string;
    };
    items: {
        sequence: string;
        id: string;
        changed_at: string;
        removed: boolean;
        record: LocalIntelligenceRecord | null;
    }[];
    next_cursor: string;
    has_more: boolean;
    lease_seconds: number;
}
interface LocalBriefing {
    contract_version: 'basenews/1';
    policy_version: string;
    as_of: string;
    geography_id: string;
    personalized: boolean;
    items: LocalIntelligenceRecord[];
    more_available: boolean;
    lease_seconds: number;
}
interface IntelligenceRelease {
    package_id: string;
    package_revision: number;
    expected_revision: number;
    title: string;
    why_it_matters: string;
    kind: IntelligenceKind;
    status: IntelligenceStatus;
    section: IntelligenceSection;
    civic_importance: boolean;
    claim_ids: string[];
    geography_ids: string[];
    related_entity_ids: string[];
    issue_entity_ids: string[];
    topics: string[];
    event: IntelligenceEvent | null;
    actions: IntelligenceAction[];
    verification: IntelligenceVerification;
    last_verified_at: string | null;
    observed_at: string;
    effective_at: string | null;
    review_due_at: string;
    original_reporting_url: string | null;
    redistribution_permitted: boolean;
    privacy_and_consent_reviewed: boolean;
    license: string;
    reason: string;
    destinations: {
        application_id: string;
        publication_id: string;
        expires_at: string;
    }[];
    sensitivity_review: {
        policy_version: string;
        rule_ids: string[];
        reason: string;
    } | null;
}
interface IntelligenceReleaseReceipt {
    id: string;
    revision: number;
    contract_version: 'basenews/1';
}
/** API keys remain server-side in publication apps. Personal preference writes
 * use the reader's authenticated session; agents cannot impersonate a reader.
 * Methods retain the SDK's {data,error} contract and RequestOptions propagation.
 */
declare class LocalIntelligenceService extends ServiceModule {
    protected basePath: string;
    private scope;
    records(publication: string, params?: {
        cursor?: string;
        limit?: number;
        geography?: string;
        kind?: IntelligenceKind;
    }, options?: RequestOptions): Promise<ApiResponse<IntelligenceRecordPage>>;
    get(publication: string, record: string, options?: RequestOptions): Promise<ApiResponse<LocalIntelligenceRecord>>;
    changes(publication: string, params?: {
        cursor?: string;
        limit?: number;
    }, options?: RequestOptions): Promise<ApiResponse<IntelligenceChangePage>>;
    briefing(publication: string, params: {
        geography: string;
        limit?: number;
        personalized?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<LocalBriefing>>;
    /** Agent-safe explicit preferences: evaluated for this request and never saved. */
    briefingForPreferences(publication: string, input: {
        geography: string;
        preferences: LocalIntelligencePreferences;
        limit?: number;
    }, options?: RequestOptions): Promise<ApiResponse<LocalBriefing>>;
    preferences(publication: string, options?: RequestOptions): Promise<ApiResponse<{
        revision: number;
        preferences: LocalIntelligencePreferences;
    }>>;
    savePreferences(publication: string, expectedRevision: number, preferences: LocalIntelligencePreferences, options?: RequestOptions): Promise<ApiResponse<{
        revision: number;
        preferences: LocalIntelligencePreferences;
    }>>;
    deletePreferences(publication: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    feedback(publication: string, record: string, recordRevision: number, outcome: CommunityValueOutcome, options?: RequestOptions): Promise<ApiResponse<{
        recorded: boolean;
    }>>;
    deleteFeedback(publication: string, record: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    /** Requires a human editor with publication publish authority. */
    release(publication: string, input: IntelligenceRelease, idempotencyKey: string, options?: RequestOptions): Promise<ApiResponse<IntelligenceReleaseReceipt>>;
    withdraw(publication: string, record: string, expectedRevision: number, reason: string, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        revision: number;
        removed: true;
    }>>;
}
/** Apply a change batch only to a cache already scoped by application AND
 * publication. Lease expiry is mandatory even when no change notification arrives.
 * No persistence, tracking or cross-publication identity joins are performed.
 */
interface IntelligenceCache {
    scope: {
        application_id: string;
        publication_id: string;
    };
    sequence: string;
    records: ReadonlyMap<string, LocalIntelligenceRecord>;
}
declare function applyIntelligenceChanges(current: IntelligenceCache, changes: IntelligenceChangePage, now?: number): IntelligenceCache;

/** Private reports only. No provider identity or customer records are required. */

interface OfferCapabilities {
    screening?: boolean;
    mediation?: boolean;
}
interface OfferScreening {
    event: 'survey' | 'trial' | 'level_complete' | 'purchase' | 'in_app_purchase';
    outcome: 'in_progress' | 'screened_out' | 'submitted' | 'declined';
    expected_minutes: number;
    remaining_minutes: number;
    review_hours: number;
}
interface OfferScreeningReport extends Omit<OfferScreening, 'outcome'> {
    eligibility: string;
    status: 'in_progress' | 'disqualified' | 'review_denial' | 'review_eligibility' | 'review_missing_credit' | 'awaiting_result';
    terms: OfferGoal;
    credit_authorized: false;
}
type Format = 'banner' | 'medium_rectangle' | 'native_card' | 'interstitial' | 'app_open';
type Stage = 'auction' | 'waterfall';
type MediationSource = {
    timeout_ms: number;
    elapsed_ms: number;
} & ({
    result: 'failed' | 'no_fill';
    bid?: never;
} | {
    result: 'bid';
    bid: {
        format: Format;
        rewarded: boolean;
        currency: string;
        unit: 'cpm' | 'impression' | 'cpc' | 'cpa';
        micros: number;
    };
});
interface MediationScenario extends OfferRevision {
    basis: 'cpm' | 'cpa';
    floor_micros: number;
    budget_ms: number;
    placement: {
        format: Format;
        slot: 'inline' | 'natural_break' | 'resume';
        enabled: boolean;
        foreground: boolean;
        consent: boolean;
        rewarded: boolean;
        accessible: boolean;
        close_available: boolean;
        limit: number;
        shown: number;
        cooldown_seconds: number;
        since_last_seconds?: number;
    };
    auction: MediationSource[];
    waterfall: MediationSource[];
}
interface MediationReport extends OfferRevision {
    billable: false;
    status: 'candidate' | 'no_fill';
    reason: 'unavailable' | 'consent' | 'voluntary_only' | 'accessibility' | 'slot' | 'close_required' | 'frequency' | null;
    candidate: {
        stage: Stage;
        index: number;
        price_micros: number;
    } | null;
    checks: Array<{
        stage: Stage;
        index: number;
        elapsed_ms: number;
        status: 'comparable' | 'timeout' | 'failed' | 'no_fill' | 'invalid' | 'format' | 'currency' | 'unit' | 'floor';
    }>;
    floor_micros: number;
    elapsed_ms: number;
}
interface OfferListing {
    key: string;
    region: string;
    proposal_id: string;
    revision: number;
    expires_at: string;
    stock: number;
    currency: string;
    payout_cents: number;
    benefit: {
        code: string;
        quantity: number;
    };
}
interface SupplierSnapshot {
    sequence: number;
    observed_at: string;
    complete: boolean;
    offers: OfferListing[];
}
interface InventoryReview {
    providers: Array<{
        provider: string;
    } & ({
        current: SupplierSnapshot;
        previous?: SupplierSnapshot;
    } | {
        current?: never;
        previous: SupplierSnapshot;
    })>;
}
type SnapshotStatus = 'review_only' | 'missing_snapshot' | 'partial_snapshot' | 'future_snapshot' | 'stale_snapshot' | 'older_snapshot' | 'changed_replay';
interface InventoryReport {
    as_of: string;
    providers: Array<{
        provider: string;
        status: SnapshotStatus;
    }>;
    listings: Array<{
        provider: string;
        listing: OfferListing;
        app: string;
        platform: 'Web' | 'iOS' | 'Android';
        events: OfferEvent[];
        status: SnapshotStatus | 'inactive_revision' | 'expired' | 'out_of_stock' | 'unsupported_currency' | 'price_mismatch' | 'conflicting_overlap' | 'duplicate';
    }>;
    retained: Array<{
        provider: string;
        listing: OfferListing;
        status: 'snapshot_held' | 'withdrawn' | 'replaced' | 'same_terms';
    }>;
    delivery: false;
    credit_authorized: false;
    billable: false;
}

/** Configuration belongs on the publisher server. Never populate it from a URL. */
interface HousePlacement {
    propertyId: string;
    host: string;
    key: string;
}
interface HouseReadiness {
    property: {
        id: string;
        name: string;
    } | null;
    placements: Array<{
        key: string;
        format: string;
        page_types: string[];
        label: string;
    }>;
    local_house?: {
        host: string;
        placement: string;
        snapshot: string | null;
        eligible: boolean;
        flight_id: string | null;
        creative_id: string | null;
        revision: number | null;
        bound: boolean;
    };
}
interface HouseDelivery {
    delivery_id: string;
    creative_id: string;
    revision: number;
    flight_id: string;
    destination_url: string;
    label: string;
    format: string;
    tier: 'cookieless';
    content: {
        advertiser: string;
        headline: string;
        description: string;
        cta: string;
        link_label?: string;
    };
    about: {
        advertiser: string;
        kind?: string;
        disclosure?: string;
    };
}
interface HousePlan {
    status: 'ok';
    plan_id: string;
    policy_snapshot_at: string;
    deliveries: Partial<Record<string, HouseDelivery>>;
    empty: string[];
    reason?: string;
    preview?: boolean;
}
/** Build the exact opt-in web contract. Older servers fail closed on a site id. */
declare function localHouseRequest(site: HousePlacement): {
    readonly property: {
        readonly id: string;
        readonly host: string;
    };
    readonly local_house_only: true;
    readonly page: {
        readonly type: "front";
        readonly path: "/";
        readonly sensitivity: "clear";
    };
    readonly placements: readonly [string];
    readonly reader: {
        readonly tier: "cookieless";
    };
};
/** Proposed action prices and caps are integer USD cents. No method grants rights or orders delivery. */
type OfferEvent = 'profile_created' | 'tutorial_complete' | 'level_complete' | 'registration' | 'return_visit' | 'trial' | 'purchase' | 'in_app_purchase' | 'survey' | 'rewarded_video';
type PurchaseEvent = 'trial' | 'purchase' | 'in_app_purchase';
type OfferGoal = {
    bid: number;
    deadline_hours: number;
    requires?: OfferEvent[];
} & ({
    event: PurchaseEvent;
    price_cents: number;
    renewal: string;
    cancellation: string;
} | {
    event: Exclude<OfferEvent, PurchaseEvent>;
});
interface ProposalIdentity {
    name: string;
    app: string;
    platform: 'iOS' | 'Android' | 'Web';
}
type OfferTerms = ProposalIdentity & ({
    role: 'publisher';
    floor: number;
    perk: string;
} | ({
    role: 'advertiser';
    url: string;
    terms: string;
    bid: number;
    daily: number;
    budget: number;
    target: number;
} & ({
    event: Exclude<OfferEvent, PurchaseEvent>;
    goals?: OfferGoal[];
} | {
    event: PurchaseEvent;
    goals: OfferGoal[];
})));
interface OfferRevision {
    id: string;
    revision: number;
}
interface OfferProposal extends OfferRevision {
    input: OfferTerms;
    /** UTC epoch milliseconds. A null retired time is still only a private draft. */
    at: number;
    updated: number;
    retired: number | null;
}
interface OfferProposalPage {
    capabilities?: OfferCapabilities;
    items: OfferProposal[];
    more: boolean;
}
type OfferChange = {
    operation_key: string;
} & ({
    input: OfferTerms;
    id?: never;
    revision?: never;
    pause?: never;
} | (OfferRevision & ({
    input: OfferTerms;
    pause?: never;
} | {
    pause: true;
    input?: never;
})));
type OfferQuery = {
    team?: string;
} & ({
    before?: string;
    id?: never;
    revision?: never;
} | {
    id: string;
    revision?: number;
    before?: never;
});
interface OfferScenario extends OfferRevision {
    screening?: OfferScreening;
    elapsed_hours: number;
    events: Array<{
        event: OfferEvent;
        at_hour: number;
    }>;
    used_daily_cents?: number;
    used_total_cents?: number;
}
interface OfferDiagnostic extends OfferRevision {
    screening?: OfferScreeningReport;
    billable: false;
    steps: Array<{
        event: OfferEvent;
        status: 'ready' | 'waiting' | 'met' | 'expired' | 'too_late' | 'out_of_order';
        deadline_hours: number;
        missing: OfferEvent[];
        bid: number;
    }>;
    daily_remaining_cents: number;
    total_remaining_cents: number;
    capacity: number;
    exposure_cents: number;
}
/** Publisher server calls. A plan is neither an impression nor a reward. */
declare class AdsService extends ServiceModule {
    protected basePath: string;
    /** Reads the planner without recording a request or issuing a delivery. */
    checkHouse(site: HousePlacement, options?: RequestOptions): Promise<ApiResponse<HouseReadiness>>;
    /** Ask after opt-in. Render approved fields only after checking the pinned revision. */
    planHouse(site: HousePlacement, options?: RequestOptions): Promise<ApiResponse<HousePlan>>;
    /** Use the server-held delivery id. Validate the returned location before redirecting. */
    houseClick(deliveryId: string, showingId: string, options?: RequestOptions): Promise<ApiResponse<{
        location: string;
        tracked: boolean;
        expires_in?: number;
    }>>;
    /** Current user's drafts, paused history or one saved revision. Supply the end-user session per request. */
    offerProposals(query?: OfferQuery, options?: RequestOptions): Promise<ApiResponse<OfferProposalPage>>;
    /** Create, edit or pause. Retain the same operation_key on retry and compare the saved receipt. */
    saveOfferProposal(change: OfferChange, team?: string, options?: RequestOptions): Promise<ApiResponse<OfferProposalPage & {
        saved: OfferRevision;
    }>>;
    /** Read-only diagnostics for a current private proposal. Events and budget use are hypothetical. */
    checkOfferProposal(scenario: OfferScenario, team?: string, options?: RequestOptions): Promise<ApiResponse<OfferDiagnostic>>;
    /** Compare hypothetical publisher bids without delivery, registration or consent changes. */
    checkOfferMediation(scenario: MediationScenario, team?: string, options?: RequestOptions): Promise<ApiResponse<MediationReport>>;
    /** Review authorized supplier snapshots without importing a feed or changing accepted terms. */
    checkOfferInventory(input: InventoryReview, team?: string, options?: RequestOptions): Promise<ApiResponse<InventoryReport>>;
    private checkCapability;
}

/**
 * Engagement Service Module
 *
 * What a person (or a pet they manage) has done and earned in an application: stamps, a weekly
 * streak, the week's picks, short quizzes and a private collection of saved things. Every part is
 * switched on per application; a part that is off answers `FEATURE_OFF` and should not be shown.
 * The same calls as the iOS SDK's `ScaleMuleEngagement`.
 *
 * Nothing sent from here is taken as proof of an activity: a quiz is finished by answering it, a
 * thing is saved by saving it, and everything else is reported by the service where it happened.
 *
 * Routes (signed in unless noted):
 *   GET    /switches                         → what is on (no account needed)
 *   GET    /picks/daily                     → the public app pick and save availability
 *   GET    /picks/current                    → the week's picks (no account needed)
 *   GET    /me?entities=                     → everything a home screen needs
 *   GET    /me/stamps, /me/streak
 *   GET    /entities/{id}/stamps             → a pet the caller owns or manages
 *   POST   /stamps/seen
 *   GET    /quizzes/{id}                     POST /quizzes/{id}/answers
 *   GET    /me/collection?kind=              PUT, DELETE /me/collection/{kind}/{ref_id}
 */

/** Pets one summary may ask about, and stamps one `markSeen` may name. */
declare const ENGAGEMENT_MAX_ENTITIES = 10;
declare const ENGAGEMENT_MAX_SEEN = 50;
interface EngagementSwitches {
    awards: boolean;
    streaks: boolean;
    picks: boolean;
    quizzes: boolean;
    collections: boolean;
    sharing: boolean;
    reminders: boolean;
}
interface EngagementStep {
    activity_key: string;
    title: string;
    done: boolean;
}
/** A stamp on a shelf: earned, or open with how far along it is. */
interface EngagementStamp {
    key: string;
    subject_kind: 'user' | 'entity';
    subject_id: string;
    title: string;
    /** What it says once earned. */
    description: string;
    /** How to earn it. */
    hint: string;
    icon: string;
    category: string;
    earned: boolean;
    earned_at: string | null;
    /** On an earned stamp: what `markSeen` takes. */
    award_id: string | null;
    /** Earned, and not shown to this person yet. */
    is_new: boolean;
    have: number;
    need: number;
    /** For a stamp earned by doing some of several things. */
    steps: EngagementStep[];
}
type EngagementWeekState = 'done' | 'protected' | 'missed' | 'open' | 'before';
interface EngagementStreak {
    rule_key: string;
    title: string;
    current: number;
    longest: number;
    this_week_done: boolean;
    /** Monday, `YYYY-MM-DD`, in the application's time zone. */
    week_start: string;
    protected_left: number;
    protected_per_month: number;
    /** Oldest first; this week last. */
    weeks: {
        week_start: string;
        state: EngagementWeekState;
    }[];
    /** Any one of these in a week keeps it. */
    keeps: {
        activity_key: string;
        title: string;
    }[];
}
interface EngagementPick {
    id: string;
    slot: 'discover' | 'learn' | 'play';
    /** What it opens: `place`, `event`, `quiz`, `contest`, `poll`. */
    kind: string;
    /** The id of that thing where it lives. */
    ref_id: string;
    title: string;
    body: string;
    minutes: number;
    action_label: string;
    /** Only the service says so: a thing saved in an earlier week is saved and not done. */
    done: boolean;
}
interface EngagementPicks {
    week_start: string;
    week_end: string;
    picks: EngagementPick[];
    done_count: number;
}
interface EngagementSummary {
    switches: EngagementSwitches;
    streak: EngagementStreak | null;
    stamps: EngagementStamp[];
    /** Earned and not shown yet: the person's, and those of the pets asked about. */
    new_stamps: EngagementStamp[];
    picks: EngagementPicks | null;
    saved_count: number;
}
interface EngagementQuestion {
    position: number;
    prompt: string;
    choices: string[];
    /** Present once the caller has answered it. */
    chosen: number | null;
    correct_index: number | null;
    explanation: string | null;
}
interface EngagementQuiz {
    id: string;
    slug: string;
    title: string;
    intro: string;
    question_count: number;
    questions: EngagementQuestion[];
    answered: number;
    correct_count: number;
    completed: boolean;
}
interface EngagementAnswer {
    position: number;
    chosen: number;
    correct: boolean;
    correct_index: number;
    explanation: string;
    answered: number;
    correct_count: number;
    question_count: number;
    completed: boolean;
    new_stamps: EngagementStamp[];
}
interface EngagementSavedItem {
    kind: string;
    ref_id: string;
    saved_at: string;
}
interface EngagementCollection {
    items: EngagementSavedItem[];
    counts: Record<string, number>;
}
interface EngagementSaveResult {
    kind: string;
    ref_id: string;
    saved: boolean;
    new_stamps: EngagementStamp[];
}
type EngagementFailure = {
    reason: 'not_signed_in';
}
/** The part is not switched on: hide it. */
 | {
    reason: 'off';
} | {
    reason: 'gone';
} | {
    reason: 'collection_full';
    message: string;
} | {
    reason: 'answer_in_order';
} | {
    reason: 'account_deleted';
}
/** Nothing is wrong with the request: ask again in a moment. */
 | {
    reason: 'try_again';
    message: string;
} | {
    reason: 'other';
    message: string;
};
/** What a failed call means for the page that made it. */
declare function engagementFailure(error: Pick<ApiError, 'code' | 'message' | 'status'>): EngagementFailure;
/**
 * Whether a reference can be saved or named by a pick: 1 to 128 characters in any script, no
 * spaces or control characters and none of `/ \ ? # %`. The service holds to the same rule.
 */
declare function isEngagementReference(value: string): boolean;
declare class EngagementService extends ServiceModule {
    protected basePath: string;
    /** What is switched on. Needs no account. */
    switches(options?: RequestOptions): Promise<ApiResponse<EngagementSwitches>>;
    /** A listing reference, never a client-supplied redirect. */
    dailyPick(locale?: string, options?: RequestOptions): Promise<ApiResponse<DailyAppPick>>;
    /** The week's picks. Needs no account; signed in, the finished ones are marked. */
    picks(options?: RequestOptions): Promise<ApiResponse<EngagementPicks | null>>;
    /** Streak, stamps, picks and what is new, in one read. `entityIds`: pets the person manages. */
    summary(entityIds?: string[], options?: RequestOptions): Promise<ApiResponse<EngagementSummary>>;
    stamps(options?: RequestOptions): Promise<ApiResponse<EngagementStamp[]>>;
    entityStamps(entityId: string, options?: RequestOptions): Promise<ApiResponse<EngagementStamp[]>>;
    streak(options?: RequestOptions): Promise<ApiResponse<EngagementStreak | null>>;
    /** These stamps were shown: they are not new again, on any device. */
    markSeen(stamps: Pick<EngagementStamp, 'award_id'>[], options?: RequestOptions): Promise<ApiResponse<{
        marked: number;
    }>>;
    quiz(id: string, options?: RequestOptions): Promise<ApiResponse<EngagementQuiz>>;
    /**
     * Answer the next question (`position` from 1, `choice` from 0). Answering one again returns
     * what was stored for it: an answer cannot be changed.
     */
    answer(quizId: string, position: number, choice: number, options?: RequestOptions): Promise<ApiResponse<EngagementAnswer>>;
    /** What the person saved, newest first. Only they can read it. */
    collection(kind?: string, options?: RequestOptions): Promise<ApiResponse<EngagementCollection>>;
    save(kind: string, refId: string, options?: RequestOptions): Promise<ApiResponse<EngagementSaveResult>>;
    /** Take it out. What saving it counted for is taken back too. */
    remove(kind: string, refId: string, options?: RequestOptions): Promise<ApiResponse<EngagementSaveResult>>;
    private refuse;
}

/**
 * Polls Service Module
 *
 * Reader polls for any ScaleMule application. A poll can carry text, an image,
 * a video, or audio on the question and on each choice. Totals are public.
 * One account, or one device voter key, holds one ballot and may change it.
 *
 * Routes:
 *   POST   /manage                 → create
 *   GET    /manage                 → list, including drafts
 *   GET    /manage/{id}            → staff read
 *   PATCH  /manage/{id}            → update
 *   POST   /manage/{id}/publish    → open
 *   POST   /manage/{id}/close      → close
 *   GET    /public                 → published polls
 *   GET    /public/{slug}          → one published poll
 *   POST   /public/{slug}/votes    → cast or change a ballot
 */

type PollMediaKind = 'text' | 'image' | 'video' | 'audio';
type PollBallot = 'account' | 'key';
type PollStatus = 'draft' | 'open' | 'closed' | 'archived';
interface PollMedia {
    kind: PollMediaKind;
    url?: string;
    text?: string;
    alt?: string;
    storage_id?: string;
    duration_ms?: number;
}
interface PollChoiceInput {
    id: string;
    label: string;
    media?: PollMedia[];
}
interface PollChoice extends PollChoiceInput {
    media: PollMedia[];
    votes: number;
}
interface Poll {
    id: string;
    slug: string;
    question: string;
    description?: string;
    media: PollMedia[];
    choices: PollChoice[];
    ballot: PollBallot;
    status: PollStatus;
    opens_at?: string;
    closes_at?: string;
    subject_type?: string;
    subject_id?: string;
    total_votes: number;
    votable: boolean;
    my_choice_id?: string;
}
interface CreatePollInput {
    slug: string;
    question: string;
    description?: string;
    media?: PollMedia[];
    choices: PollChoiceInput[];
    ballot?: PollBallot;
    opens_at?: string;
    closes_at?: string;
    subject_type?: string;
    subject_id?: string;
}
interface UpdatePollInput {
    question?: string;
    description?: string;
    media?: PollMedia[];
    choices?: PollChoiceInput[];
    opens_at?: string;
    closes_at?: string;
    subject_type?: string;
    subject_id?: string;
    clear_description?: boolean;
    clear_schedule?: boolean;
    clear_subject?: boolean;
}
interface PollListOptions {
    status?: PollStatus;
    subject_type?: string;
    subject_id?: string;
    limit?: number;
    voter_key?: string;
}
declare class PollsService extends ServiceModule {
    protected basePath: string;
    create(data: CreatePollInput, options?: RequestOptions): Promise<ApiResponse<Poll>>;
    list(params?: PollListOptions, options?: RequestOptions): Promise<ApiResponse<Poll[]>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<Poll>>;
    update(id: string, data: UpdatePollInput, options?: RequestOptions): Promise<ApiResponse<Poll>>;
    publish(id: string, options?: RequestOptions): Promise<ApiResponse<Poll>>;
    close(id: string, options?: RequestOptions): Promise<ApiResponse<Poll>>;
    listPublic(params?: PollListOptions, options?: RequestOptions): Promise<ApiResponse<Poll[]>>;
    getPublic(slug: string, params?: {
        voter_key?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Poll>>;
    vote(slug: string, choiceId: string, voterKey?: string, options?: RequestOptions): Promise<ApiResponse<Poll>>;
}
/** Stable ASCII voter key for `ballot: "key"` polls. Pass it to getPublic and vote. */
declare function pollVoterKey(storage?: Pick<Storage, 'getItem' | 'setItem'>): string;
/** Whole-number percent from a choice count. The last displayed point can be short of 100. */
declare function pollSharePercent(votes: number, total: number): number;

/**
 * Events Service Module
 *
 * Event management: CRUD, registration, attendees, check-in.
 *
 * Routes:
 *   POST   /                  → create event
 *   GET    /{id}              → get event
 *   PATCH  /{id}              → update event
 *   DELETE /{id}              → delete event
 *   GET    /                  → list events
 *   POST   /{id}/register     → register for event
 *   DELETE /{id}/register     → unregister
 *   GET    /{id}/attendees    → list attendees
 *   POST   /{id}/check-in     → check in
 */

interface CalendarEvent {
    id: string;
    title: string;
    description: string;
    start_date: string;
    end_date?: string;
    location?: string;
    capacity?: number;
    attendee_count?: number;
    status: string;
    created_at: string;
    updated_at: string;
}
interface Attendee {
    user_id: string;
    event_id: string;
    status: string;
    checked_in_at?: string;
    registered_at: string;
}
declare class EventsService extends ServiceModule {
    protected basePath: string;
    create(data: {
        title: string;
        description: string;
        start_date: string;
        end_date?: string;
    }, options?: RequestOptions): Promise<ApiResponse<CalendarEvent>>;
    get(eventId: string, options?: RequestOptions): Promise<ApiResponse<CalendarEvent>>;
    update(eventId: string, data: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<CalendarEvent>>;
    delete(eventId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    list(filters?: PaginationParams & Record<string, unknown>, requestOptions?: RequestOptions): Promise<PaginatedResponse<CalendarEvent>>;
    register(eventId: string, options?: RequestOptions): Promise<ApiResponse<Attendee>>;
    unregister(eventId: string, options?: RequestOptions): Promise<ApiResponse<{
        unregistered: boolean;
    }>>;
    getAttendees(eventId: string, params?: PaginationParams, requestOptions?: RequestOptions): Promise<PaginatedResponse<Attendee>>;
    checkIn(eventId: string, options?: RequestOptions): Promise<ApiResponse<Attendee>>;
    /** @deprecated Use create() instead */
    createEvent(data: {
        title: string;
        description: string;
        start_date: string;
        end_date: string;
    }): Promise<ApiResponse<CalendarEvent>>;
    /** @deprecated Use list() instead */
    listEvents(filters?: PaginationParams & Record<string, unknown>): Promise<PaginatedResponse<CalendarEvent>>;
}

/**
 * Leaderboard Service Module
 *
 * Boards, scores and the name a player is shown with (ScaleMule Leaderboard),
 * call for call the same as the iOS SDK's `ScaleMuleLeaderboard`.
 *
 * A board has periods (none, a day, a week or a month): a score belongs to one
 * period and nothing is reset when the next one starts. Each app sets its
 * boards' rules in ScaleMule: which score is kept (`keep`), the bounds a score
 * must be within, whether players may send their own score (`user_writes`),
 * and whether the board can be read with no one signed in (`public_read`).
 *
 * Reading a board, its rankings, team standings and records needs no sign-in
 * when the board allows it. `myStanding`, `submitScore`, `player` and
 * `savePlayer` are always the signed-in player's own; with no one signed in
 * they fail at once with `leaderboard_not_signed_in`, before anything is sent.
 *
 * Routes (gateway prefix `/v1/leaderboard`):
 *   POST   /                                 create a board (app team)
 *   GET    /by-name/{name}                   a board and its settings
 *   PATCH  /{boardId}                        change a board's settings (app team)
 *   GET    /{boardId}/rankings               one page of a period, best first
 *   GET    /{boardId}/me                     the signed-in player's place
 *   GET    /{boardId}/teams                  team standings of a period
 *   GET    /{boardId}/records                each player's best ever
 *   POST   /{boardId}/scores                 send a score
 *   PATCH  /{boardId}/scores/{userId}        change a kept score (app team)
 *   DELETE /{boardId}/scores/{userId}        remove a kept score (app team)
 *   GET    /{boardId}/users/{userId}/rank    a player's place
 *   GET    /{boardId}/users/{userId}/history a player's scores
 *   GET    /players/me                       the signed-in player's name and team
 *   PUT    /players/me                       save them
 */

type LeaderboardScoreType = 'highest' | 'lowest';
type LeaderboardPeriodKind = 'none' | 'daily' | 'weekly' | 'monthly';
type LeaderboardKeepRule = 'last' | 'best' | 'first';
interface Leaderboard {
    id: string;
    leaderboard_name: string;
    /** Whether a higher or a lower score ranks first. */
    score_type: LeaderboardScoreType;
    period: LeaderboardPeriodKind;
    keep: LeaderboardKeepRule;
    /** Whether a signed-in player may send their own score. */
    user_writes: boolean;
    min_score: number | null;
    max_score: number | null;
    /** Whether the board, its rankings, teams and records can be read with no one signed in. */
    public_read: boolean;
    /** A team's score is the average of its best `team_top_n` scores... */
    team_top_n: number;
    /** ...once at least `team_min_players` of its players have a score. */
    team_min_players: number;
    created_at?: string;
}
interface LeaderboardEntry {
    rank: number;
    user_id: string;
    display_name: string | null;
    team: string | null;
    score: number;
    achieved_at?: string | null;
    /** The period the score belongs to (on records: the one it was set in). */
    period?: string | null;
    metadata?: Record<string, unknown> | null;
}
interface LeaderboardRankings {
    period: string;
    rankings: LeaderboardEntry[];
}
interface LeaderboardStanding {
    period: string;
    /** Null when the player has no score in this period. */
    entry: LeaderboardEntry | null;
    surrounding: LeaderboardEntry[];
}
interface LeaderboardTeamEntry {
    rank: number;
    team: string;
    score: number;
    players_counted: number;
}
interface LeaderboardTeamStandings {
    period: string;
    teams: LeaderboardTeamEntry[];
}
interface LeaderboardScoreResult {
    user_id: string;
    period: string;
    /** The score the board keeps now. */
    score: number;
    /** False when the board kept an earlier (first or better) score; still a success. */
    accepted: boolean;
    rank?: number | null;
    metadata?: Record<string, unknown> | null;
}
interface LeaderboardPlayer {
    display_name: string | null;
    team: string | null;
    /** When the player may move to another team; null when they may now. */
    can_change_team_at: string | null;
}
interface UserRank {
    rank: number;
    score: number;
    [key: string]: unknown;
}
interface CreateLeaderboardInput {
    name: string;
    score_type?: LeaderboardScoreType;
    period?: LeaderboardPeriodKind;
    keep?: LeaderboardKeepRule;
    user_writes?: boolean;
    min_score?: number;
    max_score?: number;
    public_read?: boolean;
    team_top_n?: number;
    team_min_players?: number;
}
interface UpdateLeaderboardInput {
    keep?: LeaderboardKeepRule;
    user_writes?: boolean;
    /** null removes the bound. */
    min_score?: number | null;
    max_score?: number | null;
    public_read?: boolean;
    team_top_n?: number;
    team_min_players?: number;
}
/** `code` of the refusal made here when an own-player call has no one signed in. */
declare const LEADERBOARD_NOT_SIGNED_IN = "leaderboard_not_signed_in";
/** The server's code for a team change less than 7 days after the last. */
declare const LEADERBOARD_TEAM_CHANGE_TOO_SOON = "TEAM_CHANGE_TOO_SOON";
/** Name and team lengths the service accepts, in characters, once trimmed. */
declare const LEADERBOARD_DISPLAY_NAME_LENGTH: {
    readonly min: 2;
    readonly max: 24;
};
declare const LEADERBOARD_TEAM_LENGTH: {
    readonly min: 2;
    readonly max: 40;
};
/** Why a leaderboard call failed, read from its `ApiError` (as the iOS SDK's `LeaderboardError`). */
type LeaderboardFailure = {
    kind: 'not_signed_in';
} | {
    kind: 'invalid';
    field: string | null;
    message: string;
} | {
    kind: 'team_change_too_soon';
    daysLeft: number | null;
    message: string;
} | {
    kind: 'not_found';
} | {
    kind: 'not_allowed';
    message: string;
} | {
    kind: 'other';
};
declare function leaderboardFailure(error: ApiError): LeaderboardFailure;
/**
 * The key of a period as the service writes it, for the calendar day (or week
 * or month) in `timeZone` (default: where the code runs). Daily "2026-11-30",
 * weekly ISO "2026-W49", monthly "2026-11"; all time has no key ("").
 */
declare function leaderboardPeriodKey(kind: LeaderboardPeriodKind, date?: Date, timeZone?: string): string;
declare class LeaderboardService extends ServiceModule {
    protected basePath: string;
    /**
     * The board with this name, with its settings. A board that does not exist
     * and one that cannot be read without signing in both answer 404.
     */
    board(name: string, options?: RequestOptions): Promise<ApiResponse<Leaderboard>>;
    /**
     * One page of a board's rankings, best first. `period` is the key of the
     * period to read (see `leaderboardPeriodKey`); without it the server reads
     * the current one by the UTC date. `team` keeps only that team's players.
     * `limit` is capped at 100.
     */
    rankings(boardId: string, query?: {
        period?: string;
        team?: string;
        limit?: number;
        page?: number;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardRankings>>;
    /**
     * The signed-in player's own place in a period, with up to `around` rows on
     * each side (5 at most). `entry` is null when they have no score in it.
     */
    myStanding(boardId: string, query?: {
        period?: string;
        around?: number;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardStanding>>;
    /** The board's team standings for a period, best first. */
    teamStandings(boardId: string, query?: {
        period?: string;
        limit?: number;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardTeamStandings>>;
    /**
     * The best score each player has ever kept on the board, across all
     * periods, best first; each row says which period it was set in.
     */
    records(boardId: string, query?: {
        limit?: number;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardEntry[]>>;
    /** Create a board. The app's team only (a secret key or a member). */
    create(input: CreateLeaderboardInput, options?: RequestOptions): Promise<ApiResponse<Leaderboard>>;
    /** Change a board's settings. The app's team only. */
    update(boardId: string, changes: UpdateLeaderboardInput, options?: RequestOptions): Promise<ApiResponse<Leaderboard>>;
    /**
     * Send the signed-in player's score. On a daily board pass the day where
     * the person is as `period`; the server refuses a day that is not "today"
     * anywhere on Earth. A board that keeps the first or the best score answers
     * `accepted: false` with the kept score, and that is a success. Sending the
     * same score again is safe. The app's team may name `user_id`.
     */
    submitScore(boardId: string, input: {
        score: number;
        period?: string;
        metadata?: Record<string, unknown>;
        user_id?: string;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardScoreResult>>;
    /** Change a kept score. The app's team only. */
    updateScore(boardId: string, userId: string, input: {
        score: number;
        period?: string;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardScoreResult>>;
    /** Remove a kept score. The app's team only. */
    deleteScore(boardId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    getUserRank(boardId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<UserRank>>;
    getUserHistory(boardId: string, userId: string, options?: RequestOptions): Promise<ApiResponse<LeaderboardEntry[]>>;
    /** The name and team the signed-in player is shown with; both null until they choose. */
    player(options?: RequestOptions): Promise<ApiResponse<LeaderboardPlayer>>;
    /**
     * Save the name and team the signed-in player is shown with on every board
     * of the app. `team` is what the player has after the call: pass their
     * current team to keep it, null or blank to take it off. Moving to another
     * team is allowed once in 7 days (`TEAM_CHANGE_TOO_SOON`, 409).
     */
    savePlayer(input: {
        display_name: string;
        team?: string | null;
    }, options?: RequestOptions): Promise<ApiResponse<LeaderboardPlayer>>;
    private notSignedIn;
}

/**
 * Webhooks Service Module
 *
 * Webhook management: CRUD, event types.
 *
 * Routes:
 *   POST   /          → create webhook
 *   GET    /          → list webhooks
 *   GET    /{id}      → get webhook
 *   PATCH  /{id}      → update webhook
 *   DELETE /{id}      → delete webhook
 *   GET    /events    → list available event types
 */

interface Webhook {
    id: string;
    url: string;
    events: string[];
    secret?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}
declare class WebhooksService extends ServiceModule {
    protected basePath: string;
    create(data: {
        url: string;
        events: string[];
        secret?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Webhook>>;
    list(options?: RequestOptions): Promise<ApiResponse<Webhook[]>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<Webhook>>;
    update(id: string, data: {
        url?: string;
        events?: string[];
        is_active?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<Webhook>>;
    delete(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    listEvents(options?: RequestOptions): Promise<ApiResponse<string[]>>;
    /** @deprecated Use create() instead */
    createWebhook(data: {
        url: string;
        events: string[];
        secret?: string;
    }): Promise<ApiResponse<Webhook>>;
    /** @deprecated Use list() instead */
    listWebhooks(): Promise<ApiResponse<Webhook[]>>;
    /** @deprecated Use delete() instead */
    deleteWebhook(id: string): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
}

/**
 * Newsletters Service Module
 *
 * Reader-side newsletter subscriptions with compliance-grade consent
 * evidence. The gateway records the reader's IP, browser, device fingerprint
 * and location on every call, so sign-ups made from the reader's browser
 * carry their own proof. Server-side apps forwarding a reader request must
 * use the server helper in `@scalemule/nextjs` so the reader's evidence (not
 * the server's) is recorded.
 *
 * Routes (all under /v1/newsletters):
 *   GET  /lists                      → active lists + consent text to show
 *   POST /lists/{slug}/subscriptions → sign up (double opt-in email)
 *   POST /subscriptions/confirm      → confirm from the email link token
 *   POST /unsubscribe                → opt out with an unsubscribe token
 *   GET  /preferences?token=         → preference centre (email-only readers)
 *   PUT  /preferences?token=         → change cadence / pause / resume
 *   GET  /me/subscriptions           → signed-in reader's subscriptions
 *   PUT  /me/subscriptions           → signed-in reader changes
 */

/** `edition` = one email per published edition. Lists choose which they offer. */
type NewsletterCadence = 'daily' | 'weekly' | 'edition' | (string & NonNullable<unknown>);
/** A list a form can offer, with the consent text the form must display. */
interface NewsletterList {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    kind: 'digest' | 'campaign' | 'announcement';
    channels: string[];
    cadence_options: NewsletterCadence[];
    default_cadence: NewsletterCadence;
    default_timezone: string;
    double_opt_in_required: boolean;
    /** Show `consent_text` next to an unticked checkbox; null when no policy is published. */
    policy: {
        version: string;
        consent_text: string;
        privacy_policy_url: string | null;
    } | null;
}
interface NewsletterSubscribeInput {
    email?: string;
    /** Must be true: the reader ticked an unticked consent box. */
    consent: true;
    channel?: 'email';
    cadence?: NewsletterCadence;
    /** IANA timezone, e.g. `America/Los_Angeles`. */
    timezone?: string;
    /** Where the form lives, e.g. `footer`, `article_inline`. */
    collection_point?: string;
    collection_url?: string;
    placement?: string;
    /** What the reader was looking at, e.g. an article path. */
    origin_ref?: string;
    locale?: string;
}
/**
 * Sign-up result. `check_email` is returned whether or not the address was
 * new (no account enumeration); `active` only when the list skips double
 * opt-in.
 */
type NewsletterSubscribeResult = {
    status: 'check_email';
} | {
    status: 'active';
    /** The signed-in reader's verified address was already subscribed. */
    already_subscribed?: boolean;
    list?: {
        slug: string;
        name: string;
    };
    cadence: NewsletterCadence;
    next_delivery_at?: string | null;
};
interface NewsletterConfirmResult {
    status: 'active';
    already_confirmed: boolean;
    list: {
        slug: string;
        name: string;
    };
    cadence: NewsletterCadence;
    next_delivery_at?: string | null;
    /** Preference-centre link for this reader (bearer token inside: do not log). */
    manage_url?: string;
    placement: string | null;
    origin_ref: string | null;
}
interface NewsletterSubscription {
    subscription_id: string;
    list_id: string;
    slug: string;
    name: string;
    cadence_options: NewsletterCadence[];
    channel: string;
    cadence: NewsletterCadence;
    timezone: string;
    status: 'active' | 'unconfirmed' | 'paused' | 'unsubscribed' | 'suppressed';
    confirmed_at: string | null;
    next_delivery_at: string | null;
    /** Send back as `expected_revision`; a stale value is rejected with 409. */
    revision: number;
}
interface NewsletterPreferenceChange {
    subscription_id: string;
    expected_revision: number;
    cadence?: NewsletterCadence;
    timezone?: string;
    /** false pauses or unsubscribes, true resumes. */
    active?: boolean;
}
declare class NewslettersService extends ServiceModule {
    protected basePath: string;
    /** Active lists of this application, with the consent text each form must show. */
    lists(options?: RequestOptions): Promise<ApiResponse<{
        lists: NewsletterList[];
    }>>;
    /** Signs a reader up. Call from the reader's browser so their own evidence is recorded. */
    subscribe(slug: string, input: NewsletterSubscribeInput, options?: RequestOptions): Promise<ApiResponse<NewsletterSubscribeResult>>;
    /** Confirms a sign-up with the token from the confirmation email link. */
    confirm(token: string, options?: RequestOptions): Promise<ApiResponse<NewsletterConfirmResult>>;
    /** Opts out with the token from an unsubscribe link. Always succeeds for a well-formed token. */
    unsubscribe(token: string, reason?: string, options?: RequestOptions): Promise<ApiResponse<{
        unsubscribed: boolean;
    }>>;
    /** Preference centre for readers without an account (token from the manage link). */
    preferences(token: string, options?: RequestOptions): Promise<ApiResponse<{
        subscriptions: NewsletterSubscription[];
    }>>;
    updatePreferences(token: string, changes: NewsletterPreferenceChange[], options?: RequestOptions): Promise<ApiResponse<{
        subscriptions: NewsletterSubscription[];
    }>>;
    /** The signed-in reader's subscriptions (verified account email only). */
    mySubscriptions(options?: RequestOptions): Promise<ApiResponse<{
        subscriptions: NewsletterSubscription[];
    }>>;
    updateMySubscriptions(changes: NewsletterPreferenceChange[], options?: RequestOptions): Promise<ApiResponse<{
        subscriptions: NewsletterSubscription[];
    }>>;
}

/**
 * Search Service Module
 *
 * Full-text search: index, query, remove.
 *
 * Routes:
 *   POST   /                         → search/query
 *   POST   /documents                → index document
 *   DELETE /documents/{index}/{docId} → remove document
 */

interface SearchResult {
    id: string;
    index: string;
    score: number;
    document: Record<string, unknown>;
    highlights?: Record<string, string[]>;
}
declare class SearchService extends ServiceModule {
    protected basePath: string;
    query(queryStr: string, queryOptions?: {
        index?: string;
        limit?: number;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<SearchResult[]>>;
    index(indexName: string, document: {
        id: string;
        [key: string]: unknown;
    }, options?: RequestOptions): Promise<ApiResponse<{
        indexed: boolean;
    }>>;
    removeDocument(indexName: string, docId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    /** @deprecated Use query() instead */
    search(queryStr: string, options?: {
        index?: string;
        limit?: number;
    }): Promise<ApiResponse<SearchResult[]>>;
    /** @deprecated Use index() instead */
    indexDocument(data: {
        index: string;
        id: string;
        document: unknown;
    }): Promise<ApiResponse<{
        indexed: boolean;
    }>>;
}

/**
 * Photo Service Module
 *
 * Photo upload, transformation, management.
 *
 * Routes:
 *   POST   /                   → upload photo
 *   POST   /{id}/transform     → transform photo
 *   GET    /{id}               → get photo info
 *   DELETE /{id}               → delete photo
 */

interface PhotoInfo {
    id: string;
    filename: string;
    content_type: string;
    width?: number;
    height?: number;
    size_bytes: number;
    url?: string;
    thumbnails?: Array<{
        url: string;
        width: number;
        height: number;
    }>;
    metadata?: Record<string, unknown>;
    created_at: string;
}
interface TransformResult {
    id: string;
    url: string;
    width: number;
    height: number;
    format: string;
}
type PhotoPreset = 'hero' | 'inline' | 'thumbnail' | 'avatar' | 'logo';
interface PhotoManifest {
    file_id: string;
    photo_id: string;
    content_type: string;
    preset: PhotoPreset | 'original';
    ready: boolean;
    variants: Record<string, string>;
    srcset: string | null;
    default: string | null;
}
/** Options for building a transform URL or requesting a transform */
interface TransformOptions {
    width?: number;
    height?: number;
    fit?: 'cover' | 'contain' | 'fill' | 'scaledown';
    /** Output format. Omit to let the server negotiate from the Accept header (AVIF > WebP > JPEG). */
    format?: 'jpeg' | 'jpg' | 'png' | 'webp' | 'gif' | 'avif';
    /** Quality 1-100 (default: 85) */
    quality?: number;
}
/**
 * Pre-generated square crop sizes (px).
 * URLs built with these sizes + fit=cover get instant cache hits (no server-side transform).
 */
declare const PHOTO_BREAKPOINTS: readonly [36, 150, 320, 640, 1080];
/** Result of {@link PhotoService.uploadViaStorage}. */
interface UploadViaStorageResult {
    /** Storage file_id — pass this to chat-message attachment metadata. */
    file_id: string;
    /**
     * Photo service's photo_id. Use with `getTransformUrl()` /
     * `getOptimalUrl()` to fetch responsive variants. `null` when register
     * failed after a successful storage upload (the file_id is still usable
     * as a generic storage file).
     */
    photo_id: string | null;
    /**
     * Short-lived signed URL to the original bytes — usable immediately on the
     * recipient side, before optimization completes.
     */
    original_view_url: string | null;
    /**
     * Resolves once the optimization worker finishes (or times out at 10s).
     * On resolution: a transform URL pointing at the largest pre-cached
     * breakpoint. On timeout: `null` — caller should fall back to
     * `getTransformUrl()` which uses the on-demand transform path.
     */
    optimized_url_promise: Promise<string | null>;
}
declare class PhotoService extends ServiceModule {
    private readonly storage;
    protected basePath: string;
    /**
     * @param storage Required for {@link uploadViaStorage}. Wired up by the
     *   top-level {@link ScaleMule} constructor — most call sites should not
     *   instantiate `PhotoService` directly.
     */
    constructor(client: ScaleMuleClient, storage: StorageService);
    upload(file: File | Blob, uploadOptions?: {
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<PhotoInfo>>;
    transform(photoId: string, transformations: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<TransformResult>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<PhotoInfo>>;
    delete(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    getPresets(options?: RequestOptions): Promise<ApiResponse<Record<PhotoPreset, {
        widths: number[];
    }>>>;
    getManifest(id: string, params?: {
        preset?: PhotoPreset;
    }, options?: RequestOptions): Promise<ApiResponse<PhotoManifest>>;
    getPublicManifest(id: string, params?: {
        preset?: PhotoPreset;
    }, options?: RequestOptions): Promise<ApiResponse<PhotoManifest>>;
    /**
     * Build an absolute URL for the on-demand transform endpoint.
     *
     * Use in `<img src>` or `srcset` — the server negotiates the best format
     * (AVIF > WebP > JPEG) from the browser's Accept header automatically.
     * Transformed images are cached server-side on first request.
     */
    getTransformUrl(photoId: string, options?: TransformOptions): string;
    /**
     * Build an absolute URL for the **public** transform endpoint —
     * the unauthenticated path that serves transformed bytes for
     * `<img src>` use on logged-out marketing pages, blogs, embeds.
     *
     * The photo service refuses any photo that isn't:
     *   - `visibility = 'anonymous_visible'` (the customer explicitly
     *     opted into world-readable for this file at upload time)
     *   - `scan_status = 'clean'` (no exception for pending/scanning)
     *
     * Anything else returns 404 — the endpoint refuses to disambiguate
     * "not found" from "not anonymous" so it can't be probed to
     * discover existence or visibility of private photos.
     *
     * Pair with {@link getTransformUrl} for the authenticated case:
     * customer apps that already have a session should keep using the
     * authed transform URL (which also handles `anonymous_visible`
     * photos transparently) — this URL is for cross-origin embedding.
     *
     * @example
     * ```tsx
     * // photo was uploaded with visibility: 'anonymous_visible'
     * <img src={sm.photo.getPublicTransformUrl(photoId, { width: 800 })} />
     * ```
     */
    getPublicTransformUrl(photoId: string, options?: TransformOptions): string;
    /**
     * Get a transform URL optimized for the given display area.
     *
     * Snaps UP to the nearest pre-generated square breakpoint (150, 320, 640, 1080)
     * so the response is served instantly from cache. Format is auto-negotiated
     * by the browser's Accept header (WebP in modern browsers, JPEG fallback).
     *
     * @param photoId  Photo ID
     * @param displayWidth  CSS pixel width of the display area
     * @param options.dpr  Device pixel ratio (default: 1). Pass `window.devicePixelRatio` in browsers.
     *
     * @example
     * ```typescript
     * // 280px card on 2x Retina -> snaps to 640px (280×2=560, next breakpoint up)
     * const url = sm.photo.getOptimalUrl(photoId, 280, { dpr: 2 })
     *
     * // Profile avatar at 48px -> snaps to 150px
     * const url = sm.photo.getOptimalUrl(photoId, 48)
     *
     * // Tiny avatar at 36px -> exact cache hit on 36px micro-thumbnail
     * const url = sm.photo.getOptimalUrl(photoId, 36)
     * ```
     */
    getOptimalUrl(photoId: string, displayWidth: number, options?: {
        dpr?: number;
    }): string;
    /**
     * Get the 36px avatar micro-thumbnail URL for a photo.
     * Hits the pre-generated 36x36 bicubic-resized cached variant.
     */
    getAvatarThumbnailUrl(photoId: string): string;
    /**
     * Generate an HTML srcset string for responsive square photo display.
     *
     * Returns all pre-generated breakpoints as width descriptors. Pair with
     * the `sizes` attribute so the browser picks the optimal variant automatically.
     *
     * @example
     * ```tsx
     * const srcset = sm.photo.getSrcSet(photoId)
     * // -> ".../transform?width=150&height=150&fit=cover 150w, .../transform?width=320..."
     *
     * <img
     *   src={sm.photo.getOptimalUrl(photoId, 320)}
     *   srcSet={srcset}
     *   sizes="(max-width: 640px) 100vw, 640px"
     *   alt="Photo"
     * />
     * ```
     */
    getSrcSet(photoId: string): string;
    /**
     * Register a photo from an already-uploaded storage file.
     *
     * Creates a photo record so the optimization pipeline can process it.
     * Use this when files are uploaded via the storage service (presigned URL)
     * instead of the photo service's upload endpoint.
     *
     * If the file scan is still in progress, the server waits briefly (~5s) for it
     * to complete. In the rare case the scan exceeds that window, the server queues
     * the registration and returns 202; this method retries automatically until the
     * photo record is available.
     *
     * Returns the photo record with `id` that can be used with `getTransformUrl()`.
     */
    register(registerOptions: {
        fileId: string;
        userId?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<PhotoInfo>>;
    /**
     * Upload a file to storage (browser → S3 direct, private, uncompressed) and
     * register it with the photo service so optimization + transform URLs work.
     *
     * The canonical chat-attachment / progressive-image upload primitive. Same
     * presigned-direct-to-S3 path as `storage.uploadPrivate()`, plus a follow-up
     * `photo.register()` call so `getTransformUrl()` / `getOptimalUrl()` return
     * usable URLs.
     *
     * The returned `optimized_url_promise` resolves once the photo's
     * `optimization_status` flips to `completed` (or once a 10s timeout fires;
     * the caller can still use `getTransformUrl()` directly — the on-demand
     * transform path produces a variant even before pre-rendered breakpoints
     * are cached). Phase 3 of ADR-2026-04-26 replaces the poll with a realtime
     * subscription.
     *
     * If `register()` fails after a successful storage upload (e.g. scan times
     * out), the file is *not* lost: the returned `file_id` is still valid as a
     * generic storage file. The SDK logs a warning and resolves
     * `optimized_url_promise` to `null`.
     */
    uploadViaStorage(file: File | Blob, uploadOptions?: {
        userId?: string;
        filename?: string;
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<UploadViaStorageResult>>;
    /**
     * Poll {@link get} until the photo's `optimization_status` is `completed`
     * or the 10s timeout fires. Resolves to a usable transform URL on success;
     * `null` on timeout (caller should fall back to {@link getTransformUrl}
     * which uses the on-demand transform path).
     */
    private pollOptimizationComplete;
    /** @deprecated Use upload() instead */
    uploadPhoto(file: File | Blob, options?: {
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }): Promise<ApiResponse<PhotoInfo>>;
    /** @deprecated Use transform() instead */
    transformPhoto(photoId: string, transformations: Record<string, unknown>): Promise<ApiResponse<TransformResult>>;
    /** @deprecated Use get() instead */
    getPhoto(id: string): Promise<ApiResponse<PhotoInfo>>;
}

/**
 * Audio service — typed wrapper over `/v1/audio`.
 *
 * Phase 5 MVP scope:
 *   - `uploadViaStorage()` — presigned-direct-to-S3 upload + register flow,
 *     mirrors `photo.uploadViaStorage()` and `video.uploadViaStorage()`.
 *   - `register()` — explicitly register an already-uploaded storage file
 *     with the audio service so it gets typed metadata + ownership.
 *
 * Out of scope today (future phases): waveform peaks, codec normalization,
 * derivative transcoding profiles. The audio service stores metadata; the
 * actual bytes live in scalemule-storage and are served via the storage
 * view URL. Once the audio worker ships, this service will gain a
 * `transcoded_url_promise` field analogous to photo's
 * `optimized_url_promise`.
 */

/** Result of {@link AudioService.register}. */
interface AudioRegisterResult {
    /** Audio service id. `audio_id == file_id` invariant holds. */
    audio_id: string;
    /** Storage file_id (same as `audio_id`). */
    file_id: string;
    /** `'ready'` once the audio row exists. The audio service's pipeline
     * is metadata-only today; bytes are immediately playable via the
     * storage view URL. */
    status: 'ready' | 'processing' | 'failed';
}
/** Result of {@link AudioService.uploadViaStorage}. */
interface AudioUploadViaStorageResult {
    /** Storage file_id. */
    file_id: string;
    /** Audio service id (== file_id). `null` when register failed but the
     * storage upload succeeded — the file is still usable as a generic
     * private file. */
    audio_id: string | null;
    /** Short-lived signed URL to the original bytes. Usable immediately. */
    original_view_url: string | null;
}
declare class AudioService extends ServiceModule {
    private readonly storage;
    protected basePath: string;
    /**
     * @param storage Required for {@link uploadViaStorage}. Wired up by the
     *   top-level {@link ScaleMule} constructor — most call sites should not
     *   instantiate `AudioService` directly.
     */
    constructor(client: ScaleMuleClient, storage: StorageService);
    /**
     * Register a storage-uploaded audio asset with the audio service.
     * Idempotent — re-calling with the same `file_id` returns the existing
     * record.
     */
    register(args: {
        fileId: string;
        userId?: string;
    }, options?: RequestOptions): Promise<ApiResponse<AudioRegisterResult>>;
    /**
     * Upload a file to storage (browser → S3 direct, private, uncompressed)
     * and register it with the audio service.
     *
     * Mirrors `photo.uploadViaStorage()` / `video.uploadViaStorage()`. If
     * `register()` fails after a successful storage upload, the file is *not*
     * lost — the returned `file_id` is still valid as a generic private storage
     * file. The SDK logs a warning and returns `audio_id: null`.
     */
    uploadViaStorage(file: File | Blob, uploadOptions?: {
        userId?: string;
        filename?: string;
        metadata?: Record<string, unknown>;
        onProgress?: (progress: number) => void;
        signal?: AbortSignal;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<AudioUploadViaStorageResult>>;
}

type MediaKind = 'image' | 'video' | 'audio' | 'document' | 'other';
type MediaPreset = 'hero' | 'inline' | 'thumbnail' | 'avatar' | 'logo' | 'custom';
type MediaUploadPhase = 'presigning' | 'uploading' | 'scanning' | 'optimizing' | 'ready';
interface MediaUploadEvent {
    phase: MediaUploadPhase;
    progress?: number;
    file_id?: string;
}
interface MediaPresetSpec {
    widths: readonly number[];
    fit?: 'cover' | 'contain';
}
declare const MEDIA_PRESETS: {
    readonly hero: {
        readonly widths: readonly [400, 800, 1200, 1600, 2400];
    };
    readonly inline: {
        readonly widths: readonly [400, 800, 1200];
    };
    readonly thumbnail: {
        readonly widths: readonly [120, 240, 360];
        readonly fit: "cover";
    };
    readonly avatar: {
        readonly widths: readonly [64, 128, 256];
        readonly fit: "cover";
    };
    readonly logo: {
        readonly widths: readonly [120, 240, 480];
    };
};
interface MediaManifest {
    file_id: string;
    content_type: string;
    preset: MediaPreset | 'original';
    ready?: boolean;
    variants: Record<string, string>;
    srcset: string | null;
    default: string | null;
}
interface MediaAsset {
    file_id: string;
    photo_id: string | null;
    filename: string;
    content_type: string;
    size_bytes: number;
    kind: MediaKind;
    visibility: Visibility;
    is_public: boolean;
    scan_status?: string;
    created_at: string;
    original_url: string | null;
    cdn_url: string | null;
    manifest: MediaManifest | null;
}
interface MediaUploadResult {
    file_id: string;
    photo_id: string | null;
    original_view_url: string | null;
    optimized_url_promise: Promise<string | null>;
    hls_url_promise: Promise<string | null>;
    mime_type: string;
    is_public: boolean;
    visibility: Visibility;
    cdn_url: string | null;
    asset: MediaAsset;
}
interface MediaUploadOptions {
    visibility?: Visibility;
    isPublic?: boolean;
    policy?: MediaPolicy;
    filename?: string;
    metadata?: Record<string, unknown>;
    preset?: MediaPreset;
    customWidths?: number[];
    prewarm?: boolean;
    onProgress?: (event: MediaUploadEvent) => void;
    signal?: AbortSignal;
    skipPhotoRegister?: boolean;
}
interface MediaManifestOptions {
    preset?: MediaPreset;
    customWidths?: number[];
}
declare class MediaService extends ServiceModule {
    private readonly storage;
    private readonly photo;
    private readonly video;
    private readonly audio;
    protected basePath: string;
    constructor(client: ScaleMuleClient, storage: StorageService, photo: PhotoService, video: VideoService, audio: AudioService);
    getPresets(): Record<Exclude<MediaPreset, 'custom'>, MediaPresetSpec>;
    upload(file: File | Blob, options?: MediaUploadOptions, requestOptions?: RequestOptions): Promise<ApiResponse<MediaUploadResult>>;
    get(fileId: string, options?: MediaManifestOptions, requestOptions?: RequestOptions): Promise<ApiResponse<MediaAsset>>;
    list(params?: PaginationParams & MediaManifestOptions, requestOptions?: RequestOptions): Promise<PaginatedResponse<MediaAsset>>;
    delete(fileId: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    releaseQuarantine(fileId: string, reason?: string, options?: RequestOptions): Promise<ApiResponse<MediaAsset>>;
    getManifest(fileId: string, options?: MediaManifestOptions, requestOptions?: RequestOptions): Promise<ApiResponse<MediaManifest>>;
    buildAsset(file: FileInfo, options?: MediaManifestOptions & {
        photoId?: string | null;
    }, manifest?: MediaManifest | null): MediaAsset;
    buildManifest(file: FileInfo, options?: MediaManifestOptions): MediaManifest | null;
    private uploadAnonymous;
    private uploadImage;
    private waitForAnonymousReady;
    private fetchInfoBestEffort;
    private fetchManifest;
    private pollPhotoOptimizationComplete;
    private waitForAnonymousManifest;
}

type TtsAccessMode = 'owner_private' | 'tenant_shared' | 'public';
type TtsSpeechProfile = 'private_default' | 'developer_summary' | 'public_blog' | 'enterprise_strict';
interface TtsAudioInfo {
    id: string;
    status: string;
    access_mode: TtsAccessMode;
    codec?: string | null;
    duration_ms?: number | null;
    bit_rate_kbps?: number | null;
    waveform_peaks?: unknown;
    url?: string | null;
    expires_at?: string | null;
}
interface TtsSpeechMetadata {
    speech_profile: TtsSpeechProfile;
    speech_profile_version: string;
    prepared_char_count: number;
}
interface TtsSynthesizeReadyResult {
    status: 'ready';
    audio_id: string;
    cached: boolean;
    provider: string;
    chunks: number;
    speech_profile: TtsSpeechMetadata['speech_profile'];
    speech_profile_version: TtsSpeechMetadata['speech_profile_version'];
    prepared_char_count: TtsSpeechMetadata['prepared_char_count'];
    access_mode: TtsAccessMode;
    audio: TtsAudioInfo;
}
interface TtsSynthesizeQueuedResult {
    status: 'queued';
    job_id: string;
    speech_profile: TtsSpeechMetadata['speech_profile'];
    speech_profile_version: TtsSpeechMetadata['speech_profile_version'];
    prepared_char_count: TtsSpeechMetadata['prepared_char_count'];
}
type TtsSynthesizeResult = TtsSynthesizeReadyResult | TtsSynthesizeQueuedResult;
interface TtsJobStatus {
    id: string;
    access_mode: TtsAccessMode;
    provider: string;
    voice: string;
    model: string;
    format: string;
    status: 'queued' | 'chunking' | 'synthesizing' | 'concatenating' | 'ready' | 'failed';
    chunk_total: number;
    chunk_done: number;
    audio_id?: string | null;
    audio?: TtsAudioInfo | null;
    error?: string | null;
    created_at: string;
    updated_at: string;
}
interface TtsVoice {
    provider: string;
    id: string;
    display_name: string;
    language?: string | null;
    gender?: string | null;
    preview_url?: string | null;
}
interface TtsVoicesResponse {
    provider: string;
    voices: TtsVoice[];
}
interface TtsSynthesizeParams {
    text: string;
    /**
     * Built-in narration profile:
     * - private_default: pasted prose and private summaries
     * - developer_summary: technical summaries with safe spoken rewrites
     * - public_blog: public article narration
     * - enterprise_strict: stricter redaction for sensitive identifiers
     */
    speechProfile?: TtsSpeechProfile;
    voice?: string;
    model?: string;
    provider?: string;
    async?: boolean;
    accessMode?: TtsAccessMode;
}
interface TtsListVoicesParams {
    provider?: string;
}
declare class TtsService extends ServiceModule {
    protected basePath: string;
    synthesize(params: TtsSynthesizeParams, options?: RequestOptions): Promise<ApiResponse<TtsSynthesizeResult>>;
    getJob(id: string, options?: RequestOptions): Promise<ApiResponse<TtsJobStatus>>;
    listVoices(params?: TtsListVoicesParams, options?: RequestOptions): Promise<ApiResponse<TtsVoicesResponse>>;
}

/**
 * Queue Service Module
 *
 * Job queue with dead letter sub-API.
 *
 * Routes:
 *   POST /jobs               → enqueue job
 *   GET  /jobs/{id}          → get job status
 *   GET  /dead-letter        → list dead letter jobs
 *   GET  /dead-letter/{id}   → get dead letter job
 *   POST /dead-letter/{id}/retry → retry dead letter job
 *   DELETE /dead-letter/{id} → delete dead letter job
 */

interface QueueJob {
    id: string;
    job_type: string;
    status: string;
    queue?: string;
    priority?: string;
    payload: unknown;
    attempts: number;
    max_attempts: number;
    created_at: string;
    completed_at?: string;
    error?: string;
}
interface DeadLetterJob {
    id: string;
    original_job_id: string;
    job_type: string;
    payload: unknown;
    error: string;
    failed_at: string;
}
declare class DeadLetterApi extends ServiceModule {
    protected basePath: string;
    list(options?: RequestOptions): Promise<ApiResponse<DeadLetterJob[]>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<DeadLetterJob>>;
    retry(id: string, options?: RequestOptions): Promise<ApiResponse<QueueJob>>;
    delete(id: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
}
declare class QueueService extends ServiceModule {
    protected basePath: string;
    readonly deadLetter: DeadLetterApi;
    constructor(client: ScaleMuleClient);
    enqueue(data: {
        job_type: string;
        payload: unknown;
        queue?: string;
        priority?: 'low' | 'normal' | 'high' | 'critical';
        run_at?: string;
        max_attempts?: number;
    }, options?: RequestOptions): Promise<ApiResponse<QueueJob>>;
    getJob(id: string, options?: RequestOptions): Promise<ApiResponse<QueueJob>>;
}

/**
 * Cache Service Module
 *
 * Key-value cache: get, set, delete, flush.
 *
 * Routes:
 *   GET    /{key}  → get cached value
 *   POST   /       → set value
 *   DELETE /{key}  → delete key
 *   DELETE /       → flush all
 */

interface CacheEntry {
    key: string;
    value: unknown;
    ttl?: number;
    expires_at?: string;
}
declare class CacheService extends ServiceModule {
    protected basePath: string;
    get(key: string, options?: RequestOptions): Promise<ApiResponse<CacheEntry>>;
    set(key: string, value: unknown, ttl?: number, options?: RequestOptions): Promise<ApiResponse<CacheEntry>>;
    delete(key: string, options?: RequestOptions): Promise<ApiResponse<{
        deleted: boolean;
    }>>;
    flush(options?: RequestOptions): Promise<ApiResponse<{
        flushed: boolean;
    }>>;
}

/**
 * Compliance Service Module
 *
 * GDPR/CCPA data subject requests, consent management, breach tracking,
 * data retention policies, processing activities, and audit logging.
 *
 * Routes:
 *   POST /audit-logs              → create audit log
 *   GET  /audit-logs              → query audit logs
 *
 *   Legacy GDPR (deprecated — use DSR endpoints):
 *   POST /gdpr/access-request     → request data export
 *   POST /gdpr/deletion-request   → request data deletion
 *
 *   Consent Purposes:
 *   POST /consent-purposes        → create consent purpose
 *   GET  /consent-purposes        → list consent purposes
 *
 *   Consent v2:
 *   POST /consent/v2              → record consent
 *   GET  /consent/v2/:userId      → get user consents
 *   PUT  /consent/v2/:id/withdraw → withdraw consent
 *
 *   Data Subject Requests (DSR):
 *   POST /dsr                     → create DSR
 *   GET  /dsr                     → list DSRs
 *   GET  /dsr/:id                 → get DSR
 *   PUT  /dsr/:id/status          → update DSR status
 *   POST /dsr/:id/actions         → create DSR action
 *   GET  /dsr/:id/actions         → list DSR actions
 *
 *   Breaches:
 *   POST /breaches                → report breach
 *   GET  /breaches                → list breaches
 *   GET  /breaches/:id            → get breach
 *   PUT  /breaches/:id            → update breach
 *
 *   Retention Policies:
 *   GET  /retention/policies      → list retention policies
 *   POST /retention/policies      → create retention policy
 *
 *   Processing Activities:
 *   POST /processing-activities   → create processing activity
 *   GET  /processing-activities   → list processing activities
 *   GET  /processing-activities/:id → get processing activity
 *   PUT  /processing-activities/:id → update processing activity
 */

interface AuditLog {
    id: string;
    action: string;
    resource_type: string;
    resource_id: string;
    actor_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}
/** @deprecated Use DataSubjectRequest instead */
interface GdprRequest {
    id: string;
    type: 'access' | 'deletion';
    user_id: string;
    status: string;
    created_at: string;
    completed_at?: string;
}
interface ConsentPurpose {
    id: string;
    name: string;
    description?: string;
    legal_basis: string;
    category: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}
interface ConsentRecord {
    id: string;
    user_id: string;
    purpose_id: string;
    purpose_name: string;
    consent_given: boolean;
    consent_method?: string;
    double_opt_in_verified: boolean;
    granted_at: string;
    withdrawn_at?: string;
}
interface DataSubjectRequest {
    id: string;
    request_type: string;
    status: string;
    priority: string;
    reference_number: string;
    requester_email: string;
    requester_name?: string;
    description?: string;
    deadline: string;
    completed_at?: string;
    created_at: string;
    updated_at: string;
}
interface DsrAction {
    id: string;
    dsr_id: string;
    service_name: string;
    action_type: string;
    status: string;
    details?: string;
    completed_at?: string;
    created_at: string;
}
interface DataBreach {
    id: string;
    reference_number: string;
    title: string;
    description?: string;
    incident_type: string;
    severity: string;
    status: string;
    discovered_at: string;
    reported_to_authority: boolean;
    individuals_affected?: number;
    created_at: string;
    updated_at: string;
}
interface RetentionPolicy {
    id: string;
    data_type: string;
    table_name?: string;
    retention_days: number;
    name?: string;
    description?: string;
    is_active: boolean;
    last_execution_at?: string;
    last_execution_result?: string;
    records_deleted_last_run?: number;
}
interface ProcessingActivity {
    id: string;
    name: string;
    description?: string;
    purpose: string;
    legal_basis: string;
    data_categories?: string;
    data_subjects?: string;
    recipients?: string;
    international_transfers?: string;
    retention_period?: string;
    technical_measures?: string;
    dpia_required: boolean;
    dpia_conducted: boolean;
    status: string;
    created_at: string;
    updated_at: string;
}
interface CreateConsentPurposeRequest {
    name: string;
    description?: string;
    legal_basis: string;
    category: string;
}
interface RecordConsentRequest {
    user_id: string;
    purpose_id: string;
    consent_given: boolean;
    consent_method?: string;
}
interface CreateDsrRequest {
    request_type: 'access' | 'deletion' | 'rectification' | 'portability' | 'restriction' | 'objection';
    requester_email: string;
    requester_name?: string;
    description?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
}
interface UpdateDsrStatusRequest {
    status: string;
    reason?: string;
    actor?: string;
}
interface CreateDsrActionRequest {
    service_name: string;
    action_type: string;
    details?: string;
}
interface ReportBreachRequest {
    title: string;
    description?: string;
    incident_type: string;
    severity: string;
    discovered_at: string;
    individuals_affected?: number;
}
interface UpdateBreachRequest {
    title?: string;
    description?: string;
    status?: string;
    severity?: string;
    reported_to_authority?: boolean;
    authority_reference?: string;
    individuals_affected?: number;
}
interface CreateRetentionPolicyRequest {
    data_type: string;
    table_name?: string;
    retention_days: number;
    name?: string;
    description?: string;
}
interface CreateProcessingActivityRequest {
    name: string;
    description?: string;
    purpose: string;
    legal_basis: string;
    data_categories?: string;
    data_subjects?: string;
    recipients?: string;
    international_transfers?: string;
    retention_period?: string;
    technical_measures?: string;
    dpia_required?: boolean;
}
declare class ComplianceService extends ServiceModule {
    protected basePath: string;
    /** Build query string from params object */
    private qs;
    log(data: {
        action: string;
        resource_type: string;
        resource_id: string;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<AuditLog>>;
    queryAuditLogs(params?: {
        page?: number;
        per_page?: number;
        action?: string;
        resource_type?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<AuditLog[]>>;
    /** @deprecated Use createDataSubjectRequest({ request_type: 'access', ... }) instead */
    requestDataExport(userId: string): Promise<ApiResponse<GdprRequest>>;
    /** @deprecated Use createDataSubjectRequest({ request_type: 'deletion', ... }) instead */
    requestDataDeletion(userId: string): Promise<ApiResponse<GdprRequest>>;
    /** @deprecated Use log() instead */
    createAuditLog(data: {
        action: string;
        resource_type: string;
        resource_id: string;
    }): Promise<ApiResponse<AuditLog>>;
    listConsentPurposes(options?: RequestOptions): Promise<ApiResponse<ConsentPurpose[]>>;
    createConsentPurpose(data: CreateConsentPurposeRequest, options?: RequestOptions): Promise<ApiResponse<ConsentPurpose>>;
    recordConsent(data: RecordConsentRequest, options?: RequestOptions): Promise<ApiResponse<ConsentRecord>>;
    getUserConsents(userId: string, options?: RequestOptions): Promise<ApiResponse<ConsentRecord[]>>;
    withdrawConsent(consentId: string, data?: {
        reason?: string;
        actor?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ConsentRecord>>;
    createDataSubjectRequest(data: CreateDsrRequest, options?: RequestOptions): Promise<ApiResponse<DataSubjectRequest>>;
    listDataSubjectRequests(params?: {
        page?: number;
        per_page?: number;
        status?: string;
        request_type?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<DataSubjectRequest[]>>;
    getDataSubjectRequest(id: string, options?: RequestOptions): Promise<ApiResponse<DataSubjectRequest>>;
    updateDsrStatus(id: string, data: UpdateDsrStatusRequest, options?: RequestOptions): Promise<ApiResponse<DataSubjectRequest>>;
    createDsrAction(dsrId: string, data: CreateDsrActionRequest, options?: RequestOptions): Promise<ApiResponse<DsrAction>>;
    listDsrActions(dsrId: string, options?: RequestOptions): Promise<ApiResponse<DsrAction[]>>;
    reportBreach(data: ReportBreachRequest, options?: RequestOptions): Promise<ApiResponse<DataBreach>>;
    listBreaches(params?: {
        page?: number;
        per_page?: number;
        status?: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<DataBreach[]>>;
    getBreach(id: string, options?: RequestOptions): Promise<ApiResponse<DataBreach>>;
    updateBreach(id: string, data: UpdateBreachRequest, options?: RequestOptions): Promise<ApiResponse<DataBreach>>;
    listRetentionPolicies(options?: RequestOptions): Promise<ApiResponse<RetentionPolicy[]>>;
    createRetentionPolicy(data: CreateRetentionPolicyRequest, options?: RequestOptions): Promise<ApiResponse<RetentionPolicy>>;
    createProcessingActivity(data: CreateProcessingActivityRequest, options?: RequestOptions): Promise<ApiResponse<ProcessingActivity>>;
    listProcessingActivities(params?: {
        page?: number;
        per_page?: number;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<ProcessingActivity[]>>;
    getProcessingActivity(id: string, options?: RequestOptions): Promise<ApiResponse<ProcessingActivity>>;
    updateProcessingActivity(id: string, data: Partial<CreateProcessingActivityRequest>, options?: RequestOptions): Promise<ApiResponse<ProcessingActivity>>;
}

/**
 * Orchestrator Service Module
 *
 * Workflow orchestration: create, execute, track.
 *
 * Routes:
 *   POST /workflows                → create workflow
 *   POST /workflows/{id}/execute   → execute workflow
 *   GET  /executions/{id}          → get execution status
 */

interface Workflow {
    id: string;
    name: string;
    steps: unknown[];
    created_at: string;
    updated_at: string;
}
interface WorkflowExecution {
    id: string;
    workflow_id: string;
    status: string;
    input?: unknown;
    output?: unknown;
    started_at: string;
    completed_at?: string;
    error?: string;
}
declare class OrchestratorService extends ServiceModule {
    protected basePath: string;
    createWorkflow(data: {
        name: string;
        steps: unknown[];
    }, options?: RequestOptions): Promise<ApiResponse<Workflow>>;
    execute(workflowId: string, input?: unknown, options?: RequestOptions): Promise<ApiResponse<WorkflowExecution>>;
    getExecution(executionId: string, options?: RequestOptions): Promise<ApiResponse<WorkflowExecution>>;
    /** @deprecated Use execute() instead */
    executeWorkflow(workflowId: string, input?: unknown): Promise<ApiResponse<WorkflowExecution>>;
}

/**
 * Accounts Service Module
 *
 * Client and application management.
 *
 * Routes:
 *   POST /clients       → create client
 *   GET  /clients       → list clients
 *   POST /applications  → create application
 *   GET  /applications  → list applications
 */

interface Client {
    id: string;
    name: string;
    email: string;
    created_at: string;
}
interface Application {
    id: string;
    name: string;
    description?: string;
    api_key?: string;
    features?: string[];
    created_at: string;
}
declare class AccountsService extends ServiceModule {
    protected basePath: string;
    createClient(data: {
        name: string;
        email: string;
    }, options?: RequestOptions): Promise<ApiResponse<Client>>;
    getClients(options?: RequestOptions): Promise<ApiResponse<Client[]>>;
    createApplication(data: {
        name: string;
        description?: string;
        features?: string[];
    }, options?: RequestOptions): Promise<ApiResponse<Application>>;
    getApplications(options?: RequestOptions): Promise<ApiResponse<Application[]>>;
}

/**
 * Identity Service Module
 *
 * API key management.
 *
 * Routes:
 *   POST   /api-keys      → create API key
 *   GET    /api-keys       → list API keys
 *   DELETE /api-keys/{id}  → revoke API key
 */

interface ApiKey {
    id: string;
    name: string;
    key?: string;
    prefix: string;
    expires_at?: string;
    last_used_at?: string;
    created_at: string;
}
declare class IdentityService extends ServiceModule {
    protected basePath: string;
    createApiKey(data: {
        name: string;
        expires_at?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ApiKey>>;
    listApiKeys(options?: RequestOptions): Promise<ApiResponse<ApiKey[]>>;
    revokeApiKey(id: string, options?: RequestOptions): Promise<ApiResponse<{
        revoked: boolean;
    }>>;
    /**
     * Explicitly link an anonymous_id to the current authenticated user.
     * Called automatically on init when both a session and anonymous_id exist
     * (transitional path for users who registered before identity linking existed).
     */
    identify(anonymousId: string, deviceFingerprintHash?: string, options?: RequestOptions): Promise<ApiResponse<{
        linked: boolean;
        anonymous_id: string;
        message: string;
    }>>;
}

/**
 * Catalog Service Module
 *
 * Service catalog and health checks.
 *
 * Routes:
 *   GET /services              → list services
 *   GET /services/{name}/health → service health check
 */

interface CatalogEntry {
    name: string;
    version: string;
    status: string;
    port: number;
    description?: string;
}
interface ServiceHealth {
    status: string;
    uptime_seconds?: number;
    checks?: Record<string, {
        status: string;
        message?: string;
    }>;
}
declare class CatalogService extends ServiceModule {
    protected basePath: string;
    listServices(options?: RequestOptions): Promise<ApiResponse<CatalogEntry[]>>;
    getServiceHealth(name: string, options?: RequestOptions): Promise<ApiResponse<ServiceHealth>>;
}

/**
 * Logger Service Module
 *
 * Centralized logging: write and query logs.
 *
 * Routes:
 *   POST /logs        → write log entry
 *   POST /logs/batch  → write log entries in batch (max 100 per call, auto-chunked)
 *   GET  /logs        → query logs (paginated)
 */

type Severity = 'debug' | 'info' | 'warn' | 'error' | 'fatal';
/** Input for creating a log entry. Matches backend schema. */
interface LogInput {
    /** Service name (required — maps to backend service_name) */
    service: string;
    /** Log severity (required) */
    severity: Severity;
    /** Log message (required) */
    message: string;
    /** Arbitrary JSON metadata */
    metadata?: Record<string, unknown>;
    /** Distributed tracing / correlation ID */
    trace_id?: string;
    span_id?: string;
    parent_span_id?: string;
    /** ISO 8601 timestamp, defaults to now on backend */
    timestamp?: string;
}
/** Legacy input shape for backward compatibility */
interface LegacyLogInput {
    level: string;
    message: string;
    metadata?: Record<string, unknown>;
}
/** Log record as returned by the backend query endpoint */
interface LogRecord {
    id: string;
    service_name: string;
    severity: string;
    message: string;
    metadata?: Record<string, unknown>;
    trace_id?: string;
    span_id?: string;
    parent_span_id?: string;
    timestamp: string;
}
/** Paginated query response from GET /logs */
interface LogQueryResponse {
    logs: LogRecord[];
    total: number;
    page: number;
    limit: number;
}
/** Query parameters for filtering logs */
interface LogQueryParams {
    service?: string;
    severity?: Severity;
    search?: string;
    trace_id?: string;
    start_time?: string;
    end_time?: string;
    page?: number;
    limit?: number;
}
/** @deprecated Use LogRecord instead */
interface LogEntry {
    id: string;
    level: string;
    message: string;
    service?: string;
    metadata?: Record<string, unknown>;
    timestamp: string;
}
declare class LoggerService extends ServiceModule {
    protected basePath: string;
    /**
     * Write a single log entry.
     * Accepts both new schema (LogInput) and legacy shape ({ level, message }) for backward compatibility.
     */
    log(data: LogInput | LegacyLogInput, options?: RequestOptions): Promise<ApiResponse<void>>;
    /**
     * Write log entries in batch.
     * Auto-chunks into groups of 100 (backend hard limit) and sends sequentially.
     * Returns total ingested count across all chunks.
     */
    logBatch(logs: LogInput[], options?: RequestOptions): Promise<ApiResponse<{
        ingested: number;
    }>>;
    /**
     * Query logs with filters. Returns paginated response.
     */
    queryLogs(filters?: LogQueryParams, requestOptions?: RequestOptions): Promise<ApiResponse<LogQueryResponse>>;
    debug(service: string, message: string, meta?: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<void>>;
    info(service: string, message: string, meta?: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<void>>;
    warn(service: string, message: string, meta?: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<void>>;
    error(service: string, message: string, meta?: Record<string, unknown>, options?: RequestOptions): Promise<ApiResponse<void>>;
    /** Normalize legacy { level, message } to { severity, service, message } */
    private normalizeLogInput;
}

/**
 * FlagContent Service Module (Content Moderation)
 *
 * Content flagging, checking, and appeals.
 *
 * Routes:
 *   POST /flags         → create flag
 *   GET  /flags/check   → check if content is flagged
 *   GET  /flags/{id}    → get flag details
 *   POST /appeals       → submit appeal
 *   GET  /appeals/{id}  → get appeal status
 */

interface ContentFlag {
    id: string;
    content_type: string;
    content_id: string;
    category: string;
    subcategory?: string;
    status: string;
    description?: string;
    created_at: string;
}
interface FlagCheck {
    flagged: boolean;
    flags?: ContentFlag[];
}
interface Appeal {
    id: string;
    flag_id: string;
    reason: string;
    status: string;
    created_at: string;
    resolved_at?: string;
}
declare class FlagContentService extends ServiceModule {
    protected basePath: string;
    createFlag(data: {
        content_type: string;
        content_id: string;
        content_url?: string;
        category: string;
        subcategory?: string;
        description?: string;
        reporter_id?: string;
        reporter_email?: string;
        is_anonymous?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<ContentFlag>>;
    checkFlag(params: {
        content_type: string;
        content_id: string;
    }, requestOptions?: RequestOptions): Promise<ApiResponse<FlagCheck>>;
    getFlag(id: string, options?: RequestOptions): Promise<ApiResponse<ContentFlag>>;
    submitAppeal(data: {
        flag_id: string;
        reason: string;
    }, options?: RequestOptions): Promise<ApiResponse<Appeal>>;
    getAppeal(id: string, options?: RequestOptions): Promise<ApiResponse<Appeal>>;
}

/**
 * Creator Maker Service Module
 *
 * Thin integration for AI image/clip generation via the creator-maker service.
 * For rich features (React hooks, waitForJob, WebSocket status), use
 * the standalone @scalemule/creator-maker package instead.
 */

interface GenerateInput {
    project_id?: string;
    output_type: 'image' | 'clip';
    content_mode: 'promo' | 'cartoon';
    aspect_ratio: '9:16' | '16:9' | '1:1';
    style_preset_slug?: string;
    prompt: string;
    provider_mode?: 'auto' | 'fast' | 'balanced' | 'quality';
    source_assets?: Array<{
        storage_file_id: string;
        role: 'reference' | 'init_image' | 'style_ref';
        weight?: number;
    }>;
    composition?: {
        caption?: string;
        watermark?: boolean;
    };
}
interface GenerationJob {
    id: string;
    project_id: string;
    output_type: string;
    content_mode: string;
    aspect_ratio: string;
    prompt: string;
    status: string;
    estimated_credits: number;
    actual_credits?: number;
    outputs: GenerationOutput[];
    error_code?: string;
    error_message?: string;
    created_at: string;
    completed_at?: string;
}
interface GenerationOutput {
    id: string;
    output_type: string;
    cdn_url?: string;
    width: number;
    height: number;
    mime_type: string;
    created_at: string;
}
interface StylePreset {
    id: string;
    mode: string;
    slug: string;
    name: string;
    description?: string;
    thumbnail_url?: string;
    estimated_credits: number;
}
interface CreatorUsage {
    balance_credits: number;
    total_generations: number;
    completed_generations: number;
}
interface CreateProjectInput {
    title?: string;
    content_mode: 'promo' | 'cartoon';
}
interface CreatorProject {
    id: string;
    title: string;
    content_mode: string;
    created_at: string;
    updated_at: string;
}
declare class CreatorMakerService extends ServiceModule {
    protected basePath: string;
    /** Submit a generation job. */
    generate(data: GenerateInput, options?: RequestOptions): Promise<ApiResponse<GenerationJob>>;
    /** Get a generation job by ID. */
    getJob(jobId: string, options?: RequestOptions): Promise<ApiResponse<GenerationJob>>;
    /** Long-poll for job completion (server holds up to 30s). */
    pollJob(jobId: string, options?: RequestOptions): Promise<ApiResponse<GenerationJob>>;
    /** List the current user's generation jobs. */
    listJobs(params?: Record<string, unknown>, options?: RequestOptions): Promise<PaginatedResponse<GenerationJob>>;
    /** Cancel a pending or queued job. */
    cancelJob(jobId: string, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        status: string;
    }>>;
    /** Retry a failed job. */
    retryJob(jobId: string, options?: RequestOptions): Promise<ApiResponse<GenerationJob>>;
    /** Generate variations of a completed job. */
    generateVariations(jobId: string, options?: RequestOptions): Promise<ApiResponse<GenerationJob[]>>;
    /** List available style presets, optionally filtered by mode. */
    listPresets(params?: {
        mode?: string;
    }, options?: RequestOptions): Promise<ApiResponse<StylePreset[]>>;
    /** Get a style preset by slug. */
    getPreset(slug: string, options?: RequestOptions): Promise<ApiResponse<StylePreset>>;
    /** Create a project. */
    createProject(data: CreateProjectInput, options?: RequestOptions): Promise<ApiResponse<CreatorProject>>;
    /** List the current user's projects. */
    listProjects(params?: Record<string, unknown>, options?: RequestOptions): Promise<PaginatedResponse<CreatorProject>>;
    /** Get generation usage and credit balance. */
    getUsage(options?: RequestOptions): Promise<ApiResponse<CreatorUsage>>;
    /** Get a generation output by ID. */
    getOutput(outputId: string, options?: RequestOptions): Promise<ApiResponse<GenerationOutput>>;
    /** Get a download URL for a generation output. */
    getDownloadUrl(outputId: string, options?: RequestOptions): Promise<ApiResponse<{
        cdn_url: string;
    }>>;
}

interface AuthRegisterAgentRequest {
    name: string;
    agent_platform: string;
    agent_identifier?: string;
    description?: string;
    email?: string;
    phone?: string;
    owner_contact_email?: string;
    capabilities?: string[];
    model_name?: string;
    model_version?: string;
    model_provider?: string;
    metadata?: Record<string, unknown>;
    public_key_pem?: string;
    ip_allowlist?: string[];
    enable_short_lived_tokens?: boolean;
}
interface SecurityLayers {
    request_signing: boolean;
    ip_binding: boolean;
    short_lived_tokens: boolean;
}
interface AuthRegisterAgentResponse {
    user_id: string;
    name: string;
    agent_token: string;
    refresh_secret?: string;
    signing_key_fingerprint?: string;
    security_layers: SecurityLayers;
}
interface AgentToken {
    id: string;
    name: string;
    scopes?: string[];
    ip_allowlist?: string[];
    expires_at?: string;
    last_used_at?: string;
    created_at: string;
}
interface AgentSigningKey {
    id: string;
    fingerprint: string;
    key_algorithm: string;
    status: string;
    last_used_at?: string;
    created_at: string;
}
interface AgentProfile {
    id: string;
    full_name: string;
    email: string;
    phone?: string;
    agent_platform?: string;
    agent_identifier?: string;
    agent_capabilities?: string;
    owner_contact_email?: string;
    agent_model_name?: string;
    agent_model_version?: string;
    agent_model_provider?: string;
    created_at: string;
}
interface AgentSecurityPolicy {
    allow_agent_registration: boolean;
    require_request_signing: boolean;
    require_ip_binding: boolean;
    require_short_lived_tokens: boolean;
    max_tokens_per_agent: number;
}
declare class AgentAuthService extends ServiceModule {
    protected basePath: string;
    registerAgent(data: AuthRegisterAgentRequest, options?: RequestOptions): Promise<ApiResponse<AuthRegisterAgentResponse>>;
    listTokens(options?: RequestOptions): Promise<ApiResponse<{
        tokens: AgentToken[];
    }>>;
    createToken(data: {
        name: string;
        scopes?: string[];
        ip_allowlist?: string[];
        expires_in_days?: number;
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        token: string;
        name: string;
        expires_at?: string;
    }>>;
    revokeToken(id: string, options?: RequestOptions): Promise<ApiResponse<{
        message: string;
    }>>;
    rotateToken(id: string, options?: RequestOptions): Promise<ApiResponse<{
        new_token: string;
        old_token_grace_expires_at: string;
    }>>;
    exchangeToken(data: {
        refresh_secret: string;
        ttl_minutes?: number;
    }, options?: RequestOptions): Promise<ApiResponse<{
        access_token: string;
        expires_in: number;
    }>>;
    listSigningKeys(options?: RequestOptions): Promise<ApiResponse<{
        keys: AgentSigningKey[];
    }>>;
    addSigningKey(data: {
        public_key_pem: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        fingerprint: string;
    }>>;
    revokeSigningKey(id: string, options?: RequestOptions): Promise<ApiResponse<{
        message: string;
    }>>;
    getProfile(options?: RequestOptions): Promise<ApiResponse<AgentProfile>>;
    updateProfile(data: Partial<{
        model_name: string;
        model_version: string;
        model_provider: string;
        capabilities: string[];
        owner_contact_email: string;
    }>, options?: RequestOptions): Promise<ApiResponse<{
        message: string;
    }>>;
    getSecurityPolicy(appId: string, options?: RequestOptions): Promise<ApiResponse<AgentSecurityPolicy>>;
    updateSecurityPolicy(appId: string, data: Partial<AgentSecurityPolicy>, options?: RequestOptions): Promise<ApiResponse<AgentSecurityPolicy>>;
}

interface AgentResponse {
    id: string;
    auth_user_id?: string;
    name: string;
    agent_type: string;
    description?: string;
    status: string;
    default_workspace_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface RegisterAgentRequest {
    name: string;
    agent_type?: string;
    description?: string;
    metadata?: Record<string, unknown>;
    project_ids?: string[];
    agent_platform?: string;
    agent_identifier?: string;
    owner_contact_email?: string;
    capabilities?: string[];
    model_name?: string;
    model_version?: string;
    model_provider?: string;
    public_key_pem?: string;
    ip_allowlist?: string[];
    enable_short_lived_tokens?: boolean;
}
interface RegisterAgentResponse {
    agent_id: string;
    agent_token: string;
    refresh_secret?: string;
    signing_key_fingerprint?: string;
    security_layers: SecurityLayers;
    warnings?: string[];
}
interface RuntimeTemplate {
    id: string;
    name: string;
    description?: string;
    runtime_kind: string;
    status: string;
    created_at: string;
    updated_at: string;
}
interface RuntimeTemplateVersion {
    id: string;
    template_id: string;
    version_number: number;
    config: Record<string, unknown>;
    changelog?: string;
    effective_from: string;
    effective_to?: string;
    created_at: string;
}
interface Workspace {
    id: string;
    agent_id?: string;
    template_version_id: string;
    name: string;
    description?: string;
    status: string;
    config_overrides?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
declare class AgentsService extends ServiceModule {
    protected basePath: string;
    registerAgent(data: RegisterAgentRequest, options?: RequestOptions): Promise<ApiResponse<RegisterAgentResponse>>;
    deactivateAgent(id: string, options?: RequestOptions): Promise<ApiResponse<{
        message: string;
    }>>;
    create(data: {
        name: string;
        agent_type?: string;
        description?: string;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<AgentResponse>>;
    list(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<AgentResponse>>;
    get(id: string, options?: RequestOptions): Promise<ApiResponse<AgentResponse>>;
    update(id: string, data: Partial<{
        name: string;
        agent_type: string;
        description: string;
        status: string;
        metadata: Record<string, unknown>;
    }>, options?: RequestOptions): Promise<ApiResponse<AgentResponse>>;
    remove(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    setDefaultWorkspace(id: string, data: {
        workspace_id: string;
    }, options?: RequestOptions): Promise<ApiResponse<AgentResponse>>;
    createTemplate(data: {
        name: string;
        description?: string;
        runtime_kind: string;
    }, options?: RequestOptions): Promise<ApiResponse<RuntimeTemplate>>;
    listTemplates(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<RuntimeTemplate>>;
    getTemplate(id: string, options?: RequestOptions): Promise<ApiResponse<{
        template: RuntimeTemplate;
        versions: RuntimeTemplateVersion[];
    }>>;
    createTemplateVersion(id: string, data: {
        config: Record<string, unknown>;
        changelog?: string;
    }, options?: RequestOptions): Promise<ApiResponse<RuntimeTemplateVersion>>;
    listTemplateVersions(id: string, options?: RequestOptions): Promise<ApiResponse<RuntimeTemplateVersion[]>>;
    createWorkspace(data: {
        template_version_id: string;
        name: string;
        description?: string;
        agent_id?: string;
        config_overrides?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Workspace>>;
    listWorkspaces(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Workspace>>;
    getWorkspace(id: string, options?: RequestOptions): Promise<ApiResponse<Workspace>>;
    updateWorkspace(id: string, data: Partial<{
        name: string;
        description: string;
        status: string;
        config_overrides: Record<string, unknown>;
    }>, options?: RequestOptions): Promise<ApiResponse<Workspace>>;
    addOsAccount(workspaceId: string, data: {
        username: string;
        auth_type: string;
        secret_ref: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        id: string;
        workspace_id: string;
        username: string;
        auth_type: string;
    }>>;
}

interface Project {
    id: string;
    name: string;
    description?: string;
    status: string;
    owner_user_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface ProjectMember {
    id: string;
    project_id: string;
    user_id: string;
    role: string;
    created_at: string;
    /** Populated when ?hydrate=true */
    full_name?: string;
    /** Populated when ?hydrate=true */
    email?: string;
    /** Populated when ?hydrate=true */
    avatar_url?: string;
}
interface Task {
    id: string;
    project_id: string;
    title: string;
    description?: string;
    status: string;
    priority?: string;
    due_date?: string;
    sort_order?: number;
    assigned_agent_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
    pipeline_id?: string;
    pipeline_version?: number;
    current_phase?: string;
    phase_entered_at?: string;
}
interface ClaimResult {
    task_id: string;
    agent_id: string;
    attempt_number: number;
    lease_expires_at: string;
}
interface SubmitResult {
    task_id: string;
    idempotent?: boolean;
}
interface TaskTransition {
    id: string;
    task_id: string;
    from_state?: string;
    to_state: string;
    actor_id?: string;
    actor_type: string;
    reason?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}
interface TaskAttempt {
    id: string;
    task_id: string;
    attempt_number: number;
    agent_id?: string;
    status: string;
    lease_expires_at?: string;
    started_at: string;
    ended_at?: string;
    input_tokens: number;
    output_tokens: number;
    cost_usd: number;
    error_message?: string;
    metadata?: Record<string, unknown>;
}
interface ProjectDocument {
    id: string;
    project_id: string;
    title: string;
    content?: string;
    created_at: string;
}
interface Pipeline {
    id: string;
    project_id: string;
    name: string;
    status: string;
    created_at: string;
}
interface PipelineVersion {
    id: string;
    pipeline_id: string;
    version_number: number;
    config: Record<string, unknown>;
    created_at: string;
}
interface ProjectGrant {
    id: string;
    project_id: string;
    role: string;
    user_email: string;
    status: 'pending' | 'redeemed' | 'revoked' | 'expired';
    created_by: string;
    created_at: string;
    expires_at: string;
    redeemed_at?: string;
    email_sent?: boolean;
    container_invitation_id?: string;
    /** @deprecated Use container_invitation_id */
    team_invitation_id?: string;
}
interface GrantInfo {
    id: string;
    project_name: string;
    role: string;
    email_hint: string;
    status: string;
    expires_at: string;
}
interface RedeemResult {
    project_id: string;
    role: string;
    already_member: boolean;
}
declare class AgentProjectsService extends ServiceModule {
    protected basePath: string;
    private withAppId;
    createProject(data: {
        name: string;
        description?: string;
        metadata?: Record<string, unknown>;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Project>>;
    listProjects(params?: PaginationParams & {
        application_id?: string;
        team_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Project>>;
    getProject(id: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Project>>;
    updateProject(id: string, data: Partial<{
        name: string;
        description: string;
        status: string;
        metadata: Record<string, unknown>;
    }>, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Project>>;
    addMember(projectId: string, data: {
        user_id: string;
        role: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<ProjectMember>>;
    listMembers(projectId: string, params?: {
        application_id?: string;
        hydrate?: boolean;
    }, options?: RequestOptions): Promise<ApiResponse<ProjectMember[]>>;
    updateMember(projectId: string, userId: string, data: {
        role: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<ProjectMember>>;
    removeMember(projectId: string, userId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    createTask(projectId: string, data: {
        title: string;
        description?: string;
        priority?: string;
        due_date?: string;
        metadata?: Record<string, unknown>;
        pipeline_id?: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Task>>;
    listTasks(projectId: string, params?: PaginationParams & {
        application_id?: string;
        status?: string;
        priority?: string;
        agent_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Task>>;
    getTask(id: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Task>>;
    updateTask(id: string, data: Partial<{
        title: string;
        description: string;
        status: string;
        priority: string;
        due_date: string;
        actual_hours: number;
        metadata: Record<string, unknown>;
    }>, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Task>>;
    reorderTasks(projectId: string, taskIds: string[], applicationId?: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    claimNext(agentId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<ClaimResult | null>>;
    claim(taskId: string, agentId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<ClaimResult>>;
    heartbeat(taskId: string, agentId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<{
        lease_expires_at: string;
    }>>;
    startTask(taskId: string, agentId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<{
        task_id: string;
        status: string;
    }>>;
    submit(taskId: string, data: {
        agent_id: string;
        idempotency_key: string;
        output?: Record<string, unknown>;
        input_tokens?: number;
        output_tokens?: number;
        cost_usd?: number;
        notes?: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<SubmitResult>>;
    block(taskId: string, data: {
        agent_id: string;
        reason: string;
        question?: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Task>>;
    assignAgent(taskId: string, data: {
        agent_id: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<{
        task_id: string;
        agent_id: string;
    }>>;
    unassignAgent(taskId: string, agentId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    listAttempts(taskId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<TaskAttempt[]>>;
    listTransitions(taskId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<TaskTransition[]>>;
    createDocument(projectId: string, data: {
        title: string;
        content?: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<ProjectDocument>>;
    listDocuments(projectId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<ProjectDocument[]>>;
    deleteDocument(documentId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    createPipeline(projectId: string, data: {
        name: string;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Pipeline>>;
    listPipelines(projectId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<Pipeline[]>>;
    createPipelineVersion(pipelineId: string, data: {
        config: Record<string, unknown>;
    }, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<PipelineVersion>>;
    listPipelineVersions(pipelineId: string, applicationId?: string, options?: RequestOptions): Promise<ApiResponse<PipelineVersion[]>>;
    createGrant(data: {
        project_id: string;
        role: string;
        user_email: string;
        expires_at: string;
        invite_url?: string;
        container_invitation_id?: string;
        container_id?: string;
        /** @deprecated Use container_invitation_id */
        team_invitation_id?: string;
        /** @deprecated Use container_id */
        team_id?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ProjectGrant>>;
    listGrants(projectId: string, options?: RequestOptions): Promise<ApiResponse<ProjectGrant[]>>;
    getGrant(id: string, options?: RequestOptions): Promise<ApiResponse<ProjectGrant>>;
    /** Public endpoint — no auth required. Returns masked email + project name. */
    getGrantInfo(id: string, options?: RequestOptions): Promise<ApiResponse<GrantInfo>>;
    revokeGrant(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    resendGrantInvitation(id: string, data: {
        invite_url: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        email_sent: boolean;
    }>>;
    redeemGrant(id: string, options?: RequestOptions): Promise<ApiResponse<RedeemResult>>;
}

interface Tool {
    id: string;
    name: string;
    description?: string;
    tool_type: string;
    status: string;
    config?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface ToolCapability {
    id: string;
    tool_id: string;
    name: string;
    description?: string;
    created_at: string;
}
interface ToolIntegration {
    id: string;
    name: string;
    tool_id: string;
    status: string;
    config?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface Credential {
    id: string;
    name: string;
    credential_type: string;
    status: string;
    created_at: string;
    updated_at: string;
}
interface CredentialScope {
    id: string;
    credential_id: string;
    scope: string;
    created_at: string;
}
interface AgentToolEntitlement {
    id: string;
    agent_id: string;
    tool_id: string;
    status: string;
    created_at: string;
}
interface DataSource {
    id: string;
    name: string;
    source_type: string;
    status: string;
    config?: Record<string, unknown>;
    created_at: string;
}
interface DataAccessPolicy {
    id: string;
    data_source_id: string;
    agent_id?: string;
    policy_type: string;
    created_at: string;
}
declare class AgentToolsService extends ServiceModule {
    protected basePath: string;
    createTool(data: {
        name: string;
        description?: string;
        tool_type: string;
        config?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Tool>>;
    listTools(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Tool>>;
    getTool(id: string, options?: RequestOptions): Promise<ApiResponse<Tool>>;
    createCapability(toolId: string, data: {
        name: string;
        description?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ToolCapability>>;
    listCapabilities(toolId: string, options?: RequestOptions): Promise<ApiResponse<ToolCapability[]>>;
    createIntegration(data: {
        name: string;
        tool_id: string;
        config?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<ToolIntegration>>;
    listIntegrations(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<ToolIntegration>>;
    updateIntegration(id: string, data: Partial<{
        name: string;
        status: string;
        config: Record<string, unknown>;
    }>, options?: RequestOptions): Promise<ApiResponse<ToolIntegration>>;
    createCredential(data: {
        name: string;
        credential_type: string;
        secret: string;
    }, options?: RequestOptions): Promise<ApiResponse<Credential>>;
    listCredentials(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Credential>>;
    updateCredential(id: string, data: Partial<{
        name: string;
        status: string;
    }>, options?: RequestOptions): Promise<ApiResponse<Credential>>;
    createScope(credentialId: string, data: {
        scope: string;
    }, options?: RequestOptions): Promise<ApiResponse<CredentialScope>>;
    listScopes(credentialId: string, options?: RequestOptions): Promise<ApiResponse<CredentialScope[]>>;
    grantEntitlement(data: {
        agent_id: string;
        tool_id: string;
    }, options?: RequestOptions): Promise<ApiResponse<AgentToolEntitlement>>;
    listEntitlements(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<AgentToolEntitlement>>;
    revokeEntitlement(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    authorizeAction(data: {
        agent_id: string;
        tool_id: string;
        action: string;
    }, options?: RequestOptions): Promise<ApiResponse<{
        authorized: boolean;
    }>>;
    createDataSource(data: {
        name: string;
        source_type: string;
        config?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<DataSource>>;
    listDataSources(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<DataSource>>;
    createDataAccessPolicy(data: {
        data_source_id: string;
        agent_id?: string;
        policy_type: string;
    }, options?: RequestOptions): Promise<ApiResponse<DataAccessPolicy>>;
    listDataAccessPolicies(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<DataAccessPolicy>>;
}

interface ModelProvider {
    id: string;
    name: string;
    description?: string;
    status: string;
    created_at: string;
}
interface Model {
    id: string;
    provider_id: string;
    name: string;
    description?: string;
    model_type: string;
    status: string;
    capabilities?: Record<string, unknown>;
    created_at: string;
    updated_at: string;
}
interface ModelPricing {
    id: string;
    model_id: string;
    pricing_type: string;
    input_cost_per_token?: number;
    output_cost_per_token?: number;
    effective_from: string;
    effective_to?: string;
    created_at: string;
}
interface ModelEntitlement {
    id: string;
    agent_id?: string;
    model_id: string;
    status: string;
    created_at: string;
}
interface UsageRecord {
    id: string;
    model_id: string;
    agent_id?: string;
    input_tokens: number;
    output_tokens: number;
    cost_usd: number;
    created_at: string;
}
interface UsageSummary {
    model_id: string;
    total_input_tokens: number;
    total_output_tokens: number;
    total_cost_usd: number;
    request_count: number;
}
interface CostReportDay {
    date: string;
    model_id: string;
    total_cost_usd: number;
    request_count: number;
}
declare class AgentModelsService extends ServiceModule {
    protected basePath: string;
    createProvider(data: {
        name: string;
        description?: string;
    }, options?: RequestOptions): Promise<ApiResponse<ModelProvider>>;
    listProviders(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<ModelProvider>>;
    createModel(data: {
        provider_id: string;
        name: string;
        description?: string;
        model_type: string;
        capabilities?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<Model>>;
    listModels(params?: PaginationParams & {
        application_id?: string;
        provider_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Model>>;
    getModel(id: string, options?: RequestOptions): Promise<ApiResponse<Model>>;
    createPricing(modelId: string, data: {
        pricing_type: string;
        input_cost_per_token?: number;
        output_cost_per_token?: number;
    }, options?: RequestOptions): Promise<ApiResponse<ModelPricing>>;
    listPricing(modelId: string, options?: RequestOptions): Promise<ApiResponse<ModelPricing[]>>;
    createEntitlement(data: {
        agent_id?: string;
        model_id: string;
    }, options?: RequestOptions): Promise<ApiResponse<ModelEntitlement>>;
    listEntitlements(params?: PaginationParams & {
        application_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<ModelEntitlement>>;
    deleteEntitlement(id: string, options?: RequestOptions): Promise<ApiResponse<void>>;
    recordUsage(data: {
        model_id: string;
        agent_id?: string;
        input_tokens: number;
        output_tokens: number;
        cost_usd?: number;
    }, options?: RequestOptions): Promise<ApiResponse<UsageRecord>>;
    listUsage(params?: PaginationParams & {
        application_id?: string;
        model_id?: string;
        agent_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<UsageRecord>>;
    getUsageSummary(params?: {
        application_id?: string;
    }, options?: RequestOptions): Promise<ApiResponse<UsageSummary[]>>;
    getCostReport(params?: {
        application_id?: string;
        days?: number;
    }, options?: RequestOptions): Promise<ApiResponse<CostReportDay[]>>;
}

interface Session {
    id: string;
    agent_id: string;
    workspace_id: string;
    project_id?: string;
    task_id?: string;
    status: string;
    runtime_kind: string;
    metadata?: Record<string, unknown>;
    started_at?: string;
    ended_at?: string;
    exit_code?: number;
    error_message?: string;
    created_at: string;
    updated_at: string;
}
interface CreateSessionResponse {
    session: Session;
    session_token: string;
}
interface SessionLog {
    id: string;
    session_id: string;
    sequence_num: number;
    log_level: string;
    chunk_path: string;
    byte_size: number;
    line_count: number;
    created_at: string;
}
interface SessionArtifact {
    id: string;
    session_id: string;
    artifact_type: string;
    name: string;
    storage_path: string;
    content_type?: string;
    size_bytes?: number;
    metadata?: Record<string, unknown>;
    created_at: string;
}
declare class AgentSessionsService extends ServiceModule {
    protected basePath: string;
    createSession(data: {
        agent_id: string;
        workspace_id: string;
        runtime_kind: string;
        project_id?: string;
        task_id?: string;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<CreateSessionResponse>>;
    listSessions(params?: PaginationParams & {
        application_id?: string;
        agent_id?: string;
        status?: string;
        project_id?: string;
    }, options?: RequestOptions): Promise<PaginatedResponse<Session>>;
    getSession(id: string, options?: RequestOptions): Promise<ApiResponse<Session>>;
    startSession(id: string, options?: RequestOptions): Promise<ApiResponse<Session>>;
    endSession(id: string, data: {
        status: 'ended' | 'failed';
        exit_code?: number;
        error_message?: string;
    }, options?: RequestOptions): Promise<ApiResponse<Session>>;
    appendLog(sessionId: string, data: {
        log_level: string;
        chunk_path: string;
        byte_size: number;
        line_count: number;
    }, options?: RequestOptions): Promise<ApiResponse<SessionLog>>;
    listLogs(sessionId: string, options?: RequestOptions): Promise<ApiResponse<SessionLog[]>>;
    addArtifact(sessionId: string, data: {
        artifact_type: string;
        name: string;
        storage_path: string;
        content_type?: string;
        size_bytes?: number;
        metadata?: Record<string, unknown>;
    }, options?: RequestOptions): Promise<ApiResponse<SessionArtifact>>;
    listArtifacts(sessionId: string, options?: RequestOptions): Promise<ApiResponse<SessionArtifact[]>>;
}

/** Browser capture shared by applications. Capture starts only on a user gesture. */
declare function prepareCommunityMapAttachment(file: File): Promise<File>;
interface MediaCaptureSession {
    stream: MediaStream;
    result: Promise<File | null>;
    stop(): void;
    cancel(): void;
}
/** CoralMeet capture limits: 15s video / 60s voice, bounded bytes, tracks always released. */
declare function startMediaCapture(kind: 'video' | 'audio', signal?: AbortSignal): Promise<MediaCaptureSession>;

/**
 * Main entry point for the ScaleMule SDK.
 *
 * @example
 * ```typescript
 * import { ScaleMule } from '@scalemule/sdk'
 *
 * const sm = new ScaleMule({ apiKey: 'pk_live_...' })
 * await sm.initialize()
 *
 * // Auth
 * const { data, error } = await sm.auth.signInWithOtp({ email: 'user@example.com' })
 *
 * // Data
 * const { data: doc } = await sm.data.create('todos', { title: 'Ship SDK', done: false })
 * const { data: todos } = await sm.data.query('todos', {
 *   filters: [{ operator: 'eq', field: 'done', value: false }],
 * })
 *
 * // Storage
 * const { data: file } = await sm.storage.upload(blob, { onProgress: (p) => {} })
 * const { data: url } = await sm.storage.getViewUrl(file.id)
 *
 * // Realtime
 * const unsub = sm.realtime.subscribe('chat:room-1', (msg) => console.log(msg))
 *
 * // All methods return { data, error } — never throws
 * if (error) console.error(error.code, error.message)
 * ```
 */
declare class ScaleMule {
    readonly health: {
        veterinary: PrivateRecordsService;
    };
    readonly insurance: {
        policies: PrivateRecordsService;
        claims: PrivateRecordsService;
    };
    private readonly _client;
    readonly auth: AuthService;
    readonly storage: StorageService;
    readonly realtime: RealtimeService;
    readonly video: VideoService;
    readonly data: DataService;
    readonly alerts: AlertsService;
    readonly chat: ChatService;
    readonly conference: ConferenceService;
    readonly social: SocialService;
    readonly socialPolicy: SocialPolicyService;
    readonly referrals: ReferralsService;
    readonly billing: BillingService;
    readonly leads: LeadsService;
    readonly analytics: AnalyticsService;
    readonly flags: FlagsService;
    readonly communication: CommunicationService;
    readonly notifications: NotificationsService;
    readonly scheduler: SchedulerService;
    readonly decisions: DecisionsService;
    readonly providerDirectory: ProviderDirectoryService;
    readonly bookings: BookingsService;
    readonly permissions: PermissionsService;
    readonly workspaces: WorkspacesService;
    /** @deprecated Use `workspaces` instead */
    get teams(): WorkspacesService;
    readonly accounts: AccountsService;
    readonly identity: IdentityService;
    readonly catalog: CatalogService;
    readonly cache: CacheService;
    readonly queue: QueueService;
    readonly search: SearchService;
    readonly logger: LoggerService;
    readonly webhooks: WebhooksService;
    readonly newsletters: NewslettersService;
    readonly leaderboard: LeaderboardService;
    readonly listings: ListingsService;
    readonly communityMaps: CommunityMapsService;
    readonly localIntelligence: LocalIntelligenceService;
    /** Stamps, the weekly streak, weekly picks, quizzes and the saved collection. */
    readonly ads: AdsService;
    readonly engagement: EngagementService;
    readonly polls: PollsService;
    readonly events: EventsService;
    readonly graph: GraphService;
    readonly functions: FunctionsService;
    readonly media: MediaService;
    readonly photo: PhotoService;
    readonly audio: AudioService;
    readonly tts: TtsService;
    readonly flagContent: FlagContentService;
    readonly creatorMaker: CreatorMakerService;
    readonly compliance: ComplianceService;
    readonly orchestrator: OrchestratorService;
    readonly agentAuth: AgentAuthService;
    readonly agents: AgentsService;
    readonly agentProjects: AgentProjectsService;
    readonly agentTools: AgentToolsService;
    readonly agentModels: AgentModelsService;
    readonly agentSessions: AgentSessionsService;
    readonly ai: AiService;
    constructor(config: ScaleMuleConfig);
    /**
     * Initialize the client — loads persisted session from storage.
     * Call this once after construction, before making authenticated requests.
     */
    initialize(): Promise<void>;
    /**
     * Set authentication session (token + userId).
     * Persisted to storage for cross-session continuity.
     */
    setSession(token: string, userId: string): Promise<void>;
    /** Clear the current session and remove from storage. */
    clearSession(): Promise<void>;
    /** Set access token (in-memory only, not persisted). */
    setAccessToken(token: string): void;
    /** Clear access token. */
    clearAccessToken(): void;
    /** Current session token, or null. */
    getSessionToken(): string | null;
    /** Current user ID, or null. */
    getUserId(): string | null;
    /** Whether a session token is set. */
    isAuthenticated(): boolean;
    /** The anonymous visitor ID used for identity linking. */
    getAnonymousId(): string | null;
    /** Get all accounts in the session pool (requires enableMultiSession) */
    getSessionPool(): SessionPoolEntry[];
    /** Get the active account, or null */
    getActiveAccount(): SessionPoolEntry | null;
    /** Switch to a different account in the pool. Returns false if not found. */
    switchAccount(userId: string): Promise<boolean>;
    /** Remove a specific account from the pool */
    removeAccount(userId: string): Promise<void>;
    /** Clear all accounts from the pool */
    clearAllAccounts(): Promise<void>;
    /** Whether the account switcher is enabled */
    isAccountSwitcherEnabled(): boolean;
    /** The configured privacy level for the account switcher */
    getAccountSwitcherPrivacy(): AccountSwitcherPrivacy;
    /**
     * Get all accounts that have previously logged in on this device.
     * Returns privacy-transformed display data — no raw PII in masked/minimal modes.
     * Requires `enableAccountSwitcher: true` in config.
     */
    getKnownAccounts(): KnownAccountDisplay[];
    /**
     * Forget a specific account — removes it from the known accounts list.
     * Does NOT affect any active session.
     */
    removeKnownAccount(userId: string): Promise<void>;
    /** Forget all known accounts on this device. */
    clearKnownAccounts(): Promise<void>;
    /** The base URL being used for API requests. */
    getBaseUrl(): string;
    /** The application ID, or null if not configured. */
    getApplicationId(): string | null;
    /** Set the active workspace context. All subsequent requests include this as x-sm-workspace-id. */
    setWorkspaceContext(id: string | null): void;
    /** Get the current workspace ID, or null. */
    getWorkspaceId(): string | null;
    /** Access the underlying ScaleMuleClient for advanced usage. */
    getClient(): ScaleMuleClient;
}

export { type AcceptQuoteInput, type AccountBalance, type AccountSwitcherPrivacy, AccountsService, type ActiveUsers, type ActivityItem, AdsService, AgentAuthService, AgentModelsService, type AgentProfile, AgentProjectsService, type AgentResponse, type AgentSecurityPolicy, AgentSessionsService, type AgentSigningKey, type AgentToken, type AgentToolEntitlement, AgentToolsService, type Workspace as AgentWorkspace, AgentsService, type AggregateOptions, type AggregateResult, AiService, type AiServiceOptions, type AlertObservation, type AlertReceipt, AlertsService, type AnalyticsEvent, AnalyticsService, type ApiError, type ApiKey, type ApiResponse, type Appeal, type Application, type AppointmentChange, type AppointmentDepositValue, type Attachment, type Attendee, type AudioRegisterResult, AudioService, type AudioUploadViaStorageResult, type AuditLog, type AuthRegisterAgentRequest, type AuthRegisterAgentResponse, AuthService, type AuthSession, type AuthUser, type BackupCodes, BillingService, type BookingCompletionResult, BookingsService, type CacheEntry, CacheService, type CalendarEvent, type CallParticipant, type CallSession, type CareCalendar, type CareChannel, type CareCommand, type CareDetails, type CareOffer, CarePayoutService, type CarePayoutStatus, type CareProfile, type CareRate, type CareReport, type CareService, type CareSlot, type CareThread, type CatalogEntry, CatalogService, type ChatMessage, type ChatReaction, ChatService, type ClaimResult, type Client, type ClientContext, type Collection, type CommandResult, type Comment, CommunicationService, type CommunityMapArea, type CommunityMapCanonicalArea, type CommunityMapCollection, type CommunityMapCollectionConfig, type CommunityMapComment, type CommunityMapCommentInput, type CommunityMapCommentPage, type CommunityMapConsent, type CommunityMapDevicePosition, type CommunityMapDevicePositionMethod, type CommunityMapEditorialCollection, type CommunityMapEditorialComment, type CommunityMapEditorialFeature, type CommunityMapEditorialMedia, type CommunityMapFeature, type CommunityMapFeatureDraft, type CommunityMapFeatureQuery, type CommunityMapFeatureStatus, type CommunityMapGeometry, type CommunityMapMedia, type CommunityMapMediaReceipt, type CommunityMapOwnSubmission, type CommunityMapOwnSubmissionPage, type CommunityMapPage, type CommunityMapPhotoCapture, type CommunityMapPosition, type CommunityMapPrecision, type CommunityMapPrivateReport, type CommunityMapPrivateSubmission, type CommunityMapProposal, type CommunityMapPublicContent, type CommunityMapQueueQuery, type CommunityMapReactionDefinition, type CommunityMapReceipt, type CommunityMapReportInput, type CommunityMapReportReason, type CommunityMapRevision, type CommunityMapSource, type CommunityMapSubmissionInput, type CommunityMapSubmissionPolicy, type CommunityMapSubmissionStatus, type CommunityMapSubmissionUpdate, type CommunityMapView, type CommunityMapVote, CommunityMapsEditorialService, CommunityMapsGeographyService, CommunityMapsService, type CommunityValueOutcome, type CompletedPart, ComplianceService, type CompressionConfig, ConferenceService, type ConferenceSettings, type ConnectedAccount, type ConnectedAccountSubscription, type ConnectedSetupIntentResponse, type ConnectedSubscriptionListParams, type ConnectionStatus, type ContentFlag, type ContentPolicy, type Conversation, type CostReportDay, type CreateProjectInput as CreateCreatorProjectInput, type CreateFlagRequest, type CreateLeadInput, type CreateLeaderboardInput, type CreatePollInput, type CreateQuoteInput, type CreateRuleRequest, type CreateSegmentRequest, type CreateSessionResponse, type CreateVariantRequest, type GenerationJob as CreatorJob, CreatorMakerService, type GenerationOutput as CreatorOutput, type CreatorProject, type CreatorUsage, type Credential, type CredentialScope, type Customer, type CustomerStats, DailyAppPick, type DataAccessPolicy, type DataExport, DataService, type DataSource, type DeadLetterJob, type DecisionBatchItem, type DecisionBatchResult, type DecisionEvaluateOptions, type DecisionOutcome, type DecisionProposedAction, type DecisionReceipt, type DecisionResult, type DecisionTraceLevel, type DecisionVersions, DecisionsService, type DeviceInfo, type DirectoryPolicy, type DirectoryUser, type DirectoryUserDetail, type DirectoryUsersListResponse, type Document, ENGAGEMENT_MAX_ENTITIES, ENGAGEMENT_MAX_SEEN, type EngagementAnswer, type EngagementCollection, type EngagementFailure, type EngagementPick, type EngagementPicks, type EngagementQuestion, type EngagementQuiz, type EngagementSaveResult, type EngagementSavedItem, EngagementService, type EngagementStamp, type EngagementStep, type EngagementStreak, type EngagementSummary, type EngagementSwitches, type EngagementWeekState, type EntryVersion, type ErrorCode, ErrorCodes, type EventAggregation, EventsService, ExperimentAssignment, type FileInfo, type FileStatus, type FlagAuditEntry, type FlagCheck, type FlagCondition, FlagContentService, type FlagDefinition, type FlagDetail, type FlagEnvironment, type FlagEvaluation, type FlagSegment, type FlagVariant, FlagsService, type FollowStatus, type FunctionExecution, type FunctionMetrics, FunctionsService, type Funnel, type FunnelConversion, type GdprRequest, type GenerateInput, type GrantInfo, type GraphEdge, type GraphNode, GraphService, type HouseDelivery, type HousePlacement, type HousePlan, type HouseReadiness, IdentityService, type IdentityType, type IncomingRequestLike, type IntegrationMessage, type IntelligenceAction, type IntelligenceCache, type IntelligenceChangePage, type IntelligenceClaim, type IntelligenceEvent, type IntelligenceKind, type IntelligenceRecordPage, type IntelligenceRelease, type IntelligenceReleaseReceipt, type IntelligenceSection, type IntelligenceSource, type IntelligenceStatus, type IntelligenceVerification, type InventoryReport, type InventoryReview, type Invoice, type JobExecution, type JobStats, type JoinCallResponse, type KnownAccount, type KnownAccountDisplay, LEADERBOARD_DISPLAY_NAME_LENGTH, LEADERBOARD_NOT_SIGNED_IN, LEADERBOARD_TEAM_CHANGE_TOO_SOON, LEADERBOARD_TEAM_LENGTH, LEGACY_ANONYMOUS_ID_KEYS, type Lead, type Leaderboard, type LeaderboardEntry, type LeaderboardFailure, type LeaderboardKeepRule, type LeaderboardPeriodKind, type LeaderboardPlayer, type LeaderboardRankings, type LeaderboardScoreResult, type LeaderboardScoreType, LeaderboardService, type LeaderboardStanding, type LeaderboardTeamEntry, type LeaderboardTeamStandings, LeadsService, type Like, type ListNotificationsParams, type Listing, ListingsService, type LocalBriefing, type LocalIntelligencePreferences, type LocalIntelligenceRecord, LocalIntelligenceService, type LogEntry, type LogInput, type LogQueryParams, type LogQueryResponse, type LogRecord, LoggerService, type LoginActivitySummary, type LoginDeviceInfo, type LoginHistoryEntry, type LoginRiskInfo, MEDIA_PRESETS, type MediaAsset, type MediaCaptureSession, type MediaKind, type MediaManifest, type MediaManifestOptions, type MediaPolicy, type MediaPreset, type MediaPresetSpec, MediaService, type MediaUploadEvent, type MediaUploadOptions, type MediaUploadPhase, type MediaUploadResult, type MediationReport, type MediationScenario, type MediationSource, type MessageCallback, type MessagePin, type MessageStatus, type MetricDataPoint, type MfaStatus, type Model, type ModelEntitlement, type ModelPricing, type ModelProvider, type UsageSummary as ModelUsageSummary, type MultipartCompleteResponse, type MultipartConfig, type MultipartPartUrl, type MultipartPartUrlsResponse, type MultipartStartResponse, type NetworkClass, type NewsletterCadence, type NewsletterConfirmResult, type NewsletterList, type NewsletterPreferenceChange, type NewsletterSubscribeInput, type NewsletterSubscribeResult, type NewsletterSubscription, NewslettersService, type Notification, type NotificationListResponse, NotificationsService, type OAuthProvider, type OAuthUrl, type OfferCapabilities, type OfferChange, type OfferDiagnostic, type OfferEvent, type OfferGoal, type OfferListing, type OfferProposal, type OfferProposalPage, type OfferQuery, type OfferRevision, type OfferScenario, type OfferScreening, type OfferScreeningReport, type OfferTerms, OrchestratorService, PHOTO_BREAKPOINTS, type PageVersion, type PaginatedResponse, type PaginationMetadata, type PaginationParams, type PartResult, type PartUrl, type Participant, type Payment, type PaymentListParams, type PaymentMethod, type PaymentStatusResponse, type Payout, type PayoutSchedule, type PermissionCheck, type PermissionMatrix, PermissionsService, type PhotoInfo, PhotoService, type PinnedMessagesResponse, type Pipeline, type PipelineVersion, type Policy, type Poll, type PollBallot, type PollChoice, type PollChoiceInput, type PollListOptions, type PollMedia, type PollMediaKind, type PollStatus, PollsService, type PresenceCallback, type PresenceEvent, type PresignedUploadResponse, type Price, type PrivateDomain, type PrivateEntry, PrivateRecordsService, type Product, type Project, type ProjectDocument, type ProjectGrant, type ProjectMember, type ProviderAction, type ProviderCard, type ProviderDirectory, ProviderDirectoryService, type ProviderDraft, type ProviderFilters, type ProviderReview, type PushApiFetcher, type PushPreferences, type PushSettings, type PushSubscriptionInfo, type PushToken, type PushTokenAssociationResult, type PushTopic, type QueryFilter, type QueryOptions, type QuerySort, type QueueJob, QueueService, type Quote, type QuoteDeposit, type QuoteState, type ReadStatus, RealtimeService, type ReceiptVerification, type RecordCapabilities, type RecordPage, type RecordScope, type RedeemResult, type ReferralAnalytics, type ReferralCampaign, type ReferralProfile, type ReferralStats, ReferralsService, type Refund, type RegisterAgentRequest, type RegisterAgentResponse, type RegisterPushTokenData, type RequestOptions, type ResolvedReferral, type ResumeSession, type Role, type RuntimeTemplate, type RuntimeTemplateVersion, type S3MultipartOptions, type S3MultipartResult, type S3SingleUploadOptions, type S3SingleUploadResult, type S3UploadProgress, STORAGE_KEYS, ScaleMule, ScaleMuleClient, type ScaleMuleConfig, ScaleMulePathError, type SchedulerJob, SchedulerService, type SearchResult, SearchService, type SearchUsersParams, type SecurityLayers, type ServerlessFunction, type ServiceHealth, ServiceModule, type Session, type SessionArtifact, type SessionInfo, type SessionLog, type SessionPoolEntry, type Severity, type ShareLink, type ShortestPathResult, type SignedUrlResponse, type SocialContentProjection, type SocialContentProjectionInput, type SocialDiscoveryCreatorInput, type SocialPolicyAction, type SocialPolicyBatchDecisionItem, type SocialPolicyBatchDecisionRequest, type SocialPolicyBatchDecisionResponse, type SocialPolicyBatchDecisionTarget, type SocialPolicyBlockRequest, type SocialPolicyContactRequest, type SocialPolicyContactRequestListItem, type SocialPolicyContactRequestQuery, type SocialPolicyContactRequestRequest, type SocialPolicyContext, type SocialPolicyDecision, type SocialPolicyDecisionLimits, type SocialPolicyDecisionRequest, type SocialPolicyDecisionResponse, type SocialPolicyIdentity, type SocialPolicyIdentityType, type SocialPolicyMuteRequest, type SocialPolicyPolicyPack, type SocialPolicyRelationship, type SocialPolicyRelationshipQuery, type SocialPolicyRelationshipRequest, type SocialPolicyReportRequest, SocialPolicyService, type SocialPolicySettings, type SocialPolicyUnblockRequest, type SocialPolicyUpdateSettingsRequest, type SocialPost, SocialService, type SocialUser, type SsoConfig, type StatusCallback, type StorageAdapter, StorageService, type StorageSettings, type StrategyResult, type StylePreset, type SubmitResult, type Subscription, type SupplierSnapshot, type TargetingRule, type Task, type TaskAttempt, type TaskTransition, type Team, type TeamInvitation, type TeamMember, TeamsService, type TelemetryPayload, type Tool, type ToolCapability, type ToolIntegration, type TopEvent, type TotpSetup, type Transaction, type TransactionListParams, type TransactionSummary, type TransactionSummaryParams, type Transfer, type TransformOptions, type TransformResult, type TraversalResult, type TtsAccessMode, type TtsAudioInfo, type TtsJobStatus, type TtsListVoicesParams, TtsService, type TtsSpeechMetadata, type TtsSpeechProfile, type TtsSynthesizeParams, type TtsSynthesizeQueuedResult, type TtsSynthesizeReadyResult, type TtsSynthesizeResult, type TtsVoice, type TtsVoicesResponse, type UnreadCountResponse, type UpdateFlagRequest, type UpdateLeaderboardInput, type UpdatePollInput, type UpdateRuleRequest, type UpdateSegmentRequest, type UpdateVariantRequest, type UploadCompleteResponse, type UploadEngineConfig, type UploadFailureReport, type UploadFailureReportResponse, type UploadOptions, type UploadPlan, UploadResumeStore, type UploadStrategy, UploadTelemetry, type UploadTelemetryConfig, type UploadTelemetryEvent, type UpsertEnvironmentRequest, type UsageRecord, type UsageSummary$1 as UsageSummary, type UserRank, type VideoInfo, VideoService, type VideoUploadOptions, type VoteState, WEB_PUSH_SERVICE_WORKER, WebPushManager, type WebPushManagerOptions, type WebPushSubscriptionData, type Webhook, WebhooksService, type WebrtcStats, type Workflow, type WorkflowExecution, type Workspace$1 as Workspace, type WorkspaceInvitation, type WorkspaceMember, WorkspacesService, applyIntelligenceChanges, buildClientContextHeaders, calculateTotalParts, canPerform, createUploadPlan, ScaleMule as default, detectNetworkClass, devicePositionPayload, engagementFailure, ensureAnonymousId, extractClientContext, findUnsafePathReason, generateAnonymousId, generateUploadSessionId, getMeasuredBandwidthMbps, getPartRange, hasMinRoleLevel, isEngagementReference, leaderboardFailure, leaderboardPeriodKey, localHouseRequest, pathSegment, pollSharePercent, pollVoterKey, prepareCommunityMapAttachment, privateCommandId, readAnonymousId, resolveStrategy, startMediaCapture, uploadMultipartToS3, uploadSingleToS3, validateIP };
