import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { apiError, unauthorized } from '$lib/server/http';
import type { RequestHandler } from './$types';

const allowedAvatarTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);

export const GET: RequestHandler = async ({ locals, platform, params }) => {
  if (!locals.user || !platform?.env.ATTACHMENTS) return unauthorized();
  try {
    const id = z.uuid().parse(params.id);
    const object = await platform.env.ATTACHMENTS.get(`avatars/${locals.user.id}/${id}`);
    if (!object) return json({ error: 'Avatar not found' }, { status: 404 });
    const storedType = object.httpMetadata?.contentType?.split(';', 1)[0]?.trim().toLowerCase() ?? '';
    const contentType = allowedAvatarTypes.has(storedType) ? storedType : 'application/octet-stream';
    return new Response(object.body, {
      headers: {
        'content-type': contentType,
        'cache-control': 'private, max-age=3600',
        'content-security-policy': "sandbox; default-src 'none'; frame-ancestors 'none'",
        'x-frame-options': 'DENY',
        'referrer-policy': 'no-referrer',
        'x-content-type-options': 'nosniff',
        'cross-origin-resource-policy': 'same-origin',
      },
    });
  } catch (error) {
    return apiError(error);
  }
};
