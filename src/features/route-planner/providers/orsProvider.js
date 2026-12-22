import { supabase } from '../../../lib/supabase';
import { normalizeOrsRoute } from './orsNormalize';

const ORS_FUNCTION_NAME = 'ors-route';
const ORS_CACHE_LIMIT = 300;
const ORS_TIMEOUT_MS = 20000;

const orsCache = new Map();

function providerError(message, code, cause) {
  const error = new Error(message);
  error.code = code;
  if (cause) {
    error.cause = cause;
  }
  return error;
}

function mapInvokeError(error) {
  const status =
    error?.context?.status ?? error?.context?.response?.status ?? null;

  if (status === 401 || status === 403) {
    return providerError(
      'Sign in to use the ORS routing service.',
      'ERR_ORS_UNAUTHORIZED',
      error,
    );
  }
  if (status === 429) {
    return providerError(
      'The ORS routing service is rate limited. Try again shortly.',
      'ERR_ORS_RATE_LIMIT',
      error,
    );
  }
  if (status === 400) {
    return providerError(
      'The ORS routing service rejected the request.',
      'ERR_ORS_BAD_REQUEST',
      error,
    );
  }
  return providerError(
    'The ORS routing service is unavailable.',
    'ERR_ORS_UNAVAILABLE',
    error,
  );
}

export async function requestOrsSection(from, to, { signal } = {}) {
  const cacheKey = [
    'ors-foot-walking',
    `${from.latitude.toFixed(6)},${from.longitude.toFixed(6)}`,
    `${to.latitude.toFixed(6)},${to.longitude.toFixed(6)}`,
  ].join('|');
  const cached = orsCache.get(cacheKey);

  if (cached) {
    return cached;
  }

  if (!supabase) {
    throw providerError(
      'Supabase is not configured, so ORS routing is unavailable.',
      'ERR_ORS_UNAVAILABLE',
    );
  }

  const controller = new AbortController();
  let timedOut = false;
  const abortFromCaller = () => controller.abort();

  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', abortFromCaller, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, ORS_TIMEOUT_MS);

  let response;

  try {
    response = await supabase.functions.invoke(ORS_FUNCTION_NAME, {
      body: {
        coordinates: [
          [from.longitude, from.latitude],
          [to.longitude, to.latitude],
        ],
      },
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') {
      if (timedOut) {
        throw providerError(
          'The ORS routing service timed out.',
          'ERR_ORS_TIMEOUT',
        );
      }
      throw error;
    }
    throw providerError(
      'Could not reach the ORS routing service.',
      'ERR_ORS_NETWORK',
      error,
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abortFromCaller);
  }

  if (response.error) {
    throw mapInvokeError(response.error);
  }

  const normalized = normalizeOrsRoute(response.data);

  if (normalized.hasFerry) {
    const error = providerError(
      'ORS returned a route that requires a ferry.',
      'ERR_ORS_FERRY_REQUIRED',
    );
    error.ferryDirections = normalized.ferryDirections;
    throw error;
  }

  if (orsCache.size >= ORS_CACHE_LIMIT) {
    orsCache.delete(orsCache.keys().next().value);
  }
  orsCache.set(cacheKey, normalized);

  return normalized;
}
