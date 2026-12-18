import { ServiceModule } from '../service';
import type { RequestOptions } from '../types';

export type CareService =
  | 'boarding'
  | 'daycare'
  | 'house_sitting'
  | 'drop_in'
  | 'dog_walking'
  | 'training'
  | 'grooming';
export type CareChannel = 'rover' | 'wag';
export type CareReport = 'identity' | 'unsafe' | 'incorrect' | 'link';
export interface DirectoryPolicy {
  revision: number;
  accepting: boolean;
  direct?: boolean;
  published: boolean;
  rover: boolean;
  wag: boolean;
}
export interface CareRate {
  service: CareService;
  cents: number;
  active: boolean;
}
export interface CareProfile {
  kind: 'individual' | 'facility' | 'business';
  experience: number;
  qualifications: string;
  environment: string;
  rates: CareRate[];
  direct: boolean;
  photo_id?: string | null;
}
export interface CareSlot {
  id: string;
  service: CareService | 'meet';
  starts: number;
  ends: number;
  capacity: number;
  revision: number;
}
export interface CareCalendar {
  slots: CareSlot[];
  reviews: { service: CareService; stars: number; highlight: string }[];
}
export interface CareThread {
  id: string;
  page: string;
  service: CareSlot['service'];
  kind: 'meet' | 'inquiry' | 'booking';
  state: string;
  cents: number;
  pets: number;
  provider: boolean;
  starts?: number | null;
  ends?: number | null;
  hold_until?: number | null;
  reviewed: boolean;
  blocked: boolean;
  messages: { from_provider: boolean; body: string; sent: number }[];
}
export interface CareCommand {
  action:
    | 'slot'
    | 'remove_slot'
    | 'request'
    | 'inquire'
    | 'cancel'
    | 'accept'
    | 'decline'
    | 'block'
    | 'checkout'
    | 'refresh_payment'
    | 'message'
    | 'finish'
    | 'complete'
    | 'review'
    | 'refund';
  key: string;
  id?: string;
  starts?: number;
  ends?: number;
  capacity?: number;
  pets?: number;
  cents?: number;
  service?: CareSlot['service'];
  independent?: boolean;
  message?: string;
  stars?: number;
  highlight?: string;
}
export interface AppointmentChange {
  page: string;
  revision?: number;
  command: CareCommand;
}
export interface CareDetails {
  profile?: CareProfile | null;
  display_name: string;
  town: string;
  introduction: string;
  service: CareService;
  cents: number;
  accepts_new: boolean;
}
export interface CareOffer extends CareDetails {
  rover?: string | null;
  wag?: string | null;
}
export interface PageVersion {
  id: string;
  revision: number;
}
export interface ProviderCard extends PageVersion, CareDetails {
  rover: boolean;
  wag: boolean;
}
export interface ProviderDraft extends PageVersion {
  state: 'pending' | 'approved' | 'rejected' | 'paused' | 'expired' | 'held' | 'closed';
  offer: CareOffer;
}
export interface ProviderDirectory {
  policy: DirectoryPolicy;
  pages: ProviderCard[];
  next: string | null;
}
export interface ProviderFilters {
  town?: string;
  service?: CareService;
  after?: string;
  id?: string;
  new_clients?: boolean;
}
export type ProviderAction = { key: string } & (
  | { action: 'submit'; publication_consent: true; id?: string; revision: number; offer: CareOffer }
  | (PageVersion & { action: 'pause' | 'close' | 'save' | 'unsave' })
  | (PageVersion & { action: 'report'; reason: CareReport })
);
export type ProviderReview = PageVersion & { key: string; evidence_ref: string } & (
    | { action: 'approve'; verification_method: 'live_demonstration' | 'independent_challenge' }
    | { action: 'reject' | 'hold' | 'release' | 'dismiss'; verification_method?: never }
  );
function directoryQuery(filter: ProviderFilters) {
  const params = new URLSearchParams();
  for (const key of ['id', 'town', 'service', 'new_clients', 'after'] as const) {
    const value = filter[key];
    if (value !== undefined) params.set(key, String(value));
  }
  return params.size ? '?' + params.toString() : '';
}

export class ProviderDirectoryService extends ServiceModule {
  protected basePath = '/v1/providers/directory';

  calendar(page: PageVersion, options?: RequestOptions) {
    return this._get<CareCalendar>(
      '/calendar?id=' + encodeURIComponent(page.id) + '&revision=' + page.revision,
      options
    );
  }
  portrait(page: PageVersion, options?: RequestOptions) {
    return this._get<{ data: string }>(
      '/portrait?id=' + encodeURIComponent(page.id) + '&revision=' + page.revision,
      options
    );
  }
  uploadPortrait(data: string, options?: RequestOptions) {
    return this.post<{ id: string }>('/portrait', { data }, options);
  }
  inbox(options?: RequestOptions) {
    return this._get<{ items: CareThread[] }>('/inbox', options);
  }
  appointment(change: AppointmentChange, options?: RequestOptions) {
    return this.post<{ id: string; url?: string }>('/appointments', change, options);
  }
  policy(options?: RequestOptions) {
    return this._get<DirectoryPolicy>('/policy', options);
  }
  configure(policy: DirectoryPolicy, key: string, evidence_ref: string, options?: RequestOptions) {
    return this.post<DirectoryPolicy>('/policy', { policy, key, evidence_ref }, options);
  }
  search(filters: ProviderFilters = {}, options?: RequestOptions) {
    return this._get<ProviderDirectory>(directoryQuery(filters), options);
  }
  saved(filters: ProviderFilters = {}, options?: RequestOptions) {
    return this._get<ProviderDirectory>('/saved' + directoryQuery(filters), options);
  }
  mine(options?: RequestOptions) {
    return this._get<{ page: ProviderDraft | null }>('/mine', options);
  }
  resolve(page: PageVersion, channel: CareChannel, options?: RequestOptions) {
    const params = new URLSearchParams({ id: page.id, revision: String(page.revision), channel });
    return this._get<{ url: string }>('/resolve?' + params.toString(), options);
  }
  /** Reuse the same key for an uncertain result. Never mint a second key on retry. */
  act(input: ProviderAction, options?: RequestOptions) {
    return this.post<PageVersion>('/actions', input, options);
  }
  reviewQueue(after?: string, options?: RequestOptions) {
    return this._get<Array<{ page: ProviderDraft; reasons: CareReport[] }>>(
      '/review' + directoryQuery({ after }),
      options
    );
  }
  reviewedPages(after?: string, options?: RequestOptions) {
    return this._get<Array<{ page: ProviderDraft; reasons: CareReport[] }>>(
      '/review?approved=true' + (after ? '&after=' + encodeURIComponent(after) : ''),
      options
    );
  }
  moderate(input: ProviderReview, options?: RequestOptions) {
    return this.post<PageVersion>('/review', input, options);
  }
}

export interface CarePayoutStatus {
  state: 'disabled' | 'new' | 'ready' | 'incomplete' | 'onboarding';
  url?: string | null;
}
export class CarePayoutService extends ServiceModule {
  protected basePath = '/v1/money/billing/care';
  payouts(enroll: boolean, email?: string, options?: RequestOptions) {
    return this.post<CarePayoutStatus>('/payouts', { enroll, email }, options);
  }
}
