import { describe, it, expect, vi } from 'vitest';
import { ScaleMuleClient } from './client';
import { PrivateRecordsService, privateCommandId } from './services/private-records';

describe('private command transport', () => {
  it('retains the caller key, conditional revision and command over a lost response', async () => {
    const client = new ScaleMuleClient({
      apiKey: 'local-test',
      autoAnonymousId: false,
      retry: { maxRetries: 1, backoffMs: 1 }
    });
    const service = new PrivateRecordsService(client, 'health/veterinary');
    const requests: Headers[] = [];
    const options: RequestInit[] = [];
    const key = privateCommandId(),
      scope = privateCommandId(),
      record = privateCommandId();
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      requests.push(new Headers(init.headers));
      options.push(init);
      return Response.json(
        requests.length === 1
          ? { success: false, error: { message: 'retry' } }
          : { success: true, data: { id: record } },
        { status: requests.length === 1 ? 503 : 200 }
      );
    });
    try {
      const result = await service.save(
        scope,
        record,
        { title: 'Revisión 🐕', kind: 'visit', fields: { source: 'Owner entry' } },
        key,
        3
      );
      expect(result.data?.id).toBe(record);
      expect(requests).toHaveLength(2);
      for (const config of options) {
        expect(config).toMatchObject({ cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer' });
      }
      for (const headers of requests) {
        expect(headers.get('X-Idempotency-Key')).toBe(key);
        expect(headers.get('If-Match')).toBe('"3"');
      }
      expect(() => service.remove(scope, '../private', 3, key)).toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('private command boundaries', () => {
  it('refuses two differently cased command keys before making a request', async () => {
    const client = new ScaleMuleClient({ apiKey: 'local-test', autoAnonymousId: false });
    const request = vi.fn();
    vi.stubGlobal('fetch', request);
    try {
      await expect(client.request('/v1/insurance/claims/wallets', {
        method: 'POST',
        headers: { 'X-Idempotency-Key': privateCommandId(), 'x-idempotency-key': privateCommandId() }
      })).rejects.toThrow('Duplicate command key');
      expect(request).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('keeps a generated key stable from first request through retry', async () => {
    const client = new ScaleMuleClient({ apiKey: 'local-test', autoAnonymousId: false,
      retry: { maxRetries: 1, backoffMs: 1 } });
    const keys: (string | null)[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      keys.push(new Headers(init.headers).get('x-idempotency-key'));
      return Response.json({ success: keys.length > 1 }, { status: keys.length === 1 ? 503 : 200 });
    });
    try {
      await client.request('/v1/insurance/policies/wallets/find', { method: 'POST', body: { subject: privateCommandId() } });
      expect(keys).toHaveLength(2);
      expect(keys[0]).toBeTruthy();
      expect(keys[1]).toEqual(keys[0]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('rejects sharing for insurance and paths outside the current scope', () => {
    const client = new ScaleMuleClient({ apiKey: 'local-test', autoAnonymousId: false });
    for (const domain of ['insurance/policies', 'insurance/claims'] as const) {
      const service = new PrivateRecordsService(client, domain);
      expect(() => service.inbox()).toThrow('Requires Veterinary Health');
      expect(() => service.find('医院/../🦮')).toThrow('Expected a UUIDv7');
      expect(() => service.remove(privateCommandId(), privateCommandId(), 0, privateCommandId())).toThrow('Invalid revision');
    }
  });
});
