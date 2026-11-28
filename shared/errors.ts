// Fejl med en forståelig dansk besked, et råd om hvad man gør, og tekniske detaljer til fejlsøgning.

export class FriendlyError extends Error {
  constructor(
    message: string,
    public hint: string,
    public code: string,
    public details?: string,
  ) {
    super(message);
  }
}

const msgOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** Oversætter et fejlsvar fra Claude API til en FriendlyError. */
export function claudeError(status: number, bodyText: string): FriendlyError {
  let apiMsg = bodyText;
  try {
    apiMsg = (JSON.parse(bodyText) as { error?: { message?: string } }).error?.message ?? bodyText;
  } catch {
    /* ikke JSON */
  }
  const details = `Claude API ${status}: ${apiMsg}`.slice(0, 500);

  if (/credit balance/i.test(apiMsg))
    return new FriendlyError(
      'Claude-kontoen har ingen API-kredit',
      'API-kredit købes separat fra et Claude Pro/Max-abonnement på claude.ai. Log ind på console.anthropic.com → Plans & Billing og køb kredit på den organisation, som API-nøglen er oprettet under. Nyindkøbt kredit kan tage et par minutter om at virke.',
      'claude_credit',
      details,
    );
  if (status === 401 || /api.key|x-api-key|authentication/i.test(apiMsg))
    return new FriendlyError(
      'Claude-nøglen virker ikke',
      'API-nøglen er forkert, slettet eller udløbet. Opret en ny nøgle på console.anthropic.com → API Keys, og sæt den igen med: npx wrangler pages secret put ANTHROPIC_API_KEY',
      'claude_key',
      details,
    );
  if (status === 404 || /model/i.test(apiMsg))
    return new FriendlyError(
      'Claude-modellen findes ikke',
      'Modellen i CLAUDE_MODEL (wrangler.toml) er forkert eller udfaset. Skift til en aktuel model fra docs.claude.com og deploy igen.',
      'claude_model',
      details,
    );
  if (status === 429 || status === 529 || status >= 500)
    return new FriendlyError(
      'Claude har travlt lige nu',
      'Vent et øjeblik og prøv igen.',
      'claude_busy',
      details,
    );
  return new FriendlyError('Claude kunne ikke genkende vinen', 'Prøv igen, eller udfyld oplysningerne selv.', 'claude_other', details);
}

/** Oversætter en fejl fra Workers AI. */
export function workersAiError(err: unknown): FriendlyError {
  const m = msgOf(err);
  const details = `Workers AI: ${m}`.slice(0, 500);
  if (/neuron|daily free allocation|quota|limit exceeded|4006/i.test(m))
    return new FriendlyError(
      'Dagens gratis scanninger er brugt',
      'Den gratis kvote nulstilles hver nat kl. 01:00 (dansk tid). Prøv igen i morgen, eller udfyld oplysningerne selv.',
      'wai_quota',
      details,
    );
  if (/returnerede ikke JSON|Unexpected token|is not valid JSON|JSON at position/i.test(m))
    return new FriendlyError(
      'Den gratis genkendelse gav et ulæseligt svar',
      'Prøv at tage billedet igen – tæt på, skarpt og uden genskin på etiketten.',
      'wai_parse',
      details,
    );
  return new FriendlyError(
    'Den gratis genkendelse fejlede',
    'Prøv igen om lidt. Sker det hver gang, så send de tekniske detaljer nedenfor til den, der har sat appen op.',
    'wai_other',
    details,
  );
}

/** Kombinerer to fejl, når både gratis genkendelse og Claude-reserven fejler. */
export function bothFailed(wai: FriendlyError, claude: FriendlyError): FriendlyError {
  return new FriendlyError(
    claude.code === 'claude_busy' ? wai.message : claude.message,
    `${wai.code === 'wai_other' ? 'Den gratis genkendelse fejlede' : `Den gratis genkendelse fejlede (${wai.message.toLowerCase()})`}, og reserven Claude kunne heller ikke bruges. ${claude.hint}`,
    `${wai.code}+${claude.code}`,
    `${wai.details}\n${claude.details}`,
  );
}

export const toFriendly = (err: unknown): FriendlyError =>
  err instanceof FriendlyError
    ? err
    : new FriendlyError('Noget gik galt', 'Prøv igen om lidt.', 'unknown', msgOf(err).slice(0, 500));
