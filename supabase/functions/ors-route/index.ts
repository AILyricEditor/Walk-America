import { createClient } from 'npm:@supabase/supabase-js@2';

const ORS_URL =
  'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson';
const MAX_COORDINATES = 25;
const MAX_DIRECT_METERS = 6000000;
const EARTH_RADIUS_METERS = 6371000;

const corsHeaders = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function distanceMeters(a, b) {
  const toRad = (degrees) => (degrees * Math.PI) / 180;
  const dLat = toRad(b[1] - a[1]);
  const dLon = toRad(b[0] - a[0]);
  const lat1 = toRad(a[1]);
  const lat2 = toRad(b[1]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.min(1, Math.sqrt(h)));
}

function validCoordinates(coordinates) {
  if (!Array.isArray(coordinates)) {
    return false;
  }
  if (coordinates.length < 2 || coordinates.length > MAX_COORDINATES) {
    return false;
  }
  return coordinates.every(
    (point) =>
      Array.isArray(point) &&
      point.length === 2 &&
      Number.isFinite(point[0]) &&
      Number.isFinite(point[1]) &&
      Math.abs(point[0]) <= 180 &&
      Math.abs(point[1]) <= 90,
  );
}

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

  if (!supabaseUrl || !supabaseAnonKey) {
    return json({ error: 'Supabase is not configured' }, 500);
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return json({ error: 'Unauthorized' }, 401);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  if (body?.profile && body.profile !== 'foot-walking') {
    return json({ error: 'Only the foot-walking profile is supported' }, 400);
  }

  if (body?.avoid_polygons) {
    return json(
      {
        error:
          'avoid_polygons are not supported by this proxy; ferry avoidance is applied server-side',
      },
      400,
    );
  }

  const coordinates = body?.coordinates;

  if (!validCoordinates(coordinates)) {
    return json(
      { error: 'coordinates must be 2-25 valid [longitude, latitude] points' },
      400,
    );
  }

  const directMeters = coordinates.reduce(
    (total, point, index) =>
      index === 0 ? 0 : total + distanceMeters(coordinates[index - 1], point),
    0,
  );

  if (directMeters > MAX_DIRECT_METERS) {
    return json({ error: 'Route exceeds the 6,000 km routing limit' }, 400);
  }

  const apiKey = Deno.env.get('ORS_API_KEY');
  if (!apiKey) {
    return json({ error: 'Routing service is not configured' }, 503);
  }

  const orsResponse = await fetch(ORS_URL, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/geo+json',
    },
    body: JSON.stringify({
      coordinates,
      instructions: true,
      geometry: true,
      elevation: false,
      options: {
        avoid_features: ['ferries', 'fords'],
      },
    }),
  });

  if (!orsResponse.ok) {
    // Do not forward upstream bodies or headers: they may contain the key.
    console.error('ORS upstream error', orsResponse.status);
    if (orsResponse.status === 429) {
      return json({ error: 'Routing provider rate limit' }, 429);
    }
    if (orsResponse.status === 400) {
      return json({ error: 'Routing provider rejected the request' }, 400);
    }
    return json({ error: 'Routing provider error' }, 502);
  }

  const payload = await orsResponse.text();
  return new Response(payload, {
    status: 200,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
