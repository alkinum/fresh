import { getRequestEvent } from '$app/server';
import { env } from '$env/dynamic/private';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getDb } from '@/db';
import * as schema from '@/db/schema';

function trustedOriginsFromEnv(): string[] | undefined {
  if (!env.BETTER_AUTH_URL) return undefined;
  try {
    return [new URL(env.BETTER_AUTH_URL).origin];
  } catch {
    return undefined;
  }
}

export const isGitHubAuthConfigured = () => Boolean(
  env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
);

export const createAuth = (d1: D1Database) => betterAuth({
  appName: 'Fresh',
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: trustedOriginsFromEnv(),
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(getDb(d1), {
    provider: 'sqlite',
    schema
  }),
  emailAndPassword: {
    enabled: false
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['github']
    }
  },
  socialProviders: isGitHubAuthConfigured()
    ? {
        github: {
          clientId: env.GITHUB_CLIENT_ID!,
          clientSecret: env.GITHUB_CLIENT_SECRET!
        }
      }
    : undefined,
  plugins: [
    passkey({ rpName: 'Fresh' }),
    sveltekitCookies(getRequestEvent)
  ]
});
