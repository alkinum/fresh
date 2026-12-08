import { describe, expect, it } from 'vitest';
import { applySecurityHeaders, checkRequestIsolation } from '../src/lib/server/security';

const httpsUrl = new URL('https://fresh.pwp.sh/api/notes');
const httpUrl = new URL('http://localhost:4173/api/notes');

describe('request isolation (Fetch Metadata and Origin)', () => {
  it('allows same-origin and direct navigation requests', () => {
    const sameOriginPost = new Request('https://fresh.pwp.sh/api/notes', {
      method: 'POST',
      headers: {
        origin: 'https://fresh.pwp.sh',
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty'
      }
    });
    expect(checkRequestIsolation(sameOriginPost, httpsUrl)).toBeNull();

    const directNav = new Request('https://fresh.pwp.sh/app', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'none',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'document'
      }
    });
    expect(checkRequestIsolation(directNav, new URL('https://fresh.pwp.sh/app'))).toBeNull();
  });

  it('allows top-level cross-site navigation to pages and OAuth callbacks', () => {
    const landingNav = new Request('https://fresh.pwp.sh/', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'document'
      }
    });
    expect(checkRequestIsolation(landingNav, new URL('https://fresh.pwp.sh/'))).toBeNull();

    const oauthCallback = new Request('https://fresh.pwp.sh/api/auth/callback/github?code=abc&state=xyz', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'document'
      }
    });
    expect(
      checkRequestIsolation(oauthCallback, new URL('https://fresh.pwp.sh/api/auth/callback/github?code=abc&state=xyz'))
    ).toBeNull();

    const oauthError = new Request('https://fresh.pwp.sh/api/auth/error?error=access_denied', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'document'
      }
    });
    expect(
      checkRequestIsolation(oauthError, new URL('https://fresh.pwp.sh/api/auth/error?error=access_denied'))
    ).toBeNull();
  });

  it('blocks cross-site and sibling-site state-changing requests', () => {
    for (const site of ['cross-site', 'same-site'] as const) {
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE'] as const) {
        const request = new Request('https://fresh.pwp.sh/api/notes', {
          method,
          headers: {
            origin: site === 'same-site' ? 'https://other.pwp.sh' : 'https://evil.example',
            'sec-fetch-site': site,
            'sec-fetch-mode': 'cors',
            'sec-fetch-dest': 'empty'
          }
        });
        const response = checkRequestIsolation(request, httpsUrl);
        expect(response?.status).toBe(403);
        expect(response?.headers.get('vary')).toContain('Sec-Fetch-Site');
        expect(response?.headers.get('cache-control')).toBe('private, no-store');
      }
    }
  });

  it('blocks Origin mismatch and null Origin on mutations even without Fetch Metadata', () => {
    for (const origin of ['https://evil.example', 'null']) {
      const request = new Request('https://fresh.pwp.sh/api/notes', {
        method: 'DELETE',
        headers: { origin }
      });
      const response = checkRequestIsolation(request, httpsUrl);
      expect(response?.status).toBe(403);
    }
  });

  it('blocks cross-site API reads, subresource loads, and iframe embeds', () => {
    const crossSiteApiNav = new Request('https://fresh.pwp.sh/api/backup', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'document'
      }
    });
    expect(checkRequestIsolation(crossSiteApiNav, new URL('https://fresh.pwp.sh/api/backup'))?.status).toBe(403);

    const crossSiteImage = new Request('https://fresh.pwp.sh/api/attachments/123', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'no-cors',
        'sec-fetch-dest': 'image'
      }
    });
    expect(checkRequestIsolation(crossSiteImage, new URL('https://fresh.pwp.sh/api/attachments/123'))?.status).toBe(403);

    const crossSiteIframe = new Request('https://fresh.pwp.sh/app', {
      method: 'GET',
      headers: {
        'sec-fetch-site': 'cross-site',
        'sec-fetch-mode': 'navigate',
        'sec-fetch-dest': 'iframe'
      }
    });
    expect(checkRequestIsolation(crossSiteIframe, new URL('https://fresh.pwp.sh/app'))?.status).toBe(403);

    const crossOriginApiProbe = new Request('https://fresh.pwp.sh/api/notes', {
      method: 'GET',
      headers: { origin: 'https://evil.example' }
    });
    expect(checkRequestIsolation(crossOriginApiProbe, httpsUrl)?.status).toBe(403);
  });
});

describe('HTTP security headers', () => {
  it('adds full defense-in-depth headers to API responses and HSTS only on HTTPS', () => {
    const secure = applySecurityHeaders(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      }),
      httpsUrl
    );
    expect(secure.headers.get('content-security-policy')).toBe("default-src 'none'; frame-ancestors 'none'");
    expect(secure.headers.get('x-content-type-options')).toBe('nosniff');
    expect(secure.headers.get('x-frame-options')).toBe('DENY');
    expect(secure.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(secure.headers.get('permissions-policy')).toContain('camera=()');
    expect(secure.headers.get('cross-origin-opener-policy')).toBe('same-origin');
    expect(secure.headers.get('cross-origin-resource-policy')).toBe('same-origin');
    expect(secure.headers.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains');
    expect(secure.headers.get('cache-control')).toBe('private, no-store');
    expect(secure.headers.get('vary')).toBe('Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site');

    const local = applySecurityHeaders(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' }
      }),
      httpUrl
    );
    expect(local.headers.get('strict-transport-security')).toBeNull();
  });

  it('preserves SvelteKit HTML nonce CSP and appends upgrade-insecure-requests on HTTPS only', () => {
    const pageCsp = "default-src 'self'; script-src 'self' 'nonce-abc123'";
    const httpsHtml = applySecurityHeaders(
      new Response('<html></html>', {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': pageCsp,
          vary: 'Accept-Language'
        }
      }),
      new URL('https://fresh.pwp.sh/app')
    );
    expect(httpsHtml.headers.get('content-security-policy')).toBe(`${pageCsp}; upgrade-insecure-requests`);
    expect(httpsHtml.headers.get('cache-control')).toBe('private, no-store');
    expect(httpsHtml.headers.get('vary')).toBe('Accept-Language, Sec-Fetch-Dest, Sec-Fetch-Mode, Sec-Fetch-Site');

    const httpHtml = applySecurityHeaders(
      new Response('<html></html>', {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'content-security-policy': pageCsp
        }
      }),
      new URL('http://localhost:4173/app')
    );
    expect(httpHtml.headers.get('content-security-policy')).toBe(pageCsp);
  });

  it('preserves sandboxed attachment framing, referrer, and private cache headers', () => {
    const attachment = applySecurityHeaders(
      new Response('pdf-bytes', {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'cache-control': 'private, max-age=3600',
          'content-security-policy': "sandbox; default-src 'none'; frame-ancestors 'self'",
          'x-frame-options': 'SAMEORIGIN',
          'referrer-policy': 'no-referrer'
        }
      }),
      new URL('https://fresh.pwp.sh/api/attachments/1')
    );
    expect(attachment.headers.get('content-security-policy')).toBe(
      "sandbox; default-src 'none'; frame-ancestors 'self'"
    );
    expect(attachment.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(attachment.headers.get('referrer-policy')).toBe('no-referrer');
    expect(attachment.headers.get('cache-control')).toBe('private, max-age=3600');
    expect(attachment.headers.get('cross-origin-resource-policy')).toBe('same-origin');
  });

  it('handles immutable redirect responses without throwing', () => {
    const redirect = Response.redirect('https://fresh.pwp.sh/login', 303);
    const wrapped = applySecurityHeaders(redirect, new URL('https://fresh.pwp.sh/app'));
    expect(wrapped.status).toBe(303);
    expect(wrapped.headers.get('location')).toBe('https://fresh.pwp.sh/login');
    expect(wrapped.headers.get('x-frame-options')).toBe('DENY');
    expect(wrapped.headers.get('strict-transport-security')).toBe('max-age=31536000; includeSubDomains');
  });
});
