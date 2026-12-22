import { useCallback, useEffect, useState } from 'react';

/**
 * Counts down a resend cooldown and exposes a restart action. The timer is
 * cleared on unmount so navigating away cannot update a stale screen.
 */
export function useResendCountdown(initialSeconds = 60) {
  const [seconds, setSeconds] = useState(initialSeconds);

  useEffect(() => {
    if (seconds <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setSeconds(current => Math.max(0, current - 1));
    }, 1000);

    return () => clearTimeout(timer);
  }, [seconds]);

  const restart = useCallback(
    (value = initialSeconds) => setSeconds(value),
    [initialSeconds],
  );

  return {
    seconds,
    canResend: seconds <= 0,
    restart,
  };
}
