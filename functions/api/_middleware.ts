import { json, type Fn } from '../../shared/server';

// Cloudflare Access sætter denne header efter login.
// Hele domænet (inkl. preview-deployments) SKAL være beskyttet af en Access-applikation.
export const onRequest: Fn = async (ctx) => {
  const email =
    ctx.request.headers.get('Cf-Access-Authenticated-User-Email') ?? ctx.env.DEV_USER ?? null;
  if (!email)
    return json({ error: 'Du er ikke logget ind', hint: 'Luk appen og åbn den igen for at logge ind.' }, 401);
  ctx.data.user = email.toLowerCase();
  try {
    return await ctx.next();
  } catch (err) {
    console.error(err);
    return json(
      { error: 'Noget gik galt på serveren', hint: 'Prøv igen om lidt.', details: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
};
