import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/**
 * Deletes the calling user's account.
 *
 * The caller is identified only by their JWT - never by an id in the request
 * body - and the service-role client stays on the server. Database rows
 * (profile, saved routes, journeys) are removed by the existing
 * `on delete cascade` foreign keys; avatar files are cleaned up here because
 * storage objects are not part of that cascade.
 */
Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const authorization = request.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) {
    return json({ error: 'Unauthorized' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return json({ error: 'Account service is not configured' }, 500);
  }

  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await userClient.auth.getUser();

  if (authError || !user) {
    return json({ error: 'Unauthorized' }, 401);
  }

  let body: { confirm?: string } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  if (body?.confirm !== 'DELETE') {
    return json({ error: 'Confirmation required' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Best effort: storage objects are not covered by the database cascade.
  try {
    const { data: files } = await admin.storage.from('avatars').list(user.id);
    const paths = (files ?? [])
      .filter((file) => file.id && file.name)
      .map((file) => `${user.id}/${file.name}`);

    if (paths.length > 0) {
      await admin.storage.from('avatars').remove(paths);
    }
  } catch (error) {
    console.error('Avatar cleanup failed', error);
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);

  if (deleteError) {
    console.error('Account deletion failed', deleteError.message);
    return json({ error: 'Could not delete the account. Try again.' }, 500);
  }

  return json({ deleted: true });
});
