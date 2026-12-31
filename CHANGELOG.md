# Changelog

## 0.0.100 - 2026-12-31

- Added optional screening, private mediation and supplier snapshot checks to Ads. Screening and mediation require explicit service capabilities.
- Added the server-only `checkMerchantBasket` helper for checking Deals attribution and refund previews. No delivery or credit is authorized.

## 0.0.99 - 2026-12-31

- Added server-side `rewardSupport` for private daily reward status, receipt reviews and appeals through an authenticated member transport.

## 0.0.98 - 2026-12-31

- Added `sm.ads.offerProposals`, `saveOfferProposal` and `checkOfferProposal` for account-scoped draft terms, history and non-billable diagnostics. Keep a stable operation key for each edit. Submitted milestones never qualify as verified evidence.

## 0.0.95 - 2026-12-30

- Added `sm.engagement.dailyPick(locale)` and a small server entry point for daily picks, reward receipts, confirmed play days, level progress and opt-in Apple campaign links.

- Publisher servers can use `sm.ads.checkHouse`, `planHouse` and `houseClick` for one unpaid site placement. The check requires a server that supports exact site selection. Treat missing readiness as unknown. Paid delivery, offer enrollment and reward issuance are outside this API.

## 0.0.94 - 2026-12-24

- **`sm.engagement`**: stamps, the weekly streak, the week's picks, quizzes and the private saved collection of an application that has Engagement switched on. Same calls as the iOS SDK's `ScaleMuleEngagement`: `switches()`, `picks()` (both without an account), `summary(entityIds)`, `stamps()`, `entityStamps(id)`, `streak()`, `markSeen(stamps)`, `quiz(id)`, `answer(quizId, position, choice)`, `collection(kind)`, `save(kind, refId)`, `remove(kind, refId)`. `engagementFailure(error)` says what a failed call means for a page (part is off, gone, collection full, sign in, try again), and `isEngagementReference(value)` whether a thing can be saved.

## 0.0.89 - 2026-12-13

- Client context now accepts compressed IPv6 addresses in any valid position, including addresses with an IPv4 tail. Address validation rejects ambiguous IPv4 octets, malformed compression, zone identifiers and host-port pairs. Ingress selection remains the server’s responsibility.

## 0.0.88 - 2026-12-13

- Data create, get and update preserve the full document when the service returns it directly. The document ID, collection ID, timestamps and nested fields now match the documented type and query results. Code that worked around missing metadata by reading fields directly should use the document’s `data` property. Other service envelopes and error handling remain unchanged.
- Shared server clients can set `autoAnonymousId: false` to avoid assigning one process-wide identity to multiple visitors. Explicit reader headers continue to work on JSON and multipart requests. Browser defaults remain unchanged.

## 0.0.87 - 2026-12-12

- **One anonymous id per browser on a first visit.** `ensureAnonymousId(storage)` only kept callers in step when they shared one storage adapter object. Two adapters over the same `localStorage` (the Next.js SDK's client and its auth proxy, two client instances, or two bundled copies of this package) each read the store empty and minted their own id; the last write stayed stored, and the other caller used a different id until the next page load. Analytics events of a first page therefore carried an id the rest of the visit never used, and ad attribution counted one visitor twice.
- A store whose reads are synchronous is now read and written in one tick, so a second caller reads what the first wrote. A freshly minted id is read back before use (a few microtasks, no timer), so it also agrees with an older copy of this package loaded on the same page; a caller that reads the new id in that moment waits for the same read-back.
- Two different adapter objects over one asynchronous store stay best effort: each reads back after writing, which agrees when the store applies operations in order. Share one adapter object there.
- An asynchronous store is still read once per key, and a failing read is reported once.
- No API change. An id that already exists is returned as before, with no added delay. `@scalemule/nextjs` depends on a pinned version of this package: use 0.1.78 or later there to get this fix.

## 0.0.86 - 2026-11-30

- **`sm.leaderboard` now matches the Leaderboard service** (it called routes and fields the service never had). Same calls as the iOS SDK's `ScaleMuleLeaderboard`: `board(name)`, `rankings(boardId, { period, team, limit, page })`, `myStanding(boardId, { period, around })`, `teamStandings`, `records`, `submitScore(boardId, { score, period, metadata })`, `player()`, `savePlayer({ display_name, team })`, and for the app's team `create`, `update`, `updateScore`, `deleteScore`, `getUserRank`, `getUserHistory`.
- `submitScore` no longer takes another user's id from a player: a player sends only their own score (the service refuses otherwise); the app's team may still name `user_id`. **Breaking** for callers of the old `submitScore(boardId, { user_id, score })` from a signed-in player, which the service already refused.
- Own-player calls with no session fail at once with `leaderboard_not_signed_in`, before anything is sent.
- New helpers: `leaderboardPeriodKey(kind, date, timeZone)` (the service's period keys), `leaderboardFailure(error)` (not signed in / invalid field / team change too soon with days left / not found / not allowed), and the name and team length limits.

## 0.0.85 - 2026-11-29

- Requests may opt into `preserveErrorData` to retain structured ownership/MFA challenge data from an API error envelope. The original error remains present, and the default behavior is unchanged. Provider setup, ownership proof and sign-in UI still belong to each application.

## 0.0.84 - 2026-11-22

- **Security: every ID argument is now one encoded path segment.** All service methods pass IDs, names, keys and slugs through `pathSegment()`, which percent-encodes the value and refuses (before any network call) empty values, `.`, `..`, and values containing `/`, `\`, `%` (so `%2F`, `%2E`, `%5C` and double-encoding cannot be smuggled in), `?`, `#` or control characters. Previously most services interpolated IDs raw, so an ID such as `..%2F..%2Fauth%2Fme` (which Next.js route params arrive decoded as) let a server route that forwards a route param with the app's secret key reach any gateway path.
- An invalid ID throws `ScaleMulePathError` (`code: 'invalid_path_segment'`, `status: 400`); `async` methods reject with it. Validate route params (UUID / slug shape) before calling the SDK and map this error to a 400/404.
- Methods that already encoded IDs (billing accounts, bookings, decisions, polls, newsletters, auth users, local intelligence, community maps) now also refuse `/` and traversal instead of encoding a slash as `%2F`. No ScaleMule route takes a slash inside one of those IDs.
- `ScaleMuleClient.request()` and `upload()` refuse any path whose path part has a `.`/`..` segment, a backslash, a control character or an encoded dot, slash or backslash (`%2e`, `%2f`, `%5c`, also `%252e`...), returning `{ error: { code: 'invalid_path', status: 400 } }` without sending it. Query strings are not affected.
- New exports: `pathSegment`, `findUnsafePathReason`, `ScaleMulePathError`.

## 0.0.79

- `auth.verifyEmail({ token, email })`: send the address a 6-digit code was sent to, so ScaleMule matches the code only against that account (scalemule-auth#188). Code-only verification keeps working under a per-app attempt budget.

## 0.0.77 - 2026-10-14

- **Experiments (A/B tests) on flag variants.** `sm.flags.experiment(flagKey, { session_id })` returns the visitor's sticky `variant`; `sm.analytics.trackExposure(flagKey, variant)` records the exposure; `withExperiments(properties, assignments)` attaches `properties.experiments = { flag_key: variant }` to any event so the analytics experiment report (`/v1/analytics/admin/experiments/{flag_key}`, shown on the admin Flags page) attributes every tracked event to its variant. `FlagClient.experiment` is the local-evaluation counterpart. Helpers: `experimentVariant`, `normalizeExperiments`, `exposureEvent`, `isExperimentKey`, `isVariantKey`.

## 0.0.76 - 2026-10-13

- Add the opt-in `localIntelligence` News/BaseNews client and scoped, expiring agent-cache helper. Existing authentication and publication workflows are unchanged.
- Publication UI, BaseNews hosting and broad agent activation remain subsequent rollout work.

## 0.0.75

- Add bounded browser photo preparation and 15-second video / 60-second voice capture, following CoralMeet capture limits. Recording tracks are released on completion, cancellation, or permission races.
- Add contributor-owned Community Maps history/updates and stable attachment retry keys. The publication backend still owns authorization and moderation.
- Make browser image compression a normal, lazily loaded dependency so bundlers can resolve it without eval. HEIC conversion and uploads while the browser is closed remain unsupported.


## 0.0.70

- Add typed client API-key methods for idempotent Social content projections and creator discovery settings. Customer apps still own their moderation and canonical records; this patch does not add a hosted moderation workflow.

## 0.0.68

- Preserve HTTP 202 authentication challenges as API errors with no session, and allow login challenge proof fields. Framework-independent clients still render their own challenge UI; the Next.js SDK supplies it.

All notable changes to this package are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.76] - 2026-10-13

## [0.0.67] - 2026-09-22

### Fixed
- Format the polls client so the publish lint passes.

## [0.0.66] - 2026-09-22

### Fixed
- Poll list query options satisfy the SDK query-string helper so the package type build succeeds.

## [0.0.65] - 2026-09-22

### Added
- **PollsService** (`sm.polls`): create, publish, read, and vote on reader polls. Questions and choices can carry text, image, video, or audio. `pollVoterKey` stores a device key for public ballots.

### Added
- **`sm.decisions`** (`services/decisions.ts`): Business Logic Plane evaluation — `evaluate(key, inputs, options?)`,
  `evaluateBatch(items)`, `getReceipt(id)`, `verifyReceipt(id)`. Results carry outcome, value, reason codes,
  proposed actions (never dispatched), release versions, `facts_hash` and a signed receipt whose
  `signed_document` can be handed to domain services. Idempotency via `options.idempotency_key`.
- **`sm.bookings`** (`services/bookings.ts`): quotes (`createQuote`, `getQuote`, `acceptQuote` with a verified
  `appointment.deposit` receipt), `getCustomerStats`, and host/admin `completeBooking` / `markNoShow`
  which maintain the customer-stats projection decisions read.

## [0.0.64] - 2026-08-18

### Added
- **Signals error context on `ApiError`** (`types.ts`, `client.ts`): failed requests now carry
  optional `field`, `requestId`, `traceId`, `retryable` and `problem` alongside the existing
  `code` / `message` / `status` / `details`. `field` and `retryable` come from the response body's
  `error` object, `requestId` from `meta.request_id` falling back to the gateway's `x-request-id`
  response header, `traceId` from `meta.trace_id`, and `problem` is the raw body `error` object
  passed through untouched. This lets `@scalemule/signals` (`fromError`) attribute a failure to the
  owning form field and correlate it with a request id.

  Purely additive: every new field is optional and only set when the backend supplies it, and no
  existing field was renamed, removed or changed. `code` remains lowercase_snake.

## [0.0.51] - 2026-05-02

### Fixed
- **S3 upload retry logic** (`upload-to-s3.ts`): 4xx responses (esp. 403 SignatureDoesNotMatch) are
  now classified as fatal instead of being retried as if transient. This stops burning the retry
  budget on permanent failures and surfaces a structured `s3_signature_error` code so callers can
  refresh URLs or fail fast.
- **Multipart part 403 handling** (`upload-to-s3.ts`): 403 on a part PUT now short-circuits the
  per-part retry loop and bubbles `refreshable: true`, letting the multipart wrapper fetch a fresh
  presigned URL within ~0s instead of after exhausting ~4s of retries.
- **AbortSignal handlers actually abort the XHR** (`upload-to-s3.ts`): both `doSinglePut` and
  `doPartPut` now call `xhr.abort()` when the caller's AbortSignal fires, instead of just resolving
  the promise. Previously the request kept consuming bandwidth in the background.
- **S3 error visibility** (`storage.ts`, `upload-to-s3.ts`): on any S3 PUT failure, the response
  body is now captured (truncated to 1KB) and the AWS error code (e.g. `SignatureDoesNotMatch`,
  `RequestTimeout`) is extracted and included in `upload_diagnostics`. Previously every failure
  looked identical in our logs.

## [0.0.50] - 2026-04-29

### Added
- `tts.synthesize({ text, speechProfile?, voice?, model?, provider?, async?, accessMode? })`, `tts.getJob(id)`, and `tts.listVoices({ provider? })` on the public SDK surface.
- Built-in TTS speech-profile types and response metadata exports for `private_default`, `developer_summary`, `public_blog`, and `enterprise_strict`.

### Changed
- `audio.register()` now targets `/v1/audio/register`, matching the gateway route.
- `storage.upload()` normalizes `/signed-url/complete` responses from `{ file_id, ... }` into the public `FileInfo` shape so `result.data.id` is stable for direct uploads.

## [0.0.42] - 2026-04-26

### Added
- `storage.getSettings()` / `storage.updateSettings(settings)` — wrappers over `GET / PUT /v1/storage/settings` (the per-app storage + media-pipeline config endpoint).
- `MediaPolicy`, `StorageSettings`, `ContentPolicy` exported types.

## [0.0.41] - 2026-04-26

### Changed
- `FileStatus` is now exported from the package root (oversight in 0.0.40 — the type existed but wasn't re-exported, so consumers couldn't import it).

## [0.0.40] - 2026-04-26

### Added
- `storage.getFileStatus(fileId)` — single-call status read for any file. Returns `{ scan, optimize, transcode, urls }` aggregating storage's local scan state with constructed URL paths for image (transform) and video (HLS playlist). Foundational primitive for the upcoming `useFileStatus()` hook + `<ScaleMuleMedia>` component (Phase 3 of the realtime-chat media pipeline ADR).
- `FileStatus` exported type for the response shape.

## [0.0.39] - 2026-04-26

### Added
- `video.register({ fileId, userId? })` — synchronous handshake for storage-uploaded videos. Mirrors `photo.register()`. Verifies cross-app authz, reads scan status, and creates a video record with `id == file_id` (the storage-backed video invariant). Idempotent.
- `video.uploadViaStorage(file, options)` — composes `storage.uploadPrivate()` with `video.register()`. Returns `{ file_id, video_id, original_view_url, hls_url_promise }`. The promise resolves to the HLS master playlist URL once transcoding completes (30s polling timeout for now).
- `RegisterVideoRequest`, `RegisterVideoResponse`, `VideoUploadViaStorageResult` exported types.

### Changed
- `VideoService` constructor now takes `StorageService` as a second argument (wired up by the top-level `ScaleMule` constructor; existing call sites unchanged).

## [0.0.38] - 2026-04-26

### Added
- `storage.uploadPrivate(file, options)` — fail-closed private-attachment helper. Same browser→S3 pipeline as `storage.upload()` but enforces `is_public: false` and `skipCompression: true` non-overridably; rejects any response that comes back marked public. Designed as the shared primitive that `@scalemule/chat`'s chat-attachment uploader and `@scalemule/nextjs`'s upcoming `useMedia()` hook will both call.
- `photo.uploadViaStorage(file, options)` — composes `storage.uploadPrivate()` with the existing `photo.register()` to upload + register in one call. Returns `{ file_id, photo_id, original_view_url, optimized_url_promise }` where `optimized_url_promise` resolves once the photo optimizer finishes (10s polling timeout for now; swapped for realtime in a later release).
- `UploadViaStorageResult` exported type for the result shape.

### Changed
- `PhotoService` constructor now takes `StorageService` as a second argument (wired up by the top-level `ScaleMule` constructor; user-facing call sites unchanged).
- Removed admin-only billing import endpoints from the public client SDK surface.
- Marked passwordless auth methods as experimental in API docs.
- Removed internal rollout terminology from public source comments.
- Refreshed changelog structure for publish readiness.

## [0.0.1] - 2026-03-04

### Added
- Initial public pre-v1 baseline of the ScaleMule TypeScript SDK.
- Typed service modules for auth, data, storage, realtime, billing, and related platform APIs.
