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

import type { ClientContext } from './types';

// ============================================================================
// Request abstraction
// ============================================================================

/**
 * Minimal interface for an incoming HTTP request.
 *
 * Covers Node.js `http.IncomingMessage`, Express `Request`, Fastify
 * `FastifyRequest`, and similar. Headers are a plain object where values
 * can be `string`, `string[]`, or `undefined` (Node.js convention).
 */
export interface IncomingRequestLike {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

// ============================================================================
// IP validation
// ============================================================================

function isIPv4(value: string): boolean {
  const octets = value.split('.');
  return octets.length === 4 && octets.every((part) => /^(?:0|[1-9][0-9]{0,2})$/.test(part) && Number(part) <= 255);
}

/**
 * Accept one bare address, as required by the gateway. Keep this portable
 * across Node, edge and browser bundles. Reject hostnames, ports and zones.
 */
export function validateIP(ip: string | undefined | null): string | undefined {
  const value = ip?.trim();
  if (!value || value.length > 45) return undefined;
  if (!value.includes(':')) return isIPv4(value) ? value : undefined;

  // A single :: may stand for one or more omitted 16-bit words anywhere.
  const halves = value.split('::');
  if (halves.length > 2) return undefined;
  const words = halves.flatMap((half) => (half ? half.split(':') : []));
  let count = words.length;
  const tail = words[words.length - 1];
  if (tail?.includes('.')) {
    // A dotted IPv4 tail occupies two words and must be the end of the literal.
    if (!value.endsWith(tail) || !isIPv4(tail)) return undefined;
    words.pop();
    count += 1;
  }
  if (halves.length === 2 ? count >= 8 : count !== 8) return undefined;
  return words.every((word) => /^[0-9a-fA-F]{1,4}$/.test(word)) ? value : undefined;
}

// ============================================================================
// Extract client context
// ============================================================================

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
export function extractClientContext(request: IncomingRequestLike): ClientContext {
  const h = request.headers;

  const getHeader = (name: string): string | undefined => {
    const v = h[name] ?? h[name.toLowerCase()];
    return Array.isArray(v) ? v[0] : v;
  };

  // IP fallback chain
  let ip: string | undefined;

  const cfIp = getHeader('cf-connecting-ip');
  if (cfIp) ip = validateIP(cfIp);

  if (!ip) {
    const doIp = getHeader('do-connecting-ip');
    if (doIp) ip = validateIP(doIp);
  }

  if (!ip) {
    const realIp = getHeader('x-real-ip');
    if (realIp) ip = validateIP(realIp);
  }

  if (!ip) {
    const xff = getHeader('x-forwarded-for');
    if (xff) ip = validateIP(xff.split(',')[0]?.trim());
  }

  if (!ip) {
    const vercel = getHeader('x-vercel-forwarded-for');
    if (vercel) ip = validateIP(vercel.split(',')[0]?.trim());
  }

  if (!ip) {
    const akamai = getHeader('true-client-ip');
    if (akamai) ip = validateIP(akamai);
  }

  if (!ip && request.socket?.remoteAddress) {
    ip = validateIP(request.socket.remoteAddress);
  }

  return {
    ip,
    userAgent: getHeader('user-agent') || undefined,
    deviceFingerprint: getHeader('x-device-fingerprint') || undefined,
    referrer: getHeader('referer') || undefined,
    anonymousId: getHeader('x-anonymous-id') || undefined
  };
}

// ============================================================================
// Build forwarded client context headers
// ============================================================================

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
export function buildClientContextHeaders(context: ClientContext | undefined): Record<string, string> {
  if (!context) return {};
  const headers: Record<string, string> = {};
  if (context.ip) {
    headers['x-sm-forwarded-client-ip'] = context.ip;
    headers['X-Client-IP'] = context.ip;
  }
  if (context.userAgent) headers['X-Client-User-Agent'] = context.userAgent;
  if (context.deviceFingerprint) headers['X-Client-Device-Fingerprint'] = context.deviceFingerprint;
  if (context.referrer) headers['X-Client-Referrer'] = context.referrer;
  // Forward the visitor's anonymous-ID through the server-to-gateway hop so
  // scalemule-auth's register/login handlers (which read `x-anonymous-id`)
  // see the same value the browser sent to the proxy. Without this, proxy
  // mode silently drops the ID and the identity-link pipeline can't run.
  if (context.anonymousId) headers['x-anonymous-id'] = context.anonymousId;
  return headers;
}
