import { isSupabaseConfigured, supabase } from '../../lib/supabase';

const DELETE_ACCOUNT_FUNCTION = 'delete-account';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Account settings are unavailable until Supabase is configured.',
    );
  }

  return supabase;
}

/**
 * Reads the server's JSON error body without letting a malformed response
 * hide the real failure.
 */
async function serverErrorMessage(error) {
  try {
    const body = await error.context?.json?.();
    return typeof body?.error === 'string' ? body.error : null;
  } catch {
    return null;
  }
}

async function describeDeleteError(error) {
  if (error?.name === 'FunctionsFetchError') {
    return 'Could not reach the account service. Check your connection and try again.';
  }

  if (error?.name === 'FunctionsRelayError') {
    return 'The account service is temporarily unavailable. Try again shortly.';
  }

  if (error?.name === 'FunctionsHttpError') {
    const serverMessage = await serverErrorMessage(error);

    if (serverMessage) {
      return serverMessage;
    }

    if (error.context?.status === 404) {
      return 'Account deletion is not set up on this server yet.';
    }

    return 'The account service could not complete the request. Try again or contact support.';
  }

  return error?.message ?? 'Could not delete your account.';
}

/**
 * Permanently deletes the signed-in account through the `delete-account`
 * Edge Function, which verifies the caller and removes the auth user (and,
 * through database cascades, the profile, saved routes and journeys).
 */
export async function deleteAccount() {
  const client = requireClient();
  const { data, error } = await client.functions.invoke(
    DELETE_ACCOUNT_FUNCTION,
    { body: { confirm: 'DELETE' } },
  );

  if (error) {
    throw new Error(await describeDeleteError(error));
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  // The auth user no longer exists, so clear the local session without a
  // server round-trip. The root navigator then returns to sign-in.
  await client.auth.signOut({ scope: 'local' }).catch(() => {});

  return data;
}
