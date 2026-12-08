const FETCH_METADATA_VARY = ['Sec-Fetch-Dest', 'Sec-Fetch-Mode', 'Sec-Fetch-Site'] as const;
const DEFAULT_API_CSP = "default-src 'none'; frame-ancestors 'none'";
const DEFAULT_PERMISSIONS_POLICY =
  'camera=(), display-capture=(), geolocation=(), microphone=(), payment=(), usb=()';
const HSTS_VALUE = 'max-age=31536000; includeSubDomains';

const SAFE_METHODS = new Set(['GET', 'HEAD']);

function mergeVaryHeader(existing: string | null, required: readonly string[]): string {
  const seen = new Set<string>();
  const values: string[] = [];

  if (existing) {
    for (const part of existing.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      values.push(trimmed);
    }
  }

  for (const token of required) {
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    values.push(token);
  }

  return values.join(', ');
}

function isTopLevelDocumentNavigation(mode: string | null, dest: string | null): boolean {
  return mode === 'navigate' && dest === 'document';
}

function isOAuthNavigationPath(pathname: string): boolean {
  return pathname.startsWith('/api/auth/callback/') || pathname === '/api/auth/error';
}

function isApiPath(pathname: string): boolean {
  return pathname === '/api' || pathname.startsWith('/api/');
}

function setHeaderPolicies(headers: Headers, url: URL): void {
  headers.set('vary', mergeVaryHeader(headers.get('vary'), FETCH_METADATA_VARY));

  const existingCsp = headers.get('content-security-policy');
  if (!existingCsp) {
    headers.set('content-security-policy', DEFAULT_API_CSP);
  } else if (
    url.protocol === 'https:'
    && headers.get('content-type')?.toLowerCase().startsWith('text/html')
    && !existingCsp.startsWith('sandbox')
    && !/(?:^|;\s*)upgrade-insecure-requests(?:\s*;|$)/i.test(existingCsp)
  ) {
    headers.set('content-security-policy', `${existingCsp}; upgrade-insecure-requests`);
  }

  if (!headers.has('x-content-type-options')) {
    headers.set('x-content-type-options', 'nosniff');
  }
  if (!headers.has('x-frame-options')) {
    headers.set('x-frame-options', 'DENY');
  }
  if (!headers.has('referrer-policy')) {
    headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  }
  if (!headers.has('permissions-policy')) {
    headers.set('permissions-policy', DEFAULT_PERMISSIONS_POLICY);
  }
  if (!headers.has('cross-origin-opener-policy')) {
    headers.set('cross-origin-opener-policy', 'same-origin');
  }
  if (!headers.has('cross-origin-resource-policy')) {
    headers.set('cross-origin-resource-policy', 'same-origin');
  }
  if (url.protocol === 'https:' && !headers.has('strict-transport-security')) {
    headers.set('strict-transport-security', HSTS_VALUE);
  }
  if (!headers.has('cache-control')) {
    headers.set('cache-control', 'private, no-store');
  }
}

export function applySecurityHeaders(response: Response, url: URL): Response {
  try {
    setHeaderPolicies(response.headers, url);
    return response;
  } catch {
    const headers = new Headers(response.headers);
    setHeaderPolicies(headers, url);
    const bodyless = response.status === 204 || response.status === 205 || response.status === 304;
    return new Response(bodyless ? null : response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
}

function forbiddenCrossSite(url: URL): Response {
  return applySecurityHeaders(
    new Response(JSON.stringify({ error: 'Cross-site request rejected' }), {
      status: 403,
      headers: {
        'content-type': 'application/json; charset=utf-8'
      }
    }),
    url
  );
}

/**
 * Enforce Fetch Metadata and Origin isolation before authentication so blocked
 * cross-site requests cannot trigger CSRF mutations or XS-Leak side channels.
 */
export function checkRequestIsolation(request: Request, url: URL): Response | null {
  const method = request.method.toUpperCase();
  const isSafe = SAFE_METHODS.has(method);
  const origin = request.headers.get('origin');
  const secFetchSite = request.headers.get('sec-fetch-site')?.trim().toLowerCase() ?? null;
  const secFetchMode = request.headers.get('sec-fetch-mode')?.trim().toLowerCase() ?? null;
  const secFetchDest = request.headers.get('sec-fetch-dest')?.trim().toLowerCase() ?? null;
  const api = isApiPath(url.pathname);
  const oauthNav = isOAuthNavigationPath(url.pathname);

  if (!isSafe && origin !== null && origin !== url.origin) {
    return forbiddenCrossSite(url);
  }

  if (api && !oauthNav && origin !== null && origin !== url.origin) {
    return forbiddenCrossSite(url);
  }

  if (secFetchSite !== null && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    if (!isSafe) {
      return forbiddenCrossSite(url);
    }

    if (isTopLevelDocumentNavigation(secFetchMode, secFetchDest) && (!api || oauthNav)) {
      return null;
    }

    return forbiddenCrossSite(url);
  }

  return null;
}
