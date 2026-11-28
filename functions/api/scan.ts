import { bad, json, uuid, int, str, type Fn, type Env } from '../../shared/server';
import type { ScanResult, WineType } from '../../shared/types';

const TYPES: WineType[] = ['red', 'white', 'rose', 'sparkling', 'dessert', 'fortified', 'other'];

const TOOL = {
  name: 'registrer_vin',
  description: 'Registrér de oplysninger der kan læses eller udledes af vinetiketten.',
  input_schema: {
    type: 'object',
    properties: {
      producer: { type: 'string', description: 'Producent / domaine / château / weingut' },
      name: { type: 'string', description: 'Vinens navn eller cuvée. Brug appellationen hvis der ikke er et særskilt navn.' },
      vintage: { type: ['integer', 'null'], description: 'Årgang. null hvis NV eller ulæselig.' },
      type: { type: 'string', enum: TYPES },
      country: { type: ['string', 'null'], description: 'Land på dansk, fx Frankrig, Italien' },
      region: { type: ['string', 'null'], description: 'Region, fx Bourgogne, Piemonte' },
      appellation: { type: ['string', 'null'], description: 'Appellation/DOC/AVA, fx Barolo DOCG' },
      grapes: { type: 'array', items: { type: 'string' }, description: 'Druesorter (læst eller typisk for appellationen)' },
      drink_from: { type: ['integer', 'null'], description: 'Skønnet første år vinen er klar' },
      drink_to: { type: ['integer', 'null'], description: 'Skønnet sidste år vinen bør drikkes' },
      confidence: { type: 'string', enum: ['low', 'medium', 'high'], description: 'Hvor sikker genkendelsen er samlet set' },
      notes: { type: ['string', 'null'], description: 'Kort dansk bemærkning, fx hvad der var ulæseligt eller usikkert' },
    },
    required: ['producer', 'name', 'type', 'confidence'],
  },
};

const PROMPT = `Du ser et foto af en vinflaske eller vinetiket.
Aflæs producent, navn, årgang, land, region, appellation, druer og vintype.
Skel mellem hvad der står på etiketten og hvad du udleder – gæt ikke en årgang, der ikke kan læses (brug null).
Druer må gerne udledes af appellationen, hvis de ikke står der.
Giv et realistisk skøn over drikkevindue (drink_from/drink_to) ud fra type, appellation og årgang.
Hvis billedet ikke viser en vin, sæt confidence = "low" og forklar i notes.
Kald værktøjet registrer_vin med resultatet.`;

interface ScanBody {
  image: string; // data-URL eller ren base64 (JPEG)
}

async function callClaude(env: Env, base64: string, mediaType: string) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 1024,
      tools: [TOOL],
      tool_choice: { type: 'tool', name: TOOL.name },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: PROMPT },
          ],
        },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Claude API ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const body = (await res.json()) as { content: { type: string; input?: Record<string, unknown> }[] };
  const tool = body.content.find((c) => c.type === 'tool_use');
  if (!tool?.input) throw new Error('Claude returnerede ikke et resultat');
  return tool.input;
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

export const onRequestPost: Fn = async ({ request, env }) => {
  if (!env.ANTHROPIC_API_KEY) return bad('ANTHROPIC_API_KEY mangler', 500);
  const { image } = (await request.json()) as ScanBody;
  if (!image) return bad('Billede mangler');

  const m = /^data:(image\/[a-z+]+);base64,(.*)$/s.exec(image);
  const mediaType = m?.[1] ?? 'image/jpeg';
  const base64 = m?.[2] ?? image;
  if (base64.length > 7_000_000) return bad('Billedet er for stort');

  // Gem foto i R2 parallelt med genkendelsen
  const photoKey = `labels/${uuid()}.jpg`;
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const [raw] = await Promise.all([
    callClaude(env, base64, mediaType),
    env.PHOTOS.put(photoKey, bytes, { httpMetadata: { contentType: mediaType } }),
  ]);

  const grapes = Array.isArray(raw.grapes) ? (raw.grapes as unknown[]).map(String).join(', ') : str(raw.grapes);
  const type = TYPES.includes(raw.type as WineType) ? (raw.type as WineType) : 'other';
  const fields: ScanResult['fields'] = {
    producer: str(raw.producer) ?? '',
    name: str(raw.name) ?? '',
    vintage: int(raw.vintage),
    type,
    country: str(raw.country),
    region: str(raw.region),
    appellation: str(raw.appellation),
    grapes: grapes || null,
    drink_from: int(raw.drink_from),
    drink_to: int(raw.drink_to),
    notes: str(raw.notes),
    confidence: (['low', 'medium', 'high'].includes(String(raw.confidence)) ? raw.confidence : 'low') as
      | 'low'
      | 'medium'
      | 'high',
  };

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

  const result: ScanResult = { fields, photo_key: photoKey, matches };
  return json(result);
};
