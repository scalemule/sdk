# @scalemule/sdk

Official TypeScript/JavaScript SDK for ScaleMule Backend-as-a-Service.

Zero dependencies. Works in browsers, Node.js 18+, and edge runtimes.

## Install

```bash
npm install @scalemule/sdk
```

## Quick Start

```ts
import { ScaleMule } from '@scalemule/sdk'

const sm = new ScaleMule({ apiKey: 'sm_pb_xxx' })

// Register
const { data, error } = await sm.auth.register({
  email: 'user@example.com',
  password: 'SecurePassword123!',
  name: 'Jane Doe',
})

if (error) {
  console.error(error.code, error.message)
} else {
  console.log('User created:', data.id)
}
```

Every method returns `{ data, error }` — never throws on API errors.

## Configuration

```ts
const sm = new ScaleMule({
  apiKey: 'sm_pb_xxx',               // required
  environment: 'prod',               // 'dev' | 'prod' (default: 'prod')
  baseUrl: 'https://api.example.com', // overrides environment preset
  timeout: 30000,                    // request timeout in ms
  retry: {
    maxRetries: 2,                   // retry on 429/5xx (default: 2)
    backoffMs: 300,                  // base delay with jitter (default: 300)
  },
  enableRateLimitQueue: true,        // auto-queue on 429
  enableOfflineQueue: true,          // queue when offline, sync on reconnect
  debug: false,                      // log requests to console
})
```

| Environment | Gateway URL |
|-------------|-------------|
| `prod` | `https://api.scalemule.com` |
| `dev` | `https://api-dev.scalemule.com` |

## Response Contract

All methods return `ApiResponse<T>`:

```ts
type ApiResponse<T> = {
  data: T | null       // null when error is present
  error: ApiError | null  // null on success
}

type ApiError = {
  code: string         // machine-readable (e.g., 'unauthorized')
  message: string      // human-readable
  status: number       // HTTP status code
  details?: Record<string, unknown>
}
```

Paginated methods return `PaginatedResponse<T>`:

```ts
type PaginatedResponse<T> = {
  data: T[]
  metadata: { total: number; totalPages: number; page: number; perPage: number }
  error: ApiError | null
}
```

## Auth

```ts
// Register & Login
const { data } = await sm.auth.register({ email, password, name })
const { data } = await sm.auth.login({ email, password })
await sm.auth.logout()

// Current user
const { data: user } = await sm.auth.me()

// Session management
await sm.auth.refreshSession()
sm.setAccessToken(token)
sm.clearAccessToken()

// Password
await sm.auth.forgotPassword({ email })
await sm.auth.resetPassword({ token, newPassword })
await sm.auth.changePassword({ currentPassword, newPassword })

// Email verification
await sm.auth.verifyEmail({ token })
await sm.auth.resendVerification()

// Phone OTP
await sm.auth.sendPhoneOtp({ phone, purpose: 'verify_phone' })
await sm.auth.verifyPhoneOtp({ phone, code })
await sm.auth.loginWithPhone({ phone, code })
// SDK auto-sanitizes formatting before send:
// "(415) 555-1234" -> "+4155551234"

// OAuth
const { data } = await sm.auth.getOAuthUrl('google', { redirectUri })
const { data } = await sm.auth.handleOAuthCallback({ provider, code, state })

// Sessions, Devices, Login History
const { data } = await sm.auth.sessions.list()
await sm.auth.sessions.revoke(sessionId)
const { data } = await sm.auth.devices.list()
const { data } = await sm.auth.loginHistory.list()

// MFA
const { data } = await sm.auth.mfa.getStatus()
const { data } = await sm.auth.mfa.setupTotp()
await sm.auth.mfa.verifySetup({ code })
await sm.auth.mfa.disable({ password })
```

### Phone Country Picker Helpers

```ts
import { PHONE_COUNTRIES, composePhoneNumber, normalizeAndValidatePhone } from '@scalemule/sdk'

const us = PHONE_COUNTRIES.find((country) => country.code === 'US')
const phone = composePhoneNumber(us?.dialCode ?? '+1', '(415) 555-1234')
const normalized = normalizeAndValidatePhone(phone)

if (!normalized.valid) {
  console.error(normalized.error)
} else {
  await sm.auth.register({ email, password, phone: normalized.normalized! })
}
```

## Media uploads (recommended for image / video / audio)

Typed services upload directly to S3 (no body-size traps), register with the
photo / video / audio service in the background, and return URLs that
progressively enhance as the optimize / transcode workers finish.

```ts
// Image — uploads private, registers for optimization, returns transform URL
const { data: photo } = await sm.photo.uploadViaStorage(file)
// photo: { file_id, original_view_url, optimized_url_promise }

// Video — uploads private, registers for HLS transcoding
const { data: video } = await sm.video.uploadViaStorage(file)
// video: { file_id, original_view_url, hls_url_promise }

// Audio — uploads private + registers metadata. Waveform / transcode are
// scheduled when the audio service ships its post-processing worker
// (Phase 3B); until then this returns just the file_id and view URL.
const { data: audio } = await sm.audio.uploadViaStorage(file)

// One-shot status (use this for non-chat surfaces)
const { data: status } = await sm.storage.getFileStatus(photo!.file_id)
//   { scan, optimize, transcode, urls: { original, optimized?, hls? } }
```

Every method returns `{ data, error }` — destructure `data` (and check `error`)
before reaching into the result.

For Next.js apps, prefer `useMedia()` from `@scalemule/nextjs` — it routes by
MIME type and exposes a single hook for chat composers. See
[`docs/MEDIA-UPLOADS.md`](https://github.com/scalemule/scalemule-repos/blob/main/docs/MEDIA-UPLOADS.md)
for the decision tree (fast vs safe policy modes, private vs public visibility,
anti-patterns).

## Social and Policy

Use `sm.social` for graph primitives and `sm.socialPolicy` for privacy,
abuse-prevention, contact-request routing, block/report state, and audit-backed
decisions. Apps should not duplicate policy rules locally; ask the policy
service for a decision and let `effective_allowed`, `effective_decision`, and
`route` drive the UI.

```ts
const actor = { identity_id: personIdentityId, identity_type: 'person', user_id }
const target = { identity_id: businessIdentityId, identity_type: 'business', account_id }

const { data: decision, error } = await sm.socialPolicy.decideFollow(actor, target, {
  appKey: 'coralmeet',
  context: { context_type: 'personshare', context_id: shareId },
})

if (error) {
  // Show retry/failure state.
} else if (decision!.effective_allowed) {
  await sm.social.follow(targetUserId)
} else {
  // Show decision.ui_message or route to a request/report flow.
}
```

For direct service integrations, use:

```ts
await sm.socialPolicy.decide({
  app_key: 'coralmeet',
  actor,
  target,
  action: 'message_direct',
  context: { conversation_id },
})

await sm.socialPolicy.block({
  blocker_identity_id: actor.identity_id,
  blocked_identity_id: target.identity_id,
  reason: 'spam',
})

await sm.socialPolicy.report({
  reporter_identity_id: actor.identity_id,
  reported_identity_id: target.identity_id,
  reason: 'spam',
})
```

## Storage

Use this for plain files that don't need image optimization or video
transcoding (documents, downloads, exports). For media, prefer the typed
services above.

```ts
// Upload (3-step presigned URL flow, hidden from you)
const { data, error } = await sm.storage.upload(file, {
  filename: 'photo.jpg',
  isPublic: false,
  onProgress: (pct) => console.log(`${pct}%`),
  signal: abortController.signal,
})

// Private upload primitive (no compression, is_public: false enforced)
const { data } = await sm.storage.uploadPrivate(file)

// Signed URLs for viewing/downloading
const { data } = await sm.storage.getViewUrl(fileId)
const { data: urls } = await sm.storage.getViewUrls(fileIds)  // batch, up to 100
const { data } = await sm.storage.getDownloadUrl(fileId)

// File operations
const { data: info } = await sm.storage.getInfo(fileId)
const { data: files, metadata } = await sm.storage.list({ page: 1, perPage: 20 })
await sm.storage.delete(fileId)

// Aggregate file status (scan + optimize + transcode + urls)
const { data: status } = await sm.storage.getFileStatus(fileId)

// Split upload (server-side: get URL → client uploads to S3 → complete)
const { data: upload } = await sm.storage.getUploadUrl('photo.jpg', 'image/jpeg')
// ... client uploads to upload.upload_url ...
const { data: result } = await sm.storage.completeUpload(upload.file_id, upload.completion_token)
```

## Data

```ts
// CRUD
const { data: doc } = await sm.data.create('todos', { title: 'Ship SDK', done: false })
const { data: doc } = await sm.data.get('todos', docId)
await sm.data.update('todos', docId, { done: true })
await sm.data.delete('todos', docId)

// Query with filters and sorting
const { data: docs, metadata } = await sm.data.query('todos', {
  filters: [{ operator: 'eq', field: 'done', value: false }],
  sort: [{ field: 'created_at', direction: 'desc' }],
  page: 1,
  perPage: 20,
})

// Collections
await sm.data.createCollection('todos')
const { data } = await sm.data.listCollections()

// My documents (filtered by current user)
const { data } = await sm.data.myDocuments('todos')

// Aggregations
const { data } = await sm.data.aggregate('orders', {
  pipeline: [{ $group: { field: 'status', fn: 'count' } }],
})
```

**Filter operators**: `eq`, `ne`, `gt`, `gte`, `lt`, `lte`, `in`, `contains`

## Video

```ts
// Recommended: upload via storage and register for transcoding
const { data: video } = await sm.video.uploadViaStorage(videoFile)
// video: { file_id, original_view_url, hls_url_promise }

// Lookup an existing video
const { data } = await sm.video.get(videoId)
const { data } = await sm.video.getStreamUrl(videoId)
await sm.video.trackPlayback(videoId, { event: 'play', position: 0 })
```

## Realtime

```ts
// Subscribe (auto-connects WebSocket on first call)
const unsub = sm.realtime.subscribe('chat:room-1', (msg) => {
  console.log('Message:', msg)
})

// Publish
await sm.realtime.publish('chat:room-1', { text: 'hello' })

// Connection status
console.log(sm.realtime.status) // 'disconnected' | 'connecting' | 'connected' | 'reconnecting'

// Cleanup
unsub()
sm.realtime.disconnect()
```

Features: auto-reconnect with backoff, re-subscribe on reconnect, heartbeat/ping-pong.

## Chat

```ts
const { data: convo } = await sm.chat.createConversation({ participantIds: [a, b] })
const { data: msg } = await sm.chat.sendMessage(convo.id, { content: 'Hello!' })
const { data: msgs } = await sm.chat.getMessages(convo.id, { limit: 50 })
await sm.chat.sendTyping(convo.id)
await sm.chat.markRead(convo.id)
```

## Social

```ts
await sm.social.follow(userId)
await sm.social.unfollow(userId)
const { data: post } = await sm.social.createPost({ content: 'Hello!', visibility: 'public' })
const { data: feed } = await sm.social.getFeed({ limit: 20 })
await sm.social.like('post', postId)
const { data } = await sm.social.getComments(postId)
```

For apps that moderate posts in their own canonical store, project a reviewed
post into Social with the client API key from a server route. The projection is
idempotent for each application, `source_kind`, and `source_id`. Keep the creator's
discovery setting aligned with the app's public-profile preference.

```ts
await sm.social.upsertDiscoveryCreator({
  creator_user_id: authorId,
  username: authorHandle,
  is_discoverable: profileIsPublic,
})
await sm.social.upsertContentPost({
  author_user_id: authorId,
  source_kind: 'community_post',
  source_id: canonicalPostId,
  distribution_state: 'published',
  access_policy: 'public',
  content_type: 'text',
  title: reviewedTitle,
})
```

## Teams

```ts
const { data: team } = await sm.teams.create({ name: 'Engineering' })
await sm.teams.invite(team.id, { email: 'dev@company.com', role: 'member' })
await sm.teams.acceptInvitation(token)
const { data: members } = await sm.teams.listMembers(team.id)
```

## Billing

```ts
const { data: customer } = await sm.billing.createCustomer({ email, name })
const { data: sub } = await sm.billing.subscribe({ customerId, planId })
await sm.billing.reportUsage({ metric: 'api_calls', quantity: 1000 })
const { data: invoices } = await sm.billing.listInvoices()
```

## Analytics

```ts
await sm.analytics.track('button_clicked', { buttonId: 'signup' })
await sm.analytics.trackPageView({ path: '/pricing' })
await sm.analytics.trackBatch([
  { event: 'page_view', properties: { path: '/home' } },
  { event: 'page_view', properties: { path: '/pricing' } },
])
```

## More Services

```ts
// Queue
await sm.queue.enqueue({ job_type: 'email.welcome', payload: { userId }, priority: 'high' })

// Scheduler
const { data } = await sm.scheduler.createJob({
  name: 'daily-report', cron: '0 9 * * *',
  type: 'webhook', config: { url: 'https://myapp.com/api/report' },
})
await sm.scheduler.pauseJob(jobId)
await sm.scheduler.runNow(jobId)

// Permissions
await sm.permissions.createRole({ name: 'editor' })
await sm.permissions.assignPermissions(roleId, ['posts.create', 'posts.edit'])
const { data: { allowed } } = await sm.permissions.check(userId, 'posts.create')

// Communication
await sm.communication.sendEmail({ to: 'user@example.com', subject: 'Welcome!', body: '<h1>Hi</h1>' })
await sm.communication.sendEmailTemplate('welcome', { to: email, variables: { name: 'Jane' } })

// Search
await sm.search.index('products', { id: '1', name: 'Widget', price: 9.99 })
const { data } = await sm.search.query('products', { query: 'widget', limit: 10 })

// Cache
await sm.cache.set('key', { value: 'data' }, { ttl: 3600 })
const { data } = await sm.cache.get('key')

// Graph
const { data: node } = await sm.graph.createNode({ label: 'person', properties: { name: 'Alice' } })
const { data: edge } = await sm.graph.createEdge({ fromId: a, toId: b, type: 'knows' })

// Content Moderation
await sm.flagContent.createFlag({ content_type: 'post', content_id: postId, category: 'spam' })

// Webhooks
await sm.webhooks.create({ url: 'https://myapp.com/hooks', events: ['auth.user.created'] })

// Leaderboard (same calls as the iOS SDK's ScaleMuleLeaderboard)
const { data: board } = await sm.leaderboard.board('my-daily-board')
const today = leaderboardPeriodKey('daily', new Date(), 'America/Los_Angeles')
await sm.leaderboard.submitScore(board.id, { score: 1500, period: today }) // signed-in player's own
const { data: page } = await sm.leaderboard.rankings(board.id, { period: today, limit: 50 })
const { data: mine } = await sm.leaderboard.myStanding(board.id, { period: today, around: 2 })
const { data: teams } = await sm.leaderboard.teamStandings(board.id, { period: today })
const { data: records } = await sm.leaderboard.records(board.id)
await sm.leaderboard.savePlayer({ display_name: 'Ana', team: 'Walnut Creek' })

// Listings
const { data } = await sm.listings.nearby({ lat: 40.7, lng: -74.0, radius: 10 })

// Events
const { data: event } = await sm.events.create({ title: 'Launch Party', startDate: '2026-03-01' })

// Functions
const { data } = await sm.functions.invoke('resize', { imageUrl: '...', width: 200 })

// Photo
const { data } = await sm.photo.upload(imageFile)

// Compliance
await sm.compliance.log({ action: 'user.deleted', resourceType: 'user', resourceId: id })

// Orchestrator
const { data } = await sm.orchestrator.execute(workflowId, { userId })
```

## All 30 Services

| Service | Property | Description |
|---------|----------|-------------|
| Auth | `sm.auth` | Authentication, sessions, MFA, OAuth, phone |
| Storage | `sm.storage` | File upload (presigned S3), signed URLs |
| Realtime | `sm.realtime` | WebSocket pub/sub with auto-reconnect |
| Video | `sm.video` | Video upload, streaming, analytics |
| Data | `sm.data` | Document CRUD, queries, aggregations |
| Chat | `sm.chat` | Conversations, messages, typing, read receipts |
| Social | `sm.social` | Follow, posts, feed, likes, comments |
| Billing | `sm.billing` | Customers, subscriptions, invoices, usage |
| Analytics | `sm.analytics` | Event tracking, page views, funnels |
| Communication | `sm.communication` | Email, SMS, push notifications |
| Scheduler | `sm.scheduler` | Cron jobs, one-time jobs |
| Permissions | `sm.permissions` | Roles, permissions, RBAC |
| Teams | `sm.teams` | Team management, invitations, SSO |
| Accounts | `sm.accounts` | Client/application management |
| Identity | `sm.identity` | API key management |
| Cache | `sm.cache` | Redis key-value cache |
| Queue | `sm.queue` | Async job processing |
| Search | `sm.search` | Full-text search |
| Webhooks | `sm.webhooks` | Webhook management |
| Graph | `sm.graph` | Graph database (nodes, edges, traversal) |
| Functions | `sm.functions` | Serverless function execution |
| Listings | `sm.listings` | Marketplace listings |
| Events | `sm.events` | Event management, registration |
| Leaderboard | `sm.leaderboard` | Gamification leaderboards |
| Photo | `sm.photo` | Image processing |
| Flag Content | `sm.flagContent` | Content moderation |
| Compliance | `sm.compliance` | GDPR, audit logs |
| Orchestrator | `sm.orchestrator` | Workflow automation |
| Logger | `sm.logger` | Centralized logging |
| Catalog | `sm.catalog` | Service registry |

## Error Codes

| Code | HTTP | When |
|------|------|------|
| `unauthorized` | 401 | Missing or invalid auth |
| `forbidden` | 403 | Valid auth, insufficient permissions |
| `not_found` | 404 | Resource doesn't exist |
| `validation_error` | 422 | Bad input (`details` has per-field errors) |
| `rate_limited` | 429 | Too many requests (`details.retryAfter`) |
| `conflict` | 409 | Duplicate resource |
| `file_scanning` | 202 | File uploaded, scan not complete |
| `file_threat` | 403 | Malware detected |
| `internal_error` | 500 | Server error |

## TypeScript

Full type definitions included. All service methods, request/response types, and error codes are typed.

```ts
import type {
  ScaleMuleConfig,
  ApiResponse,
  ApiError,
  PaginatedResponse,
  QueryFilter,
  QuerySort,
  PresignedUploadResponse,
  UploadCompleteResponse,
} from '@scalemule/sdk'
```

## License

Proprietary - ScaleMule Inc.

## Community Maps

`sm.communityMaps` provides reusable geographic collections. Public responses contain
approved public geometry and published media references. Private proposals, contacts,
and moderation notes are available only through authorized `editorial` methods.

```ts
const guide = await sm.communityMaps.getCollection('halloween-2026');
const places = await sm.communityMaps.listFeatures('halloween-2026', {
  area_id: selectedAreaId, geometry_type: 'LineString', limit: 50,
});
// Use places.data.next_cursor as `after` for the next page.
const queue = await sm.communityMaps.editorial.listSubmissions(collectionId);
```

Use the normal ScaleMule client credentials and request context. Server API keys
stay on the server. Anonymous writes need a stable reader UUID and trusted network
context. The news-publication server adapter supplies a signed HttpOnly reader cookie.
`forApplication(id)` selects an administrative scope; it does not grant access.
Canonical geography maintenance uses `communityMaps.geography` and requires a
platform administrator. Public geographic areas are included in each collection.

Mutations require optimistic revisions. Collection/feature edits never auto-publish.
Submission/report retries reuse the same UUID `idempotency_key` for unchanged input.
Residential `EXACT_PUBLIC` locations are rejected. Photo approval and publication
are separate actions; `mediaPath()` returns a path to proxy, never a signed file URL.


### Local intelligence (BaseNews foundation)

`sdk.localIntelligence` provides typed access to the existing News service's opt-in
`basenews/1` contract: approved record projections, supporting evidence, scoped
changes, concise briefings, explicit preferences/follows, and voluntary utility
feedback. Publication publish permission and a human review are required for
`release`; being allowed to read intelligence never grants editorial authority.

Use `briefing(publicationId, { geography, personalized: false })` for a useful
nonpersonalized community view. `briefingForPreferences` accepts ephemeral
explicit preferences for agents without reading another person's saved profile.
Existing SDK authentication and request context apply; publication API keys remain
server-side and no internal platform token belongs in an application.

Cache records per application/publication, honor `refresh_after`, and remove
tombstones. `applyIntelligenceChanges` preserves sequence precision, rejects gaps
and cross-scope pages, and ignores replayed changes. When bootstrapping with
`records`, retain the first page's `changes_cursor` and `changes_sequence`; use
that sequence to initialize the cache, then consume changes serially. Leases must
be refreshed even when the change feed is quiet. Responses represent current
authorized state, not access to historical source documents.

This feature requires the new News migration and explicit operator enablement.
It does not change existing publishing, maps, jobs, classifieds or reader flows.

### Application health and channel messages

Use a dedicated instance of the SDK on your server with the application's secret
key and no signed-in user. Have an administrator register each health check,
its reporting key and notification destinations in Monitor first.

```ts
const sm = new ScaleMule({ apiKey: process.env.SCALEMULE_API_KEY! })

// Persist these values for retries. Sequence must increase per check.
const { data, error } = await sm.alerts.report({
  source, check, resource, eventId, sequence, observedAt,
  state: pending > 0 ? 'firing' : 'healthy',
  reason: pending > 0 ? 'overdue_receipts' : 'processing_clear',
  metrics: { pending, oldestSeconds }
})
```

Send a report before each heartbeat deadline. If the source cannot be read,
report `unknown`. A receipt confirms ingestion. A `stale` outcome leaves health
unchanged. Keep customer data, credentials and vendor payloads out of reports.

For ordinary messages, a workspace administrator can separately authorize a
private channel installation with the `messages` purpose. A `monitor` installation
only receives Monitor notifications.

```ts
await sm.chat.integrations.post({
  installationId, targetApplicationId, idempotencyKey, text
})
```

Reuse the key and text to retry one post. The installation fixes the channel
and identity. Messages are plain text, up to 2,000 characters, without mentions.


## Private record pilot

The typed clients `sm.health.veterinary`, `sm.insurance.policies` and `sm.insurance.claims` require a signed-in owner and explicit tenant enablement. Each has independent `capabilities()`. Treat a failed check or a disabled mode as unavailable. Keep records private when access is unavailable. Never copy them to a public collection, a generic media upload, logs or analytics.

Call `privateCommandId()` once per mutation and store the operation ID securely before submission. Reuse that same ID only for the identical operation after a network failure. Check `lookup(operationId)` for an uncertain result. Reload before resolving a revision conflict. Vaccination summaries support named recipients only. The clients do not send claims to insurance carriers.

### Daily engagement

Call `sm.engagement.dailyPick(locale)` to read the current pick. Resolve a non-null listing ID against the public catalog before showing it. The independent server entry point takes an app-scoped transport that unwraps the ScaleMule response and throws on errors.

```ts
import { dailyAppPick, dailyRewards, confirmedDays, rewardLevel } from '@scalemule/sdk/engagement/server';

const pick = await dailyAppPick(path => appServer.get(path), locale);
const rewards = dailyRewards((path, body) => appServer.post(path, body));
const state = await rewards.submit({ action: 'wallet', user: authenticatedMemberId });
const days = confirmedDays(state);
const progress = days === null ? null : rewardLevel(days, [3, 7]);
```

The transport uses paths relative to `/v1/`. Keep it and all win proofs on your backend. Derive the member from a valid session. Submit only verified game outcomes and retry with the same proof, guest flag and UTC timestamp. Confirm the current price before redemption. Treat missing progress as unknown. Neither spendable balance nor a store tap identifies a confirmed day. Use `appStoreLink` with an allowlisted shared campaign only after consent.

### Private Ads and supplier review

Use `sm.ads.offerProposals(query, options)` with a member session and optional team. A historical read takes `{ id, revision, team }`. Use the same operation key only for an identical retry of `sm.ads.saveOfferProposal(change, team, options)`. Refresh on conflicts and keep the original receipt.

- `checkOfferProposal(scenario, team, options)` can include estimated screening effort and a hypothetical outcome. Hide screening controls unless the proposals response has `data.capabilities.screening === true`.
- `checkOfferMediation(scenario, team, options)` compares a private publisher proposal against hypothetical demand. Require `data.capabilities.mediation === true` for its controls. The SDK reads the selected proposal before either additional diagnostic and refuses unsupported options without posting.
- `checkOfferInventory(review, team, options)` compares current and previous supplier exports against saved revisions. Submit only authorized snapshots. Preserve old receipts on withdrawals and keep held or missing rows under review. Treat an unavailable inventory endpoint as unsupported.

No report activates delivery, proves eligibility, authorizes payment or grants a reward. These methods need corresponding Ads service support. An SDK update does not release those capabilities.

### Merchant basket preview

Use a backend transport with the application's secret key, no user or agent session, paths relative to `/v1/` and an unwrapped data response. Do not include customer identity, free text, payment details or credentials in a snapshot.

```ts
import { checkMerchantBasket } from '@scalemule/sdk/deals/server';

const preview = await checkMerchantBasket((path, body) => appServer.post(path, body), snapshot);
```

Provide the offer and click IDs from the original Deals redirect. Include the full line and refund history for each retry or correction. Keep exceptions and return holds under review. The server cannot award credit or verify a purchase from the submitted amounts.
