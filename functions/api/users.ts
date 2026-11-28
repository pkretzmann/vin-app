import { bad, json, str, type Fn } from '../../shared/server';

// GET /api/users – alle kendte brugere (fra lagerposter, smagsnoter og app_user) med visningsnavn
export const onRequestGet: Fn = async ({ env, data }) => {
  const { results } = await env.DB.prepare(
    `SELECT u.email, a.display_name AS name FROM (
       SELECT user AS email FROM stock_entry
       UNION SELECT user FROM tasting
       UNION SELECT created_by FROM wine
       UNION SELECT email FROM app_user
       UNION SELECT ?1
     ) u LEFT JOIN app_user a ON a.email = u.email
     ORDER BY u.email`,
  )
    .bind(data.user)
    .all<{ email: string; name: string | null }>();
  return json({ me: data.user, users: results });
};

// PUT /api/users  { email, name } – sæt eller fjern (tomt navn) et visningsnavn
export const onRequestPut: Fn = async ({ env, request }) => {
  const b = (await request.json()) as { email?: string; name?: string };
  const email = str(b.email)?.toLowerCase();
  if (!email) return bad('E-mail mangler');
  const name = str(b.name);
  if (name && name.length > 40) return bad('Navnet må højst være 40 tegn');
  if (name) {
    await env.DB.prepare(
      `INSERT INTO app_user (email, display_name) VALUES (?, ?)
       ON CONFLICT(email) DO UPDATE SET display_name = excluded.display_name, updated_at = datetime('now')`,
    )
      .bind(email, name)
      .run();
  } else {
    await env.DB.prepare(`DELETE FROM app_user WHERE email = ?`).bind(email).run();
  }
  return json({ ok: true });
};
