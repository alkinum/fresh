import { building } from '$app/environment';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import type { Handle } from '@sveltejs/kit';
import { createAuth } from '$lib/server/auth';
import { getDb } from '@/db';
import { getPreferences } from '$lib/server/account';
import { applySecurityHeaders, checkRequestIsolation } from '$lib/server/security';
import { parsePreferences, preferenceCookie, resolveLocale } from '$lib/preferences';

export const handle: Handle = async ({ event, resolve }) => {
  if (!building) {
    const rejected = checkRequestIsolation(event.request, event.url);
    if (rejected) return rejected;
  }

  event.locals.user = null;
  event.locals.session = null;
  let cookiePreferences: unknown;
  try {
    cookiePreferences = JSON.parse(event.cookies.get(preferenceCookie) ?? '{}');
  } catch {
    cookiePreferences = {};
  }
  event.locals.preferences = parsePreferences(cookiePreferences);
  event.locals.acceptedLanguages = event.request.headers.get('accept-language') ?? '';
  const resolvePage: typeof resolve = (current) => {
    current.locals.locale = resolveLocale(current.locals.preferences.language, current.locals.acceptedLanguages);
    return resolve(current, {
      transformPageChunk: ({ html }) =>
        html
          .replace('%fresh.lang%', current.locals.locale)
          .replace('%fresh.theme%', current.locals.preferences.theme)
          .replace('%fresh.accent%', current.locals.preferences.accent),
    });
  };

  if (building || !event.platform?.env.DB) {
    const response = await resolvePage(event);
    return building ? response : applySecurityHeaders(response, event.url);
  }

  const auth = createAuth(event.platform.env.DB);
  const current = await auth.api.getSession({ headers: event.request.headers });

  if (current) {
    event.locals.user = current.user;
    event.locals.session = current.session;
    if (!event.url.pathname.startsWith('/api/')) {
      event.locals.preferences = await getPreferences(getDb(event.platform.env.DB), current.user.id);
    }
  }

  const response = await svelteKitHandler({ event, resolve: resolvePage, auth, building });
  return applySecurityHeaders(response, event.url);
};
