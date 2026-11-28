// Genkendelse af vinetiketter: Cloudflare Workers AI (gratis kvote) eller Claude.
import { int, str, type Env } from './server';
import { FriendlyError, bothFailed, claudeError, workersAiError } from './errors';
import type { ScanProvider, WineFields, WineType } from './types';

const TYPES: WineType[] = ['red', 'white', 'rose', 'sparkling', 'dessert', 'fortified', 'other'];

export const DEFAULT_WORKERS_AI_MODEL = '@cf/google/gemma-4-26b-a4b-it';

const SCHEMA = {
  type: 'object',
  properties: {
    producer: { type: 'string', description: 'Producent / domaine / château / weingut' },
    name: { type: 'string', description: 'Vinens navn eller cuvée. Brug appellationen hvis der ikke er et særskilt navn.' },
    vintage: { type: ['integer', 'null'], description: 'Årgang. null hvis NV eller ulæselig.' },
    type: { type: 'string', enum: TYPES },
    style: {
      type: ['string', 'null'],
      description: 'Stil, fx Vintage Port, LBV, Tawny, Colheita, Ruby, White Port, Sherry, Madeira; for mousserende fx Brut, Extra Brut, Blanc de Blancs. null hvis ikke relevant.',
    },
    age_years: { type: ['integer', 'null'], description: 'Aldersangivelse i år, fx 20 for "20 Years Old Tawny". null hvis ingen.' },
    bottled_year: { type: ['integer', 'null'], description: 'Aftapningsår ("Bottled in"), typisk på LBV og Colheita. null hvis ikke angivet.' },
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
} as const;

const INSTRUCTIONS = `Du ser et foto af en vinflaske eller vinetiket.
Aflæs producent, navn, årgang, land, region, appellation, druer og vintype.
Skel mellem hvad der står på etiketten og hvad du udleder – gæt ikke en årgang, der ikke kan læses (brug null).
Druer må gerne udledes af appellationen, hvis de ikke står der.
Giv et realistisk skøn over drikkevindue (drink_from/drink_to) ud fra type, appellation og årgang.
Portvin, sherry, madeira o.l. er type "fortified". Angiv stil (fx Tawny, LBV, Vintage Port, Colheita).
En Tawny med aldersangivelse (10/20/30/40 år) har normalt ingen årgang – sæt vintage = null og age_years.
For Colheita er vintage høståret; aftapningsår sættes i bottled_year, hvis det står på etiketten.
Vintage Port har lange drikkevinduer (ofte 20–50 år efter høst); tawny med alder er klar til at drikke ved køb.
Landenavne skrives på dansk. Hvis billedet ikke viser en vin, sæt confidence = "low" og forklar i notes.`;

export type Recognized = WineFields & { confidence: 'low' | 'medium' | 'high' };

/** Normaliserer modelsvar (fra hvilken som helst udbyder) til WineFields. */
export function normalize(raw: Record<string, unknown>): Recognized {
  const grapes = Array.isArray(raw.grapes) ? (raw.grapes as unknown[]).map(String).join(', ') : str(raw.grapes);
  const conf = String(raw.confidence);
  return {
    producer: str(raw.producer) ?? '',
    name: str(raw.name) ?? '',
    vintage: int(raw.vintage),
    type: TYPES.includes(raw.type as WineType) ? (raw.type as WineType) : 'other',
    style: str(raw.style),
    age_years: int(raw.age_years),
    bottled_year: int(raw.bottled_year),
    country: str(raw.country),
    region: str(raw.region),
    appellation: str(raw.appellation),
    grapes: grapes || null,
    drink_from: int(raw.drink_from),
    drink_to: int(raw.drink_to),
    notes: str(raw.notes),
    confidence: conf === 'high' || conf === 'medium' ? conf : 'low',
  };
}

/** Finder JSON-objektet i et tekstsvar (tåler ```json-blokke og evt. tænke-tekst før svaret). */
export function extractJson(text: string): Record<string, unknown> {
  const cleaned = text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/```(?:json)?/g, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Modellen returnerede ikke JSON');
  return JSON.parse(cleaned.slice(start, end + 1));
}

// ---------- Claude ----------

async function viaClaude(env: Env, mediaType: string, base64: string) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: env.CLAUDE_MODEL || 'claude-sonnet-5-5',
      max_tokens: 1024,
      tools: [{ name: 'registrer_vin', description: 'Registrér vinens oplysninger.', input_schema: SCHEMA }],
      tool_choice: { type: 'tool', name: 'registrer_vin' },
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: base64 } },
            { type: 'text', text: INSTRUCTIONS + '\nKald værktøjet registrer_vin med resultatet.' },
          ],
        },
      ],
    }),
  });
  if (!res.ok) throw claudeError(res.status, await res.text());
  const body = (await res.json()) as { content: { type: string; input?: Record<string, unknown> }[] };
  const tool = body.content.find((c) => c.type === 'tool_use');
  if (!tool?.input) throw new Error('Claude returnerede ikke et resultat');
  return tool.input;
}

// ---------- Workers AI ----------

type AiOutput = { response?: unknown; choices?: { message?: { content?: unknown } }[] };

function outputText(out: AiOutput): string | Record<string, unknown> {
  // Nogle modeller giver { response }, Chat Completions-kompatible giver { choices }
  const r = out.response ?? out.choices?.[0]?.message?.content;
  if (r && typeof r === 'object') return r as Record<string, unknown>;
  if (typeof r === 'string') return r;
  throw new Error('Tomt svar fra Workers AI');
}

async function viaWorkersAi(env: Env, dataUrl: string) {
  const model = env.WORKERS_AI_MODEL || DEFAULT_WORKERS_AI_MODEL;
  const base = {
    messages: [
      { role: 'system', content: 'Du er sommelier og aflæser vinetiketter præcist. Svar kun med JSON.' },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `${INSTRUCTIONS}\n\nSvar KUN med ét JSON-objekt med felterne: ${Object.keys(SCHEMA.properties).join(', ')}.\n` +
              `type er en af: ${TYPES.join(', ')}. confidence er low, medium eller high.`,
          },
          { type: 'image_url', image_url: { url: dataUrl } },
        ],
      },
    ],
    max_tokens: 2048,
    temperature: 0.1,
  };

  const run = (input: object) =>
    (env.AI as unknown as { run: (m: string, i: object) => Promise<AiOutput> }).run(model, input);

  // Forsøg i rækkefølge: struktureret output → almindelig prompt → ældre format med separat image-felt.
  // Brugt kvote afbryder med det samme. Alle fejl samles i detaljerne, så de kan ses i appen.
  const textPart = base.messages[1].content[0] as { text: string };
  const attempts: [string, object][] = [
    ['struktureret', { ...base, response_format: { type: 'json_schema', json_schema: { name: 'vin', schema: SCHEMA } } }],
    ['plain', base],
    ['image-field', {
      messages: [base.messages[0], { role: 'user', content: textPart.text }],
      image: dataUrl,
      max_tokens: base.max_tokens,
      temperature: base.temperature,
    }],
  ];
  const errors: string[] = [];
  for (const [label, input] of attempts) {
    try {
      const r = outputText(await run(input));
      return typeof r === 'string' ? extractJson(r) : r;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/neuron|daily free allocation|quota|4006/i.test(msg)) throw workersAiError(err);
      errors.push(`[${label}] ${msg}`);
    }
  }
  throw workersAiError(new Error(`${model}: ${errors.join(' | ')}`));
}

// ---------- Fælles indgang ----------

export function availableProviders(env: Env) {
  return { 'workers-ai': !!env.AI, claude: !!env.ANTHROPIC_API_KEY };
}

/**
 * Genkender en etiket. provider 'auto' = Workers AI (gratis), med Claude som reserve
 * hvis Workers AI fejler (fx brugt dagskvote) og der er en Anthropic-nøgle.
 */
export async function recognize(
  env: Env,
  requested: ScanProvider,
  mediaType: string,
  base64: string,
): Promise<{ fields: Recognized; provider: Exclude<ScanProvider, 'auto'> }> {
  const avail = availableProviders(env);
  const dataUrl = `data:${mediaType};base64,${base64}`;

  if (requested === 'claude') {
    if (!avail.claude)
      throw new FriendlyError('Claude er ikke sat op', 'Der er ingen ANTHROPIC_API_KEY. Brug den gratis genkendelse i stedet.', 'claude_missing');
    return { fields: normalize(await viaClaude(env, mediaType, base64)), provider: 'claude' };
  }
  if (requested === 'workers-ai') {
    if (!avail['workers-ai'])
      throw new FriendlyError('Gratis genkendelse er ikke sat op', 'AI-bindingen mangler i wrangler.toml. Hent seneste version og deploy igen.', 'wai_missing');
    return { fields: normalize(await viaWorkersAi(env, dataUrl)), provider: 'workers-ai' };
  }

  // auto
  let waiError: FriendlyError | null = null;
  if (avail['workers-ai']) {
    try {
      return { fields: normalize(await viaWorkersAi(env, dataUrl)), provider: 'workers-ai' };
    } catch (err) {
      waiError = err instanceof FriendlyError ? err : workersAiError(err);
      console.warn('Workers AI fejlede', waiError.details);
      if (!avail.claude) throw waiError;
    }
  }
  if (avail.claude) {
    try {
      return { fields: normalize(await viaClaude(env, mediaType, base64)), provider: 'claude' };
    } catch (err) {
      const ce = err instanceof FriendlyError ? err : claudeError(0, String(err));
      throw waiError ? bothFailed(waiError, ce) : ce;
    }
  }
  throw new FriendlyError(
    'Genkendelse er ikke sat op',
    'Hverken den gratis genkendelse (AI-binding) eller Claude (ANTHROPIC_API_KEY) er sat op. Hent seneste version og deploy igen.',
    'none',
  );
}
