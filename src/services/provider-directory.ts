import { ServiceModule } from '../service';
import type { RequestOptions } from '../types';

export type CareService = 'boarding' | 'daycare' | 'house_sitting' | 'drop_in' | 'dog_walking';
export type CareChannel = 'rover' | 'wag';
export type CareReport = 'identity' | 'unsafe' | 'incorrect' | 'link';
export interface DirectoryPolicy {
  revision: number;
  accepting: boolean;
  published: boolean;
  rover: boolean;
  wag: boolean;
}
export interface CareDetails {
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
