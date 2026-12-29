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
}
