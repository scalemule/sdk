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

import { ServiceModule } from '../service';
import { exposureEvent } from '../experiments';
import type { ApiResponse, PaginatedResponse, PaginationParams, RequestOptions } from '../types';
import { pathSegment } from '../utils/path';

// ============================================================================
// Types
// ============================================================================

export interface CounterCell {
  day: string;
  listing?: string | null;
  channel:
    | 'untagged'
    | 'unknown'
    | 'owned'
    | 'search'
    | 'community'
    | 'partner'
    | 'referral'
    | 'qr'
    | 'paid'
    | 'google_ads'
    | 'facebook_ads';
  outcome:
    'landing' | 'missing' | 'unavailable' | 'throttled' | 'prefetch' | 'automated' | 'store_approved' | 'store_failed';
  count: number;
}

export interface BatchEvent {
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

export interface BatchReceipt {
  tracked: number;
  retry_indices?: number[];
  event_id?: string | null;
  session_id?: string | null;
  /** Compatibility alias for tracked. A receipt acknowledges queueing only. */
  count: number;
}

export interface AnalyticsEvent {
  id: string;
  event_name: string;
  user_id?: string;
  anonymous_id?: string;
  properties?: Record<string, unknown>;
  created_at: string;
}

export interface Funnel {
  id: string;
  funnel_name: string;
  steps: string;
  created_at: string;
}

export interface FunnelConversion {
  date_bucket: string;
  step_index: number;
  step_name: string;
  users_entered: number;
  users_completed: number;
  conversion_rate?: number;
}

export interface ActiveUsers {
  active_users: number;
  period: string;
}

export interface EventAggregation {
  time_bucket: string;
  event_name: string;
  count: number;
}

export interface TopEvent {
  event_name: string;
  count: number;
}

export interface MetricDataPoint {
  timestamp: string;
  value: number;
  dimensions?: Record<string, unknown>;
}

// ============================================================================
// Analytics Service
// ============================================================================

export class AnalyticsService extends ServiceModule {
  protected basePath = '/v1/analytics';

  // --------------------------------------------------------------------------
  // Event Tracking (v2 — JetStream buffered)
  // --------------------------------------------------------------------------

  async track(
    event: string,
    properties?: Record<string, unknown>,
    userId?: string,
    options?: RequestOptions
  ): Promise<ApiResponse<{ tracked: boolean; event_id?: string; session_id?: string }>> {
    const payload: Record<string, unknown> = { event_name: event, properties, user_id: userId };
    // Include anonymous_id when not authenticated for identity linking
    if (!userId && !this.client.isAuthenticated()) {
      payload.anonymous_id = this.client.getAnonymousId();
    }
    const result = await this.post<{ tracked: number | boolean; event_id?: string; session_id?: string }>(
      '/v2/events',
      payload,
      options
    );
    if (result.error) return { error: result.error, data: null };
    if (result.data?.tracked !== 1 && result.data?.tracked !== true)
      return {
        error: { code: 'invalid_receipt', status: 502, message: 'Missing analytics event receipt' },
        data: null
      };
    return { error: null, data: { ...result.data, tracked: true } };
  }

  /**
   * Track that a visitor saw an experiment variant. Send it once per visitor and flag; the event
   * carries `properties.experiments` so the experiment report attributes it.
   */
  async trackExposure(
    flagKey: string,
    variant: string,
    userId?: string,
    options?: RequestOptions
  ): Promise<ApiResponse<{ tracked: boolean }>> {
    const event = exposureEvent(flagKey, variant);
    return this.track(event.event_name, event.properties, userId, options);
  }

  async trackBatch(events: BatchEvent[], options?: RequestOptions): Promise<ApiResponse<BatchReceipt>> {
    const mapped = events.map(({ event, timestamp, client_timestamp, ...rest }) => ({
      event_name: event,
      client_timestamp: client_timestamp ?? timestamp,
      ...rest
    }));
    const result = await this.post<Omit<BatchReceipt, 'count'>>('/v2/events/batch', { events: mapped }, options);
    const receipt = result.data;
    if (
      result.error ||
      !receipt ||
      !Number.isInteger(receipt.tracked) ||
      receipt.tracked < 0 ||
      receipt.tracked > events.length ||
      (receipt.retry_indices != null &&
        (!Array.isArray(receipt.retry_indices) ||
          receipt.retry_indices.some((i) => !Number.isInteger(i) || i < 0 || i >= events.length) ||
          new Set(receipt.retry_indices).size !== receipt.retry_indices.length ||
          receipt.retry_indices.length + receipt.tracked > events.length))
    ) {
      return {
        error: result.error ?? { code: 'invalid_receipt', status: 502, message: 'Missing analytics batch receipt' },
        data: null
      };
    }
    return { error: null, data: { ...receipt, count: receipt.tracked } };
  }

  async trackPageView(
    data?: { path?: string; title?: string; referrer?: string },
    options?: RequestOptions
  ): Promise<ApiResponse<{ tracked: boolean }>> {
    return this.post<{ tracked: boolean }>('/page-view', data, options);
  }

  // --------------------------------------------------------------------------
  // Identity
  // --------------------------------------------------------------------------

  async identify(
    userId: string,
    traits?: Record<string, unknown>,
    anonymousId?: string,
    options?: RequestOptions
  ): Promise<ApiResponse<{ identified: boolean }>> {
    return this.post<{ identified: boolean }>(
      '/identify',
      { user_id: userId, traits, anonymous_id: anonymousId },
      options
    );
  }

  async alias(
    userId: string,
    anonymousId: string,
    options?: RequestOptions
  ): Promise<ApiResponse<{ aliased: boolean }>> {
    return this.post<{ aliased: boolean }>('/alias', { user_id: userId, anonymous_id: anonymousId }, options);
  }

  // --------------------------------------------------------------------------
  // Query & Aggregations
  // --------------------------------------------------------------------------

  async queryEvents(filters?: PaginationParams & Record<string, unknown>): Promise<PaginatedResponse<AnalyticsEvent>> {
    return this._list<AnalyticsEvent>('/events', filters);
  }

  async getAggregations(filters?: Record<string, unknown>): Promise<ApiResponse<EventAggregation[]>> {
    return this._get<EventAggregation[]>(this.withQuery('/aggregations', filters));
  }

  async getTopEvents(filters?: Record<string, unknown>): Promise<ApiResponse<TopEvent[]>> {
    return this._get<TopEvent[]>(this.withQuery('/top-events', filters));
  }

  async getActiveUsers(): Promise<ApiResponse<ActiveUsers>> {
    return this._get<ActiveUsers>('/users/active');
  }

  // --------------------------------------------------------------------------
  // Funnels
  // --------------------------------------------------------------------------

  async createFunnel(data: { name: string; steps: string[] }): Promise<ApiResponse<Funnel>> {
    return this.post<Funnel>('/funnels', data);
  }

  async listFunnels(): Promise<ApiResponse<Funnel[]>> {
    return this._get<Funnel[]>('/funnels');
  }

  async getFunnelConversions(id: string): Promise<ApiResponse<FunnelConversion[]>> {
    return this._get<FunnelConversion[]>(`/funnels/${pathSegment(id, 'id')}/conversions`);
  }

  // --------------------------------------------------------------------------
  // Custom Metrics
  // --------------------------------------------------------------------------

  /** Server only. Retain one batch UUID across retries of the same cells. */
  async trackCounters(
    batchId: string,
    cells: CounterCell[]
  ): Promise<ApiResponse<{ applied: boolean; cells: number }>> {
    const bounded = cells.map(({ day, listing, channel, outcome, count }) => ({
      day,
      listing,
      channel,
      outcome,
      count
    }));
    return this.post('/metrics/counters', { batch_id: batchId, cells: bounded });
  }

  /** UTC dates, exclusive end. Empty results do not establish zero traffic. */
  async readCounters(start: string, end: string): Promise<ApiResponse<CounterCell[]>> {
    return this._get(this.withQuery('/metrics/counters', { start, end }));
  }

  async trackMetric(
    data:
      | { name: string; value: number; tags?: Record<string, string>; timestamp?: string }
      | { metric_name: string; value: number; dimensions?: Record<string, string>; timestamp?: string },
    options?: RequestOptions
  ): Promise<ApiResponse<{ tracked: boolean }>> {
    const body = {
      metric_name: 'name' in data ? data.name : data.metric_name,
      value: data.value,
      dimensions: 'name' in data ? data.tags : data.dimensions,
      timestamp: data.timestamp
    };
    const { error } = await this.post<null>('/metrics', body, options);
    return { error, data: error ? null : { tracked: true } };
  }

  async queryMetrics(filters?: Record<string, unknown>): Promise<ApiResponse<MetricDataPoint[]>> {
    const { name, ...query } = filters ?? {};
    if (name !== undefined && query.metric_name === undefined) query.metric_name = name;
    type Series = { metric_name: string; aggregation: string; data: MetricDataPoint[] };
    const result = await this._get<Series | MetricDataPoint[]>(this.withQuery('/metrics/query', query));
    if (result.error) return { data: null, error: result.error };
    const series = result.data;
    const legacy = Array.isArray(series);
    const points = legacy ? series : series?.data;
    if (
      !Array.isArray(points) ||
      (!legacy &&
        (series?.metric_name !== query.metric_name ||
          (query.aggregation !== undefined && series?.aggregation !== query.aggregation)))
    ) {
      return { data: null, error: { code: 'invalid_series', status: 502, message: 'Unexpected metric series' } };
    }
    return { data: points, error: null };
  }

  // --------------------------------------------------------------------------
  // Legacy methods (backward compat)
  // --------------------------------------------------------------------------

  /** @deprecated Use queryEvents() instead */
  async query(filters?: Record<string, unknown>) {
    return this._get<AnalyticsEvent[]>(this.withQuery('/events', filters));
  }
}
