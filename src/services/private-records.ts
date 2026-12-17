import type { ScaleMuleClient } from '../client';

export type PrivateDomain = 'health/veterinary' | 'insurance/policies' | 'insurance/claims';
export interface RecordScope {
  id: string;
  subject: string;
  revision: number;
}
export interface PrivateEntry {
  title: string;
  kind: string;
  fields: Record<string, string>;
}
export interface EntryVersion {
  id: string;
  revision: number;
  etag: string;
  entry: PrivateEntry;
}
export interface RecordPage {
  scope: RecordScope;
  entries: EntryVersion[];
  next: string | null;
}
export interface CommandResult {
  id: string;
  scope_id: string;
  revision: number;
  etag: string;
}
export interface RecordCapabilities {
  mode: 'disabled' | 'read_only' | 'read_write';
  contract: number;
  documents: string;
  releases: string;
}

function id(value: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new Error('Expected a UUIDv7');
  }
  return value;
}

/** Persist the result before issuing a mutation. Reuse only for the identical command. */
export function privateCommandId(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  let time = Date.now();
  for (let i = 5; i >= 0; i--) {
    bytes[i] = time % 256;
    time = Math.floor(time / 256);
  }
  bytes[6] = ((bytes[6] ?? 0) & 15) | 112;
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128;
  return Array.from(bytes, (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')).join('');
}

export class PrivateRecordsService {
  private readonly root: string;
  private readonly base: string;
  constructor(
    private readonly client: ScaleMuleClient,
    domain: PrivateDomain
  ) {
    if (!['health/veterinary', 'insurance/policies', 'insurance/claims'].includes(domain))
      throw new Error('Invalid domain');
    this.root = '/v1/' + domain;
    this.base = this.root + (domain === 'health/veterinary' ? '/passports' : '/wallets');
  }
  capabilities() {
    return this.client.request<RecordCapabilities>(this.root + '/capabilities');
  }
  find(subject: string) {
    return this.client.request<{ scope: RecordScope | null }>(this.base + '/find', {
      method: 'POST',
      body: { subject: id(subject) }
    });
  }
  lookup(operation: string) {
    return this.client.request<CommandResult>(this.root + '/operations/lookup', {
      method: 'POST',
      body: { operation_id: id(operation) }
    });
  }
  private mutate(path: string, method: string, key: string, body?: unknown, version?: number) {
    const headers: Record<string, string> = { 'X-Idempotency-Key': id(key) };
    if (version !== undefined) {
      if (!Number.isSafeInteger(version) || version < 1) throw new Error('Invalid revision');
      headers['If-Match'] = '"' + version + '"';
    }
    return this.client.request<CommandResult>(path, { method, headers, body });
  }
  private veterinary() {
    if (this.root !== '/v1/health/veterinary') throw new Error('Requires Veterinary Health');
    return this.root;
  }
  receivingCode() {
    return this.client.request<{ code: string; valid_seconds: number }>(
      this.veterinary() + '/releases/recipient-code',
      { method: 'POST' }
    );
  }
  inbox() {
    return this.client.request<{ items: { id: string; tag: string }[] }>(this.veterinary() + '/releases/inbox');
  }
  openSummary(release: string) {
    return this.client.request<{ label: string; day: string; due: string; tag: string; source: string }>(
      this.veterinary() + '/releases/open',
      { method: 'POST', body: { id: id(release) }, skipRetry: true }
    );
  }
  shareVaccine(scope: string, record: EntryVersion, recipient: string, minutes: 15 | 60 | 1440, key: string) {
    return this.mutate(this.veterinary() + '/passports/' + id(scope) + '/releases', 'POST', key, {
      entry: id(record.id),
      revision: record.revision,
      recipient_code: recipient,
      minutes
    });
  }
  activeShares(scope: string) {
    return this.client.request<{
      items: { id: string; entry: string; tag: string; expires: string; opened: string | null; opens: number }[];
    }>(this.veterinary() + '/passports/' + id(scope) + '/releases');
  }
  revokeVaccine(scope: string, release: string, key: string) {
    return this.mutate(
      this.veterinary() + '/passports/' + id(scope) + '/releases/' + id(release),
      'DELETE',
      key,
      undefined,
      1
    );
  }
  create(subject: string, key: string) {
    return this.mutate(this.base, 'POST', key, { subject: id(subject) });
  }
  page(scope: RecordScope, after?: string) {
    return this.client.request<RecordPage>(this.base + '/' + id(scope.id) + '/entries/query', {
      method: 'POST',
      body: { after: after && id(after), revision: scope.revision }
    });
  }
  history(scope: string, record: string) {
    return this.client.request<RecordPage>(this.base + '/' + id(scope) + '/entries/' + id(record) + '/revisions');
  }
  save(scope: string, record: string, entry: PrivateEntry, key: string, revision?: number) {
    const path = this.base + '/' + id(scope) + '/entries';
    return revision === undefined
      ? this.mutate(path, 'POST', key, { id: id(record), entry })
      : this.mutate(path + '/' + id(record), 'PATCH', key, entry, revision);
  }
  remove(scope: string, record: string, revision: number, key: string) {
    return this.mutate(this.base + '/' + id(scope) + '/entries/' + id(record), 'DELETE', key, undefined, revision);
  }
  erase(scope: string, revision: number, key: string) {
    return this.mutate(this.base + '/' + id(scope), 'DELETE', key, undefined, revision);
  }
}
