import { ServiceModule } from '../service';
import type { ApiResponse } from '../types';

export interface AlertObservation {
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
  metrics?: { pending?: number; oldestSeconds?: number };
}

export interface AlertReceipt {
  receipt_id: string;
  incident_id: string | null;
  outcome: 'opened' | 'updated' | 'resolved' | 'healthy' | 'stale';
}

export function observationBody(input: AlertObservation) {
  if (!Number.isSafeInteger(input.sequence) || input.sequence <= 0) {
    throw new RangeError('sequence must be a positive safe integer');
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

export class AlertsService extends ServiceModule {
  protected basePath = '/v1/monitor';

  /** Server only. A receipt confirms ingestion. Delivery runs independently. */
  report(input: AlertObservation): Promise<ApiResponse<AlertReceipt>> {
    if (typeof window !== 'undefined') throw new Error('Reporting alerts requires a server');
    return this.post<AlertReceipt>('/events', observationBody(input));
  }
}
