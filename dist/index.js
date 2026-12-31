"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/services/upload-resume.ts
var upload_resume_exports = {};
__export(upload_resume_exports, {
  UploadResumeStore: () => UploadResumeStore
});
var DB_NAME, STORE_NAME, DB_VERSION, MAX_AGE_MS, UploadResumeStore;
var init_upload_resume = __esm({
  "src/services/upload-resume.ts"() {
    "use strict";
    DB_NAME = "sm_upload_sessions_v1";
    STORE_NAME = "sessions";
    DB_VERSION = 1;
    MAX_AGE_MS = 24 * 60 * 60 * 1e3;
    UploadResumeStore = class {
      constructor() {
        this.db = null;
      }
      /** Generate a deterministic resume key from upload identity */
      static async generateResumeKey(appId, userId, filename, size, lastModified) {
        const raw = `${appId}:${userId}:${filename}:${size}:${lastModified ?? 0}`;
        if (typeof crypto !== "undefined" && crypto.subtle) {
          const buffer = new TextEncoder().encode(raw);
          const hash2 = await crypto.subtle.digest("SHA-256", buffer);
          return Array.from(new Uint8Array(hash2)).map((b) => b.toString(16).padStart(2, "0")).join("");
        }
        let hash = 0;
        for (let i = 0; i < raw.length; i++) {
          const chr = raw.charCodeAt(i);
          hash = (hash << 5) - hash + chr;
          hash |= 0;
        }
        return `fallback_${Math.abs(hash).toString(36)}`;
      }
      /** Open the IndexedDB store. No-ops if IndexedDB is unavailable. */
      async open() {
        if (typeof indexedDB === "undefined") return;
        return new Promise((resolve, reject) => {
          const request = indexedDB.open(DB_NAME, DB_VERSION);
          request.onupgradeneeded = () => {
            const db = request.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
              const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
              store.createIndex("updated_at", "updated_at");
            }
          };
          request.onsuccess = () => {
            this.db = request.result;
            resolve();
          };
          request.onerror = () => {
            reject(request.error);
          };
        });
      }
      /** Get a resume session by key. Returns null if not found or stale. */
      async get(key) {
        if (!this.db) return null;
        return new Promise((resolve) => {
          const tx = this.db.transaction(STORE_NAME, "readonly");
          const store = tx.objectStore(STORE_NAME);
          const request = store.get(key);
          request.onsuccess = () => {
            const entry = request.result;
            if (!entry) {
              resolve(null);
              return;
            }
            if (Date.now() - entry.updated_at > MAX_AGE_MS) {
              this.remove(key).catch(() => {
              });
              resolve(null);
              return;
            }
            resolve(entry.session);
          };
          request.onerror = () => resolve(null);
        });
      }
      /** Save a new resume session. */
      async save(key, session) {
        if (!this.db) return;
        return new Promise((resolve, reject) => {
          const tx = this.db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const entry = {
            key,
            session: { ...session, created_at: Date.now() },
            updated_at: Date.now()
          };
          const request = store.put(entry);
          request.onsuccess = () => resolve();
          request.onerror = () => reject(request.error);
        });
      }
      /** Update a single completed part in an existing session. */
      async updatePart(key, partNumber, etag) {
        if (!this.db) return;
        return new Promise((resolve) => {
          const tx = this.db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const getRequest = store.get(key);
          getRequest.onsuccess = () => {
            const entry = getRequest.result;
            if (!entry) {
              resolve();
              return;
            }
            const existing = entry.session.completed_parts.find((p) => p.part_number === partNumber);
            if (!existing) {
              entry.session.completed_parts.push({ part_number: partNumber, etag });
            }
            entry.updated_at = Date.now();
            const putRequest = store.put(entry);
            putRequest.onsuccess = () => resolve();
            putRequest.onerror = () => resolve();
          };
          getRequest.onerror = () => resolve();
        });
      }
      /** Remove a resume session (e.g., after successful completion). */
      async remove(key) {
        if (!this.db) return;
        return new Promise((resolve) => {
          const tx = this.db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const request = store.delete(key);
          request.onsuccess = () => resolve();
          request.onerror = () => resolve();
        });
      }
      /** Purge all stale entries (older than MAX_AGE_MS). */
      async purgeStale() {
        if (!this.db) return 0;
        return new Promise((resolve) => {
          const cutoff = Date.now() - MAX_AGE_MS;
          const tx = this.db.transaction(STORE_NAME, "readwrite");
          const store = tx.objectStore(STORE_NAME);
          const index = store.index("updated_at");
          const range = IDBKeyRange.upperBound(cutoff);
          const request = index.openCursor(range);
          let count = 0;
          request.onsuccess = () => {
            const cursor = request.result;
            if (cursor) {
              cursor.delete();
              count++;
              cursor.continue();
            } else {
              resolve(count);
            }
          };
          request.onerror = () => resolve(0);
        });
      }
      /** Close the database connection. */
      close() {
        if (this.db) {
          this.db.close();
          this.db = null;
        }
      }
    };
  }
});

// src/services/upload-compression.ts
var upload_compression_exports = {};
__export(upload_compression_exports, {
  maybeCompressImage: () => maybeCompressImage
});
async function maybeCompressImage(file, userConfig, sessionId, telemetry) {
  const type = file.type?.toLowerCase() || "";
  if (!type.startsWith("image/")) return null;
  if (SKIP_TYPES.has(type)) {
    telemetry?.emit(sessionId, "upload.compression.skipped", { reason: "format", type });
    return null;
  }
  if (!COMPRESSIBLE_TYPES.has(type)) {
    telemetry?.emit(sessionId, "upload.compression.skipped", { reason: "unsupported_type", type });
    return null;
  }
  if (file.size < MIN_COMPRESS_SIZE) {
    telemetry?.emit(sessionId, "upload.compression.skipped", { reason: "too_small", size: file.size });
    return null;
  }
  const networkType = getNetworkEffectiveType();
  const defaultProfile = { maxWidth: 3840, maxHeight: 3840, quality: 0.85, maxSizeMB: 5 };
  const networkProfile = NETWORK_PROFILES[networkType] ?? defaultProfile;
  const config = {
    maxWidth: userConfig?.maxWidth ?? networkProfile.maxWidth,
    maxHeight: userConfig?.maxHeight ?? networkProfile.maxHeight,
    quality: userConfig?.quality ?? networkProfile.quality,
    maxSizeMB: userConfig?.maxSizeMB ?? networkProfile.maxSizeMB
  };
  telemetry?.emit(sessionId, "upload.compression.started", {
    original_size: file.size,
    network: networkType,
    target_quality: config.quality
  });
  try {
    const imageCompression = await loadImageCompression();
    if (!imageCompression) {
      telemetry?.emit(sessionId, "upload.compression.skipped", { reason: "library_unavailable" });
      return null;
    }
    const compressed = await imageCompression(file, {
      maxSizeMB: config.maxSizeMB,
      maxWidthOrHeight: Math.max(config.maxWidth, config.maxHeight),
      initialQuality: config.quality,
      useWebWorker: true,
      preserveExif: true,
      fileType: type === "image/png" ? "image/webp" : void 0
    });
    if (compressed.size >= file.size * 0.95) {
      telemetry?.emit(sessionId, "upload.compression.skipped", {
        reason: "no_size_reduction",
        original_size: file.size,
        compressed_size: compressed.size
      });
      return null;
    }
    telemetry?.emit(sessionId, "upload.compression.completed", {
      original_size: file.size,
      compressed_size: compressed.size,
      ratio: (compressed.size / file.size).toFixed(2)
    });
    return compressed;
  } catch (err) {
    telemetry?.emit(sessionId, "upload.compression.skipped", {
      reason: "error",
      error: err instanceof Error ? err.message : "Unknown compression error"
    });
    return null;
  }
}
async function loadImageCompression() {
  if (cachedImport === false) return null;
  if (cachedImport) return cachedImport;
  try {
    const mod = await import("browser-image-compression");
    cachedImport = mod.default || mod;
    return cachedImport;
  } catch {
    cachedImport = false;
    return null;
  }
}
function getNetworkEffectiveType() {
  if (typeof navigator !== "undefined" && "connection" in navigator) {
    const conn = navigator.connection;
    return conn?.effectiveType || "4g";
  }
  return "4g";
}
var MIN_COMPRESS_SIZE, COMPRESSIBLE_TYPES, SKIP_TYPES, NETWORK_PROFILES, cachedImport;
var init_upload_compression = __esm({
  "src/services/upload-compression.ts"() {
    "use strict";
    MIN_COMPRESS_SIZE = 100 * 1024;
    COMPRESSIBLE_TYPES = /* @__PURE__ */ new Set(["image/jpeg", "image/jpg", "image/png", "image/bmp", "image/tiff"]);
    SKIP_TYPES = /* @__PURE__ */ new Set(["image/gif", "image/svg+xml", "image/webp", "image/avif"]);
    NETWORK_PROFILES = {
      "slow-2g": { maxWidth: 1280, maxHeight: 1280, quality: 0.6, maxSizeMB: 0.5 },
      "2g": { maxWidth: 1600, maxHeight: 1600, quality: 0.65, maxSizeMB: 1 },
      "3g": { maxWidth: 2048, maxHeight: 2048, quality: 0.75, maxSizeMB: 2 },
      "4g": { maxWidth: 3840, maxHeight: 3840, quality: 0.85, maxSizeMB: 5 }
    };
    cachedImport = null;
  }
});

// src/index.ts
var index_exports = {};
__export(index_exports, {
  AccountsService: () => AccountsService,
  AdsService: () => AdsService,
  AgentAuthService: () => AgentAuthService,
  AgentModelsService: () => AgentModelsService,
  AgentProjectsService: () => AgentProjectsService,
  AgentSessionsService: () => AgentSessionsService,
  AgentToolsService: () => AgentToolsService,
  AgentsService: () => AgentsService,
  AiService: () => AiService,
  AlertsService: () => AlertsService,
  AnalyticsService: () => AnalyticsService,
  AudioService: () => AudioService,
  AuthService: () => AuthService,
  BillingService: () => BillingService,
  BookingsService: () => BookingsService,
  CacheService: () => CacheService,
  CarePayoutService: () => CarePayoutService,
  CatalogService: () => CatalogService,
  ChatService: () => ChatService,
  CommunicationService: () => CommunicationService,
  CommunityMapsEditorialService: () => CommunityMapsEditorialService,
  CommunityMapsGeographyService: () => CommunityMapsGeographyService,
  CommunityMapsService: () => CommunityMapsService,
  ComplianceService: () => ComplianceService,
  ConferenceService: () => ConferenceService,
  CreatorMakerService: () => CreatorMakerService,
  DataService: () => DataService,
  DecisionsService: () => DecisionsService,
  ENGAGEMENT_MAX_ENTITIES: () => ENGAGEMENT_MAX_ENTITIES,
  ENGAGEMENT_MAX_SEEN: () => ENGAGEMENT_MAX_SEEN,
  EXPERIMENTS_PROPERTY: () => EXPERIMENTS_PROPERTY,
  EXPERIMENT_EXPOSED_EVENT: () => EXPERIMENT_EXPOSED_EVENT,
  EngagementService: () => EngagementService,
  ErrorCodes: () => ErrorCodes,
  EventsService: () => EventsService,
  FlagContentService: () => FlagContentService,
  FlagsService: () => FlagsService,
  FunctionsService: () => FunctionsService,
  GraphService: () => GraphService,
  IdentityService: () => IdentityService,
  LEADERBOARD_DISPLAY_NAME_LENGTH: () => LEADERBOARD_DISPLAY_NAME_LENGTH,
  LEADERBOARD_NOT_SIGNED_IN: () => LEADERBOARD_NOT_SIGNED_IN,
  LEADERBOARD_TEAM_CHANGE_TOO_SOON: () => LEADERBOARD_TEAM_CHANGE_TOO_SOON,
  LEADERBOARD_TEAM_LENGTH: () => LEADERBOARD_TEAM_LENGTH,
  LEGACY_ANONYMOUS_ID_KEYS: () => LEGACY_ANONYMOUS_ID_KEYS,
  LeaderboardService: () => LeaderboardService,
  LeadsService: () => LeadsService,
  ListingsService: () => ListingsService,
  LocalIntelligenceService: () => LocalIntelligenceService,
  LoggerService: () => LoggerService,
  MAX_EXPERIMENTS_PER_EVENT: () => MAX_EXPERIMENTS_PER_EVENT,
  MEDIA_PRESETS: () => MEDIA_PRESETS,
  MediaService: () => MediaService,
  NewslettersService: () => NewslettersService,
  NotificationsService: () => NotificationsService,
  OrchestratorService: () => OrchestratorService,
  PHONE_COUNTRIES: () => PHONE_COUNTRIES,
  PHOTO_BREAKPOINTS: () => PHOTO_BREAKPOINTS,
  PermissionsService: () => PermissionsService,
  PhotoService: () => PhotoService,
  PollsService: () => PollsService,
  PrivateRecordsService: () => PrivateRecordsService,
  ProviderDirectoryService: () => ProviderDirectoryService,
  QueueService: () => QueueService,
  RealtimeService: () => RealtimeService,
  ReferralsService: () => ReferralsService,
  STORAGE_KEYS: () => STORAGE_KEYS,
  ScaleMule: () => ScaleMule,
  ScaleMuleClient: () => ScaleMuleClient,
  ScaleMulePathError: () => ScaleMulePathError,
  SchedulerService: () => SchedulerService,
  SearchService: () => SearchService,
  ServiceModule: () => ServiceModule,
  SocialPolicyService: () => SocialPolicyService,
  SocialService: () => SocialService,
  StorageService: () => StorageService,
  TeamsService: () => TeamsService,
  TtsService: () => TtsService,
  UploadResumeStore: () => UploadResumeStore,
  UploadTelemetry: () => UploadTelemetry,
  VideoService: () => VideoService,
  WEB_PUSH_SERVICE_WORKER: () => WEB_PUSH_SERVICE_WORKER,
  WebPushManager: () => WebPushManager,
  WebhooksService: () => WebhooksService,
  WorkspacesService: () => WorkspacesService,
  applyIntelligenceChanges: () => applyIntelligenceChanges,
  buildClientContextHeaders: () => buildClientContextHeaders,
  calculateTotalParts: () => calculateTotalParts,
  canPerform: () => canPerform,
  composePhoneNumber: () => composePhoneNumber,
  countryFlag: () => countryFlag,
  createUploadPlan: () => createUploadPlan,
  default: () => index_default,
  detectCountryFromE164: () => detectCountryFromE164,
  detectNetworkClass: () => detectNetworkClass,
  devicePositionPayload: () => devicePositionPayload,
  engagementFailure: () => engagementFailure,
  ensureAnonymousId: () => ensureAnonymousId,
  experimentVariant: () => experimentVariant,
  exposureEvent: () => exposureEvent,
  exposureStorageKey: () => exposureStorageKey,
  extractClientContext: () => extractClientContext,
  findPhoneCountryByCode: () => findPhoneCountryByCode,
  findPhoneCountryByDialCode: () => findPhoneCountryByDialCode,
  findUnsafePathReason: () => findUnsafePathReason,
  generateAnonymousId: () => generateAnonymousId,
  generateUploadSessionId: () => generateUploadSessionId,
  getMeasuredBandwidthMbps: () => getMeasuredBandwidthMbps,
  getPartRange: () => getPartRange,
  hasMinRoleLevel: () => hasMinRoleLevel,
  isEngagementReference: () => isEngagementReference,
  isExperimentKey: () => isExperimentKey,
  isValidE164Phone: () => isValidE164Phone,
  isVariantKey: () => isVariantKey,
  leaderboardFailure: () => leaderboardFailure,
  leaderboardPeriodKey: () => leaderboardPeriodKey,
  localHouseRequest: () => localHouseRequest,
  normalizeAndValidatePhone: () => normalizeAndValidatePhone,
  normalizeExperiments: () => normalizeExperiments,
  normalizePhoneNumber: () => normalizePhoneNumber,
  pathSegment: () => pathSegment,
  pollSharePercent: () => pollSharePercent,
  pollVoterKey: () => pollVoterKey,
  prepareCommunityMapAttachment: () => prepareCommunityMapAttachment,
  privateCommandId: () => privateCommandId,
  readAnonymousId: () => readAnonymousId,
  resolveStrategy: () => resolveStrategy,
  startMediaCapture: () => startMediaCapture,
  uploadMultipartToS3: () => uploadMultipartToS3,
  uploadSingleToS3: () => uploadSingleToS3,
  validateIP: () => validateIP,
  withExperiments: () => withExperiments
});
module.exports = __toCommonJS(index_exports);

// src/services/private-records.ts
function id(value) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error("Expected a UUIDv7");
  }
  return value;
}
function privateCommandId() {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  let time = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = time % 256;
    time = Math.floor(time / 256);
  }
  bytes[6] = (bytes[6] ?? 0) & 15 | 112;
  bytes[8] = (bytes[8] ?? 0) & 63 | 128;
  return Array.from(bytes, (b, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + b.toString(16).padStart(2, "0")).join("");
}
var PrivateRecordsService = class {
  constructor(client, domain) {
    this.client = client;
    if (!["health/veterinary", "insurance/policies", "insurance/claims"].includes(domain))
      throw new Error("Invalid domain");
    this.root = "/v1/" + domain;
    this.base = this.root + (domain === "health/veterinary" ? "/passports" : "/wallets");
  }
  capabilities() {
    return this.client.request(this.root + "/capabilities");
  }
  find(subject) {
    return this.client.request(this.base + "/find", {
      method: "POST",
      body: { subject: id(subject) }
    });
  }
  lookup(operation) {
    return this.client.request(this.root + "/operations/lookup", {
      method: "POST",
      body: { operation_id: id(operation) }
    });
  }
  mutate(path, method, key, body, version) {
    const headers = { "X-Idempotency-Key": id(key) };
    if (version !== void 0) {
      if (!Number.isSafeInteger(version) || version < 1) throw new Error("Invalid revision");
      headers["If-Match"] = '"' + version + '"';
    }
    return this.client.request(path, { method, headers, body });
  }
  veterinary() {
    if (this.root !== "/v1/health/veterinary") throw new Error("Requires Veterinary Health");
    return this.root;
  }
  receivingCode() {
    return this.client.request(
      this.veterinary() + "/releases/recipient-code",
      { method: "POST" }
    );
  }
  inbox() {
    return this.client.request(this.veterinary() + "/releases/inbox");
  }
  openSummary(release) {
    return this.client.request(
      this.veterinary() + "/releases/open",
      { method: "POST", body: { id: id(release) }, skipRetry: true }
    );
  }
  shareVaccine(scope, record, recipient, minutes, key) {
    return this.mutate(this.veterinary() + "/passports/" + id(scope) + "/releases", "POST", key, {
      entry: id(record.id),
      revision: record.revision,
      recipient_code: recipient,
      minutes
    });
  }
  activeShares(scope) {
    return this.client.request(this.veterinary() + "/passports/" + id(scope) + "/releases");
  }
  revokeVaccine(scope, release, key) {
    return this.mutate(
      this.veterinary() + "/passports/" + id(scope) + "/releases/" + id(release),
      "DELETE",
      key,
      void 0,
      1
    );
  }
  create(subject, key) {
    return this.mutate(this.base, "POST", key, { subject: id(subject) });
  }
  page(scope, after) {
    return this.client.request(this.base + "/" + id(scope.id) + "/entries/query", {
      method: "POST",
      body: { after: after && id(after), revision: scope.revision }
    });
  }
  history(scope, record) {
    return this.client.request(this.base + "/" + id(scope) + "/entries/" + id(record) + "/revisions");
  }
  save(scope, record, entry, key, revision) {
    const path = this.base + "/" + id(scope) + "/entries";
    return revision === void 0 ? this.mutate(path, "POST", key, { id: id(record), entry }) : this.mutate(path + "/" + id(record), "PATCH", key, entry, revision);
  }
  remove(scope, record, revision, key) {
    return this.mutate(this.base + "/" + id(scope) + "/entries/" + id(record), "DELETE", key, void 0, revision);
  }
  erase(scope, revision, key) {
    return this.mutate(this.base + "/" + id(scope), "DELETE", key, void 0, revision);
  }
};

// src/types.ts
var ErrorCodes = {
  // Auth & access
  UNAUTHORIZED: "unauthorized",
  FORBIDDEN: "forbidden",
  // Resources
  NOT_FOUND: "not_found",
  CONFLICT: "conflict",
  // Input
  VALIDATION_ERROR: "validation_error",
  // Rate limiting & quotas
  RATE_LIMITED: "rate_limited",
  QUOTA_EXCEEDED: "quota_exceeded",
  // Server
  INTERNAL_ERROR: "internal_error",
  // Network (SDK-generated, not from server)
  NETWORK_ERROR: "network_error",
  TIMEOUT: "timeout",
  ABORTED: "aborted",
  // Storage-specific
  FILE_SCANNING: "file_scanning",
  FILE_THREAT: "file_threat",
  FILE_QUARANTINED: "file_quarantined",
  // Upload
  UPLOAD_ERROR: "upload_error"
};

// src/context.ts
function isIPv4(value) {
  const octets = value.split(".");
  return octets.length === 4 && octets.every((part) => /^(?:0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255);
}
function validateIP(ip) {
  const value = ip?.trim();
  if (!value || value.length > 45) return void 0;
  if (!value.includes(":")) return isIPv4(value) ? value : void 0;
  const halves = value.split("::");
  if (halves.length > 2) return void 0;
  const words = halves.flatMap((half) => half ? half.split(":") : []);
  let count = words.length;
  const tail = words[words.length - 1];
  if (tail?.includes(".")) {
    if (!value.endsWith(tail) || !isIPv4(tail)) return void 0;
    words.pop();
    count += 1;
  }
  if (halves.length === 2 ? count >= 8 : count !== 8) return void 0;
  return words.every((word) => /^[0-9a-fA-F]{1,4}$/.test(word)) ? value : void 0;
}
function extractClientContext(request) {
  const h = request.headers;
  const getHeader = (name) => {
    const v = h[name] ?? h[name.toLowerCase()];
    return Array.isArray(v) ? v[0] : v;
  };
  let ip;
  const cfIp = getHeader("cf-connecting-ip");
  if (cfIp) ip = validateIP(cfIp);
  if (!ip) {
    const doIp = getHeader("do-connecting-ip");
    if (doIp) ip = validateIP(doIp);
  }
  if (!ip) {
    const realIp = getHeader("x-real-ip");
    if (realIp) ip = validateIP(realIp);
  }
  if (!ip) {
    const xff = getHeader("x-forwarded-for");
    if (xff) ip = validateIP(xff.split(",")[0]?.trim());
  }
  if (!ip) {
    const vercel = getHeader("x-vercel-forwarded-for");
    if (vercel) ip = validateIP(vercel.split(",")[0]?.trim());
  }
  if (!ip) {
    const akamai = getHeader("true-client-ip");
    if (akamai) ip = validateIP(akamai);
  }
  if (!ip && request.socket?.remoteAddress) {
    ip = validateIP(request.socket.remoteAddress);
  }
  return {
    ip,
    userAgent: getHeader("user-agent") || void 0,
    deviceFingerprint: getHeader("x-device-fingerprint") || void 0,
    referrer: getHeader("referer") || void 0,
    anonymousId: getHeader("x-anonymous-id") || void 0
  };
}
function buildClientContextHeaders(context) {
  if (!context) return {};
  const headers = {};
  if (context.ip) {
    headers["x-sm-forwarded-client-ip"] = context.ip;
    headers["X-Client-IP"] = context.ip;
  }
  if (context.userAgent) headers["X-Client-User-Agent"] = context.userAgent;
  if (context.deviceFingerprint) headers["X-Client-Device-Fingerprint"] = context.deviceFingerprint;
  if (context.referrer) headers["X-Client-Referrer"] = context.referrer;
  if (context.anonymousId) headers["x-anonymous-id"] = context.anonymousId;
  return headers;
}

// src/anonymous-id.ts
var STORAGE_KEYS = {
  SESSION: "scalemule_session",
  USER_ID: "scalemule_user_id",
  WORKSPACE_ID: "scalemule_workspace_id",
  ANONYMOUS_ID: "scalemule_anonymous_id",
  SESSION_POOL: "scalemule_session_pool",
  ACTIVE_ACCOUNT: "scalemule_active_account",
  KNOWN_ACCOUNTS: "scalemule_known_accounts",
  OFFLINE_QUEUE: "scalemule_offline_queue"
};
var LEGACY_ANONYMOUS_ID_KEYS = ["sm_anonymous_id"];
function generateAnonymousId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === "x" ? r : r & 3 | 8;
    return v.toString(16);
  });
}
async function readAnonymousId(storage) {
  const canonical = await storage.getItem(STORAGE_KEYS.ANONYMOUS_ID);
  if (canonical) return canonical;
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    const legacy = await storage.getItem(legacyKey);
    if (legacy) return legacy;
  }
  return null;
}
var inFlight = /* @__PURE__ */ new WeakMap();
function isThenable(value) {
  return !!value && typeof value.then === "function";
}
function ignore(value) {
  if (isThenable(value)) {
    Promise.resolve(value).catch(() => {
    });
  }
}
function write(storage, key, value) {
  try {
    const result = storage.setItem(key, value);
    if (isThenable(result)) {
      return Promise.resolve(result).then(
        () => void 0,
        () => void 0
      );
    }
  } catch {
  }
  return void 0;
}
var SETTLE_TURNS = 10;
async function settleTurns() {
  for (let turn = 0; turn < SETTLE_TURNS; turn += 1) {
    await Promise.resolve();
  }
}
var SETTLING_KEY = /* @__PURE__ */ Symbol.for("@scalemule/sdk:anonymous-id-settling");
function isSettling() {
  try {
    const count = globalThis[SETTLING_KEY];
    return typeof count === "number" && count > 0;
  } catch {
    return false;
  }
}
function beginSettling() {
  try {
    const host = globalThis;
    const before = host[SETTLING_KEY];
    host[SETTLING_KEY] = (typeof before === "number" && before > 0 ? before : 0) + 1;
    return () => {
      try {
        const now = host[SETTLING_KEY];
        if (typeof now === "number" && now > 1) host[SETTLING_KEY] = now - 1;
        else delete host[SETTLING_KEY];
      } catch {
      }
    };
  } catch {
    return () => void 0;
  }
}
function resolveSynchronously(storage) {
  let canonical;
  try {
    canonical = storage.getItem(STORAGE_KEYS.ANONYMOUS_ID);
  } catch {
    return { canonical: void 0 };
  }
  if (isThenable(canonical)) return { canonical };
  const legacyValues = [];
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    let legacy;
    try {
      legacy = storage.getItem(legacyKey);
    } catch {
      return { canonical: void 0 };
    }
    if (isThenable(legacy)) {
      ignore(legacy);
      return { canonical: void 0 };
    }
    legacyValues.push(legacy);
  }
  const writes = [];
  const put = (key, value) => {
    const pending = write(storage, key, value);
    if (pending) writes.push(pending);
  };
  if (canonical) {
    LEGACY_ANONYMOUS_ID_KEYS.forEach((legacyKey, at) => {
      if (legacyValues[at] !== canonical) put(legacyKey, canonical);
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
async function readBack(storage, held) {
  try {
    return await storage.getItem(STORAGE_KEYS.ANONYMOUS_ID) || held;
  } catch {
    return held;
  }
}
function ensureAnonymousId(storage) {
  const existing = inFlight.get(storage);
  if (existing) return existing;
  const sync = resolveSynchronously(storage);
  if ("id" in sync && !sync.minted && sync.writes.length === 0 && !isSettling()) {
    return Promise.resolve(sync.id);
  }
  const promise = resolveSlowly(storage, sync).finally(() => {
    inFlight.delete(storage);
  });
  inFlight.set(storage, promise);
  return promise;
}
async function resolveSlowly(storage, sync) {
  if (!("id" in sync)) return resolveAnonymousId(storage, sync.canonical);
  const mustReadBack = sync.minted || isSettling();
  const endSettling = sync.minted ? beginSettling() : void 0;
  try {
    if (sync.writes.length > 0) await Promise.all(sync.writes);
    if (!mustReadBack && !isSettling()) return sync.id;
    await settleTurns();
    return await readBack(storage, sync.id);
  } finally {
    endSettling?.();
  }
}
async function resolveAnonymousId(storage, firstRead) {
  const canonical = await (firstRead ?? storage.getItem(STORAGE_KEYS.ANONYMOUS_ID));
  if (canonical) {
    for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
      const legacy = await storage.getItem(legacyKey);
      if (legacy !== canonical) {
        try {
          await storage.setItem(legacyKey, canonical);
        } catch {
        }
      }
    }
    return canonical;
  }
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    const legacy = await storage.getItem(legacyKey);
    if (legacy) {
      try {
        await storage.setItem(STORAGE_KEYS.ANONYMOUS_ID, legacy);
      } catch {
      }
      return legacy;
    }
  }
  const fresh = generateAnonymousId();
  try {
    await storage.setItem(STORAGE_KEYS.ANONYMOUS_ID, fresh);
  } catch {
  }
  for (const legacyKey of LEGACY_ANONYMOUS_ID_KEYS) {
    try {
      await storage.setItem(legacyKey, fresh);
    } catch {
    }
  }
  return readBack(storage, fresh);
}

// src/utils/path.ts
var INVALID_PATH_SEGMENT = "invalid_path_segment";
var INVALID_PATH = "invalid_path";
var ScaleMulePathError = class extends Error {
  constructor(message) {
    super(message);
    this.code = INVALID_PATH_SEGMENT;
    this.status = 400;
    this.name = "ScaleMulePathError";
  }
};
var CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
function pathSegment(value, name = "id") {
  let text;
  if (typeof value === "string") {
    text = value;
  } else if (typeof value === "number" && Number.isFinite(value)) {
    text = String(value);
  } else {
    throw new ScaleMulePathError(`${name} must be a string`);
  }
  if (text.length === 0) throw new ScaleMulePathError(`${name} must not be empty`);
  if (text === "." || text === "..") throw new ScaleMulePathError(`${name} must not be "." or ".."`);
  if (/[/\\%?#]/.test(text) || CONTROL_CHARS.test(text)) {
    throw new ScaleMulePathError(`${name} contains a character that is not allowed in a path segment`);
  }
  return encodeURIComponent(text);
}
function findUnsafePathReason(path) {
  if (typeof path !== "string") return "path must be a string";
  const end = path.search(/[?#]/);
  const pathPart = end === -1 ? path : path.slice(0, end);
  if (CONTROL_CHARS.test(pathPart)) return "path contains a control character";
  if (pathPart.includes("\\")) return "path contains a backslash";
  if (/%(25)*(2e|2f|5c)/i.test(pathPart)) return "path contains an encoded dot, slash or backslash";
  for (const segment2 of pathPart.split("/")) {
    if (segment2 === "." || segment2 === "..") return 'path contains a "." or ".." segment';
  }
  return null;
}

// src/client.ts
var SDK_VERSION = "0.0.1";
var DEFAULT_TIMEOUT = 3e4;
var DEFAULT_MAX_RETRIES = 2;
var DEFAULT_BACKOFF_MS = 300;
var MAX_BACKOFF_MS = 3e4;
var SESSION_STORAGE_KEY = STORAGE_KEYS.SESSION;
var USER_ID_STORAGE_KEY = STORAGE_KEYS.USER_ID;
var OFFLINE_QUEUE_KEY = STORAGE_KEYS.OFFLINE_QUEUE;
var WORKSPACE_STORAGE_KEY = STORAGE_KEYS.WORKSPACE_ID;
var SESSION_POOL_KEY = STORAGE_KEYS.SESSION_POOL;
var ACTIVE_ACCOUNT_KEY = STORAGE_KEYS.ACTIVE_ACCOUNT;
var KNOWN_ACCOUNTS_KEY = STORAGE_KEYS.KNOWN_ACCOUNTS;
var GATEWAY_URLS = {
  dev: "https://api-dev.scalemule.com",
  prod: "https://api.scalemule.com"
};
var RETRYABLE_STATUS_CODES = /* @__PURE__ */ new Set([408, 429, 500, 502, 503, 504]);
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function getBackoffDelay(attempt, baseDelay) {
  const exponential = baseDelay * Math.pow(2, attempt);
  const jitter = Math.random() * 0.3 * exponential;
  return Math.min(exponential + jitter, MAX_BACKOFF_MS);
}
function generateIdempotencyKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
function sanitizeFilename(filename) {
  let sanitized = filename.replace(/[\x00-\x1f\x7f]/g, "");
  sanitized = sanitized.replace(/["\\/\n\r]/g, "_").normalize("NFC").replace(/[\u200b-\u200f\ufeff\u2028\u2029]/g, "");
  if (!sanitized || sanitized.trim() === "") {
    sanitized = "unnamed";
  }
  if (sanitized.length > 200) {
    const ext = sanitized.split(".").pop();
    const base = sanitized.substring(0, 190);
    sanitized = ext ? `${base}.${ext}` : base;
  }
  return sanitized.trim();
}
function statusToErrorCode(status) {
  switch (status) {
    case 400:
      return "validation_error";
    case 401:
      return "unauthorized";
    case 403:
      return "forbidden";
    case 404:
      return "not_found";
    case 409:
      return "conflict";
    case 422:
      return "validation_error";
    case 429:
      return "rate_limited";
    default:
      return status >= 500 ? "internal_error" : `http_${status}`;
  }
}
var MAX_KNOWN_ACCOUNTS = 10;
function maskEmail(email) {
  const parts = email.split("@");
  const local = parts[0] ?? "";
  const domain = parts[1];
  if (!domain) return "***@***.***";
  const tldDot = domain.lastIndexOf(".");
  const tld = tldDot > 0 ? domain.slice(tldDot) : "";
  const domainBase = tldDot > 0 ? domain.slice(0, tldDot) : domain;
  return `${local[0] || "*"}***@${domainBase[0] || "*"}***${tld}`;
}
function stableColorIndex(userId) {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash << 5) - hash + userId.charCodeAt(i) | 0;
  }
  return Math.abs(hash) % 8;
}
function applyPrivacy(account, privacy) {
  switch (privacy) {
    case "full":
      return {
        userId: account.userId,
        email: account.email,
        fullName: account.fullName,
        avatarUrl: account.avatarUrl,
        provider: account.provider,
        lastActiveAt: account.lastActiveAt
      };
    case "masked":
      return {
        userId: account.userId,
        email: account.email ? maskEmail(account.email) : void 0,
        fullName: account.fullName && account.fullName.length > 0 ? `${account.fullName[0].toUpperCase()}.` : void 0,
        provider: account.provider,
        lastActiveAt: account.lastActiveAt,
        colorIndex: stableColorIndex(account.userId)
      };
    case "minimal":
      return {
        userId: account.userId,
        provider: account.provider,
        lastActiveAt: account.lastActiveAt,
        displayLabel: "Account",
        colorIndex: stableColorIndex(account.userId)
      };
  }
}
function createDefaultStorage() {
  if (typeof window !== "undefined" && window.localStorage) {
    return {
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
      removeItem: (key) => window.localStorage.removeItem(key)
    };
  }
  const memory = /* @__PURE__ */ new Map();
  return {
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => {
      memory.set(key, value);
    },
    removeItem: (key) => {
      memory.delete(key);
    }
  };
}
var RateLimitQueue = class {
  constructor() {
    this.queue = [];
    this.processing = false;
    this.rateLimitedUntil = 0;
  }
  enqueue(execute, priority = 0) {
    return new Promise((resolve, reject) => {
      this.queue.push({
        execute,
        resolve,
        reject,
        priority
      });
      this.queue.sort((a, b) => b.priority - a.priority);
      this.processQueue();
    });
  }
  async processQueue() {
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
        if (result.error?.code === "rate_limited") {
          this.queue.unshift(request);
          const retryAfter = result.error.details?.retryAfter || 60;
          this.rateLimitedUntil = Date.now() + retryAfter * 1e3;
        } else {
          request.resolve(result);
        }
      } catch (error) {
        request.reject(error);
      }
    }
    this.processing = false;
  }
  updateFromHeaders(headers) {
    const retryAfter = headers.get("Retry-After");
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      if (!isNaN(seconds)) {
        this.rateLimitedUntil = Date.now() + seconds * 1e3;
      }
    }
  }
  get length() {
    return this.queue.length;
  }
  get isRateLimited() {
    return Date.now() < this.rateLimitedUntil;
  }
};
var OfflineQueue = class {
  constructor(storage) {
    this.queue = [];
    this.onOnlineCallback = null;
    this.storage = storage;
    this.loadFromStorage();
    this.setupListeners();
  }
  setupListeners() {
    if (typeof window === "undefined") return;
    window.addEventListener("online", () => {
      if (this.onOnlineCallback) this.onOnlineCallback();
    });
  }
  async loadFromStorage() {
    try {
      const data = await this.storage.getItem(OFFLINE_QUEUE_KEY);
      if (data) this.queue = JSON.parse(data);
    } catch {
    }
  }
  async save() {
    try {
      await this.storage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(this.queue));
    } catch {
    }
  }
  async add(method, path, body) {
    this.queue.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      method,
      path,
      body: body ? JSON.stringify(body) : void 0,
      timestamp: Date.now()
    });
    await this.save();
  }
  getAll() {
    return [...this.queue];
  }
  async remove(id2) {
    this.queue = this.queue.filter((item) => item.id !== id2);
    await this.save();
  }
  async clear() {
    this.queue = [];
    await this.save();
  }
  setOnlineCallback(cb) {
    this.onOnlineCallback = cb;
  }
  get length() {
    return this.queue.length;
  }
  get online() {
    return typeof navigator === "undefined" || navigator.onLine;
  }
};
var ScaleMuleClient = class {
  constructor(config) {
    this.applicationId = null;
    this.sessionToken = null;
    this.userId = null;
    this.rateLimitQueue = null;
    this.offlineQueue = null;
    this.workspaceId = null;
    this.anonymousId = null;
    // Per-client single-flight for the lazy mint. The shared helper has its
    // own WeakMap-keyed guard against concurrent callers; this field caches
    // the resolved value at the instance level so subsequent calls (including
    // those during request bursts) don't even await the helper.
    this.anonymousIdPromise = null;
    this.sessionPool = /* @__PURE__ */ new Map();
    this.knownAccounts = /* @__PURE__ */ new Map();
    this.refreshPromise = null;
    this.apiKey = config.apiKey;
    this.autoAnonymousId = config.autoAnonymousId !== false;
    this.applicationId = config.applicationId || null;
    this.baseUrl = config.baseUrl || GATEWAY_URLS[config.environment || "prod"];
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
    this.accountSwitcherPrivacy = config.accountSwitcherPrivacy || "full";
    this.onRefreshStart = config.onRefreshStart;
    this.onRefreshEnd = config.onRefreshEnd;
    this.onAutoRefreshFailed = config.onAutoRefreshFailed;
  }
  // --------------------------------------------------------------------------
  // Session Management
  // --------------------------------------------------------------------------
  async initialize() {
    const token = await this.storage.getItem(SESSION_STORAGE_KEY);
    const userId = await this.storage.getItem(USER_ID_STORAGE_KEY);
    if (token) this.sessionToken = token;
    if (userId) this.userId = userId;
    const wsId = await this.storage.getItem(WORKSPACE_STORAGE_KEY);
    if (wsId) this.workspaceId = wsId;
    if (this.autoAnonymousId) await this.ensureAnonymousId();
    if (this.multiSessionEnabled) {
      const poolJson = await this.storage.getItem(SESSION_POOL_KEY);
      if (poolJson) {
        try {
          const entries = JSON.parse(poolJson);
          this.sessionPool = new Map(Object.entries(entries));
        } catch {
        }
      }
      if (token && userId && !this.sessionPool.has(userId)) {
        this.sessionPool.set(userId, {
          token,
          userId,
          email: "",
          addedAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        await this.persistSessionPool();
      }
      const activeId = await this.storage.getItem(ACTIVE_ACCOUNT_KEY);
      if (activeId && this.sessionPool.has(activeId)) {
        const entry = this.sessionPool.get(activeId);
        this.sessionToken = entry.token;
        this.userId = activeId;
      }
    }
    if (this.accountSwitcherEnabled) {
      const knownJson = await this.storage.getItem(KNOWN_ACCOUNTS_KEY);
      if (knownJson) {
        try {
          const entries = JSON.parse(knownJson);
          this.knownAccounts = new Map(Object.entries(entries));
          let changed = false;
          for (const [userId2, entry] of this.knownAccounts) {
            const normalized = applyPrivacy(entry, this.accountSwitcherPrivacy);
            if (JSON.stringify(normalized) !== JSON.stringify(entry)) {
              this.knownAccounts.set(userId2, normalized);
              changed = true;
            }
          }
          if (changed) {
            await this.persistKnownAccounts();
          }
        } catch {
        }
      }
    }
    if (this.debug)
      console.log(
        "[ScaleMule] Initialized, session:",
        !!this.sessionToken,
        "anonymousId:",
        this.anonymousId,
        "poolSize:",
        this.sessionPool.size,
        "knownAccounts:",
        this.knownAccounts.size
      );
  }
  async setSession(token, userId) {
    this.sessionToken = token;
    this.userId = userId;
    await this.storage.setItem(SESSION_STORAGE_KEY, token);
    await this.storage.setItem(USER_ID_STORAGE_KEY, userId);
  }
  async clearSession() {
    if (this.multiSessionEnabled && this.userId) {
      this.sessionPool.delete(this.userId);
      await this.persistSessionPool();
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
  setAccessToken(token) {
    this.sessionToken = token;
  }
  clearAccessToken() {
    this.sessionToken = null;
  }
  getSessionToken() {
    return this.sessionToken;
  }
  getApplicationId() {
    return this.applicationId;
  }
  getUserId() {
    return this.userId;
  }
  isAuthenticated() {
    return this.sessionToken !== null;
  }
  /**
   * Sync accessor for the cached anonymous ID. Returns `null` until either
   * `initialize()` has run or `ensureAnonymousId()` has been awaited at
   * least once. Use `ensureAnonymousId()` if you need a guaranteed value.
   */
  getAnonymousId() {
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
  async ensureAnonymousId() {
    if (this.anonymousId) return this.anonymousId;
    if (!this.anonymousIdPromise) {
      this.anonymousIdPromise = ensureAnonymousId(this.storage).then((id2) => {
        this.anonymousId = id2;
        return id2;
      }).finally(() => {
        this.anonymousIdPromise = null;
      });
    }
    return this.anonymousIdPromise;
  }
  isMultiSessionEnabled() {
    return this.multiSessionEnabled;
  }
  // --------------------------------------------------------------------------
  // Multi-Account Session Pool (Phase 2)
  // --------------------------------------------------------------------------
  /** Get all accounts in the session pool */
  getSessionPool() {
    return Array.from(this.sessionPool.values());
  }
  /** Get the active account entry, or null */
  getActiveAccount() {
    if (!this.userId) return null;
    return this.sessionPool.get(this.userId) || null;
  }
  /** Add an account to the session pool and set it as active */
  async addAccount(entry) {
    this.sessionPool.set(entry.userId, entry);
    this.sessionToken = entry.token;
    this.userId = entry.userId;
    await this.storage.setItem(SESSION_STORAGE_KEY, entry.token);
    await this.storage.setItem(USER_ID_STORAGE_KEY, entry.userId);
    await this.storage.setItem(ACTIVE_ACCOUNT_KEY, entry.userId);
    await this.persistSessionPool();
  }
  /** Switch to a different account in the pool. Returns false if not found. */
  async switchAccount(userId) {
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
  async removeAccount(userId) {
    this.sessionPool.delete(userId);
    await this.persistSessionPool();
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
  async clearAllAccounts() {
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
  async persistSessionPool() {
    const obj = {};
    for (const [k, v] of this.sessionPool) {
      obj[k] = v;
    }
    await this.storage.setItem(SESSION_POOL_KEY, JSON.stringify(obj));
  }
  // --------------------------------------------------------------------------
  // Account Switcher (Secure — metadata only, no tokens)
  // --------------------------------------------------------------------------
  isAccountSwitcherEnabled() {
    return this.accountSwitcherEnabled;
  }
  getAccountSwitcherPrivacy() {
    return this.accountSwitcherPrivacy;
  }
  /** Get all known accounts that have logged in on this device (privacy-transformed) */
  getKnownAccounts() {
    return Array.from(this.knownAccounts.values());
  }
  /**
   * Record an account as "known" on this device.
   * Applies privacy transforms before storing — full email is never persisted
   * in masked/minimal modes. Evicts oldest accounts if over the cap.
   * Called automatically after successful login/register when account switcher is enabled.
   */
  async addKnownAccount(account) {
    const display = applyPrivacy(account, this.accountSwitcherPrivacy);
    this.knownAccounts.set(account.userId, display);
    if (this.knownAccounts.size > MAX_KNOWN_ACCOUNTS) {
      const sorted = Array.from(this.knownAccounts.entries()).sort(
        (a, b) => (a[1].lastActiveAt || "").localeCompare(b[1].lastActiveAt || "")
      );
      while (this.knownAccounts.size > MAX_KNOWN_ACCOUNTS && sorted.length > 0) {
        const oldest = sorted.shift();
        this.knownAccounts.delete(oldest[0]);
      }
    }
    await this.persistKnownAccounts();
  }
  /** Remove a specific account from the known accounts list ("forget this account") */
  async removeKnownAccount(userId) {
    this.knownAccounts.delete(userId);
    await this.persistKnownAccounts();
  }
  /** Clear all known accounts ("forget all accounts on this device") */
  async clearKnownAccounts() {
    this.knownAccounts.clear();
    await this.storage.removeItem(KNOWN_ACCOUNTS_KEY);
  }
  /** Persist known accounts to storage */
  async persistKnownAccounts() {
    const obj = {};
    for (const [k, v] of this.knownAccounts) {
      obj[k] = v;
    }
    await this.storage.setItem(KNOWN_ACCOUNTS_KEY, JSON.stringify(obj));
  }
  getBaseUrl() {
    return this.baseUrl;
  }
  getRealtimeUrl() {
    return this.realtimeUrl || this.baseUrl;
  }
  requiresRealtimeTicket() {
    return this.realtimeUrl !== void 0;
  }
  getApiKey() {
    return this.apiKey;
  }
  isOnline() {
    if (this.offlineQueue) return this.offlineQueue.online;
    return typeof navigator === "undefined" || navigator.onLine;
  }
  getOfflineQueueLength() {
    return this.offlineQueue?.length || 0;
  }
  getRateLimitQueueLength() {
    return this.rateLimitQueue?.length || 0;
  }
  isRateLimited() {
    return this.rateLimitQueue?.isRateLimited || false;
  }
  setWorkspaceContext(id2) {
    this.workspaceId = id2;
    if (id2) {
      this.storage.setItem(WORKSPACE_STORAGE_KEY, id2);
    } else {
      this.storage.removeItem(WORKSPACE_STORAGE_KEY);
    }
  }
  getWorkspaceId() {
    return this.workspaceId;
  }
  // --------------------------------------------------------------------------
  // Core Request Method
  // --------------------------------------------------------------------------
  async request(path, init = {}) {
    const unsafePath = findUnsafePathReason(path);
    if (unsafePath) {
      return { data: null, error: { code: INVALID_PATH, message: `Refused request: ${unsafePath}`, status: 400 } };
    }
    const url = `${this.baseUrl}${path}`;
    const method = (init.method || "GET").toUpperCase();
    const timeout = init.timeout || this.defaultTimeout;
    const maxRetries = init.skipRetry ? 0 : init.retries ?? this.maxRetries;
    const bodyStr = init.body !== void 0 && init.body !== null ? typeof init.body === "string" ? init.body : JSON.stringify(init.body) : void 0;
    let lastError = null;
    const privateRecord = /^\/v1\/(?:health\/veterinary|insurance\/(?:policies|claims))\//.test(path);
    const commandHeaders = Object.keys(init.headers ?? {}).filter((k) => k.toLowerCase() === "x-idempotency-key");
    if (commandHeaders.length > 1) throw new Error("Duplicate command key");
    const idempotencyKey = commandHeaders.length === 0 && ["POST", "PUT", "PATCH"].includes(method) ? generateIdempotencyKey() : null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = {
        "x-api-key": this.apiKey,
        "User-Agent": `ScaleMule-SDK-TypeScript/${SDK_VERSION}`,
        ...init.headers
      };
      if (bodyStr !== void 0 && !Object.keys(headers).some((k) => k.toLowerCase() === "content-type")) {
        headers["Content-Type"] = "application/json";
      }
      if (!init.skipAuth && this.sessionToken) {
        headers["Authorization"] = `Bearer ${this.sessionToken}`;
      }
      if (this.workspaceId) {
        headers["x-sm-workspace-id"] = this.workspaceId;
      }
      if (this.autoAnonymousId && !init.skipAuth && !this.sessionToken && !Object.keys(headers).some((key) => key.toLowerCase() === "x-anonymous-id")) {
        if (!this.anonymousId) {
          try {
            await this.ensureAnonymousId();
          } catch {
          }
        }
        if (this.anonymousId) {
          headers["x-anonymous-id"] = this.anonymousId;
        }
      }
      if (idempotencyKey) headers["x-idempotency-key"] = idempotencyKey;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      if (init.signal) {
        if (init.signal.aborted) {
          clearTimeout(timeoutId);
          return { data: null, error: { code: "aborted", message: "Request aborted", status: 0 } };
        }
        init.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await fetch(url, {
          ...privateRecord ? { cache: "no-store", redirect: "error", referrerPolicy: "no-referrer" } : {},
          method,
          headers,
          body: bodyStr,
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        const rotatedToken = response.headers.get("x-rotated-session-token");
        if (rotatedToken && this.sessionToken && this.userId) {
          this.setSession(rotatedToken, this.userId);
        }
        if (this.rateLimitQueue) {
          this.rateLimitQueue.updateFromHeaders(response.headers);
        }
        let responseData;
        const contentType = response.headers.get("Content-Type") || "";
        if (contentType.includes("application/json")) {
          responseData = await response.json();
        } else {
          const text = await response.text();
          try {
            responseData = JSON.parse(text);
          } catch {
            responseData = { message: text };
          }
        }
        if (!response.ok || responseData?.success === false) {
          const error = {
            code: responseData?.error?.code || responseData?.code || statusToErrorCode(response.status),
            message: responseData?.error?.message || responseData?.message || response.statusText,
            status: response.status,
            details: responseData?.error?.details || responseData?.details
          };
          const field = responseData?.error?.field;
          if (field !== void 0) error.field = field;
          const requestId = responseData?.meta?.request_id ?? response.headers.get("x-request-id") ?? void 0;
          if (requestId !== void 0) error.requestId = requestId;
          const traceId = responseData?.meta?.trace_id;
          if (traceId !== void 0) error.traceId = traceId;
          const retryable = responseData?.error?.retryable;
          if (retryable !== void 0) error.retryable = retryable;
          if (responseData?.error !== void 0) error.problem = responseData.error;
          if (response.status === 401 && this.sessionToken && !init.isAutoRefresh) {
            if (this.debug) console.log("[ScaleMule] 401 received, attempting auto-refresh...");
            let isPrimaryRefresh = false;
            if (!this.refreshPromise) {
              isPrimaryRefresh = true;
              this.onRefreshStart?.();
              this.refreshPromise = this.auth?.refreshSession ? this.auth.refreshSession() : this.post("/auth/refresh", {}, { isAutoRefresh: true });
            }
            const currentRefreshPromise = this.refreshPromise;
            try {
              const refreshResult = await currentRefreshPromise;
              if (!refreshResult || refreshResult.error) {
                if (this.debug) console.log("[ScaleMule] Auto-refresh failed:", refreshResult?.error);
                const apiError = refreshResult?.error || {
                  code: "refresh_failed",
                  message: "Auto-refresh failed",
                  status: 400
                };
                init.onAutoRefreshFailed?.(apiError);
                this.onAutoRefreshFailed?.(apiError);
                return { data: null, error };
              }
              if (this.debug) console.log("[ScaleMule] Auto-refresh succeeded, retrying original request...");
              const newToken = refreshResult.data?.session_token || refreshResult.data?.access_token;
              if (newToken) {
                this.sessionToken = newToken;
                if (this.userId) {
                  await this.storage.setItem(SESSION_STORAGE_KEY, newToken);
                }
              }
              attempt--;
              continue;
            } finally {
              if (isPrimaryRefresh && this.refreshPromise === currentRefreshPromise) {
                this.refreshPromise = null;
                this.onRefreshEnd?.();
              }
            }
          }
          if (response.status === 429) {
            const retryAfter = response.headers.get("Retry-After");
            if (retryAfter) {
              error.details = { ...error.details, retryAfter: parseInt(retryAfter, 10) };
            }
          }
          if (attempt < maxRetries && RETRYABLE_STATUS_CODES.has(response.status)) {
            lastError = error;
            const delay = getBackoffDelay(attempt, this.backoffMs);
            if (this.debug) {
              console.log(`[ScaleMule] Retry ${attempt + 1}/${maxRetries} in ${Math.round(delay)}ms`);
            }
            await sleep(delay);
            continue;
          }
          return { data: init.preserveErrorData ? responseData?.data ?? null : null, error };
        }
        const bareDocument = typeof responseData?.id === "string" && typeof responseData.collection_id === "string" && responseData.success === void 0 && (method === "GET" || method === "POST" || method === "PATCH") && /^\/v1\/data\/[^/?]+\/documents(?:\/[^/?]+(?:\/conditional)?)?(?:\?|$)/.test(path);
        const data = !bareDocument && responseData?.data !== void 0 ? responseData.data : responseData;
        return { data, error: null };
      } catch (err) {
        clearTimeout(timeoutId);
        const isAbort = err instanceof Error && err.name === "AbortError";
        const error = {
          code: isAbort ? init.signal?.aborted ? "aborted" : "timeout" : "network_error",
          message: err instanceof Error ? err.message : "Network request failed",
          status: 0
        };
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
    return { data: null, error: lastError || { code: "internal_error", message: "Request failed", status: 0 } };
  }
  // --------------------------------------------------------------------------
  // HTTP Verb Shortcuts
  // --------------------------------------------------------------------------
  async get(path, options) {
    return this.request(path, { ...options, method: "GET" });
  }
  async post(path, body, options) {
    return this.request(path, { ...options, method: "POST", body });
  }
  async put(path, body, options) {
    return this.request(path, { ...options, method: "PUT", body });
  }
  async patch(path, body, options) {
    return this.request(path, { ...options, method: "PATCH", body });
  }
  async del(path, options) {
    return this.request(path, { ...options, method: "DELETE" });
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
  async upload(path, file, additionalFields, options) {
    const fileName = file.name || "file";
    const sanitizedName = sanitizeFilename(fileName);
    const sanitizedFile = sanitizedName !== fileName ? new File([file], sanitizedName, { type: file.type }) : file;
    const buildFormData = () => {
      const fd = new FormData();
      fd.append("file", sanitizedFile);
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
    if (options?.signal?.aborted) {
      return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
    }
    if (options?.onProgress && typeof XMLHttpRequest !== "undefined") {
      return this.uploadWithXHR(url, buildFormData, options.onProgress, options);
    }
    const maxRetries = options?.retries ?? this.maxRetries;
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = await this.uploadHeaders(options);
      try {
        const response = await fetch(url, {
          method: "POST",
          headers,
          body: buildFormData(),
          signal: options?.signal
        });
        const data = await response.json();
        if (!response.ok) {
          const error = {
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
        const result = data?.data !== void 0 ? data.data : data;
        return { data: result, error: null };
      } catch (err) {
        if (options?.signal?.aborted) {
          return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
        }
        lastError = {
          code: "upload_error",
          message: err instanceof Error ? err.message : "Upload failed",
          status: 0
        };
        if (attempt < maxRetries) {
          await sleep(getBackoffDelay(attempt, this.backoffMs));
          continue;
        }
      }
    }
    return { data: null, error: lastError || { code: "upload_error", message: "Upload failed", status: 0 } };
  }
  /** Preserve forwarded reader/auth context for both multipart transports. */
  async uploadHeaders(options) {
    const headers = { "x-api-key": this.apiKey, ...options?.headers };
    for (const name of Object.keys(headers)) {
      if (name.toLowerCase() === "content-type") delete headers[name];
    }
    if (this.sessionToken) headers["Authorization"] = `Bearer ${this.sessionToken}`;
    if (this.workspaceId) headers["x-sm-workspace-id"] = this.workspaceId;
    if (this.autoAnonymousId && !this.sessionToken && !Object.keys(headers).some((key) => key.toLowerCase() === "x-anonymous-id")) {
      headers["x-anonymous-id"] = await this.ensureAnonymousId();
    }
    return headers;
  }
  /**
   * Single upload with XMLHttpRequest for progress tracking.
   * Supports abort via AbortSignal.
   */
  async uploadWithXHR(url, buildFormData, onProgress, options) {
    const signal = options?.signal;
    const maxRetries = options?.retries ?? this.maxRetries;
    let lastError = null;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = await this.uploadHeaders(options);
      const result = await new Promise((res) => {
        const xhr = new XMLHttpRequest();
        if (signal) {
          if (signal.aborted) {
            res({ data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } });
            return;
          }
          signal.addEventListener("abort", () => xhr.abort(), { once: true });
        }
        xhr.upload.addEventListener("progress", (event) => {
          if (event.lengthComputable) {
            onProgress(Math.round(event.loaded / event.total * 100));
          }
        });
        xhr.addEventListener("load", () => {
          try {
            const data = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              const result2 = data?.data !== void 0 ? data.data : data;
              res({ data: result2, error: null });
            } else {
              res({
                data: null,
                error: {
                  code: data?.error?.code || statusToErrorCode(xhr.status),
                  message: data?.error?.message || data?.message || "Upload failed",
                  status: xhr.status,
                  details: data?.error?.details
                }
              });
            }
          } catch {
            res({ data: null, error: { code: "internal_error", message: "Failed to parse response", status: 0 } });
          }
        });
        xhr.addEventListener("error", () => {
          res({ data: null, error: { code: "upload_error", message: "Upload failed", status: 0 } });
        });
        xhr.addEventListener("abort", () => {
          res({ data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } });
        });
        xhr.open("POST", url);
        for (const [name, value] of Object.entries(headers)) {
          xhr.setRequestHeader(name, value);
        }
        xhr.send(buildFormData());
      });
      if (result.error === null) {
        return result;
      }
      const isRetryable = result.error.code === "upload_error" || result.error.code === "network_error" || RETRYABLE_STATUS_CODES.has(result.error.status);
      if (result.error.code === "aborted") {
        return result;
      }
      if (attempt < maxRetries && isRetryable) {
        lastError = result.error;
        onProgress(0);
        await sleep(getBackoffDelay(attempt, this.backoffMs));
        continue;
      }
      return result;
    }
    return {
      data: null,
      error: lastError || { code: "upload_error", message: "Upload failed", status: 0 }
    };
  }
  // --------------------------------------------------------------------------
  // Offline Queue Sync
  // --------------------------------------------------------------------------
  async syncOfflineQueue() {
    if (!this.offlineQueue) return;
    const items = this.offlineQueue.getAll();
    if (this.debug && items.length > 0) {
      console.log(`[ScaleMule] Syncing ${items.length} offline requests`);
    }
    for (const item of items) {
      try {
        await this.request(item.path, {
          method: item.method,
          body: item.body ? JSON.parse(item.body) : void 0,
          skipRetry: true
        });
        await this.offlineQueue.remove(item.id);
      } catch {
        break;
      }
    }
  }
};

// src/service.ts
var ServiceModule = class {
  constructor(client) {
    this.client = client;
  }
  // --------------------------------------------------------------------------
  // Client context → headers resolution
  // --------------------------------------------------------------------------
  /**
   * Merge `clientContext` from RequestOptions into `headers`.
   * Explicit headers take precedence over context-derived ones.
   */
  resolveOptions(options) {
    if (!options?.clientContext) return options;
    const contextHeaders = buildClientContextHeaders(options.clientContext);
    const { clientContext: _, ...rest } = options;
    return { ...rest, headers: { ...contextHeaders, ...rest.headers } };
  }
  // --------------------------------------------------------------------------
  // HTTP verb shortcuts (path relative to basePath)
  // --------------------------------------------------------------------------
  _get(path, options) {
    return this.client.get(`${this.basePath}${path}`, this.resolveOptions(options));
  }
  post(path, body, options) {
    return this.client.post(`${this.basePath}${path}`, body, this.resolveOptions(options));
  }
  put(path, body, options) {
    return this.client.put(`${this.basePath}${path}`, body, this.resolveOptions(options));
  }
  patch(path, body, options) {
    return this.client.patch(`${this.basePath}${path}`, body, this.resolveOptions(options));
  }
  del(path, options) {
    return this.client.del(`${this.basePath}${path}`, this.resolveOptions(options));
  }
  // --------------------------------------------------------------------------
  // Paginated list
  // --------------------------------------------------------------------------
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
  async _list(path, params, options) {
    const qs = buildQueryString(params);
    const fullPath = qs ? `${this.basePath}${path}?${qs}` : `${this.basePath}${path}`;
    const response = await this.client.get(fullPath, this.resolveOptions(options));
    if (response.error) {
      return {
        data: [],
        metadata: { total: 0, totalPages: 0, page: asNum(params?.page) ?? 1, perPage: asNum(params?.perPage) ?? 20 },
        error: response.error
      };
    }
    return normalizePaginatedResponse(response.data, params);
  }
  // --------------------------------------------------------------------------
  // File upload (delegates to client.upload)
  // --------------------------------------------------------------------------
  _upload(path, file, additionalFields, options) {
    return this.client.upload(
      `${this.basePath}${path}`,
      file,
      additionalFields,
      this.resolveOptions(options)
    );
  }
  // --------------------------------------------------------------------------
  // Query string helper (available to subclasses)
  // --------------------------------------------------------------------------
  /**
   * Append query parameters to a relative path.
   * Use with verb methods: `this.get(this.withQuery('/items', { status: 'active' }))`
   * Does NOT add basePath — the verb methods handle that.
   */
  withQuery(path, params) {
    const qs = buildQueryString(params);
    return qs ? `${path}?${qs}` : path;
  }
};
function buildQueryString(params) {
  if (!params) return "";
  const pairs = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === void 0 || value === null) continue;
    pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return pairs.join("&");
}
function normalizePaginatedResponse(raw, params) {
  if (raw === null || raw === void 0) {
    return {
      data: [],
      metadata: { total: 0, totalPages: 0, page: 1, perPage: 20 },
      error: null
    };
  }
  if (Array.isArray(raw)) {
    return {
      data: raw,
      metadata: {
        total: raw.length,
        totalPages: 1,
        page: 1,
        perPage: raw.length
      },
      error: null
    };
  }
  const obj = raw;
  const dataArray = obj.data ?? obj.items ?? [];
  const metadata = {
    total: asNumber(obj.metadata, "total") ?? asNumber(obj, "total") ?? dataArray.length,
    totalPages: asNumber(obj.metadata, "totalPages") ?? asNumber(obj.metadata, "total_pages") ?? asNumber(obj, "total_pages") ?? asNumber(obj, "totalPages") ?? 0,
    page: asNumber(obj.metadata, "page") ?? asNumber(obj, "page") ?? asNum(params?.page) ?? 1,
    perPage: asNumber(obj.metadata, "perPage") ?? asNumber(obj.metadata, "per_page") ?? asNumber(obj, "per_page") ?? asNumber(obj, "perPage") ?? asNum(params?.perPage) ?? 20
  };
  if (metadata.totalPages === 0 && metadata.total > 0 && metadata.perPage > 0) {
    metadata.totalPages = Math.ceil(metadata.total / metadata.perPage);
  }
  const nextCursor = asString(obj.metadata, "nextCursor") ?? asString(obj.metadata, "next_cursor") ?? asString(obj, "next_cursor") ?? asString(obj, "nextCursor");
  if (nextCursor) {
    metadata.nextCursor = nextCursor;
  }
  return { data: dataArray, metadata, error: null };
}
function asNumber(parent, key) {
  if (parent === null || parent === void 0 || typeof parent !== "object") return void 0;
  const value = parent[key];
  return typeof value === "number" ? value : void 0;
}
function asNum(value) {
  return typeof value === "number" ? value : void 0;
}
function asString(parent, key) {
  if (parent === null || parent === void 0 || typeof parent !== "object") return void 0;
  const value = parent[key];
  return typeof value === "string" ? value : void 0;
}

// ../sdk/node_modules/@scalemule/ui/dist/phone/index.mjs
var PHONE_COUNTRIES = [
  { code: "US", name: "United States", dialCode: "+1" },
  { code: "CA", name: "Canada", dialCode: "+1" },
  { code: "GB", name: "United Kingdom", dialCode: "+44" },
  { code: "AU", name: "Australia", dialCode: "+61" },
  { code: "DE", name: "Germany", dialCode: "+49" },
  { code: "FR", name: "France", dialCode: "+33" },
  { code: "IT", name: "Italy", dialCode: "+39" },
  { code: "ES", name: "Spain", dialCode: "+34" },
  { code: "NL", name: "Netherlands", dialCode: "+31" },
  { code: "BE", name: "Belgium", dialCode: "+32" },
  { code: "CH", name: "Switzerland", dialCode: "+41" },
  { code: "AT", name: "Austria", dialCode: "+43" },
  { code: "SE", name: "Sweden", dialCode: "+46" },
  { code: "NO", name: "Norway", dialCode: "+47" },
  { code: "DK", name: "Denmark", dialCode: "+45" },
  { code: "FI", name: "Finland", dialCode: "+358" },
  { code: "IE", name: "Ireland", dialCode: "+353" },
  { code: "PT", name: "Portugal", dialCode: "+351" },
  { code: "PL", name: "Poland", dialCode: "+48" },
  { code: "CZ", name: "Czech Republic", dialCode: "+420" },
  { code: "GR", name: "Greece", dialCode: "+30" },
  { code: "RU", name: "Russia", dialCode: "+7" },
  { code: "JP", name: "Japan", dialCode: "+81" },
  { code: "KR", name: "South Korea", dialCode: "+82" },
  { code: "CN", name: "China", dialCode: "+86" },
  { code: "HK", name: "Hong Kong", dialCode: "+852" },
  { code: "TW", name: "Taiwan", dialCode: "+886" },
  { code: "SG", name: "Singapore", dialCode: "+65" },
  { code: "MY", name: "Malaysia", dialCode: "+60" },
  { code: "TH", name: "Thailand", dialCode: "+66" },
  { code: "VN", name: "Vietnam", dialCode: "+84" },
  { code: "PH", name: "Philippines", dialCode: "+63" },
  { code: "ID", name: "Indonesia", dialCode: "+62" },
  { code: "IN", name: "India", dialCode: "+91" },
  { code: "PK", name: "Pakistan", dialCode: "+92" },
  { code: "BD", name: "Bangladesh", dialCode: "+880" },
  { code: "AE", name: "UAE", dialCode: "+971" },
  { code: "SA", name: "Saudi Arabia", dialCode: "+966" },
  { code: "IL", name: "Israel", dialCode: "+972" },
  { code: "TR", name: "Turkey", dialCode: "+90" },
  { code: "EG", name: "Egypt", dialCode: "+20" },
  { code: "ZA", name: "South Africa", dialCode: "+27" },
  { code: "NG", name: "Nigeria", dialCode: "+234" },
  { code: "KE", name: "Kenya", dialCode: "+254" },
  { code: "BR", name: "Brazil", dialCode: "+55" },
  { code: "MX", name: "Mexico", dialCode: "+52" },
  { code: "AR", name: "Argentina", dialCode: "+54" },
  { code: "CL", name: "Chile", dialCode: "+56" },
  { code: "CO", name: "Colombia", dialCode: "+57" },
  { code: "PE", name: "Peru", dialCode: "+51" },
  { code: "NZ", name: "New Zealand", dialCode: "+64" }
];
var E164_REGEX = /^\+[1-9]\d{6,14}$/;
function isValidE164Phone(input) {
  return E164_REGEX.test(input);
}
function normalizePhoneNumber(input) {
  if (typeof input !== "string") return "";
  const trimmed = input.trim();
  if (!trimmed) return "";
  const digitsOnly = trimmed.replace(/\D/g, "");
  if (!digitsOnly) return "";
  if (trimmed.startsWith("+")) {
    return `+${digitsOnly}`;
  }
  if (trimmed.startsWith("00") && digitsOnly.length > 2) {
    return `+${digitsOnly.slice(2)}`;
  }
  return `+${digitsOnly}`;
}
function normalizeAndValidatePhone(input) {
  const normalized = normalizePhoneNumber(input);
  if (!normalized) {
    return {
      input,
      normalized: null,
      valid: false,
      error: "Phone number is required"
    };
  }
  if (!E164_REGEX.test(normalized)) {
    return {
      input,
      normalized,
      valid: false,
      error: "Phone number must be in E.164 format (+[country code][number])"
    };
  }
  return {
    input,
    normalized,
    valid: true,
    error: null
  };
}
function composePhoneNumber(countryDialCode, localNumber) {
  const normalizedDial = normalizePhoneNumber(countryDialCode);
  if (!normalizedDial) return "";
  const localDigits = typeof localNumber === "string" ? localNumber.replace(/\D/g, "") : "";
  if (!localDigits) return "";
  return `${normalizedDial}${localDigits}`;
}
function findPhoneCountryByCode(code) {
  if (!code) return void 0;
  const upperCode = code.toUpperCase();
  return PHONE_COUNTRIES.find((country) => country.code === upperCode);
}
function findPhoneCountryByDialCode(dialCode) {
  if (!dialCode) return void 0;
  const normalized = dialCode.startsWith("+") ? dialCode : `+${dialCode}`;
  return PHONE_COUNTRIES.find((country) => country.dialCode === normalized);
}
function byDialCodeLength(countries) {
  return [...countries].sort((a, b) => b.dialCode.length - a.dialCode.length);
}
var DIAL_CODES_DESC = byDialCodeLength(PHONE_COUNTRIES);
function detectCountryFromE164(e164, countries) {
  if (!e164 || !e164.startsWith("+")) return null;
  const normalized = "+" + e164.slice(1).replace(/\D/g, "");
  for (const country of countries ? byDialCodeLength(countries) : DIAL_CODES_DESC) {
    const prefix = country.dialCode;
    if (normalized.startsWith(prefix)) {
      const local = normalized.slice(prefix.length);
      if (local.length > 0) {
        return { country, local };
      }
    }
  }
  return null;
}
function countryFlag(code) {
  return [...code.toUpperCase()].map((c) => String.fromCodePoint(127462 + c.charCodeAt(0) - 65)).join("");
}

// src/services/auth.ts
function collectDeviceFingerprint() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return void 0;
  try {
    return {
      screen: `${screen.width}x${screen.height}x${screen.colorDepth}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language,
      platform: navigator.platform,
      cookie_enabled: navigator.cookieEnabled,
      do_not_track: navigator.doNotTrack
    };
  } catch {
    return void 0;
  }
}
var AuthMfaApi = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/auth/mfa";
  }
  async getStatus() {
    return this._get("/status");
  }
  async setupTotp() {
    return this.post("/totp/setup");
  }
  async verifySetup(data) {
    return this.post("/totp/verify-setup", data);
  }
  async enableSms() {
    return this.post("/sms/enable");
  }
  async enableEmail() {
    return this.post("/email/enable");
  }
  async disable(data) {
    return this.post("/disable", data);
  }
  async regenerateBackupCodes() {
    return this.post("/backup-codes/regenerate");
  }
  async sendCode(data) {
    return this.post("/send-code", data);
  }
  async verify(data) {
    return this.post("/verify", data);
  }
};
var AuthSessionsApi = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/auth/sessions";
  }
  async list() {
    return this._get("");
  }
  async revoke(sessionId) {
    return this.del(`/${pathSegment(sessionId, "sessionId")}`);
  }
  async revokeAll() {
    return this.del("/others");
  }
};
var AuthDevicesApi = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/auth/devices";
  }
  async list() {
    return this._get("");
  }
  async trust(deviceId) {
    return this.post(`/${pathSegment(deviceId, "deviceId")}/trust`);
  }
  async block(deviceId) {
    return this.post(`/${pathSegment(deviceId, "deviceId")}/block`);
  }
  async delete(deviceId) {
    return this.del(`/${pathSegment(deviceId, "deviceId")}`);
  }
};
var AuthLoginHistoryApi = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/auth";
  }
  async list(params) {
    return this._get(this.withQuery("/login-history", params));
  }
  async getSummary() {
    return this._get("/login-activity");
  }
};
var AuthService = class extends ServiceModule {
  constructor(client) {
    super(client);
    this.basePath = "/v1/auth";
    this.mfa = new AuthMfaApi(client);
    this.sessions = new AuthSessionsApi(client);
    this.devices = new AuthDevicesApi(client);
    this.loginHistory = new AuthLoginHistoryApi(client);
  }
  sanitizePhoneField(value) {
    if (typeof value !== "string") return value;
    const normalized = normalizePhoneNumber(value);
    return normalized || void 0;
  }
  // --------------------------------------------------------------------------
  // Core Auth
  // --------------------------------------------------------------------------
  async register(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone),
      anonymous_id: this.client.getAnonymousId()
    };
    const result = await this.post("/register", payload, options);
    if (result.data && this.client.isMultiSessionEnabled()) {
      await this.client.addAccount({
        token: result.data.session_token,
        userId: result.data.user.id,
        email: result.data.user.email,
        fullName: result.data.user.full_name,
        avatarUrl: result.data.user.avatar_url,
        expiresAt: result.data.expires_at,
        addedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    if (result.data && this.client.isAccountSwitcherEnabled()) {
      await this.client.addKnownAccount({
        userId: result.data.user.id,
        email: result.data.user.email,
        fullName: result.data.user.full_name,
        avatarUrl: result.data.user.avatar_url,
        provider: "email",
        lastActiveAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return result;
  }
  async login(data, options) {
    const payload = {
      ...data,
      anonymous_id: this.client.getAnonymousId(),
      device_fingerprint: data.device_fingerprint || collectDeviceFingerprint()
    };
    const result = await this.post("/login", payload, options);
    if (result.data && this.client.isMultiSessionEnabled()) {
      await this.client.addAccount({
        token: result.data.session_token,
        userId: result.data.user.id,
        email: result.data.user.email,
        fullName: result.data.user.full_name,
        avatarUrl: result.data.user.avatar_url,
        expiresAt: result.data.expires_at,
        addedAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    if (result.data && this.client.isAccountSwitcherEnabled()) {
      await this.client.addKnownAccount({
        userId: result.data.user.id,
        email: result.data.user.email,
        fullName: result.data.user.full_name,
        avatarUrl: result.data.user.avatar_url,
        provider: "email",
        lastActiveAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return result;
  }
  async logout(options) {
    return this.post("/logout", void 0, options);
  }
  async me(options) {
    return this._get("/me", options);
  }
  // --------------------------------------------------------------------------
  // User directory (customer-scoped)
  // --------------------------------------------------------------------------
  //
  // Search / fetch users within the caller's application. These endpoints are
  // scoped by the gateway-injected x-app-id header, so when invoked with a
  // customer API key + user session they will only return users belonging to
  // the caller's application. They replace the prior pattern of customer apps
  // reaching for platform admin credentials to hit admin-only user routes.
  //
  // DO NOT call these with platform admin credentials from customer-facing
  // applications. Use the standard customer auth path (API key + user session)
  // and let the gateway inject x-app-id on your behalf.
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
  async searchUsers(params, options) {
    const query = {};
    if (params?.search !== void 0) query.search = params.search;
    if (params?.status !== void 0) query.status = params.status;
    if (params?.email_verified !== void 0) {
      query.email_verified = params.email_verified ? "true" : "false";
    }
    if (params?.phone_verified !== void 0) {
      query.phone_verified = params.phone_verified ? "true" : "false";
    }
    if (params?.page !== void 0) query.page = params.page;
    return this._get(this.withQuery("/users", query), options);
  }
  /**
   * Fetch a single user by ID within the caller's application.
   *
   * Returns 404 if the user is not in the caller's application — cross-tenant
   * reads are blocked at the gateway via the x-app-id header scope.
   */
  async getUser(userId, options) {
    return this._get(`/users/${pathSegment(userId, "userId")}`, options);
  }
  /** Refresh the session. Alias: refreshToken() */
  async refreshSession(data, options) {
    return this.post("/refresh", data ?? {}, options);
  }
  /** @deprecated Use refreshSession() */
  async refreshToken(data) {
    return this.refreshSession(data);
  }
  // --------------------------------------------------------------------------
  // Passwordless Auth
  // --------------------------------------------------------------------------
  /**
   * Send a one-time password for passwordless sign-in.
   * @experimental Endpoint availability depends on backend deployment.
   */
  async signInWithOtp(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone)
    };
    return this.post("/otp/send", payload, options);
  }
  /**
   * Verify OTP code and create a session.
   * @experimental Endpoint availability depends on backend deployment.
   */
  async verifyOtp(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone)
    };
    return this.post("/otp/verify", payload, options);
  }
  /**
   * Send a magic link for passwordless sign-in.
   * @experimental Endpoint availability depends on backend deployment.
   */
  async signInWithMagicLink(data, options) {
    return this.post("/magic-link/send", data, options);
  }
  /**
   * Verify a magic link token and create a session.
   * @experimental Endpoint availability depends on backend deployment.
   */
  async verifyMagicLink(data, options) {
    return this.post("/magic-link/verify", data, options);
  }
  // --------------------------------------------------------------------------
  // Phone OTP (existing backend endpoints)
  // --------------------------------------------------------------------------
  async sendPhoneOtp(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone) ?? ""
    };
    return this.post("/phone/send-otp", payload, options);
  }
  async verifyPhoneOtp(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone) ?? ""
    };
    return this.post("/phone/verify-otp", payload, options);
  }
  async resendPhoneOtp(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone) ?? ""
    };
    return this.post("/phone/resend-otp", payload, options);
  }
  /** Login with phone OTP (sends + verifies in one flow) */
  async loginWithPhone(data, options) {
    const payload = {
      ...data,
      phone: this.sanitizePhoneField(data.phone) ?? "",
      purpose: "login"
    };
    return this.post("/phone/verify-otp", payload, options);
  }
  // --------------------------------------------------------------------------
  // Password Management
  // --------------------------------------------------------------------------
  async forgotPassword(data, options) {
    return this.post("/forgot-password", data, options);
  }
  async resetPassword(data, options) {
    return this.post("/reset-password", data, options);
  }
  async changePassword(data, options) {
    return this.post("/password/change", data, options);
  }
  // --------------------------------------------------------------------------
  // Email & Phone Management
  // --------------------------------------------------------------------------
  /**
   * Verify an email with a link token or a 6-digit code. Pass `email` (the
   * address the code was sent to) with codes: ScaleMule then matches the code
   * only against that account; code-only verification has a tight per-app
   * attempt budget.
   */
  async verifyEmail(data, options) {
    return this.post("/verify-email", data, options);
  }
  /** Resend email verification. Alias: resendEmailVerification() */
  async resendVerification(data, options) {
    return this.post("/resend-verification", data ?? {}, options);
  }
  /** @deprecated Use resendVerification() */
  async resendEmailVerification(data) {
    return this.resendVerification(data);
  }
  async changeEmail(data, options) {
    return this.post("/email/change", data, options);
  }
  async changePhone(data, options) {
    const payload = {
      ...data,
      new_phone: this.sanitizePhoneField(data.new_phone) ?? ""
    };
    return this.post("/phone/change", payload, options);
  }
  // --------------------------------------------------------------------------
  // Account
  // --------------------------------------------------------------------------
  async deleteAccount(options) {
    return this.del("/me", options);
  }
  async exportData(options) {
    return this._get("/me/export", options);
  }
  // --------------------------------------------------------------------------
  // OAuth
  // --------------------------------------------------------------------------
  async getOAuthUrl(provider, redirectUri, options) {
    return this._get(
      this.withQuery(`/oauth/${pathSegment(provider, "provider")}/authorize`, { redirect_uri: redirectUri }),
      options
    );
  }
  async handleOAuthCallback(data, options) {
    const { provider, ...rest } = data;
    const result = await this._get(
      this.withQuery(`/oauth/${pathSegment(provider, "provider")}/callback`, rest),
      options
    );
    if (result.data && this.client.isAccountSwitcherEnabled()) {
      await this.client.addKnownAccount({
        userId: result.data.user.id,
        email: result.data.user.email,
        fullName: result.data.user.full_name,
        avatarUrl: result.data.user.avatar_url,
        provider,
        lastActiveAt: (/* @__PURE__ */ new Date()).toISOString()
      });
    }
    return result;
  }
  async listOAuthProviders(options) {
    return this._get("/oauth/providers", options);
  }
  async unlinkOAuthProvider(provider, options) {
    return this.del(`/oauth/providers/${pathSegment(provider, "provider")}`, options);
  }
  // --------------------------------------------------------------------------
  // Token Management
  // --------------------------------------------------------------------------
  async refreshAccessToken(data, options) {
    return this.post("/token/refresh", data ?? {}, options);
  }
  async revokeRefreshToken(data, options) {
    return this.post("/token/revoke", data, options);
  }
  // --------------------------------------------------------------------------
  // Flat methods for backward compatibility (delegate to sub-APIs)
  // --------------------------------------------------------------------------
  /** @deprecated Use auth.sessions.list() */
  async listSessions() {
    return this.sessions.list();
  }
  /** @deprecated Use auth.sessions.revoke() */
  async revokeSession(sessionId) {
    return this.sessions.revoke(sessionId);
  }
  /** @deprecated Use auth.sessions.revokeAll() */
  async revokeOtherSessions() {
    return this.sessions.revokeAll();
  }
  /** @deprecated Use auth.devices.list() */
  async listDevices() {
    return this.devices.list();
  }
  /** @deprecated Use auth.devices.trust() */
  async trustDevice(deviceId) {
    return this.devices.trust(deviceId);
  }
  /** @deprecated Use auth.devices.block() */
  async blockDevice(deviceId) {
    return this.devices.block(deviceId);
  }
  /** @deprecated Use auth.devices.delete() */
  async deleteDevice(deviceId) {
    return this.devices.delete(deviceId);
  }
  /** @deprecated Use auth.loginHistory.list() */
  async getLoginHistory(params) {
    return this.loginHistory.list(params);
  }
  /** @deprecated Use auth.loginHistory.getSummary() */
  async getLoginActivitySummary() {
    return this.loginHistory.getSummary();
  }
  /** @deprecated Use auth.mfa.getStatus() */
  async getMfaStatus() {
    return this.mfa.getStatus();
  }
  /** @deprecated Use auth.mfa.setupTotp() */
  async setupTotp() {
    return this.mfa.setupTotp();
  }
  /** @deprecated Use auth.mfa.verifySetup() */
  async verifyTotpSetup(data) {
    return this.mfa.verifySetup(data);
  }
  /** @deprecated Use auth.mfa.enableSms() */
  async enableSmsMfa() {
    return this.mfa.enableSms();
  }
  /** @deprecated Use auth.mfa.enableEmail() */
  async enableEmailMfa() {
    return this.mfa.enableEmail();
  }
  /** @deprecated Use auth.mfa.disable() */
  async disableMfa(data) {
    return this.mfa.disable(data);
  }
  /** @deprecated Use auth.mfa.regenerateBackupCodes() */
  async regenerateBackupCodes() {
    return this.mfa.regenerateBackupCodes();
  }
  /** @deprecated Use auth.mfa.sendCode() */
  async sendMfaCode(data) {
    return this.mfa.sendCode(data);
  }
  /** @deprecated Use auth.mfa.verify() */
  async verifyMfa(data) {
    return this.mfa.verify(data);
  }
};

// src/services/logger.ts
var BATCH_MAX_SIZE = 100;
var LoggerService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/logger";
  }
  /**
   * Write a single log entry.
   * Accepts both new schema (LogInput) and legacy shape ({ level, message }) for backward compatibility.
   */
  async log(data, options) {
    const body = this.normalizeLogInput(data);
    return this.post("/logs", body, options);
  }
  /**
   * Write log entries in batch.
   * Auto-chunks into groups of 100 (backend hard limit) and sends sequentially.
   * Returns total ingested count across all chunks.
   */
  async logBatch(logs, options) {
    if (logs.length === 0) {
      return { data: { ingested: 0 }, error: null };
    }
    let totalIngested = 0;
    for (let i = 0; i < logs.length; i += BATCH_MAX_SIZE) {
      const chunk = logs.slice(i, i + BATCH_MAX_SIZE);
      const result = await this.post("/logs/batch", { logs: chunk }, options);
      if (result.error) {
        return {
          data: { ingested: totalIngested },
          error: result.error
        };
      }
      totalIngested += result.data?.ingested ?? chunk.length;
    }
    return { data: { ingested: totalIngested }, error: null };
  }
  /**
   * Query logs with filters. Returns paginated response.
   */
  async queryLogs(filters, requestOptions) {
    return this._get(this.withQuery("/logs", filters), requestOptions);
  }
  // Convenience methods
  async debug(service, message, meta, options) {
    return this.log({ service, severity: "debug", message, metadata: meta }, options);
  }
  async info(service, message, meta, options) {
    return this.log({ service, severity: "info", message, metadata: meta }, options);
  }
  async warn(service, message, meta, options) {
    return this.log({ service, severity: "warn", message, metadata: meta }, options);
  }
  async error(service, message, meta, options) {
    return this.log({ service, severity: "error", message, metadata: meta }, options);
  }
  // --------------------------------------------------------------------------
  // Internal
  // --------------------------------------------------------------------------
  /** Normalize legacy { level, message } to { severity, service, message } */
  normalizeLogInput(data) {
    if ("severity" in data && "service" in data) {
      return data;
    }
    const legacy = data;
    return {
      service: "sdk",
      severity: legacy.level || "info",
      message: legacy.message,
      metadata: legacy.metadata
    };
  }
};

// src/services/upload-telemetry.ts
var EVENT_SEVERITY = {
  "upload.failed": "error",
  "upload.stalled": "error",
  "upload.multipart.aborted": "error",
  "upload.retried": "warn",
  "upload.aborted": "warn",
  "upload.multipart.part_failed": "warn",
  "upload.multipart.url_refreshed": "warn",
  "upload.compression.skipped": "warn",
  "upload.started": "info",
  "upload.completed": "info",
  "upload.resumed": "info",
  "upload.multipart.started": "info",
  "upload.multipart.completed": "info",
  "upload.compression.completed": "info",
  "upload.progress": "debug",
  "upload.multipart.part_completed": "debug",
  "upload.compression.started": "debug"
};
var UploadTelemetry = class {
  constructor(client, config) {
    this.buffer = [];
    this.debugLogBuffer = [];
    this.flushTimer = null;
    this.flushing = false;
    this.client = client;
    this.logger = new LoggerService(client);
    this.config = {
      enabled: config?.enabled ?? true,
      flushIntervalMs: config?.flushIntervalMs ?? 2e3,
      maxBufferSize: config?.maxBufferSize ?? 50
    };
    if (this.config.enabled) {
      this.startFlushTimer();
    }
  }
  /** Emit a telemetry event. Never throws. */
  emit(sessionId, event, metadata = {}) {
    if (!this.config.enabled) return;
    const payload = {
      upload_session_id: sessionId,
      event,
      timestamp: (/* @__PURE__ */ new Date()).toISOString(),
      metadata
    };
    const severity = EVENT_SEVERITY[event] || "info";
    if (severity !== "debug") {
      this.sendToLogger(payload, severity);
    } else {
      this.debugLogBuffer.push({
        service: "storage.upload",
        severity,
        message: `Upload ${event}: session=${sessionId}`,
        metadata: { upload_session_id: sessionId, event, ...metadata },
        trace_id: sessionId
      });
    }
    this.buffer.push(payload);
    if (this.buffer.length >= this.config.maxBufferSize) {
      this.flush();
    }
  }
  /** Flush buffered events immediately. Never throws. */
  async flush() {
    if (!this.config.enabled || this.buffer.length === 0 && this.debugLogBuffer.length === 0 || this.flushing) return;
    this.flushing = true;
    const batch = this.buffer.splice(0);
    const debugLogs = this.debugLogBuffer.splice(0);
    try {
      if (batch.length > 0) {
        const events = batch.map((p) => ({
          event: p.event,
          properties: {
            upload_session_id: p.upload_session_id,
            ...p.metadata
          },
          timestamp: p.timestamp
        }));
        await this.client.post("/v1/analytics/v2/events/batch", { events }).catch(() => {
        });
      }
      if (debugLogs.length > 0) {
        await this.logger.logBatch(debugLogs).catch(() => {
        });
      }
    } catch {
    } finally {
      this.flushing = false;
    }
  }
  /** Stop the flush timer and drain remaining events. */
  async destroy() {
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flush();
  }
  startFlushTimer() {
    if (typeof setInterval !== "undefined") {
      this.flushTimer = setInterval(() => {
        this.flush();
      }, this.config.flushIntervalMs);
      if (this.flushTimer && typeof this.flushTimer === "object" && "unref" in this.flushTimer) {
        this.flushTimer.unref();
      }
    }
  }
  /** Send a log entry to the logger service (fire-and-forget) */
  sendToLogger(payload, severity) {
    this.logger.log({
      service: "storage.upload",
      severity,
      message: `Upload ${payload.event}: session=${payload.upload_session_id}`,
      metadata: {
        upload_session_id: payload.upload_session_id,
        event: payload.event,
        ...payload.metadata
      },
      trace_id: payload.upload_session_id
    }).catch(() => {
    });
  }
};
function generateUploadSessionId() {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `us_${timestamp}_${random}`;
}

// src/services/storage.ts
var RETRY_DELAYS = [0, 1e3, 3e3];
var RETRYABLE_STATUS_CODES2 = /* @__PURE__ */ new Set([500, 502, 503, 504]);
var NON_RETRYABLE_STATUS_CODES = /* @__PURE__ */ new Set([400, 403, 404, 413]);
var DEFAULT_STALL_TIMEOUT_MS = 45e3;
var SLOW_NETWORK_STALL_TIMEOUT_MS = 9e4;
var MULTIPART_THRESHOLD = 8 * 1024 * 1024;
var MULTIPART_THRESHOLD_SLOW = 4 * 1024 * 1024;
function buildVisibilityWire(options) {
  if (!options) return {};
  if (options.visibility) {
    return {
      visibility: options.visibility,
      // Legacy field for old storage instances that haven't deployed
      // the tristate handler yet — omit `is_public` for the
      // `anonymous_visible` case so an old server that doesn't know
      // the new value at least falls through to its own default
      // rather than mis-treating it as `app_public`.
      ...options.visibility === "private" ? { is_public: false } : options.visibility === "app_public" ? { is_public: true } : {}
    };
  }
  if (typeof options.isPublic === "boolean") {
    return { is_public: options.isPublic };
  }
  return {};
}
var StorageService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/storage";
    this.telemetry = null;
  }
  // --------------------------------------------------------------------------
  // Upload (unified: direct PUT or multipart, transparent to caller)
  // --------------------------------------------------------------------------
  /**
   * Upload a file using the optimal strategy.
   *
   * Small files (< 8MB): 3-step presigned URL flow with retry + stall guard.
   * Large files (>= 8MB): Multipart with windowed presigns, resumable.
   *
   * @returns The completed file record with id, url, etc.
   */
  async upload(file, options) {
    if (options?.signal?.aborted) {
      return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
    }
    const sessionId = generateUploadSessionId();
    const telemetryEnabled = options?.telemetry !== false;
    const telemetry = telemetryEnabled ? this.getOrCreateTelemetry() : null;
    const startTime = Date.now();
    telemetry?.emit(sessionId, "upload.started", {
      size_bytes: file.size,
      content_type: file.type,
      strategy: this.shouldUseMultipart(file, options) ? "multipart" : "direct",
      network_type: getNetworkEffectiveType2()
    });
    try {
      let uploadFile = file;
      if (!options?.skipCompression && typeof window !== "undefined") {
        const compressed = await this.maybeCompress(file, options?.compression, sessionId, telemetry);
        if (compressed) uploadFile = compressed;
      }
      if (this.shouldUseMultipart(uploadFile, options)) {
        return await this.uploadMultipart(uploadFile, options, sessionId, telemetry);
      }
      return await this.uploadDirect(uploadFile, options, sessionId, telemetry);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      telemetry?.emit(sessionId, "upload.failed", { error: message, duration_ms: Date.now() - startTime });
      return { data: null, error: { code: "upload_error", message, status: 0 } };
    }
  }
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
  async uploadPrivate(file, options) {
    const result = await this.upload(file, {
      ...options,
      isPublic: false,
      skipCompression: true
    });
    if (result.data && result.data.is_public === true) {
      return {
        data: null,
        error: {
          code: "visibility_violation",
          message: "Storage returned is_public=true for an uploadPrivate() call. This usually indicates a server-side bug or an admin override; the caller asked for a private upload.",
          status: 0
        }
      };
    }
    return result;
  }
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
  async uploadAnonymous(file, options) {
    return this.upload(file, {
      ...options,
      visibility: "anonymous_visible"
    });
  }
  // --------------------------------------------------------------------------
  // Direct Upload (3-step with retry + stall)
  // --------------------------------------------------------------------------
  async uploadDirect(file, options, sessionId, telemetry) {
    const directStart = Date.now();
    const requestOpts = this.withSessionHeader(sessionId, options);
    const filename = options?.filename || file.name || "file";
    const initResult = await this.post(
      "/signed-url/upload",
      {
        filename,
        content_type: file.type || "application/octet-stream",
        size_bytes: file.size,
        ...buildVisibilityWire(options),
        metadata: options?.metadata
      },
      requestOpts
    );
    if (initResult.error) {
      telemetry?.emit(sessionId, "upload.failed", { step: "presign", error: initResult.error.message });
      return { data: null, error: initResult.error };
    }
    const { file_id, upload_url, completion_token } = initResult.data;
    const uploadResult = await this.uploadToPresignedUrlWithRetry(
      upload_url,
      file,
      options?.onProgress,
      options?.signal,
      sessionId,
      telemetry
    );
    if (uploadResult.error) {
      if (uploadResult.error.code === "upload_stalled") {
        telemetry?.emit(sessionId, "upload.stalled", { step: "s3_put", file_id });
      }
      telemetry?.emit(sessionId, "upload.failed", {
        step: "s3_put",
        error: uploadResult.error.message,
        file_id,
        reason: uploadResult.error.code
      });
      await this.reportUploadFailureBestEffort(
        {
          fileId: file_id,
          completionToken: completion_token,
          step: "s3_put",
          errorCode: uploadResult.error.code,
          errorMessage: uploadResult.error.message,
          httpStatus: uploadResult.error.status || void 0,
          attempt: asNumber2(uploadResult.error.details?.attempt),
          diagnostics: {
            ...getUploadEnvironmentDiagnostics(),
            ...uploadResult.error.details || {}
          }
        },
        requestOpts
      );
      return { data: null, error: uploadResult.error };
    }
    const completeResult = await this.post(
      "/signed-url/complete",
      {
        file_id,
        completion_token
      },
      requestOpts
    );
    if (completeResult.error) {
      telemetry?.emit(sessionId, "upload.failed", {
        step: "complete",
        error: completeResult.error.message,
        file_id,
        duration_ms: Date.now() - directStart
      });
      await this.reportUploadFailureBestEffort(
        {
          fileId: file_id,
          completionToken: completion_token,
          step: "complete",
          errorCode: completeResult.error.code,
          errorMessage: completeResult.error.message,
          httpStatus: completeResult.error.status || void 0,
          diagnostics: {
            ...getUploadEnvironmentDiagnostics(),
            duration_ms: Date.now() - directStart
          }
        },
        requestOpts
      );
      return { data: null, error: completeResult.error };
    }
    telemetry?.emit(sessionId, "upload.completed", {
      file_id,
      size_bytes: file.size,
      duration_ms: Date.now() - directStart
    });
    const d = completeResult.data;
    return {
      data: {
        id: d.file_id,
        filename: d.filename,
        content_type: d.content_type,
        size_bytes: d.size_bytes,
        url: d.url,
        // Surface visibility + cdn_url all the way out so callers
        // can branch on visibility without a follow-up getInfo()
        // round-trip. Anonymous-visible callers especially need
        // `cdn_url` here to render the image immediately.
        visibility: d.visibility,
        cdn_url: d.cdn_url,
        is_public: d.visibility ? d.visibility !== "private" : void 0,
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      },
      error: null
    };
  }
  // --------------------------------------------------------------------------
  // Multipart Upload
  // --------------------------------------------------------------------------
  async uploadMultipart(file, options, sessionId, telemetry) {
    const multipartStart = Date.now();
    const requestOpts = this.withSessionHeader(sessionId, options);
    const filename = options?.filename || file.name || "file";
    telemetry?.emit(sessionId, "upload.multipart.started", { size_bytes: file.size });
    let resumeStore = null;
    let resumeData = null;
    if (options?.resume !== "off" && typeof window !== "undefined") {
      try {
        const { UploadResumeStore: UploadResumeStore2 } = await Promise.resolve().then(() => (init_upload_resume(), upload_resume_exports));
        resumeStore = new UploadResumeStore2();
        await resumeStore.open();
        const resumeKey = await UploadResumeStore2.generateResumeKey(
          this.client.getApiKey?.() || "",
          this.client.getUserId?.() || "",
          filename,
          file.size,
          file.lastModified
        );
        resumeData = await resumeStore.get(resumeKey);
        if (resumeData) {
          telemetry?.emit(sessionId, "upload.resumed", {
            original_session_id: resumeData.upload_session_id,
            completed_parts: resumeData.completed_parts.length,
            total_parts: resumeData.total_parts
          });
        }
      } catch (err) {
        telemetry?.emit(sessionId, "upload.retried", {
          step: "resume_load",
          error: err instanceof Error ? err.message : "Resume store unavailable"
        });
        resumeStore = null;
        resumeData = null;
      }
    }
    let startData;
    let completionToken;
    const completedParts = /* @__PURE__ */ new Map();
    if (resumeData) {
      startData = {
        upload_session_id: resumeData.upload_session_id,
        file_id: resumeData.file_id,
        completion_token: "",
        // will request part URLs separately
        part_size_bytes: resumeData.part_size_bytes || this.defaultChunkSize(file.size),
        total_parts: resumeData.total_parts,
        part_urls: [],
        expires_at: ""
      };
      completionToken = resumeData.completion_token;
      for (const part of resumeData.completed_parts) {
        completedParts.set(part.part_number, part.etag);
      }
    } else {
      let clientUploadKey;
      try {
        const { UploadResumeStore: UploadResumeStore2 } = await Promise.resolve().then(() => (init_upload_resume(), upload_resume_exports));
        clientUploadKey = await UploadResumeStore2.generateResumeKey(
          this.client.getApiKey?.() || "",
          this.client.getUserId?.() || "",
          filename,
          file.size,
          file.lastModified
        );
      } catch {
      }
      const startResult = await this.post(
        "/signed-url/multipart/start",
        {
          filename,
          content_type: file.type || "application/octet-stream",
          size_bytes: file.size,
          ...buildVisibilityWire(options),
          metadata: options?.metadata,
          chunk_size: options?.chunkSize,
          ...clientUploadKey ? { client_upload_key: clientUploadKey } : {}
        },
        requestOpts
      );
      if (startResult.error) {
        telemetry?.emit(sessionId, "upload.multipart.aborted", { error: startResult.error.message });
        return { data: null, error: startResult.error };
      }
      startData = startResult.data;
      completionToken = startData.completion_token;
    }
    const { upload_session_id, file_id, part_size_bytes, total_parts } = startData;
    if (resumeStore && !resumeData) {
      try {
        const { UploadResumeStore: UploadResumeStore2 } = await Promise.resolve().then(() => (init_upload_resume(), upload_resume_exports));
        const resumeKey = await UploadResumeStore2.generateResumeKey(
          this.client.getApiKey?.() || "",
          this.client.getUserId?.() || "",
          filename,
          file.size,
          file.lastModified
        );
        await resumeStore.save(resumeKey, {
          upload_session_id,
          file_id,
          completion_token: completionToken,
          total_parts,
          part_size_bytes,
          completed_parts: [],
          created_at: Date.now()
        });
      } catch (err) {
        telemetry?.emit(sessionId, "upload.retried", {
          step: "resume_save",
          error: err instanceof Error ? err.message : "Resume save failed"
        });
      }
    }
    const maxConcurrency = options?.maxConcurrency || this.defaultConcurrency();
    const availableUrls = /* @__PURE__ */ new Map();
    if (startData.part_urls.length > 0) {
      for (const pu of startData.part_urls) {
        availableUrls.set(pu.part_number, pu);
      }
    }
    const pendingParts = [];
    for (let i = 1; i <= total_parts; i++) {
      if (!completedParts.has(i)) {
        pendingParts.push(i);
      }
    }
    let uploadedCount = completedParts.size;
    let lastProgressMilestone = 0;
    const reportProgress = () => {
      const percent = Math.round(uploadedCount / total_parts * 100);
      if (options?.onProgress) {
        options.onProgress(percent);
      }
      const milestone = Math.floor(percent / 25) * 25;
      if (milestone > lastProgressMilestone && milestone < 100) {
        telemetry?.emit(sessionId, "upload.progress", {
          percent: milestone,
          uploaded_parts: uploadedCount,
          total_parts
        });
        lastProgressMilestone = milestone;
      }
    };
    reportProgress();
    let partIndex = 0;
    while (partIndex < pendingParts.length) {
      if (options?.signal?.aborted) {
        await this.abortMultipart(upload_session_id, completionToken, requestOpts);
        telemetry?.emit(sessionId, "upload.aborted", { file_id });
        await this.reportUploadFailureBestEffort(
          {
            fileId: file_id,
            completionToken,
            step: "multipart_abort",
            errorCode: "aborted",
            errorMessage: "Upload aborted",
            diagnostics: getUploadEnvironmentDiagnostics()
          },
          requestOpts
        );
        return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
      }
      const remainingUrlCount = pendingParts.slice(partIndex).filter((p) => availableUrls.has(p)).length;
      if (remainingUrlCount <= 4) {
        const neededParts = pendingParts.slice(partIndex, partIndex + 16).filter((p) => !availableUrls.has(p));
        if (neededParts.length > 0) {
          const urlResult = await this.post(
            "/signed-url/multipart/part-urls",
            { upload_session_id, part_numbers: neededParts, completion_token: completionToken },
            requestOpts
          );
          if (urlResult.data) {
            for (const pu of urlResult.data.part_urls) {
              availableUrls.set(pu.part_number, pu);
            }
          }
        }
      }
      const batch = pendingParts.slice(partIndex, partIndex + maxConcurrency);
      const batchPromises = batch.map(async (partNum) => {
        const partUrl = availableUrls.get(partNum);
        if (!partUrl) {
          const urlResult = await this.post(
            "/signed-url/multipart/part-urls",
            { upload_session_id, part_numbers: [partNum], completion_token: completionToken },
            requestOpts
          );
          if (!urlResult.data?.part_urls?.[0]) {
            return { partNum, error: "Failed to get part URL" };
          }
          availableUrls.set(partNum, urlResult.data.part_urls[0]);
        }
        const url = availableUrls.get(partNum).url;
        const start = (partNum - 1) * part_size_bytes;
        const end = Math.min(start + part_size_bytes, file.size);
        const partBlob = file.slice(start, end);
        const result = await this.uploadPartWithRetry(url, partBlob, options?.signal, partNum, sessionId, telemetry);
        if (result.error) {
          if (result.code === "upload_stalled") {
            telemetry?.emit(sessionId, "upload.stalled", { step: "multipart_part", part_number: partNum });
          }
          telemetry?.emit(sessionId, "upload.multipart.part_failed", {
            part_number: partNum,
            error: result.error,
            code: result.code
          });
          if (result.status === 403) {
            telemetry?.emit(sessionId, "upload.multipart.url_refreshed", { part_number: partNum });
            const refreshResult = await this.post(
              "/signed-url/multipart/part-urls",
              { upload_session_id, part_numbers: [partNum], completion_token: completionToken },
              requestOpts
            );
            if (refreshResult.data?.part_urls?.[0]) {
              availableUrls.set(partNum, refreshResult.data.part_urls[0]);
              const retryResult = await this.uploadPartWithRetry(
                refreshResult.data.part_urls[0].url,
                partBlob,
                options?.signal,
                partNum,
                sessionId,
                telemetry
              );
              if (retryResult.etag) {
                return { partNum, etag: retryResult.etag };
              }
            }
          }
          return { partNum, error: result.error };
        }
        return { partNum, etag: result.etag };
      });
      const results = await Promise.all(batchPromises);
      for (const result of results) {
        if (result.etag) {
          completedParts.set(result.partNum, result.etag);
          uploadedCount++;
          telemetry?.emit(sessionId, "upload.multipart.part_completed", { part_number: result.partNum });
          if (resumeStore) {
            try {
              const { UploadResumeStore: UploadResumeStore2 } = await Promise.resolve().then(() => (init_upload_resume(), upload_resume_exports));
              const resumeKey = await UploadResumeStore2.generateResumeKey(
                this.client.getApiKey?.() || "",
                this.client.getUserId?.() || "",
                filename,
                file.size,
                file.lastModified
              );
              await resumeStore.updatePart(resumeKey, result.partNum, result.etag);
            } catch (err) {
              telemetry?.emit(sessionId, "upload.retried", {
                step: "resume_update",
                part_number: result.partNum,
                error: err instanceof Error ? err.message : "Resume update failed"
              });
            }
          }
        } else {
          const errorMsg = result.error || "Part upload returned no ETag";
          await this.abortMultipart(upload_session_id, completionToken, requestOpts);
          telemetry?.emit(sessionId, "upload.multipart.aborted", { file_id, error: errorMsg });
          await this.reportUploadFailureBestEffort(
            {
              fileId: file_id,
              completionToken,
              step: "multipart_part",
              errorCode: "upload_error",
              errorMessage: errorMsg,
              diagnostics: {
                ...getUploadEnvironmentDiagnostics(),
                part_number: result.partNum
              }
            },
            requestOpts
          );
          return {
            data: null,
            error: { code: "upload_error", message: `Part ${result.partNum} failed: ${errorMsg}`, status: 0 }
          };
        }
      }
      reportProgress();
      partIndex += batch.length;
    }
    const parts = Array.from(completedParts.entries()).sort(([a], [b]) => a - b).map(([part_number, etag]) => ({ part_number, etag }));
    const completeResult = await this.post(
      "/signed-url/multipart/complete",
      { upload_session_id, file_id, completion_token: completionToken, parts },
      requestOpts
    );
    if (resumeStore) {
      try {
        const { UploadResumeStore: UploadResumeStore2 } = await Promise.resolve().then(() => (init_upload_resume(), upload_resume_exports));
        const resumeKey = await UploadResumeStore2.generateResumeKey(
          this.client.getApiKey?.() || "",
          this.client.getUserId?.() || "",
          filename,
          file.size,
          file.lastModified
        );
        await resumeStore.remove(resumeKey);
      } catch (err) {
        telemetry?.emit(sessionId, "upload.retried", {
          step: "resume_cleanup",
          error: err instanceof Error ? err.message : "Resume cleanup failed"
        });
      }
    }
    if (completeResult.error) {
      telemetry?.emit(sessionId, "upload.multipart.aborted", {
        file_id,
        error: completeResult.error.message,
        duration_ms: Date.now() - multipartStart
      });
      await this.reportUploadFailureBestEffort(
        {
          fileId: file_id,
          completionToken,
          step: "multipart_complete",
          errorCode: completeResult.error.code,
          errorMessage: completeResult.error.message,
          httpStatus: completeResult.error.status || void 0,
          diagnostics: {
            ...getUploadEnvironmentDiagnostics(),
            duration_ms: Date.now() - multipartStart
          }
        },
        requestOpts
      );
      return { data: null, error: completeResult.error };
    }
    telemetry?.emit(sessionId, "upload.multipart.completed", {
      file_id,
      size_bytes: file.size,
      duration_ms: Date.now() - multipartStart
    });
    telemetry?.emit(sessionId, "upload.completed", {
      file_id,
      size_bytes: file.size,
      duration_ms: Date.now() - multipartStart
    });
    options?.onProgress?.(100);
    const d = completeResult.data;
    return {
      data: {
        id: d.file_id,
        filename: d.filename,
        content_type: d.content_type,
        size_bytes: d.size_bytes,
        url: d.url,
        visibility: d.visibility,
        cdn_url: d.cdn_url,
        is_public: d.visibility ? d.visibility !== "private" : void 0,
        created_at: (/* @__PURE__ */ new Date()).toISOString()
      },
      error: null
    };
  }
  // --------------------------------------------------------------------------
  // Multipart Abort
  // --------------------------------------------------------------------------
  async abortMultipart(uploadSessionId, completionToken, requestOpts) {
    try {
      await this.post(
        "/signed-url/multipart/abort",
        {
          upload_session_id: uploadSessionId,
          ...completionToken ? { completion_token: completionToken } : {}
        },
        requestOpts
      );
    } catch {
    }
  }
  // --------------------------------------------------------------------------
  // Split Upload (server-side: presigned URL → client S3 upload → complete)
  // --------------------------------------------------------------------------
  /**
   * Get a presigned URL for direct upload to S3.
   * Use this when the browser uploads directly (with progress tracking)
   * and the server only brokers the URLs.
   *
   * Flow: server calls getUploadUrl() → returns URL to client → client PUTs to S3 → server calls completeUpload()
   */
  async getUploadUrl(filename, contentType, options, requestOptions) {
    return this.post(
      "/signed-url/upload",
      {
        filename,
        content_type: contentType,
        ...buildVisibilityWire(options),
        expires_in: options?.expiresIn ?? 3600,
        size_bytes: options?.sizeBytes,
        metadata: options?.metadata
      },
      requestOptions
    );
  }
  /**
   * Complete a presigned upload after the file has been uploaded to S3.
   * Triggers scan and makes the file available.
   */
  async completeUpload(fileId, completionToken, options, requestOptions) {
    return this.post(
      "/signed-url/complete",
      {
        file_id: fileId,
        completion_token: completionToken,
        size_bytes: options?.sizeBytes,
        checksum: options?.checksum
      },
      requestOptions
    );
  }
  /**
   * Persist a structured client-side upload failure against a file record.
   * Best used by split-upload clients that call getUploadUrl() manually.
   */
  async reportUploadFailure(params, requestOptions) {
    return this.post(
      "/signed-url/report-failure",
      {
        file_id: params.fileId,
        completion_token: params.completionToken,
        step: params.step,
        error_code: params.errorCode,
        error_message: params.errorMessage,
        http_status: params.httpStatus,
        attempt: params.attempt,
        diagnostics: params.diagnostics
      },
      requestOptions
    );
  }
  // --------------------------------------------------------------------------
  // Multipart Public API (for advanced/server-side usage)
  // --------------------------------------------------------------------------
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
  async startMultipartUpload(params, requestOptions) {
    return this.post("/signed-url/multipart/start", params, requestOptions);
  }
  /** Get presigned URLs for specific part numbers. */
  async getMultipartPartUrls(uploadSessionId, partNumbers, completionToken, requestOptions) {
    return this.post(
      "/signed-url/multipart/part-urls",
      {
        upload_session_id: uploadSessionId,
        part_numbers: partNumbers,
        ...completionToken ? { completion_token: completionToken } : {}
      },
      requestOptions
    );
  }
  /** Complete a multipart upload. */
  async completeMultipartUpload(params, requestOptions) {
    return this.post("/signed-url/multipart/complete", params, requestOptions);
  }
  /** Abort a multipart upload. */
  async abortMultipartUpload(uploadSessionId, completionToken, requestOptions) {
    return this.post(
      "/signed-url/multipart/abort",
      {
        upload_session_id: uploadSessionId,
        ...completionToken ? { completion_token: completionToken } : {}
      },
      requestOptions
    );
  }
  // --------------------------------------------------------------------------
  // File Operations
  // --------------------------------------------------------------------------
  /** Get file metadata (no signed URL). */
  async getInfo(fileId, options) {
    return this._get(`/files/${pathSegment(fileId, "fileId")}/info`, options);
  }
  /**
   * Get the calling app's storage + media settings — content policy,
   * retention, max upload size, and the per-app `media_policy`.
   *
   * `media_policy` drives release-gating in the SDK upload helpers:
   * `fast_trusted` / `safe_visible` resolve immediately on upload; the
   * `safe_public` / `moderated` / `compliance` modes await pipeline
   * completion before resolving the upload promise.
   */
  async getSettings(options) {
    return this._get("/settings", options);
  }
  /**
   * Update the calling app's storage + media settings. Admin-only on the
   * platform side (callers without the right role get 403).
   */
  async updateSettings(settings, options) {
    return this.put("/settings", settings, options);
  }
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
  async getFileStatus(fileId, options) {
    return this._get(`/files/${pathSegment(fileId, "fileId")}/status`, options);
  }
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
  async getPolicy(options) {
    return this._get(`/policy`, options);
  }
  /**
   * Get a signed view URL for inline display (img src, thumbnails).
   * Returns CloudFront signed URL (fast, ~1us) or S3 presigned fallback.
   */
  async getViewUrl(fileId, options) {
    return this.post(`/signed-url/view/${pathSegment(fileId, "fileId")}`, {}, options);
  }
  /**
   * Get signed view URLs for multiple files (batch, up to 100).
   * Single network call, returns all URLs.
   * The shared `expires_at` is a conservative lower bound — reflects the shortest-lived
   * URL in the batch. Individual URLs may remain valid longer if their files are public.
   */
  async getViewUrls(fileIds, options) {
    return this.post("/signed-url/view-batch", { file_ids: fileIds }, options);
  }
  /**
   * Get a signed download URL (Content-Disposition: attachment).
   */
  async getDownloadUrl(fileId, options) {
    return this.post(`/signed-url/download/${pathSegment(fileId, "fileId")}`, void 0, options);
  }
  /** Delete a file (soft delete). */
  async delete(fileId, options) {
    return this.del(`/files/${pathSegment(fileId, "fileId")}`, options);
  }
  /** List the current user's files (paginated). */
  async list(params, options) {
    return this.listMethod("/my-files", params, options);
  }
  /** Check file view/access status. */
  async getViewStatus(fileId, options) {
    return this._get(`/files/${pathSegment(fileId, "fileId")}/view-status`, options);
  }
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
  async updateVisibility(fileId, visibility, options) {
    const body = typeof visibility === "boolean" ? { is_public: visibility } : { visibility };
    return this.patch(
      `/files/${pathSegment(fileId, "fileId")}/visibility`,
      body,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use upload() instead */
  async uploadFile(file, options) {
    return this.upload(file, {
      isPublic: options?.is_public,
      metadata: options?.metadata,
      onProgress: options?.onProgress,
      signal: options?.signal
    });
  }
  /** @deprecated Use getInfo() instead */
  async getFile(id2) {
    return this.getInfo(id2);
  }
  /** @deprecated Use delete() instead */
  async deleteFile(id2) {
    return this.delete(id2);
  }
  /** @deprecated Use list() instead */
  async listFiles(params) {
    return this.list(params);
  }
  // --------------------------------------------------------------------------
  // Private: Upload to presigned URL with retry + stall guard
  // --------------------------------------------------------------------------
  async uploadToPresignedUrlWithRetry(url, file, onProgress, signal, sessionId, telemetry) {
    for (let attempt = 0; attempt < RETRY_DELAYS.length; attempt++) {
      if (signal?.aborted) {
        return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
      }
      if (attempt > 0) {
        const delay = RETRY_DELAYS[attempt] ?? 0;
        if (delay > 0) await sleep2(delay);
        telemetry?.emit(sessionId || "", "upload.retried", { attempt });
      }
      const result = await this.uploadToPresignedUrl(url, file, onProgress, signal);
      if (result.error) {
        result.error.details = {
          ...result.error.details || {},
          attempt: attempt + 1,
          max_attempts: RETRY_DELAYS.length
        };
      }
      if (!result.error) return result;
      if (result.error.code === "aborted") return result;
      if (result.error.status && NON_RETRYABLE_STATUS_CODES.has(result.error.status)) {
        return result;
      }
      const isRetryable = result.error.status === 0 || RETRYABLE_STATUS_CODES2.has(result.error.status);
      if (!isRetryable || attempt === RETRY_DELAYS.length - 1) {
        return result;
      }
    }
    return { data: null, error: { code: "upload_error", message: "Upload failed after retries", status: 0 } };
  }
  /**
   * Upload file directly to S3 presigned URL.
   * Uses XHR for progress tracking in browser, fetch otherwise.
   * Includes stall detection.
   */
  async uploadToPresignedUrl(url, file, onProgress, signal) {
    if (signal?.aborted) {
      return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
    }
    if (typeof XMLHttpRequest !== "undefined") {
      return this.uploadWithXHR(url, file, onProgress, signal);
    }
    const stallTimeout = DEFAULT_STALL_TIMEOUT_MS;
    const controller = new AbortController();
    let parentSignalCleanup;
    const combinedSignal = signal ? AbortSignal.any?.([
      signal,
      controller.signal
    ]) ?? (() => {
      const onAbort = () => controller.abort();
      signal.addEventListener("abort", onAbort, { once: true });
      parentSignalCleanup = () => signal.removeEventListener("abort", onAbort);
      return controller.signal;
    })() : controller.signal;
    const timer = setTimeout(() => controller.abort(), stallTimeout);
    try {
      const response = await fetch(url, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type || "application/octet-stream"
        },
        signal: combinedSignal
      });
      clearTimeout(timer);
      parentSignalCleanup?.();
      if (!response.ok) {
        const s3ErrorBody = await response.text().catch(() => "");
        return {
          data: null,
          error: {
            code: "upload_error",
            message: `S3 upload failed: ${response.status} ${response.statusText}`,
            status: response.status,
            details: {
              transport: "fetch",
              total_bytes: file.size,
              online: getOnlineStatus(),
              s3_error_body: s3ErrorBody.slice(0, 1024),
              s3_error_code: extractS3ErrorCode(s3ErrorBody)
            }
          }
        };
      }
      onProgress?.(100);
      return { data: null, error: null };
    } catch (err) {
      clearTimeout(timer);
      parentSignalCleanup?.();
      if (signal?.aborted) {
        return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
      }
      const isStall = controller.signal.aborted && !signal?.aborted;
      return {
        data: null,
        error: {
          code: isStall ? "upload_stalled" : "upload_error",
          message: isStall ? `Upload stalled (no progress for ${stallTimeout / 1e3}s)` : err instanceof Error ? err.message : "S3 upload failed",
          status: 0,
          details: {
            transport: "fetch",
            total_bytes: file.size,
            online: getOnlineStatus()
          }
        }
      };
    }
  }
  uploadWithXHR(url, file, onProgress, signal) {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      const stallTimeout = getStallTimeout();
      let stallTimer = null;
      let lastLoaded = 0;
      let totalBytes = file.size;
      const resetStallTimer = () => {
        if (stallTimer !== null) clearTimeout(stallTimer);
        stallTimer = setTimeout(() => {
          xhr.abort();
          resolve({
            data: null,
            error: {
              code: "upload_stalled",
              message: `Upload stalled (no progress for ${stallTimeout / 1e3}s)`,
              status: 0,
              details: {
                transport: "xhr",
                bytes_sent: lastLoaded,
                total_bytes: totalBytes,
                progress_percent: totalBytes > 0 ? Math.round(lastLoaded / totalBytes * 100) : void 0,
                online: getOnlineStatus()
              }
            }
          });
        }, stallTimeout);
      };
      const clearStallTimer = () => {
        if (stallTimer !== null) {
          clearTimeout(stallTimer);
          stallTimer = null;
        }
      };
      if (signal) {
        if (signal.aborted) {
          resolve({ data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } });
          return;
        }
        signal.addEventListener(
          "abort",
          () => {
            clearStallTimer();
            xhr.abort();
          },
          { once: true }
        );
      }
      xhr.upload.addEventListener("progress", (event) => {
        resetStallTimer();
        lastLoaded = event.loaded;
        totalBytes = event.total || totalBytes;
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round(event.loaded / event.total * 100));
        }
      });
      xhr.addEventListener("load", () => {
        clearStallTimer();
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.(100);
          resolve({ data: null, error: null });
        } else {
          const body = (xhr.responseText || "").slice(0, 1024);
          resolve({
            data: null,
            error: {
              code: "upload_error",
              message: `S3 upload failed: ${xhr.status}`,
              status: xhr.status,
              details: {
                transport: "xhr",
                bytes_sent: lastLoaded,
                total_bytes: totalBytes,
                progress_percent: totalBytes > 0 ? Math.round(lastLoaded / totalBytes * 100) : void 0,
                online: getOnlineStatus(),
                s3_error_body: body,
                s3_error_code: extractS3ErrorCode(body)
              }
            }
          });
        }
      });
      xhr.addEventListener("error", () => {
        clearStallTimer();
        resolve({
          data: null,
          error: {
            code: "upload_error",
            message: "S3 upload failed",
            status: 0,
            details: {
              transport: "xhr",
              bytes_sent: lastLoaded,
              total_bytes: totalBytes,
              progress_percent: totalBytes > 0 ? Math.round(lastLoaded / totalBytes * 100) : void 0,
              online: getOnlineStatus()
            }
          }
        });
      });
      xhr.addEventListener("abort", () => {
        clearStallTimer();
        if (!signal?.aborted) return;
        resolve({
          data: null,
          error: { code: "aborted", message: "Upload aborted", status: 0 }
        });
      });
      xhr.open("PUT", url);
      xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
      xhr.send(file);
      resetStallTimer();
    });
  }
  // --------------------------------------------------------------------------
  // Private: Part upload with retry
  // --------------------------------------------------------------------------
  async uploadPartWithRetry(url, blob, signal, partNumber, sessionId, telemetry) {
    for (let attempt = 0; attempt < RETRY_DELAYS.length; attempt++) {
      if (signal?.aborted) return { error: "Upload aborted", code: "aborted" };
      if (attempt > 0) {
        const delay = RETRY_DELAYS[attempt] ?? 0;
        if (delay > 0) await sleep2(delay);
        telemetry?.emit(sessionId || "", "upload.retried", { attempt, part_number: partNumber });
      }
      const controller = new AbortController();
      let partSignalCleanup;
      const combinedSignal = signal ? AbortSignal.any?.([
        signal,
        controller.signal
      ]) ?? (() => {
        const onAbort = () => controller.abort();
        signal.addEventListener("abort", onAbort, { once: true });
        partSignalCleanup = () => signal.removeEventListener("abort", onAbort);
        return controller.signal;
      })() : controller.signal;
      const timer = setTimeout(() => controller.abort(), DEFAULT_STALL_TIMEOUT_MS);
      try {
        const response = await fetch(url, {
          method: "PUT",
          body: blob,
          signal: combinedSignal
        });
        clearTimeout(timer);
        partSignalCleanup?.();
        if (response.ok) {
          const etag = response.headers.get("etag");
          if (!etag) {
            if (attempt === RETRY_DELAYS.length - 1) {
              return { error: "Part upload succeeded but ETag missing \u2014 cannot verify integrity", code: "s3_error" };
            }
            continue;
          }
          return { etag };
        }
        const body = await response.text().catch(() => "");
        const s3ErrorCode = extractS3ErrorCode(body);
        if (NON_RETRYABLE_STATUS_CODES.has(response.status)) {
          return {
            error: `Part upload failed: ${response.status}${s3ErrorCode ? ` (${s3ErrorCode})` : ""}`,
            status: response.status,
            code: response.status === 403 ? "s3_signature_error" : "s3_error"
          };
        }
        if (attempt === RETRY_DELAYS.length - 1) {
          return {
            error: `Part upload failed after retries: ${response.status}${s3ErrorCode ? ` (${s3ErrorCode})` : ""}`,
            status: response.status,
            code: "s3_error"
          };
        }
      } catch (err) {
        clearTimeout(timer);
        partSignalCleanup?.();
        if (signal?.aborted) return { error: "Upload aborted", code: "aborted" };
        const isStall = controller.signal.aborted && !signal?.aborted;
        if (attempt === RETRY_DELAYS.length - 1) {
          return {
            error: isStall ? `Part upload stalled (no progress for ${DEFAULT_STALL_TIMEOUT_MS / 1e3}s)` : err instanceof Error ? err.message : "Part upload failed",
            code: isStall ? "upload_stalled" : "network_error"
          };
        }
      }
    }
    return { error: "Part upload failed after retries", code: "network_error" };
  }
  // --------------------------------------------------------------------------
  // Private: Helpers
  // --------------------------------------------------------------------------
  shouldUseMultipart(file, options) {
    if (options?.forceMultipart) return true;
    const threshold = isSlowNetwork() ? MULTIPART_THRESHOLD_SLOW : MULTIPART_THRESHOLD;
    return file.size >= threshold;
  }
  defaultChunkSize(fileSize) {
    if (fileSize > 512 * 1024 * 1024) return 16 * 1024 * 1024;
    const effectiveType = getNetworkEffectiveType2();
    if (effectiveType === "slow-2g" || effectiveType === "2g") return 5 * 1024 * 1024;
    if (effectiveType === "3g") return 5 * 1024 * 1024;
    return 8 * 1024 * 1024;
  }
  defaultConcurrency() {
    const effectiveType = getNetworkEffectiveType2();
    if (effectiveType === "slow-2g" || effectiveType === "2g") return 1;
    if (effectiveType === "3g") return 2;
    return 4;
  }
  async maybeCompress(file, config, sessionId, telemetry) {
    try {
      const { maybeCompressImage: maybeCompressImage2 } = await Promise.resolve().then(() => (init_upload_compression(), upload_compression_exports));
      return await maybeCompressImage2(file, config, sessionId, telemetry);
    } catch {
      return null;
    }
  }
  async reportUploadFailureBestEffort(params, requestOptions) {
    try {
      await this.reportUploadFailure(params, requestOptions);
    } catch {
    }
  }
  getOrCreateTelemetry() {
    if (!this.telemetry) {
      this.telemetry = new UploadTelemetry(this.client);
    }
    return this.telemetry;
  }
  /** Build RequestOptions with X-Upload-Session-Id header for cross-boundary correlation */
  withSessionHeader(sessionId, options) {
    const headers = { "X-Upload-Session-Id": sessionId };
    if (options?.clientContext) {
      return { clientContext: options.clientContext, headers };
    }
    return { headers };
  }
  /**
   * Use ServiceModule's list method but with a cleaner name internally
   * (can't call protected `list` from public method with same name).
   */
  listMethod(path, params, options) {
    return super._list(path, params, options);
  }
};
function sleep2(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function getStallTimeout() {
  return isSlowNetwork() ? SLOW_NETWORK_STALL_TIMEOUT_MS : DEFAULT_STALL_TIMEOUT_MS;
}
function isSlowNetwork() {
  const effectiveType = getNetworkEffectiveType2();
  return effectiveType === "slow-2g" || effectiveType === "2g" || effectiveType === "3g";
}
function getNetworkEffectiveType2() {
  if (typeof navigator !== "undefined" && "connection" in navigator) {
    const conn = navigator.connection;
    return conn?.effectiveType || "4g";
  }
  return "4g";
}
function getOnlineStatus() {
  if (typeof navigator === "undefined") return void 0;
  return navigator.onLine;
}
function getUploadEnvironmentDiagnostics() {
  const diagnostics = {
    network_type: getNetworkEffectiveType2(),
    online: getOnlineStatus()
  };
  if (typeof navigator !== "undefined") {
    const nav = navigator;
    if (typeof nav.hardwareConcurrency === "number") {
      diagnostics.hardware_concurrency = nav.hardwareConcurrency;
    }
    if (typeof nav.deviceMemory === "number") {
      diagnostics.device_memory_gb = nav.deviceMemory;
    }
    if (nav.connection?.downlink != null) {
      diagnostics.downlink_mbps = nav.connection.downlink;
    }
    if (nav.connection?.rtt != null) {
      diagnostics.rtt_ms = nav.connection.rtt;
    }
  }
  if (typeof document !== "undefined") {
    diagnostics.visibility_state = document.visibilityState;
  }
  return diagnostics;
}
function asNumber2(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : void 0;
}
function extractS3ErrorCode(body) {
  if (!body) return void 0;
  const m = body.match(/<Code>([^<]+)<\/Code>/);
  return m ? m[1] : void 0;
}

// src/index.ts
init_upload_resume();

// src/services/upload-strategy.ts
var MULTIPART_THRESHOLD2 = 8 * 1024 * 1024;
var MULTIPART_THRESHOLD_SLOW2 = 1 * 1024 * 1024;
var DEFAULT_STALL_TIMEOUT_MS2 = 45e3;
var SLOW_STALL_TIMEOUT_MS = 9e4;
var CHUNK_SIZES = {
  "slow-2g": 5 * 1024 * 1024,
  "2g": 5 * 1024 * 1024,
  "3g": 5 * 1024 * 1024,
  "4g": 8 * 1024 * 1024,
  unknown: 8 * 1024 * 1024
};
var LARGE_FILE_CHUNK_SIZE = 16 * 1024 * 1024;
var CONCURRENCY = {
  "slow-2g": 1,
  "2g": 1,
  "3g": 2,
  "4g": 4,
  unknown: 4
};
function resolveStrategy(fileSize, overrides) {
  const network = detectNetworkClass();
  const isSlowNetwork2 = network === "slow-2g" || network === "2g" || network === "3g";
  const threshold = isSlowNetwork2 ? MULTIPART_THRESHOLD_SLOW2 : MULTIPART_THRESHOLD2;
  const strategy = overrides?.forceMultipart || fileSize >= threshold ? "multipart" : "direct";
  const chunkSize = overrides?.chunkSize || (fileSize > 512 * 1024 * 1024 ? LARGE_FILE_CHUNK_SIZE : CHUNK_SIZES[network]);
  const concurrency = overrides?.concurrency || adaptConcurrency(network);
  const stallTimeoutMs = isSlowNetwork2 ? SLOW_STALL_TIMEOUT_MS : DEFAULT_STALL_TIMEOUT_MS2;
  return { strategy, chunkSize, concurrency, stallTimeoutMs };
}
function detectNetworkClass() {
  if (typeof navigator === "undefined") return "unknown";
  const conn = navigator.connection;
  if (!conn) return "unknown";
  const effectiveType = conn.effectiveType;
  if (effectiveType === "slow-2g") return "slow-2g";
  if (effectiveType === "2g") return "2g";
  if (effectiveType === "3g") return "3g";
  if (effectiveType === "4g") return "4g";
  return "unknown";
}
function getMeasuredBandwidthMbps() {
  if (typeof navigator === "undefined") return null;
  const conn = navigator.connection;
  return conn?.downlink ?? null;
}
function adaptConcurrency(network) {
  const bandwidth = getMeasuredBandwidthMbps();
  if (bandwidth === null) return CONCURRENCY[network];
  if (bandwidth < 0.5) return 1;
  if (bandwidth < 2) return 2;
  if (bandwidth < 10) return 3;
  return 5;
}

// src/services/upload-engine.ts
var DEFAULT_CONFIG = {
  multipartEnabled: true,
  multipartAllowlist: [],
  telemetry: {}
};
function createUploadPlan(fileSize, contentType, options = {}, engineConfig = {}) {
  const config = { ...DEFAULT_CONFIG, ...engineConfig };
  const multipartAllowed = config.multipartEnabled && (config.multipartAllowlist.length === 0 || options.appId != null && config.multipartAllowlist.includes(options.appId));
  const resolved = resolveStrategy(fileSize, {
    forceMultipart: multipartAllowed && options.forceMultipart,
    chunkSize: options.chunkSize,
    concurrency: options.maxConcurrency
  });
  const strategy = resolved.strategy === "multipart" && !multipartAllowed ? "direct" : resolved.strategy;
  const isBrowser = typeof window !== "undefined";
  const isCompressibleType = contentType.startsWith("image/") && !contentType.includes("gif") && !contentType.includes("svg") && !contentType.includes("webp") && !contentType.includes("avif");
  const shouldCompress = isBrowser && !options.skipCompression && isCompressibleType && fileSize >= 100 * 1024;
  const shouldResume = isBrowser && strategy === "multipart" && options.resume !== "off";
  const totalParts = strategy === "multipart" ? Math.ceil(fileSize / resolved.chunkSize) : 1;
  return {
    strategy,
    chunkSize: resolved.chunkSize,
    concurrency: resolved.concurrency,
    stallTimeoutMs: resolved.stallTimeoutMs,
    shouldCompress,
    shouldResume,
    totalParts
  };
}
function calculateTotalParts(fileSize, chunkSize) {
  return Math.ceil(fileSize / chunkSize);
}
function getPartRange(partNumber, chunkSize, totalSize) {
  const start = (partNumber - 1) * chunkSize;
  const end = Math.min(start + chunkSize, totalSize);
  return { start, end, size: end - start };
}

// src/services/upload-to-s3.ts
var DEFAULT_RETRY_DELAYS = [0, 1e3, 3e3];
var DEFAULT_STALL_TIMEOUT_MS3 = 45e3;
var DEFAULT_CONCURRENCY = 3;
var FATAL_S3_STATUS = /* @__PURE__ */ new Set([400, 403, 404, 411, 412, 413, 415]);
var MAX_ERROR_BODY_BYTES = 1024;
async function uploadSingleToS3(url, file, options) {
  const maxRetries = options?.maxRetries ?? 3;
  const retryDelays = DEFAULT_RETRY_DELAYS.slice(0, maxRetries);
  const stallTimeout = options?.stallTimeoutMs ?? DEFAULT_STALL_TIMEOUT_MS3;
  let lastFailure = null;
  for (let attempt = 0; attempt < retryDelays.length; attempt++) {
    if (attempt > 0) {
      await sleep3(retryDelays[attempt] || 1e3);
    }
    if (options?.signal?.aborted) {
      return { success: false, error: "Upload aborted", code: "aborted" };
    }
    const result = await doSinglePut(url, file, options?.onProgress, options?.signal, stallTimeout);
    if (result.kind === "success") return { success: true };
    if (result.kind === "abort") return { success: false, error: "Upload aborted", code: "aborted" };
    lastFailure = result;
    if (result.kind === "fatal") {
      return {
        success: false,
        error: `S3 rejected upload: ${result.status} ${result.code}`,
        status: result.status,
        code: result.code,
        s3ErrorBody: result.body
      };
    }
  }
  return {
    success: false,
    error: lastFailure?.kind === "stall" ? "Upload stalled after retries" : "Upload failed after retries",
    status: lastFailure && "status" in lastFailure ? lastFailure.status : void 0,
    code: lastFailure?.kind === "stall" ? "stalled" : lastFailure && "code" in lastFailure ? lastFailure.code : "network_error",
    s3ErrorBody: lastFailure && "body" in lastFailure ? lastFailure.body : void 0
  };
}
function classifyS3Status(status) {
  if (status === 403) return { fatal: true, code: "s3_signature_error" };
  if (FATAL_S3_STATUS.has(status)) return { fatal: true, code: "s3_client_error" };
  if (status >= 500) return { fatal: false, code: "s3_server_error" };
  return { fatal: false, code: "s3_transient_error" };
}
function doSinglePut(url, file, onProgress, signal, stallTimeoutMs) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let stallTimer = null;
    let resolved = false;
    const settle = (r) => {
      if (resolved) return;
      resolved = true;
      if (stallTimer) clearTimeout(stallTimer);
      resolve(r);
    };
    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      if (stallTimeoutMs) {
        stallTimer = setTimeout(() => {
          xhr.abort();
          settle({ kind: "stall" });
        }, stallTimeoutMs);
      }
    };
    xhr.upload.addEventListener("progress", (e) => {
      resetStallTimer();
      if (e.lengthComputable && onProgress) {
        onProgress({
          loaded: e.loaded,
          total: e.total,
          percentage: Math.round(e.loaded / e.total * 100)
        });
      }
    });
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        settle({ kind: "success" });
        return;
      }
      const body = (xhr.responseText || "").slice(0, MAX_ERROR_BODY_BYTES);
      const { fatal, code } = classifyS3Status(xhr.status);
      settle({ kind: fatal ? "fatal" : "retry", status: xhr.status, code, body });
    });
    xhr.addEventListener("error", () => settle({ kind: "retry", code: "network_error" }));
    xhr.addEventListener("abort", () => {
      if (!resolved) settle({ kind: "retry", code: "aborted_unexpected" });
    });
    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          try {
            xhr.abort();
          } catch {
          }
          settle({ kind: "abort" });
        },
        { once: true }
      );
    }
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    resetStallTimer();
    xhr.send(file);
  });
}
async function uploadMultipartToS3(file, config, options) {
  const { partSizeBytes, totalParts, partUrls: initialPartUrls, fetchMoreUrls } = config;
  const concurrency = options?.concurrency ?? DEFAULT_CONCURRENCY;
  const maxRetries = options?.maxRetries ?? 3;
  const stallTimeoutMs = options?.stallTimeoutMs;
  const completedParts = [];
  const availableUrls = /* @__PURE__ */ new Map();
  for (const pu of initialPartUrls) {
    availableUrls.set(pu.partNumber, pu.url);
  }
  let totalUploaded = 0;
  for (let i = 0; i < totalParts; i += concurrency) {
    if (options?.signal?.aborted) {
      return { success: false, error: "Upload aborted" };
    }
    const batchPartNumbers = [];
    for (let j = i; j < Math.min(i + concurrency, totalParts); j++) {
      batchPartNumbers.push(j + 1);
    }
    const missingUrls = batchPartNumbers.filter((p) => !availableUrls.has(p));
    if (missingUrls.length > 0 && fetchMoreUrls) {
      const fetched = await fetchMoreUrls(missingUrls);
      if (fetched) {
        for (const pu of fetched) availableUrls.set(pu.partNumber, pu.url);
      }
    }
    const results = await Promise.all(
      batchPartNumbers.map(async (partNum) => {
        const url = availableUrls.get(partNum);
        if (!url) return { partNum, error: "No URL available" };
        const start = (partNum - 1) * partSizeBytes;
        const end = Math.min(start + partSizeBytes, file.size);
        const blob = file.slice(start, end);
        let result = await uploadPartWithRetry(url, blob, partNum, maxRetries, options?.signal, stallTimeoutMs);
        if ("error" in result && fetchMoreUrls && (result.code === "s3_signature_error" || result.refreshable)) {
          const freshUrls = await fetchMoreUrls([partNum]);
          if (freshUrls?.[0]) {
            availableUrls.set(partNum, freshUrls[0].url);
            result = await uploadPartWithRetry(
              freshUrls[0].url,
              blob,
              partNum,
              maxRetries,
              options?.signal,
              stallTimeoutMs
            );
          }
        }
        if ("etag" in result) {
          totalUploaded += end - start;
          options?.onProgress?.({
            loaded: totalUploaded,
            total: file.size,
            percentage: Math.round(totalUploaded / file.size * 100)
          });
          return { partNum, etag: result.etag };
        }
        return {
          partNum,
          error: result.error,
          status: result.status,
          code: result.code,
          body: result.body
        };
      })
    );
    for (const result of results) {
      if ("error" in result) {
        const detail = result.status ? ` (HTTP ${result.status} ${result.code ?? ""})` : "";
        return {
          success: false,
          error: `Part ${result.partNum}: ${result.error}${detail}`,
          status: result.status,
          code: result.code,
          s3ErrorBody: result.body
        };
      }
      completedParts.push({ partNumber: result.partNum, etag: result.etag });
    }
  }
  return {
    success: true,
    parts: completedParts.sort((a, b) => a.partNumber - b.partNumber)
  };
}
async function uploadPartWithRetry(url, blob, _partNumber, maxRetries, signal, stallTimeoutMs) {
  const retryDelays = DEFAULT_RETRY_DELAYS.slice(0, maxRetries);
  let lastFailure = {
    error: "Part upload failed",
    code: "network_error",
    refreshable: false
  };
  for (let attempt = 0; attempt < retryDelays.length; attempt++) {
    if (attempt > 0) await sleep3(retryDelays[attempt] || 1e3);
    if (signal?.aborted) {
      return { error: "Upload aborted", code: "aborted", refreshable: false };
    }
    const result = await doPartPut(url, blob, signal, stallTimeoutMs);
    if (result.kind === "success") return { etag: result.etag };
    if (result.kind === "abort") {
      return { error: "Upload aborted", code: "aborted", refreshable: false };
    }
    if (result.kind === "stall") {
      lastFailure = { error: "Part stalled", code: "stalled", refreshable: false };
      continue;
    }
    lastFailure = {
      error: `Part HTTP ${result.status ?? "network"}`,
      status: result.status,
      code: result.code ?? "network_error",
      body: result.body,
      refreshable: !!result.refreshable
    };
    if (result.refreshable) return lastFailure;
    if (result.kind === "fatal") return lastFailure;
  }
  return { ...lastFailure, error: `Part upload failed after retries: ${lastFailure.error}` };
}
function doPartPut(url, blob, signal, stallTimeoutMs) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let stallTimer = null;
    let resolved = false;
    const settle = (result) => {
      if (resolved) return;
      resolved = true;
      if (stallTimer) clearTimeout(stallTimer);
      resolve(result);
    };
    const resetStallTimer = () => {
      if (stallTimer) clearTimeout(stallTimer);
      if (stallTimeoutMs) {
        stallTimer = setTimeout(() => {
          xhr.abort();
          settle({ kind: "stall" });
        }, stallTimeoutMs);
      }
    };
    xhr.upload.addEventListener("progress", () => resetStallTimer());
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        const etag = xhr.getResponseHeader("etag");
        if (etag) {
          settle({ kind: "success", etag });
        } else {
          settle({
            kind: "retry",
            status: xhr.status,
            code: "s3_missing_etag",
            body: (xhr.responseText || "").slice(0, MAX_ERROR_BODY_BYTES)
          });
        }
        return;
      }
      const body = (xhr.responseText || "").slice(0, MAX_ERROR_BODY_BYTES);
      const { fatal, code } = classifyS3Status(xhr.status);
      const refreshable = xhr.status === 403;
      settle({
        kind: refreshable ? "retry" : fatal ? "fatal" : "retry",
        status: xhr.status,
        code,
        body,
        refreshable
      });
    });
    xhr.addEventListener("error", () => settle({ kind: "retry", code: "network_error" }));
    xhr.addEventListener("abort", () => {
      if (!resolved) settle({ kind: "abort" });
    });
    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          try {
            xhr.abort();
          } catch {
          }
          settle({ kind: "abort" });
        },
        { once: true }
      );
    }
    xhr.open("PUT", url);
    resetStallTimer();
    xhr.send(blob);
  });
}
function sleep3(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

// src/services/realtime.ts
var DEFAULT_RECONNECT_BASE_MS = 1e3;
var MAX_RECONNECT_MS = 3e4;
var HEARTBEAT_INTERVAL_MS = 3e4;
var TICKET_FETCH_TIMEOUT_MS = 1e4;
var CONNECT_WATCHDOG_MS = 2e4;
var LIVENESS_TIMEOUT_MS = 75e3;
var RealtimeService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/realtime";
    this.ws = null;
    this.usedTicketAuth = false;
    this.subscriptions = /* @__PURE__ */ new Map();
    this.presenceCallbacks = /* @__PURE__ */ new Map();
    this.statusCallbacks = /* @__PURE__ */ new Set();
    this._status = "disconnected";
    this.reconnectAttempt = 0;
    this.reconnectTimer = null;
    this.heartbeatTimer = null;
    this.connectWatchdogTimer = null;
    this.authenticated = false;
    this.lastInboundAt = 0;
    this.wakeHandler = null;
    this.visibilityHandler = null;
  }
  /** Current connection status */
  get status() {
    return this._status;
  }
  // --------------------------------------------------------------------------
  // Subscribe / Unsubscribe
  // --------------------------------------------------------------------------
  /**
   * Subscribe to a channel. Connects WebSocket on first call.
   * Returns an unsubscribe function.
   */
  subscribe(channel, callback) {
    if (!this.subscriptions.has(channel)) {
      this.subscriptions.set(channel, /* @__PURE__ */ new Set());
    }
    this.subscriptions.get(channel).add(callback);
    if (this._status === "disconnected") {
      this.connect();
    } else if (this.authenticated) {
      this.sendWs({ type: "subscribe", channel });
    }
    return () => {
      const subs = this.subscriptions.get(channel);
      if (subs) {
        subs.delete(callback);
        if (subs.size === 0) {
          this.subscriptions.delete(channel);
          if (this.ws?.readyState === WebSocket.OPEN) {
            this.sendWs({ type: "unsubscribe", channel });
          }
        }
      }
    };
  }
  // --------------------------------------------------------------------------
  // Publish
  // --------------------------------------------------------------------------
  /** Publish data to a channel via WebSocket. */
  publish(channel, data) {
    if (this._status !== "connected" || !this.authenticated) {
      throw new Error("Cannot publish: not connected");
    }
    this.sendWs({ type: "publish", channel, data });
  }
  // --------------------------------------------------------------------------
  // Presence
  // --------------------------------------------------------------------------
  /** Join a presence channel with optional user data. */
  joinPresence(channel, userData) {
    if (this._status !== "connected") {
      throw new Error("Cannot join presence: not connected");
    }
    this.sendWs({ type: "presence_join", channel, user_data: userData });
  }
  /** Leave a presence channel. */
  leavePresence(channel) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.sendWs({ type: "presence_leave", channel });
    }
  }
  /** Listen for presence events on a channel. Returns unsubscribe function. */
  onPresence(channel, callback) {
    if (!this.presenceCallbacks.has(channel)) {
      this.presenceCallbacks.set(channel, /* @__PURE__ */ new Set());
    }
    this.presenceCallbacks.get(channel).add(callback);
    return () => {
      const cbs = this.presenceCallbacks.get(channel);
      if (cbs) {
        cbs.delete(callback);
        if (cbs.size === 0) this.presenceCallbacks.delete(channel);
      }
    };
  }
  // --------------------------------------------------------------------------
  // Server-side broadcast (HTTP endpoints)
  // --------------------------------------------------------------------------
  /** Broadcast to all connections for this application. */
  async broadcast(event, data, options) {
    return this.post("/broadcast", { event, data }, options);
  }
  /** Broadcast to a specific channel. */
  async broadcastToChannel(channel, event, data, options) {
    return this.post(
      `/broadcast/channel/${pathSegment(channel, "channel")}`,
      { event, data },
      options
    );
  }
  /** Send to a specific user's connections. */
  async sendToUser(userId, event, data, options) {
    return this.post(`/broadcast/user/${pathSegment(userId, "userId")}`, { event, data }, options);
  }
  // --------------------------------------------------------------------------
  // Connection Lifecycle
  // --------------------------------------------------------------------------
  /** Listen for connection status changes. */
  onStatusChange(callback) {
    this.statusCallbacks.add(callback);
    return () => {
      this.statusCallbacks.delete(callback);
    };
  }
  /** Disconnect and clean up all subscriptions. */
  disconnect() {
    this.clearTimers();
    this.removeWakeListeners();
    this.subscriptions.clear();
    this.presenceCallbacks.clear();
    this.statusCallbacks.clear();
    this.authenticated = false;
    this.reconnectAttempt = 0;
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    this.setStatus("disconnected");
  }
  // --------------------------------------------------------------------------
  // Private: WebSocket management
  // --------------------------------------------------------------------------
  connect() {
    if (this._status === "connecting" || this._status === "connected") return;
    this.setStatus(this.reconnectAttempt > 0 ? "reconnecting" : "connecting");
    this.installWakeListeners();
    this.clearConnectWatchdog();
    this.connectWatchdogTimer = setTimeout(() => {
      this.connectWatchdogTimer = null;
      if (this._status !== "connected") {
        this.teardownSocket();
        this.scheduleReconnect();
      }
    }, CONNECT_WATCHDOG_MS);
    this.fetchTicketAndConnect();
  }
  async fetchTicketAndConnect() {
    const baseUrl = this.client.getBaseUrl();
    const realtimeUrl = this.client.getRealtimeUrl();
    try {
      const headers = { "Content-Type": "application/json" };
      const apiKey = this.client.getApiKey();
      if (apiKey) headers["x-api-key"] = apiKey;
      const token = this.client.getSessionToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
      const abort = new AbortController();
      const abortTimer = setTimeout(() => abort.abort(), TICKET_FETCH_TIMEOUT_MS);
      let ticketRes;
      try {
        ticketRes = await fetch(`${baseUrl}/v1/realtime/ws/ticket`, {
          method: "POST",
          headers,
          signal: abort.signal
        });
      } finally {
        clearTimeout(abortTimer);
      }
      let wsUrl;
      if (ticketRes.ok) {
        const ticketData = await ticketRes.json();
        const ticket = ticketData.ticket;
        if (typeof ticket !== "string" || !ticket) throw new Error("Missing realtime ticket");
        wsUrl = realtimeUrl.replace(/^http/, "ws") + `/v1/realtime/ws?ticket=${encodeURIComponent(ticket)}`;
        this.usedTicketAuth = true;
      } else {
        if (this.client.requiresRealtimeTicket()) throw new Error("Realtime ticket required");
        wsUrl = realtimeUrl.replace(/^http/, "ws") + "/v1/realtime/ws";
        this.usedTicketAuth = false;
      }
      this.ws = new WebSocket(wsUrl);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws.onopen = () => {
      this.reconnectAttempt = 0;
      this.lastInboundAt = Date.now();
      if (!this.usedTicketAuth) {
        this.authenticate();
      }
      this.startHeartbeat();
      if (this.usedTicketAuth) {
        setTimeout(() => {
          if (!this.authenticated) {
            this.authenticated = true;
            this.setStatus("connected");
            for (const channel of this.subscriptions.keys()) {
              this.sendWs({ type: "subscribe", channel });
            }
          }
        }, 2e3);
      }
    };
    this.ws.onmessage = (event) => {
      this.lastInboundAt = Date.now();
      try {
        const msg = JSON.parse(event.data);
        this.handleMessage(msg);
      } catch {
      }
    };
    this.ws.onclose = () => {
      this.authenticated = false;
      this.clearHeartbeat();
      this.scheduleReconnect();
    };
    this.ws.onerror = () => {
    };
  }
  authenticate() {
    const token = this.client.getSessionToken();
    const appId = this.client.getApplicationId();
    this.sendWs({
      type: "auth",
      token: token || void 0,
      app_id: appId || void 0
    });
  }
  handleMessage(msg) {
    const type = msg.type;
    switch (type) {
      case "auth_success":
        this.authenticated = true;
        this.setStatus("connected");
        for (const channel of this.subscriptions.keys()) {
          this.sendWs({ type: "subscribe", channel });
        }
        break;
      case "subscribed":
        break;
      case "message":
        this.dispatchMessage(msg.channel, msg.data);
        break;
      case "error":
        break;
      case "reconnect":
        this.reconnectAttempt = 0;
        this.forceReconnect();
        break;
      case "presence_state":
        this.dispatchPresence({
          type: "state",
          channel: msg.channel,
          members: msg.members
        });
        break;
      case "presence_join":
        this.dispatchPresence({
          type: "join",
          channel: msg.channel,
          user: msg.user
        });
        break;
      case "presence_leave":
        this.dispatchPresence({
          type: "leave",
          channel: msg.channel,
          user_id: msg.user_id
        });
        break;
    }
  }
  dispatchMessage(channel, data) {
    const subs = this.subscriptions.get(channel);
    if (subs) {
      for (const cb of subs) {
        try {
          cb(data, channel);
        } catch {
        }
      }
    }
  }
  dispatchPresence(event) {
    const cbs = this.presenceCallbacks.get(event.channel);
    if (cbs) {
      for (const cb of cbs) {
        try {
          cb(event);
        } catch {
        }
      }
    }
  }
  sendWs(data) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }
  // --------------------------------------------------------------------------
  // Private: Reconnection
  // --------------------------------------------------------------------------
  scheduleReconnect() {
    this.clearConnectWatchdog();
    if (this.subscriptions.size === 0 && this.presenceCallbacks.size === 0) {
      this.setStatus("disconnected");
      return;
    }
    this.setStatus("reconnecting");
    const delay = this.getReconnectDelay();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectAttempt++;
      this.connect();
    }, delay);
  }
  /** Drop the current socket without triggering its onclose reconnect path. */
  teardownSocket() {
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      try {
        this.ws.close();
      } catch {
      }
      this.ws = null;
    }
    this.authenticated = false;
    this.clearHeartbeat();
  }
  /** Tear down a dead-but-open socket and reconnect. */
  forceReconnect() {
    this.teardownSocket();
    this.scheduleReconnect();
  }
  // --------------------------------------------------------------------------
  // Private: Wake / network-change recovery
  // --------------------------------------------------------------------------
  /**
   * Browsers suspend timers and silently kill sockets during sleep or network
   * changes. When the page wakes (tab visible, window focused, network back),
   * verify the connection instead of waiting for the next heartbeat tick.
   */
  installWakeListeners() {
    if (this.wakeHandler || typeof window === "undefined") return;
    this.wakeHandler = () => this.handleWake();
    window.addEventListener("online", this.wakeHandler);
    window.addEventListener("focus", this.wakeHandler);
    if (typeof document !== "undefined") {
      this.visibilityHandler = () => {
        if (document.visibilityState === "visible") this.handleWake();
      };
      document.addEventListener("visibilitychange", this.visibilityHandler);
    }
  }
  removeWakeListeners() {
    if (typeof window !== "undefined" && this.wakeHandler) {
      window.removeEventListener("online", this.wakeHandler);
      window.removeEventListener("focus", this.wakeHandler);
    }
    if (typeof document !== "undefined" && this.visibilityHandler) {
      document.removeEventListener("visibilitychange", this.visibilityHandler);
    }
    this.wakeHandler = null;
    this.visibilityHandler = null;
  }
  handleWake() {
    if (this.subscriptions.size === 0 && this.presenceCallbacks.size === 0) return;
    if (this._status === "connected") {
      if (Date.now() - this.lastInboundAt > LIVENESS_TIMEOUT_MS) {
        this.reconnectAttempt = 0;
        this.forceReconnect();
      } else if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send("ping");
      }
      return;
    }
    if (this._status === "reconnecting" && this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
      this.reconnectAttempt = 0;
      this.connect();
      return;
    }
    if (this._status === "disconnected") {
      this.connect();
    }
  }
  getReconnectDelay() {
    const exponential = DEFAULT_RECONNECT_BASE_MS * Math.pow(2, this.reconnectAttempt);
    const jitter = Math.random() * 0.3 * exponential;
    return Math.min(exponential + jitter, MAX_RECONNECT_MS);
  }
  // --------------------------------------------------------------------------
  // Private: Heartbeat
  // --------------------------------------------------------------------------
  startHeartbeat() {
    this.clearHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (Date.now() - this.lastInboundAt > LIVENESS_TIMEOUT_MS) {
        this.forceReconnect();
        return;
      }
      if (this.ws?.readyState === WebSocket.OPEN) {
        this.ws.send("ping");
      }
    }, HEARTBEAT_INTERVAL_MS);
  }
  clearHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }
  clearTimers() {
    this.clearHeartbeat();
    this.clearConnectWatchdog();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
  clearConnectWatchdog() {
    if (this.connectWatchdogTimer) {
      clearTimeout(this.connectWatchdogTimer);
      this.connectWatchdogTimer = null;
    }
  }
  // --------------------------------------------------------------------------
  // Private: Status
  // --------------------------------------------------------------------------
  setStatus(status) {
    if (this._status === status) return;
    this._status = status;
    if (status === "connected") {
      this.clearConnectWatchdog();
    }
    for (const cb of this.statusCallbacks) {
      try {
        cb(status);
      } catch {
      }
    }
  }
};

// src/services/video.ts
var DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024;
var MIN_CHUNK_SIZE = 5 * 1024 * 1024;
var VideoService = class extends ServiceModule {
  /**
   * @param storage Required for {@link uploadViaStorage}. Wired up by the
   *   top-level {@link ScaleMule} constructor.
   */
  constructor(client, storage) {
    super(client);
    this.storage = storage;
    this.basePath = "/v1/videos";
  }
  // --------------------------------------------------------------------------
  // Upload (3-step chunked flow)
  // --------------------------------------------------------------------------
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
  async upload(file, options, requestOptions) {
    if (options?.signal?.aborted) {
      return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
    }
    const chunkSize = Math.max(options?.chunkSize ?? DEFAULT_CHUNK_SIZE, MIN_CHUNK_SIZE);
    const totalChunks = Math.ceil(file.size / chunkSize);
    const filename = options?.filename || file.name || "video";
    const startResult = await this.post(
      "/upload-start",
      {
        filename,
        content_type: file.type || "video/mp4",
        size_bytes: file.size,
        title: options?.title,
        description: options?.description,
        metadata: options?.metadata
      },
      requestOptions
    );
    if (startResult.error) return { data: null, error: startResult.error };
    const { video_id, upload_id } = startResult.data;
    const parts = [];
    for (let i = 0; i < totalChunks; i++) {
      if (options?.signal?.aborted) {
        return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
      }
      const start = i * chunkSize;
      const end = Math.min(start + chunkSize, file.size);
      const chunk = file.slice(start, end);
      const partNumber = i + 1;
      const partResult = await this.uploadPart(video_id, upload_id, partNumber, chunk, options?.signal);
      if (partResult.error) return { data: null, error: partResult.error };
      parts.push({
        part_number: partNumber,
        etag: partResult.data.etag
      });
      if (options?.onProgress) {
        const progress = Math.round(partNumber / totalChunks * 100);
        options.onProgress(progress);
      }
    }
    const completeResult = await this.post(
      `/${pathSegment(video_id, "video_id")}/upload-complete`,
      {
        upload_id,
        parts
      },
      requestOptions
    );
    return completeResult;
  }
  // --------------------------------------------------------------------------
  // Video Operations
  // --------------------------------------------------------------------------
  /** Get video metadata and status. */
  async get(videoId, options) {
    return super._get(`/${pathSegment(videoId, "videoId")}`, options);
  }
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
  async register(request, options) {
    return this.post(
      "/register",
      {
        file_id: request.fileId,
        sm_user_id: request.userId
      },
      options
    );
  }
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
  async uploadViaStorage(file, uploadOptions, requestOptions) {
    const uploadResult = await this.storage.uploadPrivate(file, {
      filename: uploadOptions?.filename,
      metadata: uploadOptions?.metadata,
      onProgress: uploadOptions?.onProgress,
      signal: uploadOptions?.signal
    });
    if (uploadResult.error || !uploadResult.data) {
      return { data: null, error: uploadResult.error };
    }
    const fileInfo = uploadResult.data;
    const fileId = fileInfo.id;
    const originalViewUrl = fileInfo.url ?? null;
    const registerResult = await this.register({ fileId, userId: uploadOptions?.userId }, requestOptions);
    if (registerResult.error || !registerResult.data) {
      console.warn(
        "[scalemule-sdk] video.register() failed after storage upload; HLS variants unavailable.",
        registerResult.error
      );
      return {
        data: {
          file_id: fileId,
          video_id: fileId,
          original_view_url: originalViewUrl,
          hls_url_promise: Promise.resolve(null)
        },
        error: null
      };
    }
    const videoId = registerResult.data.video_id;
    const hlsUrlPromise = this.pollTranscodeComplete(videoId, requestOptions);
    return {
      data: {
        file_id: fileId,
        video_id: videoId,
        original_view_url: originalViewUrl,
        hls_url_promise: hlsUrlPromise
      },
      error: null
    };
  }
  /**
   * Poll {@link get} until the video's status is `ready` or the 30s
   * timeout fires. Resolves to the HLS master playlist URL on success;
   * `null` on timeout (caller should fall back to `original_view_url`).
   */
  async pollTranscodeComplete(videoId, requestOptions) {
    const intervalMs = 1e3;
    const maxAttempts = 30;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const result = await this.get(videoId, requestOptions);
      if (result.data?.status === "ready") {
        return `${this.client.getBaseUrl()}${this.basePath}/${pathSegment(videoId, "videoId")}/playlist.m3u8`;
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    return null;
  }
  /**
   * Get the HLS master playlist URL for streaming.
   * Returns the playlist URL that can be passed to a video player.
   */
  async getStreamUrl(videoId) {
    const baseUrl = this.client.getBaseUrl();
    return {
      data: { url: `${baseUrl}${this.basePath}/${pathSegment(videoId, "videoId")}/playlist.m3u8` },
      error: null
    };
  }
  /**
   * Track a playback event (view, play, pause, seek, complete, etc.).
   */
  async trackPlayback(videoId, event, options) {
    return this.post(`/${pathSegment(videoId, "videoId")}/track`, event, options);
  }
  /** Get video analytics (views, watch time, etc.). */
  async getAnalytics(videoId, options) {
    return super._get(
      `/${pathSegment(videoId, "videoId")}/analytics`,
      options
    );
  }
  /**
   * Update a video's access mode (public/private).
   * Public videos get 7-day signed URLs; private get 1-hour signed URLs.
   */
  async updateAccessMode(videoId, accessMode, options) {
    return this.patch(
      `/${pathSegment(videoId, "videoId")}`,
      { access_mode: accessMode },
      options
    );
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use upload() instead */
  async uploadVideo(file, options) {
    return this.upload(file, {
      metadata: options?.metadata,
      onProgress: options?.onProgress,
      signal: options?.signal
    });
  }
  /** @deprecated Use get() instead */
  async getVideo(id2) {
    return this.get(id2);
  }
  // --------------------------------------------------------------------------
  // Private: Chunk upload
  // --------------------------------------------------------------------------
  async uploadPart(videoId, uploadId, partNumber, chunk, signal) {
    const formData = new FormData();
    formData.append("file", chunk);
    const path = `${this.basePath}/${pathSegment(videoId, "videoId")}/upload-part?upload_id=${encodeURIComponent(uploadId)}&part_number=${partNumber}`;
    const headers = {
      "x-api-key": this.client.getApiKey()
    };
    const token = this.client.getSessionToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
    try {
      const response = await fetch(`${this.client.getBaseUrl()}${path}`, {
        method: "POST",
        headers,
        body: formData,
        signal
      });
      const data = await response.json();
      if (!response.ok) {
        return {
          data: null,
          error: {
            code: data?.error?.code || "upload_error",
            message: data?.error?.message || data?.message || "Part upload failed",
            status: response.status
          }
        };
      }
      const result = data?.data !== void 0 ? data.data : data;
      return { data: result, error: null };
    } catch (err) {
      if (signal?.aborted) {
        return { data: null, error: { code: "aborted", message: "Upload aborted", status: 0 } };
      }
      return {
        data: null,
        error: {
          code: "upload_error",
          message: err instanceof Error ? err.message : "Part upload failed",
          status: 0
        }
      };
    }
  }
};

// src/services/data.ts
var DataService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/data";
  }
  // --------------------------------------------------------------------------
  // Collections
  // --------------------------------------------------------------------------
  async createCollection(name, schema, options) {
    return this.post("/collections", { name, schema }, options);
  }
  async listCollections(options) {
    return this._get("/collections", options);
  }
  async deleteCollection(name, options) {
    return this.del(`/collections/${pathSegment(name, "name")}`, options);
  }
  // --------------------------------------------------------------------------
  // Documents — CRUD
  // --------------------------------------------------------------------------
  async create(collection, data, options) {
    return this.post(`/${pathSegment(collection, "collection")}/documents`, { data }, options);
  }
  async get(collection, docId, options) {
    return this._get(
      `/${pathSegment(collection, "collection")}/documents/${pathSegment(docId, "docId")}`,
      options
    );
  }
  async update(collection, docId, data, options) {
    return this.patch(
      `/${pathSegment(collection, "collection")}/documents/${pathSegment(docId, "docId")}`,
      { data },
      options
    );
  }
  async delete(collection, docId, options) {
    return this.del(
      `/${pathSegment(collection, "collection")}/documents/${pathSegment(docId, "docId")}`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Documents — Query & Aggregate
  // --------------------------------------------------------------------------
  async query(collection, options, requestOptions) {
    const filters = (options?.filters ?? []).map((f) => {
      if (f.operator === "in" && !f.values && f.value != null) {
        return { operator: f.operator, field: f.field, values: Array.isArray(f.value) ? f.value : [f.value] };
      }
      return f;
    });
    const body = {
      filters,
      sort: options?.sort ?? [],
      page: options?.page ?? 1,
      per_page: options?.perPage ?? 20
    };
    const response = await this.post(
      `/${pathSegment(collection, "collection")}/query`,
      body,
      requestOptions
    );
    if (response.error) {
      return {
        data: [],
        metadata: { total: 0, totalPages: 0, page: body.page, perPage: body.per_page },
        error: response.error
      };
    }
    const raw = response.data;
    const documents = raw?.documents ?? raw?.data ?? [];
    const total = raw?.total ?? documents.length;
    const totalPages = raw?.total_pages ?? (total > 0 ? Math.ceil(total / body.per_page) : 0);
    return {
      data: documents,
      metadata: {
        total,
        totalPages,
        page: raw?.page ?? body.page,
        perPage: raw?.per_page ?? body.per_page
      },
      error: null
    };
  }
  async aggregate(collection, options, requestOptions) {
    return this.post(`/${pathSegment(collection, "collection")}/aggregate`, options, requestOptions);
  }
  async myDocuments(collection, options, requestOptions) {
    return this._list(`/${pathSegment(collection, "collection")}/my-documents`, options, requestOptions);
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use create() instead */
  async createDocument(collection, data) {
    return this.create(collection, data);
  }
  /** @deprecated Use get() instead */
  async getDocument(collection, id2) {
    return this.get(collection, id2);
  }
  /** @deprecated Use update() instead */
  async updateDocument(collection, id2, data) {
    return this.update(collection, id2, data);
  }
  /** @deprecated Use delete() instead */
  async deleteDocument(collection, id2) {
    return this.delete(collection, id2);
  }
  /** @deprecated Use query() instead */
  async queryDocuments(collection, options) {
    return this.query(collection, options);
  }
};

// src/services/alerts.ts
function observationBody(input) {
  if (!Number.isSafeInteger(input.sequence) || input.sequence <= 0) {
    throw new RangeError("sequence must be a positive safe integer");
  }
  return {
    source: input.source,
    check: input.check,
    resource: input.resource,
    event_id: input.eventId,
    sequence: input.sequence,
    observed_at: input.observedAt,
    state: input.state,
    reason: input.reason,
    metrics: {
      pending: input.metrics?.pending,
      oldest_seconds: input.metrics?.oldestSeconds
    }
  };
}
var AlertsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/monitor";
  }
  /** Server only. A receipt confirms ingestion. Delivery runs independently. */
  report(input) {
    if (typeof window !== "undefined") throw new Error("Reporting alerts requires a server");
    return this.post("/events", observationBody(input));
  }
};

// src/services/chat.ts
var ChatService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/chat";
    /** Server-only, write-only grants. Monitor installations cannot post arbitrary text. */
    this.integrations = {
      post: (input) => {
        if (typeof window !== "undefined") throw new Error("Channel integrations require a server");
        const id2 = pathSegment(input.installationId, "installationId");
        return this.post(`/integrations/${id2}/messages`, {
          target_application_id: input.targetApplicationId,
          idempotency_key: input.idempotencyKey,
          text: input.text
        });
      }
    };
  }
  // --------------------------------------------------------------------------
  // Conversations
  // --------------------------------------------------------------------------
  async createConversation(data, options) {
    return this.post("/conversations", data, options);
  }
  async listConversations(params, requestOptions) {
    return this._list("/conversations", params, requestOptions);
  }
  async getConversation(id2, options) {
    return this._get(`/conversations/${pathSegment(id2, "id")}`, options);
  }
  async addParticipant(conversationId, userId, options) {
    return this.post(
      `/conversations/${pathSegment(conversationId, "conversationId")}/participants`,
      { user_id: userId },
      options
    );
  }
  async removeParticipant(conversationId, userId, options) {
    return this.del(
      `/conversations/${pathSegment(conversationId, "conversationId")}/participants/${pathSegment(userId, "userId")}`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Messages
  // --------------------------------------------------------------------------
  async sendMessage(conversationId, data, options) {
    return this.post(
      `/conversations/${pathSegment(conversationId, "conversationId")}/messages`,
      data,
      options
    );
  }
  async getThreadReplies(messageId, params, requestOptions) {
    return this._get(
      this.withQuery(`/messages/${pathSegment(messageId, "messageId")}/replies`, params),
      requestOptions
    );
  }
  async getMessages(conversationId, options, requestOptions) {
    return this._get(
      this.withQuery(`/conversations/${pathSegment(conversationId, "conversationId")}/messages`, options),
      requestOptions
    );
  }
  async editMessage(messageId, data, options) {
    return this.patch(`/messages/${pathSegment(messageId, "messageId")}`, data, options);
  }
  async deleteMessage(messageId, options) {
    return this.del(`/messages/${pathSegment(messageId, "messageId")}`, options);
  }
  async addReaction(messageId, data, options) {
    return this.post(`/messages/${pathSegment(messageId, "messageId")}/reactions`, data, options);
  }
  // --------------------------------------------------------------------------
  // Pins
  // --------------------------------------------------------------------------
  async pinMessage(messageId, options) {
    return this.post(`/messages/${pathSegment(messageId, "messageId")}/pin`, void 0, options);
  }
  async unpinMessage(messageId, options) {
    return this.del(`/messages/${pathSegment(messageId, "messageId")}/pin`, options);
  }
  async getPinnedMessages(conversationId, options) {
    return this._get(
      `/conversations/${pathSegment(conversationId, "conversationId")}/pins`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Typing & Read Receipts
  // --------------------------------------------------------------------------
  async sendTyping(conversationId, options) {
    return this.post(
      `/conversations/${pathSegment(conversationId, "conversationId")}/typing`,
      void 0,
      options
    );
  }
  async markRead(conversationId, options) {
    return this.post(
      `/conversations/${pathSegment(conversationId, "conversationId")}/read`,
      void 0,
      options
    );
  }
  async getReadStatus(conversationId, options) {
    return this._get(
      `/conversations/${pathSegment(conversationId, "conversationId")}/read-status`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use createConversation() instead */
  async createChat(data) {
    return this.createConversation(data);
  }
};

// src/services/conference.ts
var ConferenceService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/conference";
  }
  // --------------------------------------------------------------------------
  // Call Lifecycle
  // --------------------------------------------------------------------------
  async createCall(data, options) {
    return this.post("/calls", data, options);
  }
  async getCall(callId, options) {
    return this._get(`/calls/${pathSegment(callId, "callId")}`, options);
  }
  async listCalls(params, options) {
    return this._get(this.withQuery("/calls", params), options);
  }
  async endCall(callId, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/end`, void 0, options);
  }
  // --------------------------------------------------------------------------
  // Participants
  // --------------------------------------------------------------------------
  async joinCall(callId, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/join`, void 0, options);
  }
  async leaveCall(callId, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/leave`, void 0, options);
  }
  async listParticipants(callId, options) {
    return this._get(`/calls/${pathSegment(callId, "callId")}/participants`, options);
  }
  // --------------------------------------------------------------------------
  // Recording
  // --------------------------------------------------------------------------
  async startRecording(callId, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/recording/start`, void 0, options);
  }
  async stopRecording(callId, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/recording/stop`, void 0, options);
  }
  async consentToRecording(callId, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/recording/consent`, void 0, options);
  }
  // --------------------------------------------------------------------------
  // Settings
  // --------------------------------------------------------------------------
  async getSettings(options) {
    return this._get("/settings", options);
  }
  async updateSettings(data, options) {
    return this.put("/settings", data, options);
  }
  // --------------------------------------------------------------------------
  // Stats
  // --------------------------------------------------------------------------
  async submitStats(callId, stats, options) {
    return this.post(`/calls/${pathSegment(callId, "callId")}/stats`, stats, options);
  }
};

// src/services/social.ts
var SocialService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/social";
  }
  /** Client API-key route; never send an internal platform token from an app. */
  async upsertContentPost(input, options) {
    return this.post("/client/content-posts/upsert", input, options);
  }
  async upsertDiscoveryCreator(input, options) {
    return this.post("/client/discovery/creators/upsert", input, options);
  }
  // --------------------------------------------------------------------------
  // Follow / Unfollow
  // --------------------------------------------------------------------------
  async follow(userId, options) {
    return this.post(`/users/${pathSegment(userId, "userId")}/follow`, void 0, options);
  }
  async unfollow(userId, options) {
    return this.del(`/users/${pathSegment(userId, "userId")}/follow`, options);
  }
  async getFollowers(userId, params, requestOptions) {
    return this._list(`/users/${pathSegment(userId, "userId")}/followers`, params, requestOptions);
  }
  async getFollowing(userId, params, requestOptions) {
    return this._list(`/users/${pathSegment(userId, "userId")}/following`, params, requestOptions);
  }
  async getFollowStatus(userId, options) {
    return this._get(`/users/${pathSegment(userId, "userId")}/follow-status`, options);
  }
  // --------------------------------------------------------------------------
  // Posts
  // --------------------------------------------------------------------------
  async createPost(data, options) {
    return this.post("/posts", data, options);
  }
  async getPost(postId, options) {
    return this._get(`/posts/${pathSegment(postId, "postId")}`, options);
  }
  async deletePost(postId, options) {
    return this.del(`/posts/${pathSegment(postId, "postId")}`, options);
  }
  async getUserPosts(userId, params, requestOptions) {
    return this._list(`/users/${pathSegment(userId, "userId")}/posts`, params, requestOptions);
  }
  async getFeed(options, requestOptions) {
    return this._list("/feed", options, requestOptions);
  }
  // --------------------------------------------------------------------------
  // Likes
  // --------------------------------------------------------------------------
  async like(targetType, targetId, options) {
    return this.post(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/like`,
      void 0,
      options
    );
  }
  async unlike(targetType, targetId, options) {
    return this.del(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/like`,
      options
    );
  }
  async getLikes(targetType, targetId, params, requestOptions) {
    return this._list(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/likes`,
      params,
      requestOptions
    );
  }
  // --------------------------------------------------------------------------
  // Voting (bipolar — up/down with score)
  // --------------------------------------------------------------------------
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
  async vote(targetType, targetId, value, options) {
    return this.put(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/vote`,
      { value },
      options
    );
  }
  /**
   * Read the caller's current vote on a target plus the aggregate counts.
   * `value` is 0 when the caller has no vote.
   *
   * Requires an authenticated session.
   */
  async getVote(targetType, targetId, options) {
    return this._get(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/vote`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // View counters
  // --------------------------------------------------------------------------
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
  async recordView(targetType, targetId, viewerFingerprint, options) {
    const body = viewerFingerprint ? { viewer_fingerprint: viewerFingerprint } : {};
    return this.post(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/views`,
      body,
      options
    );
  }
  /**
   * Read view counters for a target.
   */
  async getViews(targetType, targetId, options) {
    return this._get(
      `/${pathSegment(targetType, "targetType")}/${pathSegment(targetId, "targetId")}/views`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Comments
  // --------------------------------------------------------------------------
  async comment(postId, data, options) {
    return this.post(`/posts/${pathSegment(postId, "postId")}/comments`, data, options);
  }
  async getComments(postId, params, requestOptions) {
    return this._list(`/posts/${pathSegment(postId, "postId")}/comments`, params, requestOptions);
  }
  // --------------------------------------------------------------------------
  // Activity Feed
  // --------------------------------------------------------------------------
  async getActivity(params, requestOptions) {
    return this._list("/activity", params, requestOptions);
  }
  async markActivityRead(activityId, options) {
    return this.patch(`/activity/${pathSegment(activityId, "activityId")}/read`, {}, options);
  }
  async markAllRead(options) {
    return this.patch("/activity/read-all", {}, options);
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use comment() instead */
  async addComment(postId, data) {
    return this.comment(postId, data);
  }
};

// src/services/social-policy.ts
var SocialPolicyService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/social-policy";
  }
  decide(request, options) {
    return this.post("/decision", withDefaultContext(request), options);
  }
  batchDecide(request, options) {
    return this.post("/decisions/batch", request, options);
  }
  decideAction(action, actor, target, options) {
    return this.decide(
      {
        app_key: options?.appKey,
        account_id: options?.accountId,
        policy_pack: options?.policyPack,
        actor,
        target,
        action,
        context: options?.context,
        metadata: options?.metadata
      },
      options?.requestOptions
    );
  }
  decideFollow(actor, target, options) {
    return this.decideAction("follow", actor, target, options);
  }
  decideDirectMessage(actor, target, options) {
    return this.decideAction("message_direct", actor, target, options);
  }
  decideContactRequest(actor, target, options) {
    return this.decideAction("connect_request", actor, target, options);
  }
  getSettings(identityId, options) {
    return this._get(`/settings/${pathSegment(identityId, "identityId")}`, options);
  }
  updateSettings(identityId, request, options) {
    return this.patch(`/settings/${pathSegment(identityId, "identityId")}`, request, options);
  }
  createRelationship(request, options) {
    return this.post("/relationships", request, options);
  }
  listRelationships(params, options) {
    return this._get(this.withQuery("/relationships", toQueryParams(params)), options);
  }
  deleteRelationship(relationshipId, options) {
    return this.del(`/relationships/${pathSegment(relationshipId, "relationshipId")}`, options);
  }
  createContactRequest(request, options) {
    return this.post("/contact-requests", request, options);
  }
  listContactRequestInbox(params, options) {
    return this._get(
      this.withQuery("/contact-requests/inbox", toQueryParams(params)),
      options
    );
  }
  listContactRequestSent(params, options) {
    return this._get(
      this.withQuery("/contact-requests/sent", toQueryParams(params)),
      options
    );
  }
  acceptContactRequest(requestId, options) {
    return this.post(
      `/contact-requests/${pathSegment(requestId, "requestId")}/accept`,
      void 0,
      options
    );
  }
  ignoreContactRequest(requestId, options) {
    return this.post(
      `/contact-requests/${pathSegment(requestId, "requestId")}/ignore`,
      void 0,
      options
    );
  }
  declineContactRequest(requestId, options) {
    return this.post(
      `/contact-requests/${pathSegment(requestId, "requestId")}/decline`,
      void 0,
      options
    );
  }
  reportContactRequest(requestId, options) {
    return this.post(
      `/contact-requests/${pathSegment(requestId, "requestId")}/report`,
      void 0,
      options
    );
  }
  block(request, options) {
    return this.post("/block", request, options);
  }
  unblock(request, options) {
    return this.post("/unblock", request, options);
  }
  mute(request, options) {
    return this.post("/mute", request, options);
  }
  unmute(request, options) {
    return this.post("/unmute", request, options);
  }
  report(request, options) {
    return this.post("/report", request, options);
  }
  listPolicyPacks(options) {
    return this._get("/policy-packs", options);
  }
};
function withDefaultContext(request) {
  return {
    ...request,
    context: request.context ?? {}
  };
}
function toQueryParams(params) {
  if (!params) return void 0;
  const query = {};
  for (const [key, value] of Object.entries(params)) {
    query[key] = value;
  }
  return query;
}

// src/services/referrals.ts
var ReferralsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/referrals";
  }
  /**
   * Get current user's referral code, share link, campaign, and stats.
   * Requires member auth.
   */
  async getMyReferral(options) {
    return this._get("/me", options);
  }
  /**
   * Generate a tracked share link. The `channel` param records where
   * the share was initiated (e.g., 'whatsapp', 'email', 'copy').
   * Requires member auth.
   */
  async createShareLink(channel, options) {
    return this.post("/links", channel ? { channel } : void 0, options);
  }
  /**
   * Get referral analytics for the current user over the last N days.
   * Requires member auth.
   */
  async getMyAnalytics(days, options) {
    const query = days ? `?days=${days}` : "";
    return this._get(`/me/analytics${query}`, options);
  }
  /**
   * Resolve a referral code to its campaign info.
   * Public endpoint — no member auth required, only API key.
   */
  async resolveCode(code, options) {
    return this._get(`/public?rc=${encodeURIComponent(code)}`, options);
  }
};

// src/services/leads.ts
var LeadsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/leads";
  }
  /**
   * Submit a sales lead. Enterprise-form extras and the plan context are folded
   * into `metadata` (the leads table has no native company/employees columns).
   */
  async create(input, options) {
    const metadata = {
      ...input.metadata ?? {},
      ...input.message ? { message: input.message } : {},
      ...input.company ? { company: input.company } : {},
      ...input.jobTitle ? { job_title: input.jobTitle } : {},
      ...input.employees ? { employees: input.employees } : {},
      ...input.country ? { country: input.country } : {},
      ...input.planId ? { plan_id: input.planId } : {},
      ...input.planName ? { plan_name: input.planName } : {}
    };
    const body = {
      contact_name: input.contactName,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      service_category: input.serviceCategory ?? "sales_inquiry",
      lead_source: input.leadSource ?? "form",
      utm_source: input.utmSource,
      utm_medium: input.utmMedium,
      utm_campaign: input.utmCampaign,
      // Backend stores metadata as a JSON string (matches admin client shape).
      metadata: JSON.stringify(metadata)
    };
    return this.post("", body, options);
  }
};

// src/services/billing.ts
var BillingService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/money/billing";
  }
  retiredSurface(route) {
    return Promise.reject(
      new Error(
        `${route} was retired after the money-services cutover. Use the dedicated money services instead of BillingService for this operation.`
      )
    );
  }
  // --------------------------------------------------------------------------
  // Customers (legacy user-scoped — deprecated in favor of account-scoped)
  // --------------------------------------------------------------------------
  /** @deprecated Use `getAccountCustomer({ account_id })`. Targets the user-scoped legacy endpoint. */
  async createCustomer(data, options) {
    return this.post("/customers", data, options);
  }
  /** @deprecated Use `attachAccountPaymentMethod({ account_id }, ...)`. Targets the user-scoped legacy endpoint. */
  async addPaymentMethod(data, options) {
    return this.post("/payment-methods", data, options);
  }
  // --------------------------------------------------------------------------
  // Account-Scoped Billing (v2 — ADR-2026-04-25)
  //
  // The customer/payment-method/invoice record set belongs to an `app_account`
  // (typically a `customer_org`), not to a single user. These methods target
  // the `/v1/billing/accounts/{account_id}/*` endpoints described in
  // openapi/scalemule-money-billing-v1.yaml.
  // --------------------------------------------------------------------------
  accountBase(accountId) {
    return `/v1/billing/accounts/${pathSegment(accountId, "accountId")}`;
  }
  async getAccountCustomer(req, options) {
    const path = this.withQuery(`${this.accountBase(req.account_id)}/customer`, {
      billing_mode: req.billing_mode
    });
    return this.client.get(path, options);
  }
  async listAccountPaymentMethods(req, options) {
    const path = this.withQuery(`${this.accountBase(req.account_id)}/payment-methods`, {
      billing_mode: req.billing_mode
    });
    return this.client.get(path, options);
  }
  async attachAccountPaymentMethod(req, body, options) {
    const path = this.withQuery(`${this.accountBase(req.account_id)}/payment-methods`, {
      billing_mode: req.billing_mode
    });
    return this.client.post(path, body, options);
  }
  async detachAccountPaymentMethod(req, paymentMethodId, options) {
    const path = this.withQuery(
      `${this.accountBase(req.account_id)}/payment-methods/${pathSegment(paymentMethodId, "paymentMethodId")}`,
      { billing_mode: req.billing_mode }
    );
    return this.client.del(path, options);
  }
  async setDefaultAccountPaymentMethod(req, paymentMethodId, options) {
    const path = this.withQuery(
      `${this.accountBase(req.account_id)}/payment-methods/${pathSegment(paymentMethodId, "paymentMethodId")}/default`,
      { billing_mode: req.billing_mode }
    );
    return this.client.put(path, void 0, options);
  }
  async listAccountInvoices(req, params, options) {
    const path = this.withQuery(`${this.accountBase(req.account_id)}/invoices`, {
      billing_mode: req.billing_mode,
      limit: params?.limit,
      cursor: params?.cursor
    });
    return this.client.get(path, options);
  }
  async getAccountInvoice(req, invoiceId, options) {
    const path = this.withQuery(`${this.accountBase(req.account_id)}/invoices/${pathSegment(invoiceId, "invoiceId")}`, {
      billing_mode: req.billing_mode
    });
    return this.client.get(path, options);
  }
  async createAccountPortalSession(req, body, options) {
    const path = this.withQuery(`${this.accountBase(req.account_id)}/portal-session`, {
      billing_mode: req.billing_mode
    });
    return this.client.post(path, body ?? {}, options);
  }
  // --------------------------------------------------------------------------
  // Subscriptions
  // --------------------------------------------------------------------------
  async subscribe(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/subscriptions");
  }
  async listSubscriptions(params, options) {
    void params;
    void options;
    return this.retiredSurface("/v1/money/billing/subscriptions");
  }
  async cancelSubscription(id2, options) {
    void options;
    return this.retiredSurface(`/v1/money/billing/subscriptions/${id2}/cancel`);
  }
  async resumeSubscription(id2, options) {
    void options;
    return this.retiredSurface(`/v1/money/billing/subscriptions/${id2}/resume`);
  }
  async upgradeSubscription(id2, data, options) {
    void data;
    void options;
    return this.retiredSurface(`/v1/money/billing/subscriptions/${id2}/upgrade`);
  }
  // --------------------------------------------------------------------------
  // Usage
  // --------------------------------------------------------------------------
  async reportUsage(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/usage");
  }
  async getUsageSummary(options) {
    void options;
    return this.retiredSurface("/v1/money/billing/usage/summary");
  }
  // --------------------------------------------------------------------------
  // Invoices
  // --------------------------------------------------------------------------
  async listInvoices(params, options) {
    return this._list("/invoices", params, options);
  }
  async getInvoice(id2, options) {
    return this._get(`/invoices/${pathSegment(id2, "id")}`, options);
  }
  async payInvoice(id2, options) {
    return this.post(`/invoices/${pathSegment(id2, "id")}/pay`, void 0, options);
  }
  async getInvoicePdf(id2, options) {
    return this._get(`/invoices/${pathSegment(id2, "id")}/pdf`, options);
  }
  // --------------------------------------------------------------------------
  // Connected Accounts (Marketplace)
  // --------------------------------------------------------------------------
  async createConnectedAccount(data, options) {
    return this.post("/connected-accounts", data, options);
  }
  async getConnectedAccount(id2, options) {
    return this._get(`/connected-accounts/${pathSegment(id2, "id")}`, options);
  }
  async getMyConnectedAccount(options) {
    return this._get("/connected-accounts/me", options);
  }
  async createOnboardingLink(id2, data, options) {
    return this.post(`/connected-accounts/${pathSegment(id2, "id")}/onboarding-link`, data, options);
  }
  async getAccountBalance(id2, options) {
    void options;
    return this.retiredSurface(`/v1/money/billing/connected-accounts/${id2}/balance`);
  }
  async createAccountSession(id2, options) {
    return this.post(
      `/connected-accounts/${pathSegment(id2, "id")}/account-session`,
      void 0,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Config
  // --------------------------------------------------------------------------
  async getPublishableKey(options) {
    return this._get("/config/publishable-key", options);
  }
  // --------------------------------------------------------------------------
  // Payments (Marketplace)
  // --------------------------------------------------------------------------
  async createPayment(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/payments");
  }
  async getPayment(id2, options) {
    void options;
    return this.retiredSurface(`/v1/money/billing/payments/${id2}`);
  }
  async listPayments(params, options) {
    void params;
    void options;
    return this.retiredSurface("/v1/money/billing/payments");
  }
  // --------------------------------------------------------------------------
  // Refunds
  // --------------------------------------------------------------------------
  async refundPayment(id2, data, options) {
    void data;
    void options;
    return this.retiredSurface(`/v1/money/billing/payments/${id2}/refund`);
  }
  // --------------------------------------------------------------------------
  // Payouts
  // --------------------------------------------------------------------------
  async getPayoutHistory(accountId, params, options) {
    void params;
    void options;
    return this.retiredSurface(`/v1/money/billing/connected-accounts/${accountId}/payouts`);
  }
  async getPayoutSchedule(accountId, options) {
    return this._get(
      `/connected-accounts/${pathSegment(accountId, "accountId")}/payout-schedule`,
      options
    );
  }
  async setPayoutSchedule(accountId, data, options) {
    return this.put(
      `/connected-accounts/${pathSegment(accountId, "accountId")}/payout-schedule`,
      data,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Ledger
  // --------------------------------------------------------------------------
  async getTransactions(params, options) {
    void params;
    void options;
    return this.retiredSurface("/v1/money/billing/transactions");
  }
  async getTransactionSummary(params, options) {
    void params;
    void options;
    return this.retiredSurface("/v1/money/billing/transactions/summary");
  }
  // --------------------------------------------------------------------------
  // Setup Sessions
  // --------------------------------------------------------------------------
  async createSetupSession(data, options) {
    return this.post("/setup-sessions", data, options);
  }
  // --------------------------------------------------------------------------
  // Connected Account Operations: Products, Prices, Subscriptions, Transfers
  // --------------------------------------------------------------------------
  async createProduct(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/products");
  }
  async createPrice(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/prices");
  }
  async deactivatePrice(id2, options) {
    void options;
    return this.retiredSurface(`/v1/money/billing/prices/${id2}/deactivate`);
  }
  async createConnectedSubscription(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/connected-subscriptions");
  }
  async cancelConnectedSubscription(id2, data, options) {
    void data;
    void options;
    return this.retiredSurface(
      `/v1/money/billing/connected-subscriptions/${id2}/cancel`
    );
  }
  async listConnectedSubscriptions(params, options) {
    void params;
    void options;
    return this.retiredSurface(
      "/v1/money/billing/connected-subscriptions"
    );
  }
  async createConnectedSetupIntent(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/connected-setup-intents");
  }
  async createTransfer(data, options) {
    void data;
    void options;
    return this.retiredSurface("/v1/money/billing/transfers");
  }
  async syncPaymentStatus(id2, options) {
    void options;
    return this.retiredSurface(`/v1/money/billing/payments/${id2}/sync`);
  }
  // --------------------------------------------------------------------------
  // Removed aliases (Phase 6 — billing-v2 retirement)
  //
  // These were soft-deprecated wrappers in earlier SDK versions. They now
  // throw at runtime so any caller still using them gets an immediate signal.
  // Replacements: createSubscription → subscribe(); getInvoices → listInvoices().
  // --------------------------------------------------------------------------
  /** @removed Use subscribe() instead. */
  async createSubscription(data) {
    void data;
    throw new Error("BillingService.createSubscription was removed in Phase 6. Use subscribe() instead.");
  }
  /** @removed Use listInvoices() instead. */
  async getInvoices(params) {
    void params;
    throw new Error("BillingService.getInvoices was removed in Phase 6. Use listInvoices() instead.");
  }
};

// src/experiments.ts
var EXPERIMENTS_PROPERTY = "experiments";
var EXPERIMENT_EXPOSED_EVENT = "experiment_exposed";
var MAX_EXPERIMENTS_PER_EVENT = 10;
var KEY_PATTERN = /^[a-z0-9][a-z0-9_.-]{0,63}$/;
var VARIANT_PATTERN = /^[a-z0-9][a-z0-9_.:-]{0,63}$/;
function isExperimentKey(value) {
  return typeof value === "string" && KEY_PATTERN.test(value);
}
function isVariantKey(value) {
  return typeof value === "string" && VARIANT_PATTERN.test(value);
}
function experimentVariant(evaluation) {
  if (!evaluation) return null;
  if (isVariantKey(evaluation.variant_key)) return evaluation.variant_key;
  if (isVariantKey(evaluation.value)) return evaluation.value;
  return null;
}
function normalizeExperiments(input) {
  const result = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) return result;
  let count = 0;
  for (const [key, value] of Object.entries(input)) {
    if (count >= MAX_EXPERIMENTS_PER_EVENT) break;
    if (isExperimentKey(key) && isVariantKey(value)) {
      result[key] = value;
      count++;
    }
  }
  return result;
}
function withExperiments(properties, experiments) {
  const normalized = normalizeExperiments({
    ...normalizeExperiments(properties?.[EXPERIMENTS_PROPERTY]),
    ...experiments ?? {}
  });
  if (Object.keys(normalized).length === 0) return properties;
  return { ...properties ?? {}, [EXPERIMENTS_PROPERTY]: normalized };
}
function exposureEvent(flagKey, variant) {
  if (!isExperimentKey(flagKey)) throw new Error(`Invalid experiment flag key: ${flagKey}`);
  if (!isVariantKey(variant)) throw new Error(`Invalid experiment variant: ${variant}`);
  return {
    event_name: EXPERIMENT_EXPOSED_EVENT,
    event_category: "system",
    properties: { flag_key: flagKey, variant, [EXPERIMENTS_PROPERTY]: { [flagKey]: variant } }
  };
}
function exposureStorageKey(flagKey) {
  return `sm_experiment_exposed:${flagKey}`;
}

// src/services/analytics.ts
var AnalyticsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/analytics";
  }
  // --------------------------------------------------------------------------
  // Event Tracking (v2 — JetStream buffered)
  // --------------------------------------------------------------------------
  async track(event, properties, userId, options) {
    const payload = { event_name: event, properties, user_id: userId };
    if (!userId && !this.client.isAuthenticated()) {
      payload.anonymous_id = this.client.getAnonymousId();
    }
    const result = await this.post(
      "/v2/events",
      payload,
      options
    );
    if (result.error) return { error: result.error, data: null };
    if (result.data?.tracked !== 1 && result.data?.tracked !== true)
      return {
        error: { code: "invalid_receipt", status: 502, message: "Missing analytics event receipt" },
        data: null
      };
    return { error: null, data: { ...result.data, tracked: true } };
  }
  /**
   * Track that a visitor saw an experiment variant. Send it once per visitor and flag; the event
   * carries `properties.experiments` so the experiment report attributes it.
   */
  async trackExposure(flagKey, variant, userId, options) {
    const event = exposureEvent(flagKey, variant);
    return this.track(event.event_name, event.properties, userId, options);
  }
  async trackBatch(events, options) {
    const mapped = events.map(({ event, timestamp, client_timestamp, ...rest }) => ({
      event_name: event,
      client_timestamp: client_timestamp ?? timestamp,
      ...rest
    }));
    const result = await this.post("/v2/events/batch", { events: mapped }, options);
    const receipt = result.data;
    if (result.error || !receipt || !Number.isInteger(receipt.tracked) || receipt.tracked < 0 || receipt.tracked > events.length || receipt.retry_indices != null && (!Array.isArray(receipt.retry_indices) || receipt.retry_indices.some((i) => !Number.isInteger(i) || i < 0 || i >= events.length) || new Set(receipt.retry_indices).size !== receipt.retry_indices.length || receipt.retry_indices.length + receipt.tracked > events.length)) {
      return {
        error: result.error ?? { code: "invalid_receipt", status: 502, message: "Missing analytics batch receipt" },
        data: null
      };
    }
    return { error: null, data: { ...receipt, count: receipt.tracked } };
  }
  async trackPageView(data, options) {
    return this.post("/page-view", data, options);
  }
  // --------------------------------------------------------------------------
  // Identity
  // --------------------------------------------------------------------------
  async identify(userId, traits, anonymousId, options) {
    return this.post(
      "/identify",
      { user_id: userId, traits, anonymous_id: anonymousId },
      options
    );
  }
  async alias(userId, anonymousId, options) {
    return this.post("/alias", { user_id: userId, anonymous_id: anonymousId }, options);
  }
  // --------------------------------------------------------------------------
  // Query & Aggregations
  // --------------------------------------------------------------------------
  async queryEvents(filters) {
    return this._list("/events", filters);
  }
  async getAggregations(filters) {
    return this._get(this.withQuery("/aggregations", filters));
  }
  async getTopEvents(filters) {
    return this._get(this.withQuery("/top-events", filters));
  }
  async getActiveUsers() {
    return this._get("/users/active");
  }
  // --------------------------------------------------------------------------
  // Funnels
  // --------------------------------------------------------------------------
  async createFunnel(data) {
    return this.post("/funnels", data);
  }
  async listFunnels() {
    return this._get("/funnels");
  }
  async getFunnelConversions(id2) {
    return this._get(`/funnels/${pathSegment(id2, "id")}/conversions`);
  }
  // --------------------------------------------------------------------------
  // Custom Metrics
  // --------------------------------------------------------------------------
  /** Server only. Retain one batch UUID across retries of the same cells. */
  async trackCounters(batchId, cells) {
    const bounded = cells.map(({ day, listing, channel, outcome, count }) => ({
      day,
      listing,
      channel,
      outcome,
      count
    }));
    return this.post("/metrics/counters", { batch_id: batchId, cells: bounded });
  }
  /** UTC dates, exclusive end. Empty results do not establish zero traffic. */
  async readCounters(start, end) {
    return this._get(this.withQuery("/metrics/counters", { start, end }));
  }
  async trackMetric(data, options) {
    const body = {
      metric_name: "name" in data ? data.name : data.metric_name,
      value: data.value,
      dimensions: "name" in data ? data.tags : data.dimensions,
      timestamp: data.timestamp
    };
    const { error } = await this.post("/metrics", body, options);
    return { error, data: error ? null : { tracked: true } };
  }
  async queryMetrics(filters) {
    const { name, ...query } = filters ?? {};
    if (name !== void 0 && query.metric_name === void 0) query.metric_name = name;
    const result = await this._get(this.withQuery("/metrics/query", query));
    if (result.error) return { data: null, error: result.error };
    const series = result.data;
    const legacy = Array.isArray(series);
    const points = legacy ? series : series?.data;
    if (!Array.isArray(points) || !legacy && (series?.metric_name !== query.metric_name || query.aggregation !== void 0 && series?.aggregation !== query.aggregation)) {
      return { data: null, error: { code: "invalid_series", status: 502, message: "Unexpected metric series" } };
    }
    return { data: points, error: null };
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use queryEvents() instead */
  async query(filters) {
    return this._get(this.withQuery("/events", filters));
  }
};

// src/services/flags.ts
var FlagsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/flags";
  }
  async evaluate(flagKey, context = {}, environment = "prod", options) {
    return this.post("/evaluate", { flag_key: flagKey, environment, context }, options);
  }
  /**
   * Assign a visitor to an experiment: a flag with weighted variants, evaluated with a stable
   * identifier (`session_id` or `user_id`) so the assignment is sticky. Attach the result to
   * analytics events with `withExperiments` and track one exposure with `analytics.trackExposure`.
   */
  async experiment(flagKey, context = {}, environment = "prod", options) {
    const response = await this.evaluate(flagKey, context, environment, options);
    if (response.error || !response.data) return { data: null, error: response.error };
    return {
      data: { flag_key: flagKey, variant: experimentVariant(response.data), evaluation: response.data },
      error: null
    };
  }
  async evaluateBatch(flagKeys, context = {}, environment = "prod", options) {
    return this.post(
      "/evaluate/batch",
      { flag_keys: flagKeys, environment, context },
      options
    );
  }
  async evaluateAll(context = {}, environment = "prod", options) {
    return this.post("/evaluate/all", { environment, context }, options);
  }
  async list(params, options) {
    return this._get(
      this.withQuery("", {
        application_id: params?.applicationId,
        status: params?.status,
        search: params?.search
      }),
      options
    );
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async create(data, params, options) {
    const path = this.withQuery("", { application_id: params?.applicationId });
    return this.post(path, data, options);
  }
  async update(id2, data, options) {
    return this.patch(`/${pathSegment(id2, "id")}`, data, options);
  }
  async archive(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
  async activate(id2, options) {
    return this.post(`/${pathSegment(id2, "id")}/activate`, void 0, options);
  }
  async deactivate(id2, options) {
    return this.post(`/${pathSegment(id2, "id")}/deactivate`, void 0, options);
  }
  async listRules(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}/rules`, options);
  }
  async createRule(id2, data, options) {
    return this.post(`/${pathSegment(id2, "id")}/rules`, data, options);
  }
  async updateRule(id2, data, options) {
    return this.patch(`/rules/${pathSegment(id2, "id")}`, data, options);
  }
  async deleteRule(id2, options) {
    return this.del(`/rules/${pathSegment(id2, "id")}`, options);
  }
  async listVariants(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}/variants`, options);
  }
  async createVariant(id2, data, options) {
    return this.post(`/${pathSegment(id2, "id")}/variants`, data, options);
  }
  async updateVariant(id2, data, options) {
    return this.patch(`/variants/${pathSegment(id2, "id")}`, data, options);
  }
  async deleteVariant(id2, options) {
    return this.del(`/variants/${pathSegment(id2, "id")}`, options);
  }
  async listSegments(params, options) {
    return this._get(this.withQuery("/segments", { application_id: params?.applicationId }), options);
  }
  async createSegment(data, params, options) {
    return this.post(
      this.withQuery("/segments", { application_id: params?.applicationId }),
      data,
      options
    );
  }
  async updateSegment(id2, data, options) {
    return this.patch(`/segments/${pathSegment(id2, "id")}`, data, options);
  }
  async deleteSegment(id2, options) {
    return this.del(`/segments/${pathSegment(id2, "id")}`, options);
  }
  async listEnvironments(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}/environments`, options);
  }
  async upsertEnvironment(id2, environment, data, options) {
    return this.put(
      `/${pathSegment(id2, "id")}/environments/${pathSegment(environment, "environment")}`,
      data,
      options
    );
  }
  async listAudit(id2, limit, options) {
    return this._get(this.withQuery(`/${pathSegment(id2, "id")}/audit`, { limit }), options);
  }
};

// src/services/communication.ts
var CommunicationService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/communication";
  }
  // --------------------------------------------------------------------------
  // Email
  // --------------------------------------------------------------------------
  async sendEmail(data, options) {
    return this.post("/email/send", data, options);
  }
  async sendEmailTemplate(template, data, options) {
    return this.post(`/email/templates/${pathSegment(template, "template")}/send`, data, options);
  }
  // --------------------------------------------------------------------------
  // SMS
  // --------------------------------------------------------------------------
  async sendSms(data, options) {
    return this.post("/sms/send", data, options);
  }
  async sendSmsTemplate(template, data, options) {
    return this.post(`/sms/templates/${pathSegment(template, "template")}/send`, data, options);
  }
  // --------------------------------------------------------------------------
  // Push Notifications — Send
  // --------------------------------------------------------------------------
  async sendPush(data, options) {
    return this.post("/push/send", data, options);
  }
  // --------------------------------------------------------------------------
  // Push Notifications — Token Management
  // --------------------------------------------------------------------------
  async registerPushToken(data, options) {
    return this.post("/push/register", data, options);
  }
  /** @deprecated Use unregisterPushTokenById() for web push tokens */
  async unregisterPushToken(token, options) {
    return this.del(`/push/tokens/${pathSegment(token, "token")}`, options);
  }
  async unregisterPushTokenById(id2, options) {
    const result = await this.del(`/push/tokens/by-id/${pathSegment(id2, "id")}`, options);
    if (result.data && typeof result.data === "object" && !("id" in result.data)) {
      return { data: void 0, error: null };
    }
    return result;
  }
  async associatePushTokenUserById(id2, options) {
    return this.put(`/push/tokens/by-id/${pathSegment(id2, "id")}/user`, {}, options);
  }
  async disassociatePushTokenUser(id2, options) {
    const result = await this.del(`/push/tokens/by-id/${pathSegment(id2, "id")}/user`, options);
    if (result.data && typeof result.data === "object" && !("id" in result.data)) {
      return { data: void 0, error: null };
    }
    return result;
  }
  // --------------------------------------------------------------------------
  // Push Notifications — Settings
  // --------------------------------------------------------------------------
  async getMyPushSettings(options) {
    return this._get("/push/settings/me", options);
  }
  // --------------------------------------------------------------------------
  // Push Notifications — Topics & Subscriptions
  // --------------------------------------------------------------------------
  async listTopics(options) {
    return this._get("/push/topics", options);
  }
  async subscribeTopic(topicId, data, options) {
    return this.post(`/push/topics/${pathSegment(topicId, "topicId")}/subscribe`, data || {}, options);
  }
  async unsubscribeTopic(topicId, options) {
    return this.del(`/push/topics/${pathSegment(topicId, "topicId")}/subscribe`, options);
  }
  async listSubscriptions(options) {
    return this._get("/push/subscriptions", options);
  }
  // --------------------------------------------------------------------------
  // Push Notifications — Preferences
  // --------------------------------------------------------------------------
  async getPushPreferences(options) {
    return this._get("/push/preferences", options);
  }
  async updatePushPreferences(data, options) {
    return this.put("/push/preferences", data, options);
  }
  // --------------------------------------------------------------------------
  // Message Status
  // --------------------------------------------------------------------------
  async getMessageStatus(id2, options) {
    return this._get(`/messages/${pathSegment(id2, "id")}`, options);
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use sendSms() instead */
  async sendSMS(data) {
    return this.sendSms(data);
  }
  /** @deprecated Use sendPush() instead */
  async sendPushNotification(data) {
    return this.sendPush(data);
  }
};

// src/services/notifications.ts
var NotificationsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/notifications";
  }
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
  async list(params, options) {
    const qs = new URLSearchParams();
    if (params?.unread_only) qs.set("unread_only", "true");
    if (params?.kind) qs.set("kind", params.kind);
    if (params?.since) qs.set("since", params.since);
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.cursor) qs.set("cursor", params.cursor);
    const query = qs.toString();
    const path = query ? `?${query}` : "";
    return this._get(path, options);
  }
  /**
   * Get the count of unread notifications.
   *
   * @example
   * ```ts
   * const { data } = await sm.notifications.unreadCount()
   * console.log(`${data.count} unread`)
   * ```
   */
  async unreadCount(options) {
    return this._get("/unread-count", options);
  }
  /**
   * Mark a single notification as read.
   */
  async markRead(id2, options) {
    return this.patch(`/${pathSegment(id2, "id")}/read`, void 0, options);
  }
  /**
   * Mark all notifications as read.
   */
  async markAllRead(options) {
    return this.patch("/read-all", void 0, options);
  }
  /**
   * Dismiss a notification (soft delete).
   */
  async dismiss(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
};

// src/web-push.ts
var STORAGE_KEY = "scalemule_push_state";
var WebPushManager = class {
  constructor(options) {
    this.state = null;
    this.registration = null;
    if (typeof window === "undefined") {
      throw new Error("WebPushManager can only be used in a browser environment");
    }
    this.fetcher = options.fetcher;
    this.swUrl = options.serviceWorkerUrl || "/sw.js";
    this.registrationSource = options.registrationSource;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        this.state = JSON.parse(stored);
      }
    } catch {
    }
  }
  /** Whether the browser supports Web Push */
  isSupported() {
    return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  }
  /** Current notification permission state */
  getPermissionState() {
    if (!this.isSupported()) return "unsupported";
    return Notification.permission;
  }
  /** Request notification permission from the user */
  async requestPermission() {
    if (!this.isSupported()) return "denied";
    return Notification.requestPermission();
  }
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
  async subscribe(deviceId) {
    if (!this.isSupported()) return null;
    const permission = await this.requestPermission();
    if (permission !== "granted") return null;
    this.registration = await navigator.serviceWorker.register(this.swUrl);
    await navigator.serviceWorker.ready;
    const settings = await this.fetcher.getSettings();
    if (!settings.webpush_enabled || !settings.vapid_public_key) {
      throw new Error("Web Push is not enabled for this application");
    }
    const applicationServerKey = urlBase64ToUint8Array(settings.vapid_public_key);
    const pushSubscription = await this.registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer
    });
    const endpoint = pushSubscription.endpoint;
    const p256dh = arrayBufferToBase64url(pushSubscription.getKey("p256dh"));
    const auth = arrayBufferToBase64url(pushSubscription.getKey("auth"));
    const subscription = {
      endpoint,
      keys: { p256dh, auth }
    };
    const resolvedDeviceId = deviceId || this.state?.deviceId || generateDeviceId();
    const result = await this.fetcher.registerToken({
      token: endpoint,
      platform: "web",
      device_id: resolvedDeviceId,
      subscription,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      language: navigator.language,
      browser: detectBrowser(),
      os_version: detectOS(),
      device_model: detectDeviceType(),
      registration_source: this.registrationSource
    });
    this.state = {
      endpoint,
      tokenId: result.id,
      deviceId: resolvedDeviceId
    };
    this.persistState();
    return { tokenId: result.id, endpoint };
  }
  /** Unsubscribe from browser push and deregister token */
  async unsubscribe() {
    const sub = await this.getSubscription();
    if (sub) {
      await sub.unsubscribe();
    }
    if (this.state?.tokenId) {
      try {
        await this.fetcher.unregisterToken(this.state.tokenId);
      } catch {
      }
    }
    this.state = null;
    this.clearState();
  }
  /** Link push token to the currently authenticated user (call after login) */
  async associateUser() {
    if (!this.state?.tokenId) return;
    await this.fetcher.associateUser(this.state.tokenId);
  }
  /** Clear user association from push token (call before logout) */
  async disassociateUser() {
    if (!this.state?.tokenId) return;
    await this.fetcher.disassociateUser(this.state.tokenId);
  }
  /** Check if currently subscribed to push notifications */
  async isSubscribed() {
    if (!this.isSupported()) return false;
    const sub = await this.getSubscription();
    return sub !== null && this.state !== null;
  }
  /** Get the active PushSubscription from the service worker */
  async getSubscription() {
    if (!this.isSupported()) return null;
    try {
      const reg = await navigator.serviceWorker.getRegistration(this.swUrl);
      if (!reg) return null;
      return reg.pushManager.getSubscription();
    } catch {
      return null;
    }
  }
  /** Get the stored token ID (for external use) */
  getTokenId() {
    return this.state?.tokenId || null;
  }
  persistState() {
    if (this.state) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
      } catch {
      }
    }
  }
  clearState() {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
    }
  }
};
function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
function arrayBufferToBase64url(buffer) {
  const bytes = new Uint8Array(buffer);
  const binary = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function generateDeviceId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === "x" ? r : r & 3 | 8;
    return v.toString(16);
  });
}
function detectBrowser() {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent;
  if (ua.includes("Firefox/")) return "Firefox/" + (ua.split("Firefox/")[1] || "").split(" ")[0];
  if (ua.includes("Edg/")) return "Edge/" + (ua.split("Edg/")[1] || "").split(" ")[0];
  if (ua.includes("Chrome/")) return "Chrome/" + (ua.split("Chrome/")[1] || "").split(" ")[0];
  if (ua.includes("Safari/") && !ua.includes("Chrome")) {
    const ver = (ua.split("Version/")[1] || "").split(" ")[0];
    return "Safari/" + ver;
  }
  return "Unknown";
}
function detectOS() {
  if (typeof navigator === "undefined") return "Unknown";
  const ua = navigator.userAgent;
  if (ua.includes("Windows NT")) return "Windows/" + ((ua.split("Windows NT ")[1] || "").split(/[;)]/)[0] || "");
  if (ua.includes("Mac OS X"))
    return "macOS/" + ((ua.split("Mac OS X ")[1] || "").split(/[;)]/)[0] || "").replace(/_/g, ".");
  if (ua.includes("Android")) return "Android/" + ((ua.split("Android ")[1] || "").split(/[;)]/)[0] || "");
  if (ua.includes("iPhone OS"))
    return "iOS/" + ((ua.split("iPhone OS ")[1] || "").split(" ")[0] || "").replace(/_/g, ".");
  if (ua.includes("Linux")) return "Linux";
  return "Unknown";
}
function detectDeviceType() {
  if (typeof navigator === "undefined") return "unknown";
  const ua = navigator.userAgent;
  if (/Mobi|Android.*Mobile|iPhone/i.test(ua)) return "mobile";
  if (/iPad|Android(?!.*Mobile)|Tablet/i.test(ua)) return "tablet";
  return "desktop";
}

// src/web-push-sw.ts
var WEB_PUSH_SERVICE_WORKER = `
// ScaleMule Push Notification Service Worker

self.addEventListener('push', function(event) {
  if (!event.data) return;

  var data;
  try {
    data = event.data.json();
  } catch (e) {
    data = { title: 'New Notification', body: event.data.text() };
  }

  var title = data.title || 'Notification';
  var options = {
    body: data.body || '',
    icon: data.icon || undefined,
    image: data.image || undefined,
    badge: data.badge || undefined,
    data: data.data || data,
    tag: data.tag || undefined,
    actions: data.actions || undefined,
    requireInteraction: data.requireInteraction || false,
  };

  // Show the notification
  event.waitUntil(
    self.registration.showNotification(title, options)
      .then(function() {
        // Post message to all client pages for foreground handling
        return self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      })
      .then(function(clients) {
        clients.forEach(function(client) {
          client.postMessage({
            type: 'push-received',
            payload: data,
          });
        });
      })
  );
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  var url = '/';
  if (event.notification.data && event.notification.data.url) {
    url = event.notification.data.url;
  }

  // Handle action button clicks
  if (event.action && event.notification.data && event.notification.data.actions) {
    var action = event.notification.data.actions.find(function(a) {
      return a.action === event.action;
    });
    if (action && action.url) {
      url = action.url;
    }
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(function(clientList) {
        // Try to focus an existing window
        for (var i = 0; i < clientList.length; i++) {
          var client = clientList[i];
          if (client.url.indexOf(self.registration.scope) !== -1 && 'focus' in client) {
            client.focus();
            client.navigate(url);
            return;
          }
        }
        // Open a new window if none exists
        if (self.clients.openWindow) {
          return self.clients.openWindow(url);
        }
      })
  );
});
`;

// src/services/scheduler.ts
var SchedulerService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/scheduler";
  }
  // --------------------------------------------------------------------------
  // Job CRUD
  // --------------------------------------------------------------------------
  async createJob(data, options) {
    return this.post("/jobs", data, options);
  }
  async listJobs(params, requestOptions) {
    return this._list("/jobs", params, requestOptions);
  }
  async getJob(id2, options) {
    return this._get(`/jobs/${pathSegment(id2, "id")}`, options);
  }
  async updateJob(id2, data, options) {
    return this.patch(`/jobs/${pathSegment(id2, "id")}`, data, options);
  }
  async deleteJob(id2, options) {
    return this.del(`/jobs/${pathSegment(id2, "id")}`, options);
  }
  // --------------------------------------------------------------------------
  // Job Control
  // --------------------------------------------------------------------------
  async pauseJob(id2, options) {
    return this.post(`/jobs/${pathSegment(id2, "id")}/pause`, void 0, options);
  }
  async resumeJob(id2, options) {
    return this.post(`/jobs/${pathSegment(id2, "id")}/resume`, void 0, options);
  }
  async runNow(id2, options) {
    return this.post(`/jobs/${pathSegment(id2, "id")}/run-now`, void 0, options);
  }
  // --------------------------------------------------------------------------
  // Execution History & Stats
  // --------------------------------------------------------------------------
  async getExecutions(jobId, params, requestOptions) {
    return this._list(`/jobs/${pathSegment(jobId, "jobId")}/executions`, params, requestOptions);
  }
  async getStats(jobId, options) {
    return this._get(`/jobs/${pathSegment(jobId, "jobId")}/stats`, options);
  }
};

// src/services/decisions.ts
var DecisionsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/decisions";
  }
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
  async evaluate(decisionKey, inputs, options, requestOptions) {
    return this.post(
      `/evaluate/${pathSegment(decisionKey, "decisionKey")}`,
      { inputs, options: options ?? {} },
      requestOptions
    );
  }
  /** Evaluate up to 100 decisions in one call (per-item success/error). */
  async evaluateBatch(items, requestOptions) {
    return this.post("/evaluate/batch", { items }, requestOptions);
  }
  /** Fetch a stored receipt (end users only see their own). */
  async getReceipt(receiptId, requestOptions) {
    return this._get(`/receipts/${pathSegment(receiptId, "receiptId")}`, requestOptions);
  }
  /** Server-side verification of a stored receipt against the receipt ring. */
  async verifyReceipt(receiptId, requestOptions) {
    return this.post(
      `/receipts/${pathSegment(receiptId, "receiptId")}/verify`,
      void 0,
      requestOptions
    );
  }
};

// src/services/ai.ts
var import_ai = require("@scalemule/ai");
var AiService = class {
  constructor(client, options = {}) {
    const transport = (0, import_ai.createFetchTransport)({
      baseUrl: client.getBaseUrl(),
      fetch: options.fetch,
      headers: () => {
        const headers = { "x-api-key": client.getApiKey() };
        const token = client.getSessionToken();
        if (token) headers["authorization"] = `Bearer ${token}`;
        const workspaceId = client.getWorkspaceId();
        if (workspaceId) headers["x-requested-account-id"] = workspaceId;
        return headers;
      }
    });
    this.ai = new import_ai.ScaleMuleAi({ transport });
  }
  /** Low-level run API: `create`, `get`, `wait`, `cancel`, `events`. */
  get runs() {
    return this.ai.runs;
  }
  /**
   * Operation selection: `list`, `setPreference`, `clearPreference`,
   * `getSettings`, `updateSettings`. Option keys only; never agent or model ids.
   */
  get operations() {
    return this.ai.operations;
  }
  /** Summarize text and wait for the typed result. */
  summarize(input, options) {
    return this.ai.summarize(input, options);
  }
  /** Read one run (alias of `runs.get`). */
  getRun(runId, options) {
    return this.ai.runs.get(runId, options);
  }
};

// src/services/provider-directory.ts
function directoryQuery(filter) {
  const params = new URLSearchParams();
  for (const key of ["id", "town", "service", "new_clients", "after"]) {
    const value = filter[key];
    if (value !== void 0) params.set(key, String(value));
  }
  return params.size ? "?" + params.toString() : "";
}
var ProviderDirectoryService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/providers/directory";
  }
  calendar(page, options) {
    return this._get(
      "/calendar?id=" + encodeURIComponent(page.id) + "&revision=" + page.revision,
      options
    );
  }
  portrait(page, options) {
    return this._get(
      "/portrait?id=" + encodeURIComponent(page.id) + "&revision=" + page.revision,
      options
    );
  }
  uploadPortrait(data, options) {
    return this.post("/portrait", { data }, options);
  }
  inbox(options) {
    return this._get("/inbox", options);
  }
  appointment(change, options) {
    return this.post("/appointments", change, options);
  }
  policy(options) {
    return this._get("/policy", options);
  }
  configure(policy, key, evidence_ref, options) {
    return this.post("/policy", { policy, key, evidence_ref }, options);
  }
  search(filters = {}, options) {
    return this._get(directoryQuery(filters), options);
  }
  saved(filters = {}, options) {
    return this._get("/saved" + directoryQuery(filters), options);
  }
  mine(options) {
    return this._get("/mine", options);
  }
  resolve(page, channel, options) {
    const params = new URLSearchParams({ id: page.id, revision: String(page.revision), channel });
    return this._get("/resolve?" + params.toString(), options);
  }
  /** Reuse the same key for an uncertain result. Never mint a second key on retry. */
  act(input, options) {
    return this.post("/actions", input, options);
  }
  reviewQueue(after, options) {
    return this._get(
      "/review" + directoryQuery({ after }),
      options
    );
  }
  reviewedPages(after, options) {
    return this._get(
      "/review?approved=true" + (after ? "&after=" + encodeURIComponent(after) : ""),
      options
    );
  }
  moderate(input, options) {
    return this.post("/review", input, options);
  }
};
var CarePayoutService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/money/billing/care";
  }
  payouts(enroll, email, options) {
    return this.post("/payouts", { enroll, email }, options);
  }
};

// src/services/bookings.ts
var BookingsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/bookings";
  }
  /** Create an offered quote for a customer in the active workspace. */
  async createQuote(input, requestOptions) {
    return this.post("/quotes", input, requestOptions);
  }
  async getQuote(quoteId, requestOptions) {
    return this._get(`/quotes/${pathSegment(quoteId, "quoteId")}`, requestOptions);
  }
  /**
   * Accept a quote with a verified deposit receipt. Bookings re-verifies the
   * receipt signature and binding server-side and commits the receipt id/hash
   * and deposit on the quote.
   */
  async acceptQuote(quoteId, input, requestOptions) {
    return this.post(`/quotes/${pathSegment(quoteId, "quoteId")}/accept`, input, requestOptions);
  }
  async getCustomerStats(customerRef, requestOptions) {
    return this._get(`/customers/${pathSegment(customerRef, "customerRef")}/stats`, requestOptions);
  }
  /** Host/admin: mark a booking completed (maintains the customer stats projection). */
  async completeBooking(bookingId, reason, requestOptions) {
    return this.post(
      `/dashboard/bookings/${pathSegment(bookingId, "bookingId")}/complete`,
      { reason },
      requestOptions
    );
  }
  /** Host/admin: mark a booking as a no-show (maintains the customer stats projection). */
  async markNoShow(bookingId, reason, requestOptions) {
    return this.post(
      `/dashboard/bookings/${pathSegment(bookingId, "bookingId")}/no-show`,
      { reason },
      requestOptions
    );
  }
};

// src/services/permissions.ts
function canPerform(matrix, resource, action) {
  if (!matrix) return false;
  const resourcePerms = matrix.permissions[resource];
  if (!resourcePerms) return false;
  return resourcePerms[action] === "allow";
}
function hasMinRoleLevel(matrix, minLevel) {
  if (!matrix) return false;
  if (matrix.roleLevel === void 0) return false;
  return matrix.roleLevel >= minLevel;
}
var PermissionsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/permissions";
  }
  // --------------------------------------------------------------------------
  // Roles
  // --------------------------------------------------------------------------
  async createRole(data, options) {
    return this.post("/roles", data, options);
  }
  async listRoles(options) {
    return this._get("/roles", options);
  }
  async assignPermissions(roleId, permissions, options) {
    return this.post(`/roles/${pathSegment(roleId, "roleId")}/permissions`, { permissions }, options);
  }
  async assignRole(userId, roleId, options) {
    return this.post(
      `/users/${pathSegment(userId, "userId")}/roles`,
      { role_id: roleId },
      options
    );
  }
  // --------------------------------------------------------------------------
  // Permission Checks (unified — supports both member and user identity types)
  // --------------------------------------------------------------------------
  /** Check a single permission. Supports identity_type for unified model. */
  async check(identityId, permission, options) {
    const { identityType, resourceType, resourceId, ...reqOptions } = options || {};
    return this.post(
      "/check",
      {
        identity_id: identityId,
        identity_type: identityType || "user",
        permission,
        resource_type: resourceType,
        resource_id: resourceId
      },
      reqOptions
    );
  }
  /** Batch check multiple permissions for an identity. */
  async batchCheck(identityId, permissions, options) {
    const { identityType, ...reqOptions } = options || {};
    return this.post(
      "/batch-check",
      {
        identity_id: identityId,
        identity_type: identityType || "user",
        permissions
      },
      reqOptions
    );
  }
  /** Fetch the full permission matrix for an identity (single request, no N+1). */
  async getMatrix(identityId, identityType = "user", options) {
    const params = new URLSearchParams({ identity_id: identityId, identity_type: identityType });
    return this._get(`/matrix?${params.toString()}`, options);
  }
  async getUserPermissions(userId, options) {
    return this._get(`/users/${pathSegment(userId, "userId")}/permissions`, options);
  }
  // --------------------------------------------------------------------------
  // Policies
  // --------------------------------------------------------------------------
  async createPolicy(data, options) {
    return this.post("/policies", data, options);
  }
  async listPolicies(options) {
    return this._get("/policies", options);
  }
  async evaluate(data, options) {
    return this.post("/evaluate", data, options);
  }
  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------
  /** @deprecated Use assignPermissions() instead */
  async assignPermission(roleId, permission) {
    return this.assignPermissions(roleId, [permission]);
  }
  /** @deprecated Use check() instead */
  async checkPermission(userId, permission) {
    return this.check(userId, permission);
  }
};

// src/services/workspaces.ts
var WorkspacesService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/workspaces";
  }
  // --------------------------------------------------------------------------
  // Workspace CRUD
  // --------------------------------------------------------------------------
  async create(data, options) {
    return this.post("", data, options);
  }
  async list(params, requestOptions) {
    return this._list("", params, requestOptions);
  }
  async mine(params, options) {
    return this._list("/mine", params, options);
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async update(id2, data, options) {
    return this.patch(`/${pathSegment(id2, "id")}`, data, options);
  }
  async delete(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
  // --------------------------------------------------------------------------
  // Members
  // --------------------------------------------------------------------------
  async listMembers(workspaceId, params, requestOptions) {
    return this._list(`/${pathSegment(workspaceId, "workspaceId")}/members`, params, requestOptions);
  }
  async addMember(workspaceId, data, options) {
    return this.post(`/${pathSegment(workspaceId, "workspaceId")}/members`, data, options);
  }
  async updateMember(workspaceId, userId, data, options) {
    return this.patch(
      `/${pathSegment(workspaceId, "workspaceId")}/members/${pathSegment(userId, "userId")}`,
      data,
      options
    );
  }
  async removeMember(workspaceId, userId, options) {
    return this.del(
      `/${pathSegment(workspaceId, "workspaceId")}/members/${pathSegment(userId, "userId")}`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Invitations
  // --------------------------------------------------------------------------
  async invite(workspaceId, data, options) {
    return this.post(`/${pathSegment(workspaceId, "workspaceId")}/invitations`, data, options);
  }
  async listInvitations(workspaceId, options) {
    return this._get(`/${pathSegment(workspaceId, "workspaceId")}/invitations`, options);
  }
  async acceptInvitation(token, options) {
    return this.post(`/invitations/${pathSegment(token, "token")}/accept`, void 0, options);
  }
  async cancelInvitation(id2, options) {
    return this.del(`/invitations/${pathSegment(id2, "id")}`, options);
  }
  // --------------------------------------------------------------------------
  // SSO (workspace-only)
  // --------------------------------------------------------------------------
  async configureSso(workspaceId, data, options) {
    return this.post(`/${pathSegment(workspaceId, "workspaceId")}/sso/configure`, data, options);
  }
  async getSso(workspaceId, options) {
    return this._get(`/${pathSegment(workspaceId, "workspaceId")}/sso`, options);
  }
};

// src/services/teams.ts
var TeamsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/teams";
  }
  // --------------------------------------------------------------------------
  // Team CRUD
  // --------------------------------------------------------------------------
  async create(data, options) {
    return this.post("", data, options);
  }
  async list(params, requestOptions) {
    return this._list("", params, requestOptions);
  }
  async mine(params, options) {
    return this._list("/mine", params, options);
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async update(id2, data, options) {
    return this.patch(`/${pathSegment(id2, "id")}`, data, options);
  }
  async delete(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
  // --------------------------------------------------------------------------
  // Members
  // --------------------------------------------------------------------------
  async listMembers(teamId, params, requestOptions) {
    return this._list(`/${pathSegment(teamId, "teamId")}/members`, params, requestOptions);
  }
  async addMember(teamId, data, options) {
    return this.post(`/${pathSegment(teamId, "teamId")}/members`, data, options);
  }
  async updateMember(teamId, userId, data, options) {
    return this.patch(
      `/${pathSegment(teamId, "teamId")}/members/${pathSegment(userId, "userId")}`,
      data,
      options
    );
  }
  async removeMember(teamId, userId, options) {
    return this.del(
      `/${pathSegment(teamId, "teamId")}/members/${pathSegment(userId, "userId")}`,
      options
    );
  }
  // --------------------------------------------------------------------------
  // Invitations
  // --------------------------------------------------------------------------
  async invite(teamId, data, options) {
    return this.post(`/${pathSegment(teamId, "teamId")}/invitations`, data, options);
  }
  async listInvitations(teamId, options) {
    return this._get(`/${pathSegment(teamId, "teamId")}/invitations`, options);
  }
  async acceptInvitation(token, options) {
    return this.post(`/invitations/${pathSegment(token, "token")}/accept`, void 0, options);
  }
  async cancelInvitation(id2, options) {
    return this.del(`/invitations/${pathSegment(id2, "id")}`, options);
  }
};

// src/services/graph.ts
var GraphService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/graph";
  }
  async createNode(data, requestOptions) {
    return this.post("/nodes", data, requestOptions);
  }
  async updateNode(nodeId, data, requestOptions) {
    return this.patch(`/nodes/${pathSegment(nodeId, "nodeId")}`, data, requestOptions);
  }
  async createEdge(data, requestOptions) {
    return this.post("/edges", data, requestOptions);
  }
  async getEdges(nodeId, options, requestOptions) {
    return this._get(
      this.withQuery(`/nodes/${pathSegment(nodeId, "nodeId")}/edges`, options),
      requestOptions
    );
  }
  async traverse(nodeId, options, requestOptions) {
    return this._get(
      this.withQuery(`/nodes/${pathSegment(nodeId, "nodeId")}/traverse`, options),
      requestOptions
    );
  }
  async shortestPath(options, requestOptions) {
    return this.post("/shortest-path", options, requestOptions);
  }
  async neighbors(nodeId, options, requestOptions) {
    return this._get(
      this.withQuery(`/nodes/${pathSegment(nodeId, "nodeId")}/neighbors`, options),
      requestOptions
    );
  }
  async pageRank(options, requestOptions) {
    return this.post("/algorithms/pagerank", options, requestOptions);
  }
  async centrality(options, requestOptions) {
    return this.post("/algorithms/centrality", options, requestOptions);
  }
  async connectedComponents(options) {
    return this.post("/algorithms/connected-components", void 0, options);
  }
};

// src/services/functions.ts
var FunctionsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/functions";
  }
  async deploy(data, options) {
    return this.post("", data, options);
  }
  async list(options) {
    return this._get("", options);
  }
  async get(name, options) {
    return this._get(`/${pathSegment(name, "name")}`, options);
  }
  async update(name, data, options) {
    return this.patch(`/${pathSegment(name, "name")}`, data, options);
  }
  async delete(name, options) {
    return this.del(`/${pathSegment(name, "name")}`, options);
  }
  async invoke(name, payload, options) {
    return this.post(`/${pathSegment(name, "name")}/invoke`, payload, options);
  }
  async invokeAsync(name, payload, options) {
    return this.post(`/${pathSegment(name, "name")}/invoke-async`, payload, options);
  }
  async getLogs(name, options) {
    return this._get(`/${pathSegment(name, "name")}/logs`, options);
  }
  async getExecutions(name, params, requestOptions) {
    return this._list(`/${pathSegment(name, "name")}/executions`, params, requestOptions);
  }
  async getMetrics(name, options) {
    return this._get(`/${pathSegment(name, "name")}/metrics`, options);
  }
  /** @deprecated Use deploy() instead */
  async deployFunction(data) {
    return this.deploy(data);
  }
  /** @deprecated Use invoke() instead */
  async invokeFunction(name, payload) {
    return this.invoke(name, payload);
  }
};

// src/services/listings.ts
var ListingsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/listings";
  }
  async create(data, options) {
    return this.post("", data, options);
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async update(id2, data, options) {
    return this.patch(`/${pathSegment(id2, "id")}`, data, options);
  }
  async delete(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
  async search(query, filters, options) {
    return this._get(this.withQuery("/search", { query, ...filters }), options);
  }
  async nearby(nearbyOptions, options) {
    return this._get(this.withQuery("/nearby", nearbyOptions), options);
  }
  async getByCategory(category, params, requestOptions) {
    return this._list(`/categories/${pathSegment(category, "category")}`, params, requestOptions);
  }
  async favorite(listingId, options) {
    return this.post(`/${pathSegment(listingId, "listingId")}/favorite`, void 0, options);
  }
  async unfavorite(listingId, options) {
    return this.del(`/${pathSegment(listingId, "listingId")}/favorite`, options);
  }
  async getFavorites(params, requestOptions) {
    return this._list("/favorites", params, requestOptions);
  }
  async trackView(listingId, options) {
    return this.post(`/${pathSegment(listingId, "listingId")}/view`, void 0, options);
  }
  /** @deprecated Use create() instead */
  async createListing(data) {
    return this.create(data);
  }
  /** @deprecated Use search() instead */
  async searchListings(query, filters) {
    return this.search(query, filters);
  }
  /** @deprecated Use get() instead */
  async getListing(id2) {
    return this.get(id2);
  }
};

// src/services/community-maps.ts
var segment = (value) => pathSegment(value);
function devicePositionPayload(p) {
  return {
    latitude: p.latitude,
    longitude: p.longitude,
    accuracy_m: p.accuracy_m,
    read_at: p.read_at,
    method: p.method
  };
}
var CommunityMapsService = class extends ServiceModule {
  constructor(client) {
    super(client);
    this.basePath = "/v1/knowledge/community-maps";
    this.editorial = new CommunityMapsEditorialService(client);
    this.geography = new CommunityMapsGeographyService(client);
  }
  listCollections(query = {}, options) {
    return this._get(this.withQuery("/collections", { ...query }), options);
  }
  getCollection(slug, options) {
    return this._get("/collections/" + segment(slug), options);
  }
  listFeatures(slug, query = {}, options) {
    return this._get(this.withQuery("/collections/" + segment(slug) + "/features", { ...query }), options);
  }
  getFeature(slug, id2, options) {
    return this._get("/collections/" + segment(slug) + "/features/" + segment(id2), options);
  }
  createSubmission(slug, data, options) {
    return this.post("/collections/" + segment(slug) + "/submissions", data, options);
  }
  listOwnSubmissions(slug, after, options) {
    return this._get(
      "/collections/" + segment(slug) + "/submissions" + (after ? "?after=" + encodeURIComponent(after) : ""),
      options
    );
  }
  updateOwnSubmission(slug, id2, data, options) {
    return this.post("/collections/" + segment(slug) + "/submissions/" + segment(id2), data, options);
  }
  uploadMedia(slug, submission, file, fields, options) {
    return this._upload(
      "/collections/" + segment(slug) + "/submissions/" + segment(submission) + "/media",
      file,
      {
        caption: fields.caption,
        attribution: fields.attribution,
        rights_confirmed: String(fields.rights_confirmed),
        consent_version: fields.consent_version,
        ...fields.idempotency_key ? { idempotency_key: fields.idempotency_key } : {},
        ...fields.device_position ? { device_position: JSON.stringify(devicePositionPayload(fields.device_position)) } : {}
      },
      options
    );
  }
  /** @deprecated Use uploadMedia for photos, video and audio. Explicit publication permission is required. */
  uploadPhoto(slug, submission, file, fields, options) {
    return this.uploadMedia(
      slug,
      submission,
      file,
      { ...fields, consent_version: fields.consent_version || "" },
      options
    );
  }
  /** Read public totals and the signed-in reader's current vote. */
  getVote(slug, feature, options) {
    return this._get("/collections/" + segment(slug) + "/features/" + segment(feature) + "/vote", options);
  }
  /** One vote per signed-in reader: 1 up, -1 down, 0 clear. */
  vote(slug, feature, value, options) {
    return this.post("/collections/" + segment(slug) + "/features/" + segment(feature) + "/vote", { value }, options);
  }
  listComments(slug, query = {}, options) {
    return this._get(this.withQuery("/collections/" + segment(slug) + "/comments", query), options);
  }
  /** All Community Maps comments require editorial review, including authenticated replies. */
  createComment(slug, data, featureId, options) {
    return this.post(
      this.withQuery("/collections/" + segment(slug) + "/comments", { feature_id: featureId }),
      data,
      options
    );
  }
  react(slug, feature, reaction, active = true, options) {
    return this.post(
      "/collections/" + segment(slug) + "/features/" + segment(feature) + "/reactions",
      { reaction, active },
      options
    );
  }
  report(slug, feature, data, options) {
    return this.post("/collections/" + segment(slug) + "/features/" + segment(feature) + "/reports", data, options);
  }
  /** Proxy this path through your server; never append a secret API key to an image URL. */
  mediaPath(slug, media) {
    return this.basePath + "/collections/" + segment(slug) + "/media/" + segment(media);
  }
};
var CommunityMapsEditorialService = class _CommunityMapsEditorialService extends ServiceModule {
  constructor(client, applicationId) {
    super(client);
    this.applicationId = applicationId;
    this.basePath = "/v1/knowledge/community-maps/manage";
  }
  forApplication(id2) {
    return new _CommunityMapsEditorialService(this.client, id2);
  }
  path(path, query = {}) {
    return this.withQuery(path, { ...query, ...this.applicationId ? { application_id: this.applicationId } : {} });
  }
  listComments(collection, query = {}, options) {
    return this._get(this.path("/collections/" + segment(collection) + "/comments", query), options);
  }
  reviewComment(collection, comment, data, options) {
    return this.put(this.path("/collections/" + segment(collection) + "/comments/" + segment(comment)), data, options);
  }
  listCollections(query = {}, options) {
    return this._get(this.path("/collections", { ...query }), options);
  }
  getCollection(id2, options) {
    return this._get(this.path("/collections/" + segment(id2)), options);
  }
  createCollection(data, options) {
    return this.post(this.path("/collections"), data, options);
  }
  updateCollection(id2, data, options) {
    return this.put(this.path("/collections/" + segment(id2)), data, options);
  }
  listFeatures(collection, query = {}, options) {
    return this._get(this.path("/collections/" + segment(collection) + "/features", { ...query }), options);
  }
  getFeature(collection, id2, options) {
    return this._get(this.path("/collections/" + segment(collection) + "/features/" + segment(id2)), options);
  }
  createFeature(collection, data, options) {
    return this.post(this.path("/collections/" + segment(collection) + "/features"), data, options);
  }
  updateFeature(collection, id2, data, options) {
    return this.put(this.path("/collections/" + segment(collection) + "/features/" + segment(id2)), data, options);
  }
  featureCommand(collection, id2, data, options) {
    return this.post(
      this.path("/collections/" + segment(collection) + "/features/" + segment(id2) + "/commands"),
      data,
      options
    );
  }
  listSubmissions(collection, query = {}, options) {
    return this._get(this.path("/collections/" + segment(collection) + "/submissions", { ...query }), options);
  }
  reviewSubmission(collection, id2, data, options) {
    return this.post(
      this.path("/collections/" + segment(collection) + "/submissions/" + segment(id2) + "/commands"),
      data,
      options
    );
  }
  duplicates(collection, submission, options) {
    return this._get(
      this.path("/collections/" + segment(collection) + "/submissions/" + segment(submission) + "/duplicates"),
      options
    );
  }
  listReports(collection, query = {}, options) {
    return this._get(this.path("/collections/" + segment(collection) + "/reports", { ...query }), options);
  }
  reviewReport(collection, id2, data, options) {
    return this.post(
      this.path("/collections/" + segment(collection) + "/reports/" + segment(id2) + "/commands"),
      data,
      options
    );
  }
  listMedia(collection, query = {}, options) {
    return this._get(this.path("/collections/" + segment(collection) + "/media", { ...query }), options);
  }
  reviewMedia(collection, id2, data, options) {
    return this.put(this.path("/collections/" + segment(collection) + "/media/" + segment(id2)), data, options);
  }
  inviteView(collection, data, options) {
    return this.post(this.path("/collections/" + segment(collection) + "/views"), data, options);
  }
  listViews(query = {}, options) {
    return this._get(this.path("/views", { ...query }), options);
  }
  acceptView(id2, data, options) {
    return this.put(this.path("/views/" + segment(id2)), data, options);
  }
  revokeView(collection, view, options) {
    return this.del(this.path("/collections/" + segment(collection) + "/views/" + segment(view)), options);
  }
  getCoverage(publication, options) {
    return this._get(this.path("/coverage/" + segment(publication)), options);
  }
  setCoverage(publication, areaIds, expectedRevision, options) {
    return this.put(
      this.path("/coverage/" + segment(publication)),
      { area_ids: areaIds, expected_revision: expectedRevision },
      options
    );
  }
};
var CommunityMapsGeographyService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/knowledge/community-maps/admin/geography";
  }
  list(query = {}, options) {
    return this._get(this.withQuery("", { ...query }), options);
  }
  save(data, options) {
    return this.post("", data, options);
  }
  referencePlaces(query, options) {
    return this._get(this.withQuery("/reference-places", query), options);
  }
};

// src/services/local-intelligence.ts
var LocalIntelligenceService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/news";
  }
  scope(publication) {
    return `/intelligence/publications/${pathSegment(publication, "publication")}`;
  }
  records(publication, params = {}, options) {
    return this._get(this.withQuery(`${this.scope(publication)}/records`, params), options);
  }
  get(publication, record, options) {
    return this._get(`${this.scope(publication)}/records/${pathSegment(record, "record")}`, options);
  }
  changes(publication, params = {}, options) {
    return this._get(this.withQuery(`${this.scope(publication)}/changes`, params), options);
  }
  briefing(publication, params, options) {
    return this._get(this.withQuery(`${this.scope(publication)}/briefing`, params), options);
  }
  /** Agent-safe explicit preferences: evaluated for this request and never saved. */
  briefingForPreferences(publication, input, options) {
    return this.post(`${this.scope(publication)}/briefing`, input, options);
  }
  preferences(publication, options) {
    return this._get(`${this.scope(publication)}/preferences`, options);
  }
  savePreferences(publication, expectedRevision, preferences, options) {
    return this.put(
      `${this.scope(publication)}/preferences`,
      { expected_revision: expectedRevision, preferences },
      options
    );
  }
  deletePreferences(publication, options) {
    return this.del(`${this.scope(publication)}/preferences`, options);
  }
  feedback(publication, record, recordRevision, outcome, options) {
    return this.post(
      `${this.scope(publication)}/records/${pathSegment(record, "record")}/feedback`,
      { record_revision: recordRevision, outcome },
      options
    );
  }
  deleteFeedback(publication, record, options) {
    return this.del(`${this.scope(publication)}/records/${pathSegment(record, "record")}/feedback`, options);
  }
  /** Requires a human editor with publication publish authority. */
  release(publication, input, idempotencyKey, options) {
    return this.post(`/publications/${pathSegment(publication, "publication")}/intelligence`, input, {
      ...options,
      headers: { ...options?.headers, "idempotency-key": idempotencyKey }
    });
  }
  withdraw(publication, record, expectedRevision, reason, options) {
    return this.post(
      `/publications/${pathSegment(publication, "publication")}/intelligence/${pathSegment(record, "record")}/withdraw`,
      { expected_revision: expectedRevision, reason },
      options
    );
  }
};
function applyIntelligenceChanges(current, changes, now = Date.now()) {
  if (changes.contract_version !== "basenews/1" || changes.scope.application_id !== current.scope.application_id || changes.scope.publication_id !== current.scope.publication_id)
    throw new Error("Intelligence change scope mismatch");
  const sequenceValue = (value) => {
    if (!/^(0|[1-9][0-9]{0,19})$/.test(value)) throw new Error("Invalid intelligence sequence");
    return BigInt(value);
  };
  let sequence = sequenceValue(current.sequence);
  let previous = -1n;
  const next = new Map(current.records);
  for (const item of changes.items) {
    const received = sequenceValue(item.sequence);
    if (received <= previous) throw new Error("Unordered intelligence change batch");
    previous = received;
    if (received <= sequence) continue;
    if (received !== sequence + 1n) throw new Error("Intelligence change gap; resume the previous cursor");
    sequence = received;
    if (item.removed || !item.record) next.delete(item.id);
    else if (item.record.id !== item.id) throw new Error("Intelligence change identity mismatch");
    else if (!next.has(item.id) || next.get(item.id).revision <= item.record.revision) next.set(item.id, item.record);
  }
  for (const [id2, record] of next) {
    const expiry = Date.parse(record.refresh_after);
    if (record.contract_version !== "basenews/1" || !Number.isFinite(expiry) || expiry <= now) next.delete(id2);
  }
  return { scope: current.scope, sequence: sequence.toString(), records: next };
}

// src/services/ads.ts
function localHouseRequest(site) {
  return {
    property: { id: site.propertyId, host: site.host },
    local_house_only: true,
    page: { type: "front", path: "/", sensitivity: "clear" },
    placements: [site.key],
    reader: { tier: "cookieless" }
  };
}
function offerPath(query, path = "/offer-proposals") {
  const params = new URLSearchParams();
  for (const key of ["team", "before", "id", "revision"]) {
    const value = query[key];
    if (value !== void 0) params.set(key, String(value));
  }
  const suffix = params.toString();
  return "/self-serve" + path + (suffix ? "?" + suffix : "");
}
var AdsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/ads";
  }
  /** Reads the planner without recording a request or issuing a delivery. */
  checkHouse(site, options) {
    const query = new URLSearchParams({
      property_id: site.propertyId,
      host: site.host,
      house_placement: site.key
    });
    return this._get("/placements?" + query.toString(), options);
  }
  /** Ask after opt-in. Render approved fields only after checking the pinned revision. */
  planHouse(site, options) {
    return this.post("/plan", localHouseRequest(site), { ...options, skipRetry: true });
  }
  /** Use the server-held delivery id. Validate the returned location before redirecting. */
  houseClick(deliveryId, showingId, options) {
    return this.post(
      "/clicks",
      { delivery_id: deliveryId, showing_id: showingId, tier: "cookieless" },
      { ...options, skipRetry: true }
    );
  }
  /** Current user's drafts, paused history or one saved revision. Supply the end-user session per request. */
  offerProposals(query = {}, options) {
    return this._get(offerPath(query), options);
  }
  /** Create, edit or pause. Retain the same operation_key on retry and compare the saved receipt. */
  saveOfferProposal(change, team, options) {
    return this.post(offerPath({ team }), change, options);
  }
  /** Read-only diagnostics for a current private proposal. Events and budget use are hypothetical. */
  async checkOfferProposal(scenario, team, options) {
    if (scenario.screening !== void 0) {
      const issue = await this.checkCapability("screening", scenario.id, team, options);
      if (issue) return { data: null, error: issue };
    }
    return this.post(offerPath({ team }, "/offer-proposals/check"), scenario, options);
  }
  /** Compare hypothetical publisher bids without delivery, registration or consent changes. */
  async checkOfferMediation(scenario, team, options) {
    const issue = await this.checkCapability("mediation", scenario.id, team, options);
    if (issue) return { data: null, error: issue };
    return this.post(offerPath({ team }, "/offer-proposals/mediation"), scenario, options);
  }
  /** Review authorized supplier snapshots without importing a feed or changing accepted terms. */
  checkOfferInventory(input, team, options) {
    return this.post(offerPath({ team }, "/inventory/check"), input, options);
  }
  async checkCapability(feature, id2, team, options) {
    const result = await this.offerProposals({ team, id: id2 }, options);
    if (result.error) return result.error;
    if (result.data?.capabilities?.[feature] !== true)
      return {
        code: "unsupported_diagnostic",
        message: "This Ads deployment does not support this diagnostic.",
        status: 501
      };
    return null;
  }
};

// src/services/engagement.ts
var ENGAGEMENT_MAX_ENTITIES = 10;
var ENGAGEMENT_MAX_SEEN = 50;
function engagementFailure(error) {
  const code = String(error.code ?? "").toUpperCase();
  if (code === "FEATURE_OFF") return { reason: "off" };
  if (code === "COLLECTION_FULL") return { reason: "collection_full", message: error.message };
  if (code === "ANSWER_IN_ORDER") return { reason: "answer_in_order" };
  if (code === "ACCOUNT_DELETED" || error.status === 410) return { reason: "account_deleted" };
  if (error.status === 401) return { reason: "not_signed_in" };
  if (error.status === 404) return { reason: "gone" };
  if (!error.status || error.status === 429 || error.status >= 500)
    return { reason: "try_again", message: error.message };
  return { reason: "other", message: error.message };
}
var KIND = /^[a-z0-9._-]{1,32}$/;
function isEngagementReference(value) {
  if (!value || value === "." || value === ".." || [...value].length > 128) return false;
  if (/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(value)) return false;
  return !/[\s\u0000-\u001f\u007f-\u009f/\\?#%]/u.test(value);
}
var EngagementService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/engagement";
  }
  /** What is switched on. Needs no account. */
  async switches(options) {
    return unwrap(await this._get("/switches", options), "switches");
  }
  /** A listing reference, never a client-supplied redirect. */
  async dailyPick(locale = "und", options) {
    return this._get(this.withQuery("/picks/daily", { locale }), options);
  }
  /** The week's picks. Needs no account; signed in, the finished ones are marked. */
  async picks(options) {
    return unwrap(await this._get("/picks/current", options), "picks");
  }
  /** Streak, stamps, picks and what is new, in one read. `entityIds`: pets the person manages. */
  async summary(entityIds = [], options) {
    const entities = [...new Set(entityIds)].slice(0, ENGAGEMENT_MAX_ENTITIES);
    entities.forEach((id2) => pathSegment(id2, "entityId"));
    return this._get(
      this.withQuery("/me", { entities: entities.length ? entities.join(",") : void 0 }),
      options
    );
  }
  async stamps(options) {
    return unwrap(await this._get("/me/stamps", options), "stamps");
  }
  async entityStamps(entityId, options) {
    return unwrap(
      await this._get(`/entities/${pathSegment(entityId, "entityId")}/stamps`, options),
      "stamps"
    );
  }
  async streak(options) {
    return unwrap(await this._get("/me/streak", options), "streak");
  }
  /** These stamps were shown: they are not new again, on any device. */
  async markSeen(stamps, options) {
    const ids = [...new Set(stamps.map((stamp) => stamp.award_id).filter((id2) => Boolean(id2)))];
    let marked = 0;
    for (let i = 0; i < ids.length; i += ENGAGEMENT_MAX_SEEN) {
      const answer = await this.post(
        "/stamps/seen",
        { award_ids: ids.slice(i, i + ENGAGEMENT_MAX_SEEN) },
        options
      );
      if (answer.error) return answer;
      marked += answer.data?.marked ?? 0;
    }
    return { data: { marked }, error: null };
  }
  async quiz(id2, options) {
    return this._get(`/quizzes/${pathSegment(id2, "quizId")}`, options);
  }
  /**
   * Answer the next question (`position` from 1, `choice` from 0). Answering one again returns
   * what was stored for it: an answer cannot be changed.
   */
  async answer(quizId, position, choice, options) {
    return this.post(
      `/quizzes/${pathSegment(quizId, "quizId")}/answers`,
      { position, choice },
      options
    );
  }
  /** What the person saved, newest first. Only they can read it. */
  async collection(kind, options) {
    return this._get(this.withQuery("/me/collection", { kind }), options);
  }
  async save(kind, refId, options) {
    const refused = this.refuse(kind, refId);
    return refused ?? this.put(
      `/me/collection/${pathSegment(kind, "kind")}/${pathSegment(refId, "refId")}`,
      {},
      options
    );
  }
  /** Take it out. What saving it counted for is taken back too. */
  async remove(kind, refId, options) {
    const refused = this.refuse(kind, refId);
    return refused ?? this.del(
      `/me/collection/${pathSegment(kind, "kind")}/${pathSegment(refId, "refId")}`,
      options
    );
  }
  refuse(kind, refId) {
    if (KIND.test(kind) && kind !== "." && kind !== ".." && isEngagementReference(refId)) return void 0;
    return {
      data: null,
      error: { code: "engagement_invalid_reference", message: "This cannot be saved.", status: 400 }
    };
  }
};
function unwrap(answer, key) {
  if (answer.error) return { data: null, error: answer.error };
  return { data: answer.data?.[key] ?? null, error: null };
}

// src/services/polls.ts
var PollsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/polls";
  }
  async create(data, options) {
    return this.post("/manage", data, options);
  }
  async list(params, options) {
    return this._get(this.withQuery("/manage", params), options);
  }
  async get(id2, options) {
    return this._get(`/manage/${pathSegment(id2, "id")}`, options);
  }
  async update(id2, data, options) {
    return this.patch(`/manage/${pathSegment(id2, "id")}`, data, options);
  }
  async publish(id2, options) {
    return this.post(`/manage/${pathSegment(id2, "id")}/publish`, {}, options);
  }
  async close(id2, options) {
    return this.post(`/manage/${pathSegment(id2, "id")}/close`, {}, options);
  }
  async listPublic(params, options) {
    return this._get(this.withQuery("/public", params), options);
  }
  async getPublic(slug, params, options) {
    return this._get(
      this.withQuery(`/public/${pathSegment(slug, "slug")}`, params),
      options
    );
  }
  async vote(slug, choiceId, voterKey, options) {
    return this.post(
      `/public/${pathSegment(slug, "slug")}/votes`,
      {
        choice_id: choiceId,
        voter_key: voterKey
      },
      options
    );
  }
};
var VOTER_KEY_STORAGE = "sm_poll_voter_key";
function pollVoterKey(storage) {
  const target = storage ?? (typeof localStorage === "undefined" ? void 0 : localStorage);
  const existing = target?.getItem(VOTER_KEY_STORAGE);
  if (existing && /^[A-Za-z0-9_-]{32,128}$/.test(existing)) return existing;
  const bytes = new Uint8Array(32);
  const cryptoRef = typeof crypto !== "undefined" ? crypto : void 0;
  if (!cryptoRef?.getRandomValues) {
    throw new Error("A browser crypto source is required to create a voter key.");
  }
  cryptoRef.getRandomValues(bytes);
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let key = "";
  for (const byte of bytes) key += alphabet[byte % alphabet.length];
  target?.setItem(VOTER_KEY_STORAGE, key);
  return key;
}
function pollSharePercent(votes, total) {
  if (!Number.isFinite(votes) || !Number.isFinite(total) || total <= 0 || votes <= 0) return 0;
  return Math.floor(votes * 100 / total);
}

// src/services/events.ts
var EventsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/events";
  }
  async create(data, options) {
    return this.post("", data, options);
  }
  async get(eventId, options) {
    return this._get(`/${pathSegment(eventId, "eventId")}`, options);
  }
  async update(eventId, data, options) {
    return this.patch(`/${pathSegment(eventId, "eventId")}`, data, options);
  }
  async delete(eventId, options) {
    return this.del(`/${pathSegment(eventId, "eventId")}`, options);
  }
  async list(filters, requestOptions) {
    return this._list("", filters, requestOptions);
  }
  async register(eventId, options) {
    return this.post(`/${pathSegment(eventId, "eventId")}/register`, void 0, options);
  }
  async unregister(eventId, options) {
    return this.del(`/${pathSegment(eventId, "eventId")}/register`, options);
  }
  async getAttendees(eventId, params, requestOptions) {
    return this._list(`/${pathSegment(eventId, "eventId")}/attendees`, params, requestOptions);
  }
  async checkIn(eventId, options) {
    return this.post(`/${pathSegment(eventId, "eventId")}/check-in`, void 0, options);
  }
  /** @deprecated Use create() instead */
  async createEvent(data) {
    return this.create(data);
  }
  /** @deprecated Use list() instead */
  async listEvents(filters) {
    return this.list(filters);
  }
};

// src/services/leaderboard.ts
var LEADERBOARD_NOT_SIGNED_IN = "leaderboard_not_signed_in";
var LEADERBOARD_TEAM_CHANGE_TOO_SOON = "TEAM_CHANGE_TOO_SOON";
var LEADERBOARD_DISPLAY_NAME_LENGTH = { min: 2, max: 24 };
var LEADERBOARD_TEAM_LENGTH = { min: 2, max: 40 };
function daysLeft(error) {
  const tail = (error.message ?? "").split(":").pop() ?? "";
  const match = /\d+/.exec(tail);
  return match ? Number(match[0]) : null;
}
function leaderboardFailure(error) {
  const code = (error.code ?? "").toString();
  const upper = code.toUpperCase();
  const message = error.message || "The board cannot be reached just now.";
  if (code === LEADERBOARD_NOT_SIGNED_IN || error.status === 401 || upper === "UNAUTHORIZED" || upper === "SESSION_EXPIRED") {
    return { kind: "not_signed_in" };
  }
  if (upper === LEADERBOARD_TEAM_CHANGE_TOO_SOON || error.status === 409) {
    return { kind: "team_change_too_soon", daysLeft: daysLeft(error), message };
  }
  if (error.status === 400 || error.status === 422) return { kind: "invalid", field: error.field ?? null, message };
  if (error.status === 404) return { kind: "not_found" };
  if (error.status === 403) return { kind: "not_allowed", message };
  return { kind: "other" };
}
function leaderboardPeriodKey(kind, date = /* @__PURE__ */ new Date(), timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date).reduce((all, part) => ({ ...all, [part.type]: part.value }), {});
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const pad = (n) => String(n).padStart(2, "0");
  switch (kind) {
    case "none":
      return "";
    case "monthly":
      return `${year}-${pad(month)}`;
    case "weekly": {
      const local = new Date(Date.UTC(year, month - 1, day));
      const weekday = local.getUTCDay() || 7;
      local.setUTCDate(local.getUTCDate() + 4 - weekday);
      const isoYear = local.getUTCFullYear();
      const week = Math.ceil(((local.getTime() - Date.UTC(isoYear, 0, 1)) / 864e5 + 1) / 7);
      return `${isoYear}-W${pad(week)}`;
    }
    default:
      return `${year}-${pad(month)}-${pad(day)}`;
  }
}
var LeaderboardService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/leaderboard";
  }
  // --- Boards ---------------------------------------------------------------
  /**
   * The board with this name, with its settings. A board that does not exist
   * and one that cannot be read without signing in both answer 404.
   */
  async board(name, options) {
    return this._get(`/by-name/${pathSegment(name.trim(), "name")}`, options);
  }
  /**
   * One page of a board's rankings, best first. `period` is the key of the
   * period to read (see `leaderboardPeriodKey`); without it the server reads
   * the current one by the UTC date. `team` keeps only that team's players.
   * `limit` is capped at 100.
   */
  async rankings(boardId, query, options) {
    return this._get(
      this.withQuery(`/${pathSegment(boardId, "boardId")}/rankings`, {
        limit: clamp(query?.limit ?? 10, 1, 100),
        page: Math.max(query?.page ?? 1, 1),
        period: filled(query?.period),
        team: filled(query?.team)
      }),
      options
    );
  }
  /**
   * The signed-in player's own place in a period, with up to `around` rows on
   * each side (5 at most). `entry` is null when they have no score in it.
   */
  async myStanding(boardId, query, options) {
    const refusal = this.notSignedIn();
    if (refusal) return refusal;
    return this._get(
      this.withQuery(`/${pathSegment(boardId, "boardId")}/me`, {
        around: clamp(query?.around ?? 2, 0, 5),
        period: filled(query?.period)
      }),
      options
    );
  }
  /** The board's team standings for a period, best first. */
  async teamStandings(boardId, query, options) {
    return this._get(
      this.withQuery(`/${pathSegment(boardId, "boardId")}/teams`, {
        period: filled(query?.period),
        limit: query?.limit === void 0 ? void 0 : clamp(query.limit, 1, 100)
      }),
      options
    );
  }
  /**
   * The best score each player has ever kept on the board, across all
   * periods, best first; each row says which period it was set in.
   */
  async records(boardId, query, options) {
    const result = await this._get(
      this.withQuery(`/${pathSegment(boardId, "boardId")}/records`, { limit: clamp(query?.limit ?? 100, 1, 100) }),
      options
    );
    if (result.error) return { data: null, error: result.error };
    return { data: result.data?.records ?? [], error: null };
  }
  /** Create a board. The app's team only (a secret key or a member). */
  async create(input, options) {
    return this.post("", input, options);
  }
  /** Change a board's settings. The app's team only. */
  async update(boardId, changes, options) {
    return this.patch(`/${pathSegment(boardId, "boardId")}`, changes, options);
  }
  // --- Scores ---------------------------------------------------------------
  /**
   * Send the signed-in player's score. On a daily board pass the day where
   * the person is as `period`; the server refuses a day that is not "today"
   * anywhere on Earth. A board that keeps the first or the best score answers
   * `accepted: false` with the kept score, and that is a success. Sending the
   * same score again is safe. The app's team may name `user_id`.
   */
  async submitScore(boardId, input, options) {
    if (!input.user_id) {
      const refusal = this.notSignedIn();
      if (refusal) return refusal;
    }
    const body = { score: input.score };
    const period = filled(input.period);
    if (period) body.period = period;
    if (input.metadata) body.metadata = input.metadata;
    if (input.user_id) body.user_id = input.user_id;
    return this.post(`/${pathSegment(boardId, "boardId")}/scores`, body, options);
  }
  /** Change a kept score. The app's team only. */
  async updateScore(boardId, userId, input, options) {
    return this.patch(
      `/${pathSegment(boardId, "boardId")}/scores/${pathSegment(userId, "userId")}`,
      input,
      options
    );
  }
  /** Remove a kept score. The app's team only. */
  async deleteScore(boardId, userId, options) {
    return this.del(
      `/${pathSegment(boardId, "boardId")}/scores/${pathSegment(userId, "userId")}`,
      options
    );
  }
  async getUserRank(boardId, userId, options) {
    return this._get(
      `/${pathSegment(boardId, "boardId")}/users/${pathSegment(userId, "userId")}/rank`,
      options
    );
  }
  async getUserHistory(boardId, userId, options) {
    return this._get(
      `/${pathSegment(boardId, "boardId")}/users/${pathSegment(userId, "userId")}/history`,
      options
    );
  }
  // --- Player ---------------------------------------------------------------
  /** The name and team the signed-in player is shown with; both null until they choose. */
  async player(options) {
    const refusal = this.notSignedIn();
    if (refusal) return refusal;
    return this._get("/players/me", options);
  }
  /**
   * Save the name and team the signed-in player is shown with on every board
   * of the app. `team` is what the player has after the call: pass their
   * current team to keep it, null or blank to take it off. Moving to another
   * team is allowed once in 7 days (`TEAM_CHANGE_TOO_SOON`, 409).
   */
  async savePlayer(input, options) {
    const refusal = this.notSignedIn();
    if (refusal) return refusal;
    const name = filled(input.display_name);
    if (!name) {
      return {
        data: null,
        error: {
          code: "validation_error",
          message: "Enter the name to show on boards.",
          status: 400,
          field: "display_name"
        }
      };
    }
    return this.put(
      "/players/me",
      { display_name: name, team: filled(input.team ?? void 0) ?? null },
      options
    );
  }
  // --- Private --------------------------------------------------------------
  notSignedIn() {
    if (this.client.getSessionToken()) return null;
    return { data: null, error: { code: LEADERBOARD_NOT_SIGNED_IN, message: "Sign in to do this.", status: 401 } };
  }
};
function filled(text) {
  const trimmed = text?.trim();
  return trimmed ? trimmed : void 0;
}
function clamp(value, min, max) {
  return Math.min(Math.max(Math.trunc(value), min), max);
}

// src/services/webhooks.ts
var WebhooksService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/webhooks";
  }
  async create(data, options) {
    return this.post("", data, options);
  }
  async list(options) {
    return this._get("", options);
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async update(id2, data, options) {
    return this.patch(`/${pathSegment(id2, "id")}`, data, options);
  }
  async delete(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
  async listEvents(options) {
    return this._get("/events", options);
  }
  /** @deprecated Use create() instead */
  async createWebhook(data) {
    return this.create(data);
  }
  /** @deprecated Use list() instead */
  async listWebhooks() {
    return this.list();
  }
  /** @deprecated Use delete() instead */
  async deleteWebhook(id2) {
    return this.delete(id2);
  }
};

// src/services/newsletters.ts
var NewslettersService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/newsletters";
  }
  /** Active lists of this application, with the consent text each form must show. */
  async lists(options) {
    return this._get("/lists", options);
  }
  /** Signs a reader up. Call from the reader's browser so their own evidence is recorded. */
  async subscribe(slug, input, options) {
    return this.post(
      `/lists/${pathSegment(slug, "slug")}/subscriptions`,
      { channel: "email", ...input },
      { skipRetry: true, ...options }
    );
  }
  /** Confirms a sign-up with the token from the confirmation email link. */
  async confirm(token, options) {
    return this.post("/subscriptions/confirm", { token }, options);
  }
  /** Opts out with the token from an unsubscribe link. Always succeeds for a well-formed token. */
  async unsubscribe(token, reason, options) {
    return this.post("/unsubscribe", reason ? { token, reason } : { token }, options);
  }
  /** Preference centre for readers without an account (token from the manage link). */
  async preferences(token, options) {
    return this._get(this.withQuery("/preferences", { token }), options);
  }
  async updatePreferences(token, changes, options) {
    return this.put(
      this.withQuery("/preferences", { token }),
      { changes },
      options
    );
  }
  /** The signed-in reader's subscriptions (verified account email only). */
  async mySubscriptions(options) {
    return this._get("/me/subscriptions", options);
  }
  async updateMySubscriptions(changes, options) {
    return this.put("/me/subscriptions", { changes }, options);
  }
};

// src/services/search.ts
var SearchService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/search";
  }
  async query(queryStr, queryOptions, requestOptions) {
    return this.post("", { query: queryStr, ...queryOptions }, requestOptions);
  }
  async index(indexName, document2, options) {
    return this.post("/documents", { index: indexName, ...document2 }, options);
  }
  async removeDocument(indexName, docId, options) {
    return this.del(
      `/documents/${pathSegment(indexName, "indexName")}/${pathSegment(docId, "docId")}`,
      options
    );
  }
  /** @deprecated Use query() instead */
  async search(queryStr, options) {
    return this.query(queryStr, options);
  }
  /** @deprecated Use index() instead */
  async indexDocument(data) {
    return this.post("/documents", data);
  }
};

// src/services/photo.ts
var PHOTO_BREAKPOINTS = [36, 150, 320, 640, 1080];
var PhotoService = class extends ServiceModule {
  /**
   * @param storage Required for {@link uploadViaStorage}. Wired up by the
   *   top-level {@link ScaleMule} constructor — most call sites should not
   *   instantiate `PhotoService` directly.
   */
  constructor(client, storage) {
    super(client);
    this.storage = storage;
    this.basePath = "/v1/photos";
  }
  async upload(file, uploadOptions, requestOptions) {
    const fields = {};
    if (uploadOptions?.metadata) fields["metadata"] = JSON.stringify(uploadOptions.metadata);
    return this._upload("", file, fields, {
      ...requestOptions,
      onProgress: uploadOptions?.onProgress,
      signal: uploadOptions?.signal
    });
  }
  async transform(photoId, transformations, options) {
    return this.post(`/${pathSegment(photoId, "photoId")}/transform`, transformations, options);
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async delete(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
  async getPresets(options) {
    return this._get("/presets", options);
  }
  async getManifest(id2, params, options) {
    return this._get(this.withQuery(`/${pathSegment(id2, "id")}/manifest`, params), options);
  }
  async getPublicManifest(id2, params, options) {
    return this._get(this.withQuery(`/public/${pathSegment(id2, "id")}/manifest`, params), options);
  }
  /**
   * Build an absolute URL for the on-demand transform endpoint.
   *
   * Use in `<img src>` or `srcset` — the server negotiates the best format
   * (AVIF > WebP > JPEG) from the browser's Accept header automatically.
   * Transformed images are cached server-side on first request.
   */
  getTransformUrl(photoId, options) {
    const params = new URLSearchParams();
    if (options?.width) params.set("width", String(options.width));
    if (options?.height) params.set("height", String(options.height));
    if (options?.fit) params.set("fit", options.fit);
    if (options?.format) params.set("format", options.format);
    if (options?.quality) params.set("quality", String(options.quality));
    const qs = params.toString();
    return `${this.client.getBaseUrl()}${this.basePath}/${pathSegment(photoId, "photoId")}/transform${qs ? `?${qs}` : ""}`;
  }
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
  getPublicTransformUrl(photoId, options) {
    const params = new URLSearchParams();
    if (options?.width) params.set("width", String(options.width));
    if (options?.height) params.set("height", String(options.height));
    if (options?.fit) params.set("fit", options.fit);
    if (options?.format) params.set("format", options.format);
    if (options?.quality) params.set("quality", String(options.quality));
    const qs = params.toString();
    return `${this.client.getBaseUrl()}${this.basePath}/public/${pathSegment(photoId, "photoId")}/transform${qs ? `?${qs}` : ""}`;
  }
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
  getOptimalUrl(photoId, displayWidth, options) {
    const requestedDpr = options?.dpr ?? 1;
    const dpr = Number.isFinite(requestedDpr) && requestedDpr > 0 ? requestedDpr : 1;
    const cssWidth = Number.isFinite(displayWidth) && displayWidth > 0 ? displayWidth : PHOTO_BREAKPOINTS[0];
    const physicalWidth = Math.ceil(cssWidth * dpr);
    const size = PHOTO_BREAKPOINTS.find((bp) => bp >= physicalWidth) ?? PHOTO_BREAKPOINTS[PHOTO_BREAKPOINTS.length - 1];
    return this.getTransformUrl(photoId, { width: size, height: size, fit: "cover" });
  }
  /**
   * Get the 36px avatar micro-thumbnail URL for a photo.
   * Hits the pre-generated 36x36 bicubic-resized cached variant.
   */
  getAvatarThumbnailUrl(photoId) {
    return this.getOptimalUrl(photoId, 36);
  }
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
  getSrcSet(photoId) {
    return PHOTO_BREAKPOINTS.map(
      (size) => `${this.getTransformUrl(photoId, { width: size, height: size, fit: "cover" })} ${size}w`
    ).join(", ");
  }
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
  async register(registerOptions, requestOptions) {
    const body = {
      file_id: registerOptions.fileId,
      sm_user_id: registerOptions.userId
    };
    const result = await this.post("/register", body, requestOptions);
    const isPending = (r) => !r.error && r.data && "status" in r.data && r.data.status === "pending_scan";
    if (!isPending(result)) {
      return result;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      await new Promise((r) => setTimeout(r, 1e3));
      const retry = await this.post("/register", body, requestOptions);
      if (!isPending(retry)) {
        return retry;
      }
    }
    return {
      data: null,
      error: {
        code: "scan_timeout",
        message: "File scan did not complete in time. The photo will be registered automatically when the scan finishes.",
        status: 202
      }
    };
  }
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
  async uploadViaStorage(file, uploadOptions, requestOptions) {
    const uploadResult = await this.storage.uploadPrivate(file, {
      filename: uploadOptions?.filename,
      metadata: uploadOptions?.metadata,
      onProgress: uploadOptions?.onProgress,
      signal: uploadOptions?.signal
    });
    if (uploadResult.error || !uploadResult.data) {
      return { data: null, error: uploadResult.error };
    }
    const fileInfo = uploadResult.data;
    const fileId = fileInfo.id;
    const originalViewUrl = fileInfo.url ?? null;
    const registerResult = await this.register({ fileId, userId: uploadOptions?.userId }, requestOptions);
    if (registerResult.error || !registerResult.data) {
      console.warn(
        "[scalemule-sdk] photo.register() failed after storage upload; optimized variants unavailable.",
        registerResult.error
      );
      return {
        data: {
          file_id: fileId,
          photo_id: null,
          original_view_url: originalViewUrl,
          optimized_url_promise: Promise.resolve(null)
        },
        error: null
      };
    }
    const photoId = registerResult.data.id;
    const optimizedUrlPromise = this.pollOptimizationComplete(photoId, requestOptions);
    return {
      data: {
        file_id: fileId,
        photo_id: photoId,
        original_view_url: originalViewUrl,
        optimized_url_promise: optimizedUrlPromise
      },
      error: null
    };
  }
  /**
   * Poll {@link get} until the photo's `optimization_status` is `completed`
   * or the 10s timeout fires. Resolves to a usable transform URL on success;
   * `null` on timeout (caller should fall back to {@link getTransformUrl}
   * which uses the on-demand transform path).
   */
  async pollOptimizationComplete(photoId, requestOptions) {
    const intervalMs = 250;
    const maxAttempts = 40;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const result = await this.get(photoId, requestOptions);
      const status = result.data?.optimization_status;
      if (status === "completed") {
        return this.getOptimalUrl(photoId, 1080);
      }
      await new Promise((r) => setTimeout(r, intervalMs));
    }
    return null;
  }
  /** @deprecated Use upload() instead */
  async uploadPhoto(file, options) {
    return this.upload(file, options);
  }
  /** @deprecated Use transform() instead */
  async transformPhoto(photoId, transformations) {
    return this.transform(photoId, transformations);
  }
  /** @deprecated Use get() instead */
  async getPhoto(id2) {
    return this.get(id2);
  }
};

// src/services/media.ts
var MEDIA_PRESETS = {
  hero: { widths: [400, 800, 1200, 1600, 2400] },
  inline: { widths: [400, 800, 1200] },
  thumbnail: { widths: [120, 240, 360], fit: "cover" },
  avatar: { widths: [64, 128, 256], fit: "cover" },
  logo: { widths: [120, 240, 480] }
};
var MediaService = class extends ServiceModule {
  constructor(client, storage, photo, video, audio) {
    super(client);
    this.storage = storage;
    this.photo = photo;
    this.video = video;
    this.audio = audio;
    this.basePath = "";
  }
  getPresets() {
    return MEDIA_PRESETS;
  }
  async upload(file, options, requestOptions) {
    const mimeType = file.type || "application/octet-stream";
    const kind = detectKind(mimeType);
    const visibility = resolveVisibility(options);
    const isPublic = visibility !== "private";
    const isAnonymous = visibility === "anonymous_visible";
    const gateOnPipeline = shouldGateOnPipeline(options?.policy);
    const emit = (phase, progress, fileId) => {
      options?.onProgress?.({ phase, progress, file_id: fileId });
    };
    const uploadOptions = {
      filename: options?.filename,
      metadata: options?.metadata,
      signal: options?.signal,
      onProgress: (progress) => emit("uploading", progress)
    };
    emit("presigning", 0);
    try {
      if (isAnonymous) {
        return await this.uploadAnonymous(file, mimeType, kind, options, requestOptions, uploadOptions, emit);
      }
      if (kind === "image" && !options?.skipPhotoRegister) {
        return await this.uploadImage(
          file,
          mimeType,
          visibility,
          gateOnPipeline,
          options,
          requestOptions,
          uploadOptions,
          emit
        );
      }
      if (kind === "video" && visibility === "private") {
        const result = await this.video.uploadViaStorage(file, uploadOptions, requestOptions);
        if (result.error || !result.data) {
          return { data: null, error: result.error };
        }
        if (gateOnPipeline) {
          emit("optimizing", 100, result.data.file_id);
          await result.data.hls_url_promise;
        }
        const info = await this.fetchInfoBestEffort(result.data.file_id, requestOptions);
        const asset2 = this.buildAsset(
          info ?? fallbackFileInfo(result.data.file_id, mimeType, visibility, result.data.original_view_url, null),
          {
            photoId: null,
            preset: options?.preset,
            customWidths: options?.customWidths
          }
        );
        emit("ready", 100, result.data.file_id);
        return {
          data: {
            file_id: result.data.file_id,
            photo_id: null,
            original_view_url: result.data.original_view_url,
            optimized_url_promise: Promise.resolve(null),
            hls_url_promise: result.data.hls_url_promise,
            mime_type: mimeType,
            is_public: false,
            visibility,
            cdn_url: null,
            asset: asset2
          },
          error: null
        };
      }
      if (kind === "audio" && visibility === "private") {
        const result = await this.audio.uploadViaStorage(file, uploadOptions, requestOptions);
        if (result.error || !result.data) {
          return { data: null, error: result.error };
        }
        const info = await this.fetchInfoBestEffort(result.data.file_id, requestOptions);
        const asset2 = this.buildAsset(
          info ?? fallbackFileInfo(result.data.file_id, mimeType, visibility, result.data.original_view_url, null),
          {
            photoId: null,
            preset: options?.preset,
            customWidths: options?.customWidths
          }
        );
        emit("ready", 100, result.data.file_id);
        return {
          data: {
            file_id: result.data.file_id,
            photo_id: null,
            original_view_url: result.data.original_view_url,
            optimized_url_promise: Promise.resolve(null),
            hls_url_promise: Promise.resolve(null),
            mime_type: mimeType,
            is_public: false,
            visibility,
            cdn_url: null,
            asset: asset2
          },
          error: null
        };
      }
      const storageResult = isPublic ? await this.storage.upload(file, {
        ...uploadOptions,
        visibility: "app_public",
        skipCompression: true
      }) : await this.storage.uploadPrivate(file, uploadOptions);
      if (storageResult.error || !storageResult.data) {
        return { data: null, error: storageResult.error };
      }
      const fileInfo = storageResult.data;
      const asset = this.buildAsset(fileInfo, {
        photoId: null,
        preset: options?.preset,
        customWidths: options?.customWidths
      });
      emit("ready", 100, fileInfo.id);
      return {
        data: {
          file_id: fileInfo.id,
          photo_id: null,
          original_view_url: fileInfo.url ?? null,
          optimized_url_promise: Promise.resolve(null),
          hls_url_promise: Promise.resolve(null),
          mime_type: mimeType,
          is_public: fileInfo.is_public ?? isPublic,
          visibility: resolveFileVisibility(fileInfo, visibility),
          cdn_url: fileInfo.cdn_url ?? null,
          asset
        },
        error: null
      };
    } catch (error) {
      return {
        data: null,
        error: normalizeThrownError(error)
      };
    }
  }
  async get(fileId, options, requestOptions) {
    const result = await this.storage.getInfo(fileId, requestOptions);
    if (result.error || !result.data) {
      return { data: null, error: result.error };
    }
    return {
      data: this.buildAsset(result.data, {
        photoId: null,
        preset: options?.preset,
        customWidths: options?.customWidths
      }),
      error: null
    };
  }
  async list(params, requestOptions) {
    const result = await this.storage.list(params, requestOptions);
    return {
      data: result.data.map(
        (file) => this.buildAsset(file, {
          photoId: null,
          preset: params?.preset,
          customWidths: params?.customWidths
        })
      ),
      metadata: result.metadata,
      error: result.error
    };
  }
  async delete(fileId, options) {
    try {
      const [, storageResult] = await Promise.all([
        this.photo.delete(fileId, options).catch(() => ({ data: null, error: null })),
        this.storage.delete(fileId, options)
      ]);
      if (storageResult.error && storageResult.error.status !== 404) {
        return { data: null, error: storageResult.error };
      }
      return { data: { deleted: true }, error: null };
    } catch (error) {
      return { data: null, error: normalizeThrownError(error) };
    }
  }
  async releaseQuarantine(fileId, reason = "Released via @scalemule/sdk media.releaseQuarantine()", options) {
    const response = await this.client.post(
      `/v1/storage/admin/files/${pathSegment(fileId, "fileId")}/scan-override`,
      { scan_status: "clean", reason },
      options
    );
    if (response.error) {
      return { data: null, error: response.error };
    }
    return this.get(fileId, void 0, options);
  }
  async getManifest(fileId, options, requestOptions) {
    const file = await this.storage.getInfo(fileId, requestOptions);
    if (file.error || !file.data) {
      return { data: null, error: file.error };
    }
    const manifest = await this.fetchManifest(file.data, options, requestOptions);
    return { data: manifest, error: null };
  }
  buildAsset(file, options, manifest) {
    const visibility = resolveFileVisibility(file);
    const photoId = options?.photoId ?? null;
    const originalUrl = visibility === "anonymous_visible" ? file.cdn_url ?? file.url ?? null : file.url ?? file.cdn_url ?? null;
    return {
      file_id: file.id,
      photo_id: photoId,
      filename: file.filename,
      content_type: file.content_type,
      size_bytes: file.size_bytes,
      kind: detectKind(file.content_type),
      visibility,
      is_public: file.is_public ?? visibility !== "private",
      scan_status: file.scan_status,
      created_at: file.created_at,
      original_url: originalUrl,
      cdn_url: file.cdn_url ?? null,
      manifest: manifest ?? this.buildManifest(file, options)
    };
  }
  buildManifest(file, options) {
    const kind = detectKind(file.content_type);
    const visibility = resolveFileVisibility(file);
    const originalUrl = visibility === "anonymous_visible" ? file.cdn_url ?? file.url ?? null : file.url ?? file.cdn_url ?? null;
    if (!originalUrl) {
      return null;
    }
    if (kind !== "image" || file.content_type === "image/svg+xml") {
      return {
        file_id: file.id,
        content_type: file.content_type,
        preset: "original",
        variants: { original: originalUrl },
        srcset: null,
        default: originalUrl
      };
    }
    const preset = options?.preset ?? "inline";
    const spec = resolvePresetSpec(preset, options?.customWidths);
    const variants = Object.fromEntries(
      spec.widths.map((width) => [
        String(width),
        visibility === "anonymous_visible" ? this.photo.getPublicTransformUrl(file.id, transformOptions(width, spec.fit)) : this.photo.getTransformUrl(file.id, transformOptions(width, spec.fit))
      ])
    );
    const defaultWidth = pickDefaultWidth(spec.widths);
    const defaultUrl = variants[String(defaultWidth)] ?? Object.values(variants)[0] ?? originalUrl;
    return {
      file_id: file.id,
      content_type: file.content_type,
      preset,
      variants,
      srcset: spec.widths.map((width) => `${variants[String(width)]} ${width}w`).join(", "),
      default: defaultUrl
    };
  }
  async uploadAnonymous(file, mimeType, kind, options, requestOptions, uploadOptions, emit) {
    const result = await this.storage.uploadAnonymous(file, uploadOptions);
    if (result.error || !result.data) {
      return { data: null, error: result.error };
    }
    emit("scanning", 100, result.data.id);
    const ready = await this.waitForAnonymousReady(result.data.id, options?.signal, emit);
    if (ready.error) {
      return { data: null, error: ready.error };
    }
    const fileInfo = await this.fetchInfoBestEffort(result.data.id, requestOptions) ?? {
      ...result.data,
      cdn_url: ready.cdnUrl ?? result.data.cdn_url,
      scan_status: ready.scanStatus
    };
    let manifest = this.buildManifest(fileInfo, {
      preset: options?.preset,
      customWidths: options?.customWidths
    });
    if (kind === "image" && fileInfo.content_type !== "image/svg+xml" && options?.preset !== "custom") {
      emit("optimizing", 100, result.data.id);
      const persistedManifest = await this.waitForAnonymousManifest(fileInfo.id, options, requestOptions, emit);
      if (persistedManifest.error) {
        return { data: null, error: persistedManifest.error };
      }
      manifest = persistedManifest.manifest ?? manifest;
    }
    const asset = this.buildAsset(
      fileInfo,
      {
        photoId: null,
        preset: options?.preset,
        customWidths: options?.customWidths
      },
      manifest
    );
    emit("ready", 100, result.data.id);
    return {
      data: {
        file_id: result.data.id,
        photo_id: null,
        original_view_url: fileInfo.cdn_url ?? null,
        optimized_url_promise: Promise.resolve(manifest?.default ?? null),
        hls_url_promise: Promise.resolve(null),
        mime_type: mimeType,
        is_public: true,
        visibility: "anonymous_visible",
        cdn_url: fileInfo.cdn_url ?? null,
        asset
      },
      error: null
    };
  }
  async uploadImage(file, mimeType, visibility, gateOnPipeline, options, requestOptions, uploadOptions, emit) {
    if (visibility === "private") {
      const result = await this.photo.uploadViaStorage(file, uploadOptions, requestOptions);
      if (result.error || !result.data) {
        return { data: null, error: result.error };
      }
      if (gateOnPipeline) {
        emit("optimizing", 100, result.data.file_id);
        await result.data.optimized_url_promise;
      }
      const info2 = await this.fetchInfoBestEffort(result.data.file_id, requestOptions);
      const asset2 = this.buildAsset(
        info2 ?? fallbackFileInfo(result.data.file_id, mimeType, visibility, result.data.original_view_url, null),
        {
          photoId: result.data.photo_id,
          preset: options?.preset,
          customWidths: options?.customWidths
        }
      );
      emit("ready", 100, result.data.file_id);
      return {
        data: {
          file_id: result.data.file_id,
          photo_id: result.data.photo_id,
          original_view_url: result.data.original_view_url,
          optimized_url_promise: result.data.optimized_url_promise,
          hls_url_promise: Promise.resolve(null),
          mime_type: mimeType,
          is_public: false,
          visibility,
          cdn_url: null,
          asset: asset2
        },
        error: null
      };
    }
    const storageResult = await this.storage.upload(file, {
      ...uploadOptions,
      visibility: "app_public",
      skipCompression: true
    });
    if (storageResult.error || !storageResult.data) {
      return { data: null, error: storageResult.error };
    }
    const originalViewUrl = storageResult.data.url ?? null;
    const registerResult = await this.photo.register({ fileId: storageResult.data.id }, requestOptions);
    const photoId = registerResult.error || !registerResult.data ? null : registerResult.data.id;
    const optimizedUrlPromise = photoId ? this.pollPhotoOptimizationComplete(photoId, requestOptions) : Promise.resolve(null);
    if (gateOnPipeline) {
      emit("optimizing", 100, storageResult.data.id);
      await optimizedUrlPromise;
    }
    const info = await this.fetchInfoBestEffort(storageResult.data.id, requestOptions) ?? storageResult.data;
    const asset = this.buildAsset(info, {
      photoId,
      preset: options?.preset,
      customWidths: options?.customWidths
    });
    emit("ready", 100, storageResult.data.id);
    return {
      data: {
        file_id: storageResult.data.id,
        photo_id: photoId,
        original_view_url: originalViewUrl,
        optimized_url_promise: optimizedUrlPromise,
        hls_url_promise: Promise.resolve(null),
        mime_type: mimeType,
        is_public: true,
        visibility,
        cdn_url: info.cdn_url ?? null,
        asset
      },
      error: null
    };
  }
  async waitForAnonymousReady(fileId, signal, emit) {
    const delays = [500, 1e3, 1500, 2e3, 2500, 3e3];
    for (let attempt = 0; attempt < 24; attempt++) {
      if (signal?.aborted) {
        return {
          cdnUrl: null,
          scanStatus: void 0,
          error: { code: "aborted", message: "Upload aborted", status: 0 }
        };
      }
      const status = await this.storage.getFileStatus(fileId);
      if (status.error || !status.data) {
        await sleep4(delays[Math.min(attempt, delays.length - 1)] ?? 3e3);
        continue;
      }
      const scanStatus = status.data.scan.status;
      if (status.data.urls.cdn_url) {
        return { cdnUrl: status.data.urls.cdn_url, scanStatus, error: null };
      }
      if (scanStatus === "threat" || scanStatus === "quarantined" || scanStatus === "error") {
        return {
          cdnUrl: null,
          scanStatus,
          error: scanError(scanStatus)
        };
      }
      emit("scanning", Math.min(99, 10 + attempt * 4), fileId);
      await sleep4(delays[Math.min(attempt, delays.length - 1)] ?? 3e3);
    }
    return {
      cdnUrl: null,
      scanStatus: "pending",
      error: {
        code: "file_scanning",
        message: "File scan did not complete in time. Re-fetch the file status and publish once cdn_url appears.",
        status: 202
      }
    };
  }
  async fetchInfoBestEffort(fileId, requestOptions) {
    const result = await this.storage.getInfo(fileId, requestOptions);
    return result.error || !result.data ? null : result.data;
  }
  async fetchManifest(file, options, requestOptions) {
    const kind = detectKind(file.content_type);
    const visibility = resolveFileVisibility(file);
    if (kind !== "image" || file.content_type === "image/svg+xml") {
      return this.buildManifest(file, options);
    }
    if (visibility !== "anonymous_visible" || options?.preset === "custom") {
      return this.buildManifest(file, options);
    }
    const persisted = await this.photo.getPublicManifest(
      file.id,
      { preset: options?.preset ?? "inline" },
      requestOptions
    );
    if (persisted.error || !persisted.data) {
      return this.buildManifest(file, options);
    }
    return persisted.data;
  }
  async pollPhotoOptimizationComplete(photoId, requestOptions) {
    for (let attempt = 0; attempt < 40; attempt++) {
      const result = await this.photo.get(photoId, requestOptions);
      const status = result.data?.optimization_status;
      if (status === "completed") {
        return this.photo.getTransformUrl(photoId, { width: 1200 });
      }
      await sleep4(250);
    }
    return null;
  }
  async waitForAnonymousManifest(fileId, options, requestOptions, emit) {
    const preset = options?.preset ?? "inline";
    const delays = [500, 1e3, 1500, 2e3, 2500, 3e3];
    for (let attempt = 0; attempt < 30; attempt++) {
      if (options?.signal?.aborted) {
        return {
          manifest: null,
          error: { code: "aborted", message: "Upload aborted", status: 0 }
        };
      }
      const manifest = await this.photo.getPublicManifest(fileId, { preset }, requestOptions);
      if (!manifest.error && manifest.data && manifest.data.ready) {
        return { manifest: manifest.data, error: null };
      }
      emit("optimizing", Math.min(99, 15 + attempt * 3), fileId);
      await sleep4(delays[Math.min(attempt, delays.length - 1)] ?? 3e3);
    }
    return {
      manifest: null,
      error: {
        code: "manifest_pending",
        message: "Photo variants are still being generated. Re-fetch the public manifest once ready flips true.",
        status: 202
      }
    };
  }
};
function detectKind(contentType) {
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("video/")) return "video";
  if (contentType.startsWith("audio/")) return "audio";
  if (contentType.includes("pdf") || contentType.includes("text/") || contentType.includes("word") || contentType.includes("sheet") || contentType.includes("presentation")) {
    return "document";
  }
  return "other";
}
function resolveVisibility(options) {
  if (options?.visibility) return options.visibility;
  if (options?.isPublic === true) return "app_public";
  return "private";
}
function resolveFileVisibility(file, fallback = "private") {
  if (file.visibility) return file.visibility;
  if (file.is_public === true) return "app_public";
  return fallback;
}
function shouldGateOnPipeline(policy) {
  return policy === "safe_public" || policy === "moderated" || policy === "compliance";
}
function resolvePresetSpec(preset, customWidths) {
  if (preset === "custom") {
    const widths = Array.from(
      new Set((customWidths ?? []).filter((value) => Number.isFinite(value) && value > 0))
    ).sort((a, b) => a - b);
    return { widths: widths.length > 0 ? widths : MEDIA_PRESETS.inline.widths };
  }
  return MEDIA_PRESETS[preset];
}
function transformOptions(width, fit) {
  return fit === "cover" ? { width, height: width, fit: "cover" } : { width, fit: fit ?? "contain" };
}
function pickDefaultWidth(widths) {
  if (widths.includes(1200)) return 1200;
  return widths[Math.floor(widths.length / 2)] ?? widths[0] ?? 0;
}
function fallbackFileInfo(fileId, contentType, visibility, originalUrl, cdnUrl) {
  return {
    id: fileId,
    filename: fileId,
    content_type: contentType,
    size_bytes: 0,
    is_public: visibility !== "private",
    visibility,
    cdn_url: cdnUrl ?? void 0,
    url: originalUrl ?? void 0,
    created_at: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function normalizeThrownError(error) {
  if (typeof error === "object" && error && "code" in error && "message" in error) {
    return error;
  }
  return {
    code: "upload_error",
    message: error instanceof Error ? error.message : "Media operation failed",
    status: 500
  };
}
function scanError(status) {
  switch (status) {
    case "threat":
      return {
        code: "file_threat",
        message: "File was flagged as malicious during scanning.",
        status: 409
      };
    case "quarantined":
      return {
        code: "file_quarantined",
        message: "File was quarantined during scanning.",
        status: 409
      };
    default:
      return {
        code: "upload_error",
        message: "File scan failed.",
        status: 500
      };
  }
}
function sleep4(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// src/services/audio.ts
var AudioService = class extends ServiceModule {
  /**
   * @param storage Required for {@link uploadViaStorage}. Wired up by the
   *   top-level {@link ScaleMule} constructor — most call sites should not
   *   instantiate `AudioService` directly.
   */
  constructor(client, storage) {
    super(client);
    this.storage = storage;
    this.basePath = "/v1/audio";
  }
  /**
   * Register a storage-uploaded audio asset with the audio service.
   * Idempotent — re-calling with the same `file_id` returns the existing
   * record.
   */
  async register(args, options) {
    return this.post("/register", { file_id: args.fileId, sm_user_id: args.userId }, options);
  }
  /**
   * Upload a file to storage (browser → S3 direct, private, uncompressed)
   * and register it with the audio service.
   *
   * Mirrors `photo.uploadViaStorage()` / `video.uploadViaStorage()`. If
   * `register()` fails after a successful storage upload, the file is *not*
   * lost — the returned `file_id` is still valid as a generic private storage
   * file. The SDK logs a warning and returns `audio_id: null`.
   */
  async uploadViaStorage(file, uploadOptions, requestOptions) {
    const uploadResult = await this.storage.uploadPrivate(file, {
      filename: uploadOptions?.filename,
      metadata: uploadOptions?.metadata,
      onProgress: uploadOptions?.onProgress,
      signal: uploadOptions?.signal
    });
    if (uploadResult.error || !uploadResult.data) {
      return { data: null, error: uploadResult.error };
    }
    const fileInfo = uploadResult.data;
    const fileId = fileInfo.id;
    const originalViewUrl = fileInfo.url ?? null;
    const registerResult = await this.register({ fileId, userId: uploadOptions?.userId }, requestOptions);
    if (registerResult.error || !registerResult.data) {
      console.warn(
        "[scalemule-sdk] audio.register() failed after storage upload; typed audio metadata unavailable.",
        registerResult.error
      );
      return {
        data: {
          file_id: fileId,
          audio_id: null,
          original_view_url: originalViewUrl
        },
        error: null
      };
    }
    return {
      data: {
        file_id: fileId,
        audio_id: registerResult.data.audio_id,
        original_view_url: originalViewUrl
      },
      error: null
    };
  }
};

// src/services/tts.ts
var TtsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/tts";
  }
  async synthesize(params, options) {
    return this.post(
      "/synthesize",
      {
        text: params.text,
        speech_profile: params.speechProfile,
        voice: params.voice,
        model: params.model,
        provider: params.provider,
        async: params.async,
        access_mode: params.accessMode
      },
      options
    );
  }
  async getJob(id2, options) {
    return this._get(`/jobs/${pathSegment(id2, "id")}`, options);
  }
  async listVoices(params, options) {
    return this._get(this.withQuery("/voices", { provider: params?.provider }), options);
  }
};

// src/services/queue.ts
var DeadLetterApi = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/queue/dead-letter";
  }
  async list(options) {
    return this._get("", options);
  }
  async get(id2, options) {
    return this._get(`/${pathSegment(id2, "id")}`, options);
  }
  async retry(id2, options) {
    return this.post(`/${pathSegment(id2, "id")}/retry`, void 0, options);
  }
  async delete(id2, options) {
    return this.del(`/${pathSegment(id2, "id")}`, options);
  }
};
var QueueService = class extends ServiceModule {
  constructor(client) {
    super(client);
    this.basePath = "/v1/queue";
    this.deadLetter = new DeadLetterApi(client);
  }
  async enqueue(data, options) {
    return this.post("/jobs", data, options);
  }
  async getJob(id2, options) {
    return this._get(`/jobs/${pathSegment(id2, "id")}`, options);
  }
};

// src/services/cache.ts
var CacheService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/cache";
  }
  async get(key, options) {
    return this._get(`/${pathSegment(key, "key")}`, options);
  }
  async set(key, value, ttl, options) {
    return this.post("", { key, value, ttl }, options);
  }
  async delete(key, options) {
    return this.del(`/${pathSegment(key, "key")}`, options);
  }
  async flush(options) {
    return this.del("", options);
  }
};

// src/services/compliance.ts
var ComplianceService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/compliance";
  }
  /** Build query string from params object */
  qs(params) {
    if (!params) return "";
    const entries = Object.entries(params).filter(([, v]) => v !== void 0 && v !== null);
    if (entries.length === 0) return "";
    return "?" + entries.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join("&");
  }
  // --- Audit Logs ---
  async log(data, options) {
    return this.post("/audit-logs", data, options);
  }
  async queryAuditLogs(params, requestOptions) {
    return this._get(`/audit-logs${this.qs(params)}`, requestOptions);
  }
  // --- Legacy GDPR (deprecated) ---
  /** @deprecated Use createDataSubjectRequest({ request_type: 'access', ... }) instead */
  async requestDataExport(userId) {
    return this.post("/gdpr/access-request", { user_id: userId });
  }
  /** @deprecated Use createDataSubjectRequest({ request_type: 'deletion', ... }) instead */
  async requestDataDeletion(userId) {
    return this.post("/gdpr/deletion-request", { user_id: userId });
  }
  /** @deprecated Use log() instead */
  async createAuditLog(data) {
    return this.log(data);
  }
  // --- Consent Purposes ---
  async listConsentPurposes(options) {
    return this._get("/consent-purposes", options);
  }
  async createConsentPurpose(data, options) {
    return this.post("/consent-purposes", data, options);
  }
  // --- Consent v2 ---
  async recordConsent(data, options) {
    return this.post("/consent/v2", data, options);
  }
  async getUserConsents(userId, options) {
    return this._get(`/consent/v2/${pathSegment(userId, "userId")}`, options);
  }
  async withdrawConsent(consentId, data, options) {
    return this.put(`/consent/v2/${pathSegment(consentId, "consentId")}/withdraw`, data || {}, options);
  }
  // --- Data Subject Requests ---
  async createDataSubjectRequest(data, options) {
    return this.post("/dsr", data, options);
  }
  async listDataSubjectRequests(params, requestOptions) {
    return this._get(`/dsr${this.qs(params)}`, requestOptions);
  }
  async getDataSubjectRequest(id2, options) {
    return this._get(`/dsr/${pathSegment(id2, "id")}`, options);
  }
  async updateDsrStatus(id2, data, options) {
    return this.put(`/dsr/${pathSegment(id2, "id")}/status`, data, options);
  }
  async createDsrAction(dsrId, data, options) {
    return this.post(`/dsr/${pathSegment(dsrId, "dsrId")}/actions`, data, options);
  }
  async listDsrActions(dsrId, options) {
    return this._get(`/dsr/${pathSegment(dsrId, "dsrId")}/actions`, options);
  }
  // --- Data Breaches ---
  async reportBreach(data, options) {
    return this.post("/breaches", data, options);
  }
  async listBreaches(params, requestOptions) {
    return this._get(`/breaches${this.qs(params)}`, requestOptions);
  }
  async getBreach(id2, options) {
    return this._get(`/breaches/${pathSegment(id2, "id")}`, options);
  }
  async updateBreach(id2, data, options) {
    return this.put(`/breaches/${pathSegment(id2, "id")}`, data, options);
  }
  // --- Retention Policies ---
  async listRetentionPolicies(options) {
    return this._get("/retention/policies", options);
  }
  async createRetentionPolicy(data, options) {
    return this.post("/retention/policies", data, options);
  }
  // --- Processing Activities ---
  async createProcessingActivity(data, options) {
    return this.post("/processing-activities", data, options);
  }
  async listProcessingActivities(params, requestOptions) {
    return this._get(`/processing-activities${this.qs(params)}`, requestOptions);
  }
  async getProcessingActivity(id2, options) {
    return this._get(`/processing-activities/${pathSegment(id2, "id")}`, options);
  }
  async updateProcessingActivity(id2, data, options) {
    return this.put(`/processing-activities/${pathSegment(id2, "id")}`, data, options);
  }
};

// src/services/orchestrator.ts
var OrchestratorService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/orchestrator";
  }
  async createWorkflow(data, options) {
    return this.post("/workflows", data, options);
  }
  async execute(workflowId, input, options) {
    return this.post(`/workflows/${pathSegment(workflowId, "workflowId")}/execute`, input, options);
  }
  async getExecution(executionId, options) {
    return this._get(`/executions/${pathSegment(executionId, "executionId")}`, options);
  }
  /** @deprecated Use execute() instead */
  async executeWorkflow(workflowId, input) {
    return this.execute(workflowId, input);
  }
};

// src/services/accounts.ts
var AccountsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/accounts";
  }
  async createClient(data, options) {
    return this.post("/clients", data, options);
  }
  async getClients(options) {
    return this._get("/clients", options);
  }
  async createApplication(data, options) {
    return this.post("/applications", data, options);
  }
  async getApplications(options) {
    return this._get("/applications", options);
  }
};

// src/services/identity.ts
var IdentityService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/identity";
  }
  async createApiKey(data, options) {
    return this.post("/api-keys", data, options);
  }
  async listApiKeys(options) {
    return this._get("/api-keys", options);
  }
  async revokeApiKey(id2, options) {
    return this.del(`/api-keys/${pathSegment(id2, "id")}`, options);
  }
  /**
   * Explicitly link an anonymous_id to the current authenticated user.
   * Called automatically on init when both a session and anonymous_id exist
   * (transitional path for users who registered before identity linking existed).
   */
  async identify(anonymousId, deviceFingerprintHash, options) {
    return this.post(
      "/identify",
      { anonymous_id: anonymousId, device_fingerprint_hash: deviceFingerprintHash },
      options
    );
  }
};

// src/services/catalog.ts
var CatalogService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/catalog";
  }
  async listServices(options) {
    return this._get("/services", options);
  }
  async getServiceHealth(name, options) {
    return this._get(`/services/${pathSegment(name, "name")}/health`, options);
  }
};

// src/services/flagcontent.ts
var FlagContentService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/flagcontent";
  }
  async createFlag(data, options) {
    return this.post("/flags", data, options);
  }
  async checkFlag(params, requestOptions) {
    return this._get(this.withQuery("/flags/check", params), requestOptions);
  }
  async getFlag(id2, options) {
    return this._get(`/flags/${pathSegment(id2, "id")}`, options);
  }
  async submitAppeal(data, options) {
    return this.post("/appeals", data, options);
  }
  async getAppeal(id2, options) {
    return this._get(`/appeals/${pathSegment(id2, "id")}`, options);
  }
};

// src/services/creator-maker.ts
var CreatorMakerService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/creator-maker";
  }
  /** Submit a generation job. */
  async generate(data, options) {
    return this.post("/jobs", data, options);
  }
  /** Get a generation job by ID. */
  async getJob(jobId, options) {
    return this._get(`/jobs/${pathSegment(jobId, "jobId")}`, options);
  }
  /** Long-poll for job completion (server holds up to 30s). */
  async pollJob(jobId, options) {
    return this._get(`/jobs/${pathSegment(jobId, "jobId")}/poll`, {
      ...options,
      timeout: 35e3
    });
  }
  /** List the current user's generation jobs. */
  async listJobs(params, options) {
    return this._list("/jobs", params, options);
  }
  /** Cancel a pending or queued job. */
  async cancelJob(jobId, options) {
    return this.post(`/jobs/${pathSegment(jobId, "jobId")}/cancel`, void 0, options);
  }
  /** Retry a failed job. */
  async retryJob(jobId, options) {
    return this.post(`/jobs/${pathSegment(jobId, "jobId")}/retry`, void 0, options);
  }
  /** Generate variations of a completed job. */
  async generateVariations(jobId, options) {
    return this.post(`/jobs/${pathSegment(jobId, "jobId")}/variations`, void 0, options);
  }
  /** List available style presets, optionally filtered by mode. */
  async listPresets(params, options) {
    return this._get(this.withQuery("/presets", params), options);
  }
  /** Get a style preset by slug. */
  async getPreset(slug, options) {
    return this._get(`/presets/${pathSegment(slug, "slug")}`, options);
  }
  /** Create a project. */
  async createProject(data, options) {
    return this.post("/projects", data, options);
  }
  /** List the current user's projects. */
  async listProjects(params, options) {
    return this._list("/projects", params, options);
  }
  /** Get generation usage and credit balance. */
  async getUsage(options) {
    return this._get("/usage", options);
  }
  /** Get a generation output by ID. */
  async getOutput(outputId, options) {
    return this._get(`/outputs/${pathSegment(outputId, "outputId")}`, options);
  }
  /** Get a download URL for a generation output. */
  async getDownloadUrl(outputId, options) {
    return this._get(`/outputs/${pathSegment(outputId, "outputId")}/download`, options);
  }
};

// src/services/agent-auth.ts
var AgentAuthService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/auth";
  }
  async registerAgent(data, options) {
    return this.post("/register/agent", data, options);
  }
  async listTokens(options) {
    return this._get("/agent-tokens", options);
  }
  async createToken(data, options) {
    return this.post("/agent-tokens", data, options);
  }
  async revokeToken(id2, options) {
    return this.del(`/agent-tokens/${pathSegment(id2, "id")}`, options);
  }
  async rotateToken(id2, options) {
    return this.post(`/agent-tokens/${pathSegment(id2, "id")}/rotate`, void 0, options);
  }
  async exchangeToken(data, options) {
    return this.post("/agent-tokens/exchange", data, options);
  }
  async listSigningKeys(options) {
    return this._get("/agent-signing-keys", options);
  }
  async addSigningKey(data, options) {
    return this.post("/agent-signing-keys", data, options);
  }
  async revokeSigningKey(id2, options) {
    return this.del(`/agent-signing-keys/${pathSegment(id2, "id")}`, options);
  }
  async getProfile(options) {
    return this._get("/agent-profile", options);
  }
  async updateProfile(data, options) {
    return this.patch("/agent-profile", data, options);
  }
  async getSecurityPolicy(appId, options) {
    return this._get(`/applications/${pathSegment(appId, "appId")}/agent-security`, options);
  }
  async updateSecurityPolicy(appId, data, options) {
    return this.put(`/applications/${pathSegment(appId, "appId")}/agent-security`, data, options);
  }
};

// src/services/agents.ts
var AgentsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/agents";
  }
  // Orchestrated registration
  async registerAgent(data, options) {
    return this.post("/register-agent", data, options);
  }
  async deactivateAgent(id2, options) {
    return this.post(`/agents/${pathSegment(id2, "id")}/deactivate`, void 0, options);
  }
  // Agent CRUD
  async create(data, options) {
    return this.post("/agents", data, options);
  }
  async list(params, options) {
    return this._list("/agents", params, options);
  }
  async get(id2, options) {
    return this._get(`/agents/${pathSegment(id2, "id")}`, options);
  }
  async update(id2, data, options) {
    return this.patch(`/agents/${pathSegment(id2, "id")}`, data, options);
  }
  async remove(id2, options) {
    return this.del(`/agents/${pathSegment(id2, "id")}`, options);
  }
  async setDefaultWorkspace(id2, data, options) {
    return this.post(`/agents/${pathSegment(id2, "id")}/set-default-workspace`, data, options);
  }
  // Runtime Templates
  async createTemplate(data, options) {
    return this.post("/runtime-templates", data, options);
  }
  async listTemplates(params, options) {
    return this._list("/runtime-templates", params, options);
  }
  async getTemplate(id2, options) {
    return this._get(
      `/runtime-templates/${pathSegment(id2, "id")}`,
      options
    );
  }
  async createTemplateVersion(id2, data, options) {
    return this.post(`/runtime-templates/${pathSegment(id2, "id")}/versions`, data, options);
  }
  async listTemplateVersions(id2, options) {
    return this._get(`/runtime-templates/${pathSegment(id2, "id")}/versions`, options);
  }
  // Workspaces
  async createWorkspace(data, options) {
    return this.post("/workspaces", data, options);
  }
  async listWorkspaces(params, options) {
    return this._list("/workspaces", params, options);
  }
  async getWorkspace(id2, options) {
    return this._get(`/workspaces/${pathSegment(id2, "id")}`, options);
  }
  async updateWorkspace(id2, data, options) {
    return this.patch(`/workspaces/${pathSegment(id2, "id")}`, data, options);
  }
  async addOsAccount(workspaceId, data, options) {
    return this.post(`/workspaces/${pathSegment(workspaceId, "workspaceId")}/os-accounts`, data, options);
  }
};

// src/services/agent-projects.ts
var AgentProjectsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/agent-projects";
  }
  withAppId(path, applicationId) {
    return applicationId ? this.withQuery(path, { application_id: applicationId }) : path;
  }
  // Projects
  async createProject(data, applicationId, options) {
    return this.post(this.withAppId("/projects", applicationId), data, options);
  }
  async listProjects(params, options) {
    return this._list("/projects", params, options);
  }
  async getProject(id2, applicationId, options) {
    return this._get(this.withAppId(`/projects/${pathSegment(id2, "id")}`, applicationId), options);
  }
  async updateProject(id2, data, applicationId, options) {
    return this.patch(this.withAppId(`/projects/${pathSegment(id2, "id")}`, applicationId), data, options);
  }
  // Members (use auth user_id)
  async addMember(projectId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/members`, applicationId),
      data,
      options
    );
  }
  async listMembers(projectId, params, options) {
    const qs = {};
    if (params?.application_id) qs.application_id = params.application_id;
    if (params?.hydrate) qs.hydrate = "true";
    const path = Object.keys(qs).length ? this.withQuery(`/projects/${pathSegment(projectId, "projectId")}/members`, qs) : `/projects/${pathSegment(projectId, "projectId")}/members`;
    const result = await this._get(path, options);
    return { data: result.data?.members ?? [], error: result.error };
  }
  async updateMember(projectId, userId, data, applicationId, options) {
    return this.patch(
      this.withAppId(
        `/projects/${pathSegment(projectId, "projectId")}/members/${pathSegment(userId, "userId")}`,
        applicationId
      ),
      data,
      options
    );
  }
  async removeMember(projectId, userId, applicationId, options) {
    return this.del(
      this.withAppId(
        `/projects/${pathSegment(projectId, "projectId")}/members/${pathSegment(userId, "userId")}`,
        applicationId
      ),
      options
    );
  }
  // Tasks
  async createTask(projectId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/tasks`, applicationId),
      data,
      options
    );
  }
  async listTasks(projectId, params, options) {
    return this._list(`/projects/${pathSegment(projectId, "projectId")}/tasks`, params, options);
  }
  async getTask(id2, applicationId, options) {
    return this._get(this.withAppId(`/tasks/${pathSegment(id2, "id")}`, applicationId), options);
  }
  async updateTask(id2, data, applicationId, options) {
    return this.patch(this.withAppId(`/tasks/${pathSegment(id2, "id")}`, applicationId), data, options);
  }
  async reorderTasks(projectId, taskIds, applicationId, options) {
    return this.post(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/tasks/reorder`, applicationId),
      { task_ids: taskIds },
      options
    );
  }
  // Lifecycle (use registry agent_id)
  async claimNext(agentId, applicationId, options) {
    const result = await this.post(
      this.withAppId("/tasks/next-available", applicationId),
      { agent_id: agentId },
      options
    );
    if (!result.data || typeof result.data !== "object" || !("task_id" in result.data)) {
      return { data: null, error: result.error };
    }
    return result;
  }
  async claim(taskId, agentId, applicationId, options) {
    return this.post(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/claim`, applicationId),
      { agent_id: agentId },
      options
    );
  }
  async heartbeat(taskId, agentId, applicationId, options) {
    return this.post(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/heartbeat`, applicationId),
      { agent_id: agentId },
      options
    );
  }
  async startTask(taskId, agentId, applicationId, options) {
    return this.post(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/start`, applicationId),
      { agent_id: agentId },
      options
    );
  }
  async submit(taskId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/submit`, applicationId),
      data,
      options
    );
  }
  async block(taskId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/block`, applicationId),
      data,
      options
    );
  }
  // Assignment
  async assignAgent(taskId, data, applicationId, options) {
    return this.post(this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/assign`, applicationId), data, options);
  }
  async unassignAgent(taskId, agentId, applicationId, options) {
    return this.del(
      this.withAppId(
        `/tasks/${pathSegment(taskId, "taskId")}/assign/${pathSegment(agentId, "agentId")}`,
        applicationId
      ),
      options
    );
  }
  // History
  async listAttempts(taskId, applicationId, options) {
    const result = await this._get(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/attempts`, applicationId),
      options
    );
    return { data: result.data?.attempts ?? [], error: result.error };
  }
  async listTransitions(taskId, applicationId, options) {
    const result = await this._get(
      this.withAppId(`/tasks/${pathSegment(taskId, "taskId")}/transitions`, applicationId),
      options
    );
    return { data: result.data?.transitions ?? [], error: result.error };
  }
  // Documents
  async createDocument(projectId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/documents`, applicationId),
      data,
      options
    );
  }
  async listDocuments(projectId, applicationId, options) {
    const result = await this._get(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/documents`, applicationId),
      options
    );
    return { data: result.data?.documents ?? [], error: result.error };
  }
  async deleteDocument(documentId, applicationId, options) {
    return this.del(
      this.withAppId(`/documents/${pathSegment(documentId, "documentId")}`, applicationId),
      options
    );
  }
  // Pipelines
  async createPipeline(projectId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/pipelines`, applicationId),
      data,
      options
    );
  }
  async listPipelines(projectId, applicationId, options) {
    const result = await this._get(
      this.withAppId(`/projects/${pathSegment(projectId, "projectId")}/pipelines`, applicationId),
      options
    );
    return { data: result.data?.pipelines ?? [], error: result.error };
  }
  async createPipelineVersion(pipelineId, data, applicationId, options) {
    return this.post(
      this.withAppId(`/pipelines/${pathSegment(pipelineId, "pipelineId")}/versions`, applicationId),
      data,
      options
    );
  }
  async listPipelineVersions(pipelineId, applicationId, options) {
    const result = await this._get(
      this.withAppId(`/pipelines/${pathSegment(pipelineId, "pipelineId")}/versions`, applicationId),
      options
    );
    return { data: result.data?.versions ?? [], error: result.error };
  }
  // --------------------------------------------------------------------------
  // Project Grants
  // --------------------------------------------------------------------------
  async createGrant(data, options) {
    return this.post("/project-grants", data, options);
  }
  async listGrants(projectId, options) {
    const result = await this._get(
      this.withQuery("/project-grants", { project_id: projectId }),
      options
    );
    return { data: result.data?.grants ?? result.data ?? [], error: result.error };
  }
  async getGrant(id2, options) {
    return this._get(`/project-grants/${pathSegment(id2, "id")}`, options);
  }
  /** Public endpoint — no auth required. Returns masked email + project name. */
  async getGrantInfo(id2, options) {
    return this._get(`/project-grants/${pathSegment(id2, "id")}/info`, { skipAuth: true, ...options });
  }
  async revokeGrant(id2, options) {
    return this.del(`/project-grants/${pathSegment(id2, "id")}`, options);
  }
  async resendGrantInvitation(id2, data, options) {
    return this.post(`/project-grants/${pathSegment(id2, "id")}/resend`, data, options);
  }
  async redeemGrant(id2, options) {
    return this.post(`/project-grants/${pathSegment(id2, "id")}/redeem`, void 0, options);
  }
};

// src/services/agent-tools.ts
var AgentToolsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/agent-tools";
  }
  // Tools
  async createTool(data, options) {
    return this.post("/tools", data, options);
  }
  async listTools(params, options) {
    return this._list("/tools", params, options);
  }
  async getTool(id2, options) {
    return this._get(`/tools/${pathSegment(id2, "id")}`, options);
  }
  async createCapability(toolId, data, options) {
    return this.post(`/tools/${pathSegment(toolId, "toolId")}/capabilities`, data, options);
  }
  async listCapabilities(toolId, options) {
    return this._get(`/tools/${pathSegment(toolId, "toolId")}/capabilities`, options);
  }
  // Tool Integrations
  async createIntegration(data, options) {
    return this.post("/tool-integrations", data, options);
  }
  async listIntegrations(params, options) {
    return this._list("/tool-integrations", params, options);
  }
  async updateIntegration(id2, data, options) {
    return this.patch(`/tool-integrations/${pathSegment(id2, "id")}`, data, options);
  }
  // Credentials
  async createCredential(data, options) {
    return this.post("/credentials", data, options);
  }
  async listCredentials(params, options) {
    return this._list("/credentials", params, options);
  }
  async updateCredential(id2, data, options) {
    return this.patch(`/credentials/${pathSegment(id2, "id")}`, data, options);
  }
  async createScope(credentialId, data, options) {
    return this.post(
      `/credentials/${pathSegment(credentialId, "credentialId")}/scopes`,
      data,
      options
    );
  }
  async listScopes(credentialId, options) {
    return this._get(`/credentials/${pathSegment(credentialId, "credentialId")}/scopes`, options);
  }
  // Entitlements
  async grantEntitlement(data, options) {
    return this.post("/agent-tool-entitlements", data, options);
  }
  async listEntitlements(params, options) {
    return this._list("/agent-tool-entitlements", params, options);
  }
  async revokeEntitlement(id2, options) {
    return this.del(`/agent-tool-entitlements/${pathSegment(id2, "id")}`, options);
  }
  async authorizeAction(data, options) {
    return this.post("/authorize-action", data, options);
  }
  // Data Sources
  async createDataSource(data, options) {
    return this.post("/data-sources", data, options);
  }
  async listDataSources(params, options) {
    return this._list("/data-sources", params, options);
  }
  // Data Access Policies
  async createDataAccessPolicy(data, options) {
    return this.post("/data-access-policies", data, options);
  }
  async listDataAccessPolicies(params, options) {
    return this._list("/data-access-policies", params, options);
  }
};

// src/services/agent-models.ts
var AgentModelsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/agent-models";
  }
  // Providers
  async createProvider(data, options) {
    return this.post("/model-providers", data, options);
  }
  async listProviders(params, options) {
    return this._list("/model-providers", params, options);
  }
  // Models
  async createModel(data, options) {
    return this.post("/models", data, options);
  }
  async listModels(params, options) {
    return this._list("/models", params, options);
  }
  async getModel(id2, options) {
    return this._get(`/models/${pathSegment(id2, "id")}`, options);
  }
  async createPricing(modelId, data, options) {
    return this.post(`/models/${pathSegment(modelId, "modelId")}/pricing`, data, options);
  }
  async listPricing(modelId, options) {
    return this._get(`/models/${pathSegment(modelId, "modelId")}/pricing`, options);
  }
  // Entitlements
  async createEntitlement(data, options) {
    return this.post("/model-entitlements", data, options);
  }
  async listEntitlements(params, options) {
    return this._list("/model-entitlements", params, options);
  }
  async deleteEntitlement(id2, options) {
    return this.del(`/model-entitlements/${pathSegment(id2, "id")}`, options);
  }
  // Usage & Reporting
  async recordUsage(data, options) {
    return this.post("/usage-records", data, options);
  }
  async listUsage(params, options) {
    return this._list("/usage-records", params, options);
  }
  async getUsageSummary(params, options) {
    return this._get(this.withQuery("/usage-records/summary", params), options);
  }
  async getCostReport(params, options) {
    return this._get(this.withQuery("/cost-report", params), options);
  }
};

// src/services/agent-sessions.ts
var AgentSessionsService = class extends ServiceModule {
  constructor() {
    super(...arguments);
    this.basePath = "/v1/agent-sessions";
  }
  // Sessions
  async createSession(data, options) {
    return this.post("/sessions", data, options);
  }
  async listSessions(params, options) {
    return this._list("/sessions", params, options);
  }
  async getSession(id2, options) {
    return this._get(`/sessions/${pathSegment(id2, "id")}`, options);
  }
  async startSession(id2, options) {
    return this.post(`/sessions/${pathSegment(id2, "id")}/start`, void 0, options);
  }
  async endSession(id2, data, options) {
    return this.post(`/sessions/${pathSegment(id2, "id")}/end`, data, options);
  }
  // Logs
  async appendLog(sessionId, data, options) {
    return this.post(`/sessions/${pathSegment(sessionId, "sessionId")}/logs`, data, options);
  }
  async listLogs(sessionId, options) {
    return this._get(`/sessions/${pathSegment(sessionId, "sessionId")}/logs`, options);
  }
  // Artifacts
  async addArtifact(sessionId, data, options) {
    return this.post(`/sessions/${pathSegment(sessionId, "sessionId")}/artifacts`, data, options);
  }
  async listArtifacts(sessionId, options) {
    return this._get(`/sessions/${pathSegment(sessionId, "sessionId")}/artifacts`, options);
  }
};

// src/browser-capture.ts
async function prepareCommunityMapAttachment(file) {
  const types = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "video/mp4",
    "video/quicktime",
    "video/webm",
    "audio/mpeg",
    "audio/mp4",
    "audio/wav",
    "audio/x-wav",
    "audio/ogg",
    "audio/webm"
  ];
  if (!types.includes(file.type))
    throw new Error(
      "Choose JPEG, PNG or WebP photos, MP4/MOV/WebM video, or MP3/M4A/WAV/Ogg audio. For HEIC, export as JPEG first."
    );
  if (!file.size || file.size > 25 * 1024 * 1024)
    throw new Error("Choose a file up to 25 MiB. Record a shorter clip if needed.");
  return file;
}
async function startMediaCapture(kind, signal) {
  const candidates = kind === "video" ? ["video/mp4;codecs=h264,aac", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"] : ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/webm"];
  const mimeType = typeof MediaRecorder === "undefined" ? void 0 : candidates.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mimeType || !navigator.mediaDevices?.getUserMedia)
    throw new Error("Recording is unavailable in this browser. Use the camera or choose a file instead.");
  signal?.throwIfAborted();
  const stream = await navigator.mediaDevices.getUserMedia(
    kind === "video" ? {
      audio: true,
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280, max: 1280 },
        height: { ideal: 720, max: 720 },
        frameRate: { ideal: 24, max: 30 }
      }
    } : { audio: { channelCount: { ideal: 1 }, echoCancellation: true, noiseSuppression: true }, video: false }
  );
  const release = () => stream.getTracks().forEach((t) => t.stop());
  if (signal?.aborted) {
    release();
    signal.throwIfAborted();
  }
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2e6, audioBitsPerSecond: 96e3 });
  } catch (e) {
    release();
    throw e;
  }
  let cancelled = false;
  let failure;
  let bytes = 0;
  const chunks = [];
  let timer;
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  const cancel = () => {
    cancelled = true;
    stop();
    release();
  };
  const result = new Promise((resolve, reject) => {
    const clean = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      release();
    };
    recorder.ondataavailable = (event) => {
      bytes += event.data.size;
      if (bytes > 25 * 1024 * 1024) {
        failure = new Error("The recording is too large. Try a shorter clip.");
        stop();
      } else if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => {
      failure = new Error("Recording was interrupted. Try again or choose a file.");
      stop();
    };
    recorder.onstop = () => {
      clean();
      if (failure) reject(failure);
      else if (cancelled || !chunks.length) resolve(null);
      else {
        const type = recorder.mimeType.split(";")[0] || (kind === "audio" ? "audio/webm" : "video/webm");
        const extension = type.includes("mp4") ? kind === "audio" ? "m4a" : "mp4" : type.includes("ogg") ? "ogg" : "webm";
        resolve(new File(chunks, `community-${kind}-${Date.now()}.${extension}`, { type }));
      }
      chunks.length = 0;
    };
    signal?.addEventListener("abort", cancel, { once: true });
    try {
      recorder.start(250);
      timer = setTimeout(stop, kind === "video" ? 15e3 : 6e4);
    } catch (error) {
      clean();
      reject(error);
    }
  });
  return { stream, result, stop, cancel };
}

// src/index.ts
var ScaleMule = class {
  /** @deprecated Use `workspaces` instead */
  get teams() {
    return this.workspaces;
  }
  constructor(config) {
    this._client = new ScaleMuleClient(config);
    this.health = { veterinary: new PrivateRecordsService(this._client, "health/veterinary") };
    this.insurance = {
      policies: new PrivateRecordsService(this._client, "insurance/policies"),
      claims: new PrivateRecordsService(this._client, "insurance/claims")
    };
    this.auth = new AuthService(this._client);
    this.storage = new StorageService(this._client);
    this.realtime = new RealtimeService(this._client);
    this.video = new VideoService(this._client, this.storage);
    this.data = new DataService(this._client);
    this.alerts = new AlertsService(this._client);
    this.chat = new ChatService(this._client);
    this.conference = new ConferenceService(this._client);
    this.social = new SocialService(this._client);
    this.socialPolicy = new SocialPolicyService(this._client);
    this.referrals = new ReferralsService(this._client);
    this.billing = new BillingService(this._client);
    this.leads = new LeadsService(this._client);
    this.analytics = new AnalyticsService(this._client);
    this.flags = new FlagsService(this._client);
    this.communication = new CommunicationService(this._client);
    this.notifications = new NotificationsService(this._client);
    this.scheduler = new SchedulerService(this._client);
    this.decisions = new DecisionsService(this._client);
    this.providerDirectory = new ProviderDirectoryService(this._client);
    this.bookings = new BookingsService(this._client);
    this.permissions = new PermissionsService(this._client);
    this.workspaces = new WorkspacesService(this._client);
    this.accounts = new AccountsService(this._client);
    this.identity = new IdentityService(this._client);
    this.catalog = new CatalogService(this._client);
    this.cache = new CacheService(this._client);
    this.queue = new QueueService(this._client);
    this.search = new SearchService(this._client);
    this.logger = new LoggerService(this._client);
    this.webhooks = new WebhooksService(this._client);
    this.newsletters = new NewslettersService(this._client);
    this.leaderboard = new LeaderboardService(this._client);
    this.listings = new ListingsService(this._client);
    this.communityMaps = new CommunityMapsService(this._client);
    this.localIntelligence = new LocalIntelligenceService(this._client);
    this.ads = new AdsService(this._client);
    this.engagement = new EngagementService(this._client);
    this.polls = new PollsService(this._client);
    this.events = new EventsService(this._client);
    this.graph = new GraphService(this._client);
    this.functions = new FunctionsService(this._client);
    this.photo = new PhotoService(this._client, this.storage);
    this.audio = new AudioService(this._client, this.storage);
    this.media = new MediaService(this._client, this.storage, this.photo, this.video, this.audio);
    this.tts = new TtsService(this._client);
    this.flagContent = new FlagContentService(this._client);
    this.creatorMaker = new CreatorMakerService(this._client);
    this.compliance = new ComplianceService(this._client);
    this.orchestrator = new OrchestratorService(this._client);
    this.agentAuth = new AgentAuthService(this._client);
    this.agents = new AgentsService(this._client);
    this.agentProjects = new AgentProjectsService(this._client);
    this.agentTools = new AgentToolsService(this._client);
    this.agentModels = new AgentModelsService(this._client);
    this.agentSessions = new AgentSessionsService(this._client);
    this.ai = new AiService(this._client);
  }
  /**
   * Initialize the client — loads persisted session from storage.
   * Call this once after construction, before making authenticated requests.
   */
  async initialize() {
    await this._client.initialize();
    const anonymousId = this._client.getAnonymousId();
    if (this._client.isAuthenticated() && anonymousId) {
      this.identity.identify(anonymousId).catch(() => {
      });
    }
  }
  /**
   * Set authentication session (token + userId).
   * Persisted to storage for cross-session continuity.
   */
  async setSession(token, userId) {
    return this._client.setSession(token, userId);
  }
  /** Clear the current session and remove from storage. */
  async clearSession() {
    return this._client.clearSession();
  }
  /** Set access token (in-memory only, not persisted). */
  setAccessToken(token) {
    this._client.setAccessToken(token);
  }
  /** Clear access token. */
  clearAccessToken() {
    this._client.clearAccessToken();
  }
  /** Current session token, or null. */
  getSessionToken() {
    return this._client.getSessionToken();
  }
  /** Current user ID, or null. */
  getUserId() {
    return this._client.getUserId();
  }
  /** Whether a session token is set. */
  isAuthenticated() {
    return this._client.isAuthenticated();
  }
  /** The anonymous visitor ID used for identity linking. */
  getAnonymousId() {
    return this._client.getAnonymousId();
  }
  // --------------------------------------------------------------------------
  // Multi-Account Session Pool (Phase 2)
  // --------------------------------------------------------------------------
  /** Get all accounts in the session pool (requires enableMultiSession) */
  getSessionPool() {
    return this._client.getSessionPool();
  }
  /** Get the active account, or null */
  getActiveAccount() {
    return this._client.getActiveAccount();
  }
  /** Switch to a different account in the pool. Returns false if not found. */
  async switchAccount(userId) {
    return this._client.switchAccount(userId);
  }
  /** Remove a specific account from the pool */
  async removeAccount(userId) {
    return this._client.removeAccount(userId);
  }
  /** Clear all accounts from the pool */
  async clearAllAccounts() {
    return this._client.clearAllAccounts();
  }
  // --------------------------------------------------------------------------
  // Account Switcher (Secure — metadata only, re-auth required)
  // --------------------------------------------------------------------------
  /** Whether the account switcher is enabled */
  isAccountSwitcherEnabled() {
    return this._client.isAccountSwitcherEnabled();
  }
  /** The configured privacy level for the account switcher */
  getAccountSwitcherPrivacy() {
    return this._client.getAccountSwitcherPrivacy();
  }
  /**
   * Get all accounts that have previously logged in on this device.
   * Returns privacy-transformed display data — no raw PII in masked/minimal modes.
   * Requires `enableAccountSwitcher: true` in config.
   */
  getKnownAccounts() {
    return this._client.getKnownAccounts();
  }
  /**
   * Forget a specific account — removes it from the known accounts list.
   * Does NOT affect any active session.
   */
  async removeKnownAccount(userId) {
    return this._client.removeKnownAccount(userId);
  }
  /** Forget all known accounts on this device. */
  async clearKnownAccounts() {
    return this._client.clearKnownAccounts();
  }
  /** The base URL being used for API requests. */
  getBaseUrl() {
    return this._client.getBaseUrl();
  }
  /** The application ID, or null if not configured. */
  getApplicationId() {
    return this._client.getApplicationId();
  }
  /** Set the active workspace context. All subsequent requests include this as x-sm-workspace-id. */
  setWorkspaceContext(id2) {
    this._client.setWorkspaceContext(id2);
  }
  /** Get the current workspace ID, or null. */
  getWorkspaceId() {
    return this._client.getWorkspaceId();
  }
  /** Access the underlying ScaleMuleClient for advanced usage. */
  getClient() {
    return this._client;
  }
};
var index_default = ScaleMule;
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  AccountsService,
  AdsService,
  AgentAuthService,
  AgentModelsService,
  AgentProjectsService,
  AgentSessionsService,
  AgentToolsService,
  AgentsService,
  AiService,
  AlertsService,
  AnalyticsService,
  AudioService,
  AuthService,
  BillingService,
  BookingsService,
  CacheService,
  CarePayoutService,
  CatalogService,
  ChatService,
  CommunicationService,
  CommunityMapsEditorialService,
  CommunityMapsGeographyService,
  CommunityMapsService,
  ComplianceService,
  ConferenceService,
  CreatorMakerService,
  DataService,
  DecisionsService,
  ENGAGEMENT_MAX_ENTITIES,
  ENGAGEMENT_MAX_SEEN,
  EXPERIMENTS_PROPERTY,
  EXPERIMENT_EXPOSED_EVENT,
  EngagementService,
  ErrorCodes,
  EventsService,
  FlagContentService,
  FlagsService,
  FunctionsService,
  GraphService,
  IdentityService,
  LEADERBOARD_DISPLAY_NAME_LENGTH,
  LEADERBOARD_NOT_SIGNED_IN,
  LEADERBOARD_TEAM_CHANGE_TOO_SOON,
  LEADERBOARD_TEAM_LENGTH,
  LEGACY_ANONYMOUS_ID_KEYS,
  LeaderboardService,
  LeadsService,
  ListingsService,
  LocalIntelligenceService,
  LoggerService,
  MAX_EXPERIMENTS_PER_EVENT,
  MEDIA_PRESETS,
  MediaService,
  NewslettersService,
  NotificationsService,
  OrchestratorService,
  PHONE_COUNTRIES,
  PHOTO_BREAKPOINTS,
  PermissionsService,
  PhotoService,
  PollsService,
  PrivateRecordsService,
  ProviderDirectoryService,
  QueueService,
  RealtimeService,
  ReferralsService,
  STORAGE_KEYS,
  ScaleMule,
  ScaleMuleClient,
  ScaleMulePathError,
  SchedulerService,
  SearchService,
  ServiceModule,
  SocialPolicyService,
  SocialService,
  StorageService,
  TeamsService,
  TtsService,
  UploadResumeStore,
  UploadTelemetry,
  VideoService,
  WEB_PUSH_SERVICE_WORKER,
  WebPushManager,
  WebhooksService,
  WorkspacesService,
  applyIntelligenceChanges,
  buildClientContextHeaders,
  calculateTotalParts,
  canPerform,
  composePhoneNumber,
  countryFlag,
  createUploadPlan,
  detectCountryFromE164,
  detectNetworkClass,
  devicePositionPayload,
  engagementFailure,
  ensureAnonymousId,
  experimentVariant,
  exposureEvent,
  exposureStorageKey,
  extractClientContext,
  findPhoneCountryByCode,
  findPhoneCountryByDialCode,
  findUnsafePathReason,
  generateAnonymousId,
  generateUploadSessionId,
  getMeasuredBandwidthMbps,
  getPartRange,
  hasMinRoleLevel,
  isEngagementReference,
  isExperimentKey,
  isValidE164Phone,
  isVariantKey,
  leaderboardFailure,
  leaderboardPeriodKey,
  localHouseRequest,
  normalizeAndValidatePhone,
  normalizeExperiments,
  normalizePhoneNumber,
  pathSegment,
  pollSharePercent,
  pollVoterKey,
  prepareCommunityMapAttachment,
  privateCommandId,
  readAnonymousId,
  resolveStrategy,
  startMediaCapture,
  uploadMultipartToS3,
  uploadSingleToS3,
  validateIP,
  withExperiments
});
