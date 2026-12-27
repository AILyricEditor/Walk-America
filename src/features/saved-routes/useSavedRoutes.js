import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteSavedRoute,
  fetchSavedRoute,
  fetchSavedRoutes,
  renameSavedRoute,
  saveRoute,
} from './savedRoutesApi';

export const savedRoutesKeys = {
  all: ['saved-routes'],
  list: (userId) => [...savedRoutesKeys.all, userId, 'list'],
  detail: (userId, id) => [...savedRoutesKeys.all, userId, 'detail', id],
};

export function useSavedRoutes(userId) {
  return useQuery({
    queryKey: savedRoutesKeys.list(userId),
    queryFn: fetchSavedRoutes,
    enabled: Boolean(userId),
  });
}

export function useSavedRoute(userId, id) {
  return useQuery({
    queryKey: savedRoutesKeys.detail(userId, id),
    queryFn: () => fetchSavedRoute(id),
    enabled: Boolean(userId && id),
    retry: false,
  });
}

export function useSaveRoute(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: saveRoute,
    onSuccess: (saved) => {
      queryClient.setQueryData(savedRoutesKeys.detail(userId, saved.id), saved);
      queryClient.invalidateQueries({ queryKey: savedRoutesKeys.list(userId) });
    },
  });
}

export function useRenameRoute(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }) => renameSavedRoute(id, name),
    onSuccess: (updated) => {
      queryClient.setQueryData(savedRoutesKeys.detail(userId, updated.id), updated);
      queryClient.invalidateQueries({ queryKey: savedRoutesKeys.list(userId) });
      // Migration 0008 syncs the saved route name into its active journey.
      queryClient.invalidateQueries({ queryKey: ['active-routes'] });
    },
  });
}

export function useDeleteRoute(userId) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteSavedRoute,
    onSuccess: (id) => {
      queryClient.removeQueries({ queryKey: savedRoutesKeys.detail(userId, id) });
      queryClient.invalidateQueries({ queryKey: savedRoutesKeys.list(userId) });
    },
  });
}
