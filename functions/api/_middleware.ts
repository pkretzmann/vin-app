import { bad, type Fn } from '../../shared/server';

// Cloudflare Access sætter denne header efter login.
// Hele domænet (inkl. preview-deployments) SKAL være beskyttet af en Access-applikation.
export const onRequest: Fn = async (ctx) => {
  const email =
    ctx.request.headers.get('Cf-Access-Authenticated-User-Email') ?? ctx.env.DEV_USER ?? null;
  if (!email) return bad('Ikke logget ind', 401);
  ctx.data.user = email.toLowerCase();
  try {
    return await ctx.next();
  } catch (err) {
    console.error(err);
    return bad(err instanceof Error ? err.message : 'Ukendt fejl', 500);
  }
};
