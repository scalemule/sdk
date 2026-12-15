import { describe, expect, it } from 'vitest';
import { observationBody, type AlertObservation } from './alerts';
import { ScaleMule } from '../index';

describe('server reporting', () => {
  const input: AlertObservation = {
    source: 'billing',
    check: 'webhooks',
    resource: 'production',
    sequence: Date.now(),
    observedAt: new Date().toISOString(),
    eventId: crypto.randomUUID(),
    state: 'unknown',
    reason: 'unavailable',
    metrics: { oldestSeconds: 40, pending: 1 }
  };

  it('keeps the original event identity, discards additional fields and maps metrics', () => {
    const extended = { ...input, recipient: 'other', text: 'private' };
    const body = observationBody(extended);
    expect(body.event_id).toEqual(input.eventId);
    expect(body.observed_at).toEqual(input.observedAt);
    expect(body.metrics).toEqual({ oldest_seconds: 40, pending: 1 });
    expect(body).not.toHaveProperty('recipient');
    expect(body).not.toHaveProperty('text');
    expect(() => observationBody({ ...input, sequence: 0 })).toThrow();
    expect(() => observationBody({ ...input, sequence: Number.MAX_SAFE_INTEGER + 1 })).toThrow();
  });

  it('rejects path traversal and invalid events before sending', () => {
    const sm = new ScaleMule({ apiKey: crypto.randomUUID() });
    expect(() => sm.alerts.report({ ...input, sequence: -1 })).toThrow();
    expect(() =>
      sm.chat.integrations.post({
        installationId: '../channels',
        targetApplicationId: crypto.randomUUID(),
        idempotencyKey: crypto.randomUUID(),
        text: 'Hello'
      })
    ).toThrow();
  });
});
