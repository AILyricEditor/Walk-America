import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { getWalkingRoute } from './valhalla';

export function useWalkingRoute() {
  const [progress, setProgress] = useState(null);
  const mutation = useMutation({
    mutationFn: (points) =>
      getWalkingRoute(points, { onProgress: setProgress }),
    onSettled: () => setProgress(null),
  });

  return { ...mutation, progress };
}
