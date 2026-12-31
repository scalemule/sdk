/** Private reports only. No provider identity or customer records are required. */
import type { OfferEvent, OfferGoal, OfferRevision } from './ads';

export interface OfferCapabilities {
  screening?: boolean;
  mediation?: boolean;
}
export interface OfferScreening {
  event: 'survey' | 'trial' | 'level_complete' | 'purchase' | 'in_app_purchase';
  outcome: 'in_progress' | 'screened_out' | 'submitted' | 'declined';
  expected_minutes: number;
  remaining_minutes: number;
  review_hours: number;
}

export interface OfferScreeningReport extends Omit<OfferScreening, 'outcome'> {
  eligibility: string;
  status:
    | 'in_progress'
    | 'disqualified'
    | 'review_denial'
    | 'review_eligibility'
    | 'review_missing_credit'
    | 'awaiting_result';
  terms: OfferGoal;
  credit_authorized: false;
}

type Format = 'banner' | 'medium_rectangle' | 'native_card' | 'interstitial' | 'app_open';
type Stage = 'auction' | 'waterfall';
export type MediationSource = {
  timeout_ms: number;
  elapsed_ms: number;
} & (
  | { result: 'failed' | 'no_fill'; bid?: never }
  | {
      result: 'bid';
      bid: {
        format: Format;
        rewarded: boolean;
        currency: string;
        unit: 'cpm' | 'impression' | 'cpc' | 'cpa';
        micros: number;
      };
    }
);

export interface MediationScenario extends OfferRevision {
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

export interface MediationReport extends OfferRevision {
  billable: false;
  status: 'candidate' | 'no_fill';
  reason:
    'unavailable' | 'consent' | 'voluntary_only' | 'accessibility' | 'slot' | 'close_required' | 'frequency' | null;
  candidate: { stage: Stage; index: number; price_micros: number } | null;
  checks: Array<{
    stage: Stage;
    index: number;
    elapsed_ms: number;
    status: 'comparable' | 'timeout' | 'failed' | 'no_fill' | 'invalid' | 'format' | 'currency' | 'unit' | 'floor';
  }>;
  floor_micros: number;
  elapsed_ms: number;
}

export interface OfferListing {
  key: string;
  region: string;
  proposal_id: string;
  revision: number;
  expires_at: string;
  stock: number;
  currency: string;
  payout_cents: number;
  benefit: { code: string; quantity: number };
}

export interface SupplierSnapshot {
  sequence: number;
  observed_at: string;
  complete: boolean;
  offers: OfferListing[];
}
export interface InventoryReview {
  providers: Array<
    { provider: string } & (
      { current: SupplierSnapshot; previous?: SupplierSnapshot } | { current?: never; previous: SupplierSnapshot }
    )
  >;
}

type SnapshotStatus =
  | 'review_only'
  | 'missing_snapshot'
  | 'partial_snapshot'
  | 'future_snapshot'
  | 'stale_snapshot'
  | 'older_snapshot'
  | 'changed_replay';
export interface InventoryReport {
  as_of: string;
  providers: Array<{ provider: string; status: SnapshotStatus }>;
  listings: Array<{
    provider: string;
    listing: OfferListing;
    app: string;
    platform: 'Web' | 'iOS' | 'Android';
    events: OfferEvent[];
    status:
      | SnapshotStatus
      | 'inactive_revision'
      | 'expired'
      | 'out_of_stock'
      | 'unsupported_currency'
      | 'price_mismatch'
      | 'conflicting_overlap'
      | 'duplicate';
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
