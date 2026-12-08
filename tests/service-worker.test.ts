import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { ModuleKind, transpileModule } from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { offlineResponse } from '../src/lib/offline-page';

// Execute the real worker entry with browser boundaries supplied by this harness.
const source = transpileModule(readFileSync(new URL('../src/service-worker.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ModuleKind.CommonJS },
}).outputText;
const origin = 'https://fresh.test';
const asset = '/_app/immutable/app.js';

function harness() {
  const handlers = new Map<string, (event: unknown) => void>();
  const responses = new Map<string, Response>();
  const cache = {
    addAll: vi.fn(async () => undefined),
    match: vi.fn(async (request: Request) => responses.get(request.url)?.clone()),
    put: vi.fn(async (request: Request, response: Response) => {
      responses.set(request.url, response);
    }),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => ['fresh-static-old', 'fresh-static-current', 'another-app-cache']),
    delete: vi.fn(async () => true),
  };
  const fetch = vi.fn(async () => new Response('network'));
  const claim = vi.fn(async () => undefined);
  const skipWaiting = vi.fn();
  runInNewContext(source, {
    exports: {},
    require: (name: string) => {
      if (name === '$service-worker') return { build: [asset], files: ['/favicon-256x256.png'], version: 'current' };
      if (name === './lib/offline-page') return { offlineResponse };
      throw new Error(`Unexpected import: ${name}`);
    },
    self: {
      addEventListener: (name: string, listener: (event: unknown) => void) => handlers.set(name, listener),
      location: { origin },
      navigator: { languages: ['zh-CN'] },
      clients: { claim },
      skipWaiting,
    },
    caches,
    fetch,
    URL,
  });
  function request(path: string, options: { method?: string; mode?: string; range?: string } = {}) {
    const respondWith = vi.fn();
    handlers.get('fetch')!({
      request: {
        url: new URL(path, origin).href,
        method: options.method ?? 'GET',
        mode: options.mode ?? 'cors',
        headers: new Headers(options.range ? { range: options.range } : {}),
      },
      respondWith,
    });
    return respondWith;
  }
  async function lifecycle(name: string) {
    const waitUntil = vi.fn();
    handlers.get(name)!({ waitUntil });
    await waitUntil.mock.calls[0][0];
  }
  return { cache, caches, fetch, responses, request, lifecycle, claim, skipWaiting };
}

describe('private-notebook service worker', () => {
  it('installs only shipped assets and leaves updates waiting for open pages', async () => {
    const worker = harness();
    await worker.lifecycle('install');
    expect(worker.cache.addAll).toHaveBeenCalledWith([asset, '/favicon-256x256.png']);
    expect(worker.skipWaiting).not.toHaveBeenCalled();
    expect(worker.claim).not.toHaveBeenCalled();
    await worker.lifecycle('activate');
    expect(worker.caches.delete.mock.calls).toEqual([['fresh-static-old']]);
    expect(worker.claim).toHaveBeenCalledOnce();
  });

  it('rejects an incomplete install instead of activating an incomplete cache', async () => {
    const worker = harness();
    worker.cache.addAll.mockRejectedValueOnce(new Error('offline'));
    await expect(worker.lifecycle('install')).rejects.toThrow('offline');
    expect(worker.claim).not.toHaveBeenCalled();
  });

  it('serves cached static assets offline without a network request', async () => {
    const worker = harness();
    worker.responses.set(origin + asset, new Response('cached bundle'));
    const response = (await worker.request(asset).mock.calls[0][0]) as Response;
    expect(await response.text()).toBe('cached bundle');
    expect(worker.fetch).not.toHaveBeenCalled();
  });

  it('never handles private APIs, data loads, mutations, range requests, or third-party resources', () => {
    const worker = harness();
    for (const path of [
      '/api/notes',
      '/api/auth/get-session',
      '/api/attachments/private',
      '/api/account/avatar/me',
      '/api/backup',
      '/app/__data.json',
      '/login/__data.json',
      asset + '?changed=1',
      'https://other.test' + asset,
    ]) {
      expect(worker.request(path)).not.toHaveBeenCalled();
    }
    expect(worker.request('/api/attachments/private', { mode: 'navigate' })).not.toHaveBeenCalled();
    expect(worker.request(asset, { method: 'POST' })).not.toHaveBeenCalled();
    expect(worker.request(asset, { range: 'bytes=0-10' })).not.toHaveBeenCalled();
    expect(worker.cache.put).not.toHaveBeenCalled();
  });

  it('always obtains pages from the server and preserves redirects and server errors', async () => {
    const worker = harness();
    for (const [path, response] of [
      ['/app', new Response('private notebook')],
      ['/app', new Response(null, { status: 303, headers: { location: '/login' } })],
      ['/login', new Response('server unavailable', { status: 503 })],
    ] as const) {
      worker.fetch.mockResolvedValueOnce(response);
      expect(await worker.request(path, { mode: 'navigate' }).mock.calls[0][0]).toBe(response);
    }
    expect(worker.caches.open).not.toHaveBeenCalled();
  });

  it('returns a localized, script-free offline page only after a navigation network failure', async () => {
    const worker = harness();
    worker.fetch.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const response = (await worker.request('/app', { mode: 'navigate' }).mock.calls[0][0]) as Response;
    expect(response.status).toBe(503);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const html = await response.text();
    expect(html).toContain('当前处于离线状态');
    expect(html).not.toContain('<script');
    expect(worker.cache.put).not.toHaveBeenCalled();
  });

  it('repairs evicted assets but never stores a redirect, error, or opaque response', async () => {
    const worker = harness();
    const response = new Response('bundle');
    Object.defineProperty(response, 'type', { value: 'basic' });
    worker.fetch.mockResolvedValueOnce(response);
    await worker.request(asset).mock.calls[0][0];
    expect(worker.cache.put).toHaveBeenCalledOnce();
    worker.responses.clear();
    worker.cache.put.mockClear();
    for (const response of [
      new Response('error', { status: 500 }),
      Response.redirect(origin + '/login'),
      Response.error(),
    ]) {
      worker.fetch.mockResolvedValueOnce(response);
      await worker.request(asset).mock.calls[0][0];
    }
    expect(worker.cache.put).not.toHaveBeenCalled();
  });

  it('negotiates all four offline languages with English fallback', async () => {
    for (const [languages, language] of [
      [['zh-TW'], 'zh-CN'],
      [['fr', 'ja-JP'], 'ja'],
      [['ko-KR'], 'ko'],
      [['en-US', 'zh-CN'], 'en'],
      [[], 'en'],
    ] as const) {
      expect(await offlineResponse(languages).text()).toContain(`<html lang="${language}">`);
    }
  });
});
