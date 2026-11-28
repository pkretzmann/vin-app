import { bad, type Fn } from '../../../shared/server';

// GET /api/photo/labels/<uuid>.jpg
export const onRequestGet: Fn = async ({ params, env }) => {
  const key = Array.isArray(params.key) ? params.key.join('/') : String(params.key ?? '');
  if (!/^labels\/[0-9a-f-]+\.jpg$/.test(key)) return bad('Ugyldig nøgle', 404);
  const obj = await env.PHOTOS.get(key);
  if (!obj) return bad('Ikke fundet', 404);
  return new Response(obj.body, {
    headers: {
      'content-type': obj.httpMetadata?.contentType ?? 'image/jpeg',
      'cache-control': 'private, max-age=31536000, immutable',
    },
  });
};
