import type {
  InventoryReport,
  InventoryReview,
  MediationReport,
  MediationScenario,
  OfferCapabilities,
  OfferScreening,
  OfferScreeningReport
} from './supply';
import { ServiceModule } from '../service';
import type { ApiResponse, RequestOptions } from '../types';

/** Configuration belongs on the publisher server. Never populate it from a URL. */
export interface HousePlacement {
  propertyId: string;
  host: string;
  key: string;
}

export interface HouseReadiness {
  property: { id: string; name: string } | null;
  placements: Array<{ key: string; format: string; page_types: string[]; label: string }>;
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

export interface HouseDelivery {
  delivery_id: string;
  creative_id: string;
  revision: number;
  flight_id: string;
  destination_url: string;
  label: string;
  format: string;
  tier: 'cookieless';
  content: { advertiser: string; headline: string; description: string; cta: string; link_label?: string };
  about: { advertiser: string; kind?: string; disclosure?: string };
}
export interface HousePlan {
  status: 'ok';
  plan_id: string;
  policy_snapshot_at: string;
  deliveries: Partial<Record<string, HouseDelivery>>;
  empty: string[];
  reason?: string;
  preview?: boolean;
}

/** Build the exact opt-in web contract. Older servers fail closed on a site id. */
export function localHouseRequest(site: HousePlacement) {
  return {
    property: { id: site.propertyId, host: site.host },
    local_house_only: true,
    page: { type: 'front', path: '/', sensitivity: 'clear' },
    placements: [site.key],
    reader: { tier: 'cookieless' }
  } as const;
}

/** Proposed action prices and caps are integer USD cents. No method grants rights or orders delivery. */
export type OfferEvent =
  | 'profile_created'
  | 'tutorial_complete'
  | 'level_complete'
  | 'registration'
  | 'return_visit'
  | 'trial'
  | 'purchase'
  | 'in_app_purchase'
  | 'survey'
  | 'rewarded_video';

type PurchaseEvent = 'trial' | 'purchase' | 'in_app_purchase';

export type OfferGoal = {
  bid: number;
  deadline_hours: number;
  requires?: OfferEvent[];
} & (
  | { event: PurchaseEvent; price_cents: number; renewal: string; cancellation: string }
  | { event: Exclude<OfferEvent, PurchaseEvent> }
);

interface ProposalIdentity {
  name: string;
  app: string;
  platform: 'iOS' | 'Android' | 'Web';
}

export type OfferTerms = ProposalIdentity &
  (
    | { role: 'publisher'; floor: number; perk: string }
    | ({
        role: 'advertiser';
        url: string;
        terms: string;
        bid: number;
        daily: number;
        budget: number;
        target: number;
      } & (
        | { event: Exclude<OfferEvent, PurchaseEvent>; goals?: OfferGoal[] }
        | { event: PurchaseEvent; goals: OfferGoal[] }
      ))
  );

export interface OfferRevision {
  id: string;
  revision: number;
}

export interface OfferProposal extends OfferRevision {
  input: OfferTerms;
  /** UTC epoch milliseconds. A null retired time is still only a private draft. */
  at: number;
  updated: number;
  retired: number | null;
}

export interface OfferProposalPage {
  capabilities?: OfferCapabilities;
  items: OfferProposal[];
  more: boolean;
}

export type OfferChange = { operation_key: string } & (
  | { input: OfferTerms; id?: never; revision?: never; pause?: never }
  | (OfferRevision & ({ input: OfferTerms; pause?: never } | { pause: true; input?: never }))
);

export type OfferQuery = { team?: string } & (
  { before?: string; id?: never; revision?: never } | { id: string; revision?: number; before?: never }
);

export interface OfferScenario extends OfferRevision {
  screening?: OfferScreening;
  elapsed_hours: number;
  events: Array<{ event: OfferEvent; at_hour: number }>;
  used_daily_cents?: number;
  used_total_cents?: number;
}

export interface OfferDiagnostic extends OfferRevision {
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

function offerPath(query: OfferQuery, path = '/offer-proposals') {
  const params = new URLSearchParams();
  for (const key of ['team', 'before', 'id', 'revision'] as const) {
    const value = query[key];
    if (value !== undefined) params.set(key, String(value));
  }
  const suffix = params.toString();
  return '/self-serve' + path + (suffix ? '?' + suffix : '');
}

/** Publisher server calls. A plan is neither an impression nor a reward. */
export class AdsService extends ServiceModule {
  protected basePath = '/v1/ads';

  /** Reads the planner without recording a request or issuing a delivery. */
  checkHouse(site: HousePlacement, options?: RequestOptions): Promise<ApiResponse<HouseReadiness>> {
    const query = new URLSearchParams({
      property_id: site.propertyId,
      host: site.host,
      house_placement: site.key
    });
    return this._get<HouseReadiness>('/placements?' + query.toString(), options);
  }

  /** Ask after opt-in. Render approved fields only after checking the pinned revision. */
  planHouse(site: HousePlacement, options?: RequestOptions): Promise<ApiResponse<HousePlan>> {
    return this.post<HousePlan>('/plan', localHouseRequest(site), { ...options, skipRetry: true });
  }

  /** Use the server-held delivery id. Validate the returned location before redirecting. */
  houseClick(deliveryId: string, showingId: string, options?: RequestOptions) {
    return this.post<{ location: string; tracked: boolean; expires_in?: number }>(
      '/clicks',
      { delivery_id: deliveryId, showing_id: showingId, tier: 'cookieless' },
      { ...options, skipRetry: true }
    );
  }

  /** Current user's drafts, paused history or one saved revision. Supply the end-user session per request. */
  offerProposals(query: OfferQuery = {}, options?: RequestOptions) {
    return this._get<OfferProposalPage>(offerPath(query), options);
  }

  /** Create, edit or pause. Retain the same operation_key on retry and compare the saved receipt. */
  saveOfferProposal(change: OfferChange, team?: string, options?: RequestOptions) {
    return this.post<OfferProposalPage & { saved: OfferRevision }>(offerPath({ team }), change, options);
  }

  /** Read-only diagnostics for a current private proposal. Events and budget use are hypothetical. */
  async checkOfferProposal(
    scenario: OfferScenario,
    team?: string,
    options?: RequestOptions
  ): Promise<ApiResponse<OfferDiagnostic>> {
    if (scenario.screening !== undefined) {
      const issue = await this.checkCapability('screening', scenario.id, team, options);
      if (issue) return { data: null, error: issue };
    }
    return this.post<OfferDiagnostic>(offerPath({ team }, '/offer-proposals/check'), scenario, options);
  }

  /** Compare hypothetical publisher bids without delivery, registration or consent changes. */
  async checkOfferMediation(
    scenario: MediationScenario,
    team?: string,
    options?: RequestOptions
  ): Promise<ApiResponse<MediationReport>> {
    const issue = await this.checkCapability('mediation', scenario.id, team, options);
    if (issue) return { data: null, error: issue };
    return this.post<MediationReport>(offerPath({ team }, '/offer-proposals/mediation'), scenario, options);
  }

  /** Review authorized supplier snapshots without importing a feed or changing accepted terms. */
  checkOfferInventory(input: InventoryReview, team?: string, options?: RequestOptions) {
    return this.post<InventoryReport>(offerPath({ team }, '/inventory/check'), input, options);
  }

  private async checkCapability(feature: keyof OfferCapabilities, id: string, team?: string, options?: RequestOptions) {
    const result = await this.offerProposals({ team, id }, options);
    if (result.error) return result.error;
    if (result.data?.capabilities?.[feature] !== true)
      return {
        code: 'unsupported_diagnostic',
        message: 'This Ads deployment does not support this diagnostic.',
        status: 501
      };
    return null;
  }
}
