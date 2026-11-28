import { bad, json, uuid, type Fn } from '../../shared/server';
import { availableProviders, recognize } from '../../shared/recognize';
import { toFriendly } from '../../shared/errors';
import type { ScanProvider, ScanResult } from '../../shared/types';

interface ScanBody {
  image?: string; // data-URL eller ren base64 (JPEG) – nyt foto
  photo_key?: string; // genkend et allerede gemt foto igen (fx med Claude)
  provider?: ScanProvider;
}

function toBase64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const norm = (s: string | null | undefined) =>
  (s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !['de', 'du', 'la', 'le', 'les', 'di', 'del', 'chateau', 'domaine'].includes(t));

/** Simpel token-overlap mellem scannet vin og eksisterende vine. */
function similarity(a: string[], b: string[]) {
  if (!a.length || !b.length) return 0;
  const sb = new Set(b);
  const hits = a.filter((t) => sb.has(t)).length;
  return hits / Math.max(a.length, b.length);
}

// GET /api/scan – hvilke udbydere er sat op
export const onRequestGet: Fn = async ({ env }) => json(availableProviders(env));

export const onRequestPost: Fn = async ({ request, env }) => {
  const body = (await request.json()) as ScanBody;
  const requested: ScanProvider = body.provider ?? env.SCAN_PROVIDER ?? 'auto';

  let mediaType = 'image/jpeg';
  let base64: string;
  let photoKey: string;
  let store: Promise<unknown> = Promise.resolve();

  if (body.photo_key) {
    if (!/^labels\/[0-9a-f-]+\.jpg$/.test(body.photo_key)) return bad('Ugyldig foto-nøgle');
    const obj = await env.PHOTOS.get(body.photo_key);
    if (!obj) return bad('Foto ikke fundet', 404);
    mediaType = obj.httpMetadata?.contentType ?? mediaType;
    base64 = toBase64(new Uint8Array(await obj.arrayBuffer()));
    photoKey = body.photo_key;
  } else if (body.image) {
    const m = /^data:(image\/[a-z+]+);base64,(.*)$/s.exec(body.image);
    mediaType = m?.[1] ?? mediaType;
    base64 = m?.[2] ?? body.image;
    if (base64.length > 7_000_000) return bad('Billedet er for stort');
    photoKey = `labels/${uuid()}.jpg`;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    store = env.PHOTOS.put(photoKey, bytes, { httpMetadata: { contentType: mediaType } });
  } else {
    return bad('Billede mangler');
  }

  // Gem foto i R2 parallelt med genkendelsen. Fejler genkendelsen, er fotoet stadig gemt,
  // så brugeren kan udfylde oplysningerne selv med billedet vedhæftet.
  let fields: ScanResult['fields'];
  let provider: ScanResult['provider'];
  try {
    [{ fields, provider }] = await Promise.all([recognize(env, requested, mediaType, base64), store]);
  } catch (err) {
    await store.catch(() => {});
    const f = toFriendly(err);
    console.error('Scan fejlede', f.code, f.details);
    return json({ error: f.message, hint: f.hint, code: f.code, details: f.details, photo_key: photoKey }, 502);
  }

  // Match mod eget lager (~300 vine – fint at gøre i hukommelsen)
  const { results } = await env.DB.prepare(
    `SELECT w.id, w.producer, w.name, w.vintage,
       COALESCE((SELECT SUM(quantity) FROM stock_entry e WHERE e.wine_id = w.id), 0) AS on_hand
     FROM wine w`,
  ).all<{ id: string; producer: string; name: string; vintage: number | null; on_hand: number }>();

  const target = norm(`${fields.producer} ${fields.name}`);
  const matches = results
    .map((w) => {
      let score = similarity(target, norm(`${w.producer} ${w.name}`));
      if (w.vintage === fields.vintage) score += 0.3;
      else if (w.vintage && fields.vintage) score -= 0.2;
      return { ...w, score: Math.round(score * 100) / 100 };
    })
    .filter((w) => w.score >= 0.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const result: ScanResult = { fields, photo_key: photoKey, matches, provider, available: availableProviders(env) };
  return json(result);
};
