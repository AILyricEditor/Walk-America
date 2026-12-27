import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  completeActiveRoute,
  fetchActiveRoute,
  fetchCurrentRoutes,
  fetchFinishedRoutes,
  finishActiveRoute,
  renameActiveRoute,
  startActiveRoute,
} from './activeRoutesApi';
import { ACTIVE_ROUTE_STATUS } from './activeRouteMapping';

export const activeRoutesKeys = {
  all: ['active-routes'],
  current: (userId) => [...activeRoutesKeys.all, userId, 'current'],
  finished: (userId) => [...activeRoutesKeys.all, userId, 'finished'],
  detail: (userId, id) => [...activeRoutesKeys.all, userId, 'detail', id],
};

export function useCurrentRoutes(userId) {
  return useQuery({
    queryKey: activeRoutesKeys.current(userId),
    queryFn: fetchCurrentRoutes,
    enabled: Boolean(userId),
  });
}

export function useFinishedRoutes(userId) {
  return useQuery({
    queryKey: activeRoutesKeys.finished(userId),
    queryFn: fetchFinishedRoutes,
    enabled: Boolean(userId),
  });
}

export function useActiveRoute(userId, id) {
  return useQuery({
    queryKey: activeRoutesKeys.detail(userId, id),
    queryFn: () => fetchActiveRoute(id),
    enabled: Boolean(userId && id),
    retry: false,
  });
}

export function useStartActiveRoute(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: startActiveRoute,
    onSuccess: (journey) => {
      queryClient.setQueryData(
        activeRoutesKeys.detail(userId, journey.id),
        journey,
      );
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.current(userId),
      });
    },
  });
}

export function useRenameActiveRoute(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }) => renameActiveRoute(id, name),
    onSuccess: (journey) => {
      queryClient.setQueryData(
        activeRoutesKeys.detail(userId, journey.id),
        journey,
      );
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.current(userId),
      });
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.finished(userId),
      });
      // Migration 0008 syncs the journey name into its saved route.
      queryClient.invalidateQueries({ queryKey: ['saved-routes'] });
    },
  });
}

function useFinishActiveRoute(userId, status) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, finalDistanceMeters = null }) =>
      finishActiveRoute(id, { status, finalDistanceMeters }),
    onSuccess: (journey) => {
      queryClient.setQueryData(
        activeRoutesKeys.detail(userId, journey.id),
        journey,
      );
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.current(userId),
      });
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.finished(userId),
      });
    },
  });
}

/**
 * Atomically marks a journey as completed once its Health Connect progress
 * reaches 100%. Safe to call from multiple devices: the database updates at
 * most one active row.
 */
export function useCompleteActiveRoute(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, finalDistanceMeters = null }) =>
      completeActiveRoute(id, finalDistanceMeters),
    onSuccess: (journey, variables) => {
      if (journey) {
        queryClient.setQueryData(
          activeRoutesKeys.detail(userId, journey.id),
          journey,
        );
      } else {
        // Another device (or a previous request) already finished it.
        queryClient.invalidateQueries({
          queryKey: activeRoutesKeys.detail(userId, variables.id),
        });
      }
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.current(userId),
      });
      queryClient.invalidateQueries({
        queryKey: activeRoutesKeys.finished(userId),
      });
    },
  });
}

/** Marks a journey as given up. */
export function useAbandonActiveRoute(userId) {
  return useFinishActiveRoute(userId, ACTIVE_ROUTE_STATUS.ABANDONED);
}
