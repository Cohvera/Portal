import { createHash } from 'node:crypto';

export class MailError extends Error {
  constructor(public code: string, public retryAfter = 0, public ambiguous = false) { super(code); }
}
export function mailConfig(env = process.env) {
  const address = (env.MAIL_ADDRESS || 'warehouse@cohvera.be').trim().toLowerCase();
  const base = env.MAIL_GRAPH_BASE_URL || 'https://graph.microsoft.com/v1.0';
  const scope = env.MAIL_GRAPH_SCOPE || 'https://graph.microsoft.com/.default';
  if (base !== 'https://graph.microsoft.com/v1.0' || scope !== 'https://graph.microsoft.com/.default') throw new MailError('unsupported_graph_cloud');
  if (!/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(address)) throw new MailError('invalid_mailbox');
  const tenant = env.ENTRA_TENANT_ID || '', client = env.ENTRA_CLIENT_ID || '', secret = env.ENTRA_CLIENT_SECRET || '';
  if (tenant && !/^[a-zA-Z0-9.-]+$/.test(tenant)) throw new MailError('invalid_tenant');
  const integer = (value: string | undefined, fallback: number, min: number, max: number) => {
    const n = Number(value || fallback); return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
  };
  return { enabled: env.MAIL_ENABLED === 'true', address, base, scope, tenant, client, secret,
    interval: integer(env.MAIL_POLL_INTERVAL_SECONDS, 60, 10, 3600), retries: integer(env.MAIL_MAX_RETRIES, 5, 1, 20) };
}
export type MailConfig = ReturnType<typeof mailConfig>;
export const fingerprint = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function retryDelay(attempt: number, header?: string | null, now = Date.now()) {
  const seconds = header ? Number(header) : NaN;
  const given = Number.isFinite(seconds) ? seconds * 1000 : header ? Date.parse(header) - now : 0;
  return Math.max(1000, 1000 * 2 ** Math.min(attempt, 10), Number.isFinite(given) ? given : 0);
}

export class GraphMail {
  private cached?: { value: string; until: number };
  private tokenRequest?: Promise<string>;
  constructor(public config = mailConfig(), private fetcher: typeof fetch = fetch) {}
  mailbox(address: string) {
    if (address.toLowerCase() !== this.config.address) throw new MailError('mailbox_forbidden');
    return this.config.base + '/users/' + encodeURIComponent(address.toLowerCase()) + '/';
  }
  url(path: string) {
    const root = this.mailbox(this.config.address);
    const url = new URL(path.startsWith('https://') ? path : root + path);
    const segments=url.pathname.split('/');
    if (url.origin !== new URL(root).origin || segments[1]!=='v1.0' || segments[2]!=='users' || decodeURIComponent(segments[3] || '').toLowerCase()!==this.config.address || url.username || url.password || url.hash) throw new MailError('invalid_graph_link');
    const route = segments.slice(4).join('/');
    if (!/^(mailFolders\/(inbox|sentitems)\/messages(\/delta)?|messages\/[^/]+\/attachments|sendMail)$/.test(route)) throw new MailError('invalid_graph_route');
    return url.href;
  }
  async token(): Promise<string> {
    if (this.cached && this.cached.until > Date.now()) return this.cached.value;
    if (this.tokenRequest) return this.tokenRequest;
    this.tokenRequest = this.acquire();
    try { return await this.tokenRequest; } finally { this.tokenRequest = undefined; }
  }
  private async acquire() {
    const c = this.config;
    if (!c.tenant || !c.client || !c.secret) throw new MailError('credentials_missing');
    let response: Response;
    try { response = await this.fetcher(`https://login.microsoftonline.com/${c.tenant}/oauth2/v2.0/token`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(25000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: c.client, client_secret: c.secret, scope: c.scope, grant_type: 'client_credentials' }) });
    } catch { throw new MailError('token_connection_failed'); }
    if (!response.ok) throw new MailError(response.status === 429 || response.status >= 500 ? 'token_temporarily_unavailable' : 'token_denied', retryDelay(0, response.headers.get('Retry-After')));
    const data = await response.json() as { access_token?: string; expires_in?: number };
    if (!data.access_token || !Number.isFinite(Number(data.expires_in)) || Number(data.expires_in) <= 0) throw new MailError('invalid_token_response');
    this.cached = { value: data.access_token, until: Date.now() + Math.max(0, Number(data.expires_in) - 120) * 1000 };
    return data.access_token;
  }
  async call(path: string, payload?: unknown, refreshed = false): Promise<any> {
    const url = this.url(path), token = await this.token();
    let response: Response;
    try { response = await this.fetcher(url, { method: payload === undefined ? 'GET' : 'POST', redirect: 'error', signal: AbortSignal.timeout(30000),
      headers: { Authorization: 'Bearer ' + token, Prefer: 'IdType="ImmutableId"', 'Content-Type': 'application/json' },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }) });
    } catch { throw new MailError('graph_connection_failed', 0, payload !== undefined); }
    if (response.status === 401 && !refreshed) { this.cached = undefined; return this.call(path, payload, true); }
    if (!response.ok) {
      // A server error after POST can mean the mail was accepted. Never automatically repeat it.
      throw new MailError('graph_http_' + response.status, retryDelay(0, response.headers.get('Retry-After')), payload !== undefined && (response.status >= 500 || response.status === 408));
    }
    if (payload !== undefined) {
      if (response.status !== 202) throw new MailError('unexpected_send_response', 0, true);
      return { accepted: true };
    }
    const reader = response.body?.getReader(); if (!reader) throw new MailError('empty_graph_response');
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const part = await reader.read(); if (part.done) break; size += part.value.length;
      if (size > 32_000_000) { await reader.cancel(); throw new MailError('graph_response_too_large'); } chunks.push(part.value); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new MailError('invalid_graph_json'); }
  }
  async attachments(id: string) {
    let path: string | undefined = 'messages/' + encodeURIComponent(id) + '/attachments?$top=20';
    const result: any[] = [], seen = new Set<string>(); let size = 0;
    while (path) {
      if (seen.has(path) || seen.size >= 100) throw new MailError('invalid_attachment_pagination'); seen.add(path);
      const page = await this.call(path);
      if (!Array.isArray(page.value)) throw new MailError('invalid_attachment_response');
      for (const a of page.value) { size += (a.contentBytes || '').length; if (size > 40_000_000 || result.length >= 100) throw new MailError('attachments_too_large'); result.push(a); }
      path = page['@odata.nextLink'];
    }
    return result;
  }
}
