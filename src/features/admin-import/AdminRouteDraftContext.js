import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '../../providers/AuthProvider';
import {
  joinRouteLines,
  metricsForCoordinates,
  routeBounds,
  routeFeatureCollection,
  snapToRoute,
} from './routeDraftGeometry';
import { parseKml } from './kml';

/**
 * Shared temporary draft for /import-map and /import-map/map.
 *
 * Mounted once in AppProviders (inside AuthProvider) so navigating between
 * the preview and the full-screen editor never resets the draft, and so the
 * draft is cleared when the signed-in administrator changes. Drafts are
 * never written to any user route table — only a successful submit calls
 * the official-routes RPC.
 */

const DraftContext = createContext(null);

let idCounter = 0;
function temporaryId(prefix) {
  idCounter += 1;
  return `${prefix}-${Date.now()}-${idCounter}`;
}

const EMPTY_DRAFT = {
  fileName: null,
  importError: null,
  importWarnings: [],
  coordinates: [],
  geometry: null,
  bounds: null,
  lengthMeters: 0,
  title: '',
  description: '',
  landmarks: [],
  suggestions: [],
  // Achievement associations for this draft. Each entry:
  // { id (stable draft id), achievementId (catalog id or null when this
  //   draft creates the definition), name, description, expReward,
  //   triggerType, triggerAmount, landmarkId (draft landmark id while
  //   unsaved; resolved to the persisted id by the save RPC), image }
  achievements: [],
  savedRouteId: null,
};

function snappedLandmark(metrics, { name, description, longitude, latitude }) {
  const snapped = snapToRoute(metrics, longitude, latitude);
  if (!snapped) {
    return null;
  }
  return {
    id: temporaryId('landmark'),
    name: name ?? '',
    description: description ?? '',
    longitude: snapped.longitude,
    latitude: snapped.latitude,
    distanceMeters: Math.round(snapped.distanceMeters),
    percent: snapped.percent,
  };
}

export function AdminRouteDraftProvider({ children }) {
  const { user } = useAuth();
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const userIdRef = useRef(user?.id ?? null);

  // A different administrator must never inherit the previous draft.
  useEffect(() => {
    const nextUserId = user?.id ?? null;
    if (userIdRef.current && userIdRef.current !== nextUserId) {
      setDraft(EMPTY_DRAFT);
    }
    userIdRef.current = nextUserId;
  }, [user?.id]);

  const metrics = useMemo(
    () =>
      draft.coordinates.length
        ? metricsForCoordinates(draft.coordinates)
        : null,
    [draft.coordinates],
  );

  /** Parses KML text and replaces the route/suggestions in the draft. */
  const importKmlText = useCallback((text, fileName) => {
    let parsed;
    try {
      parsed = parseKml(text);
    } catch (error) {
      setDraft((prev) => ({ ...prev, importError: error.message }));
      return false;
    }

    const { coordinates, error } = joinRouteLines(parsed.lines);
    if (error) {
      setDraft((prev) => ({ ...prev, importError: error }));
      return false;
    }

    const routeMetrics = metricsForCoordinates(coordinates);
    const warnings = [];
    if (parsed.unsupported.length) {
      warnings.push(
        `${parsed.unsupported.length} placemark${parsed.unsupported.length === 1 ? '' : 's'} could not be used (${parsed.unsupported
          .map((item) => item.geometryType)
          .join(', ')}).`,
      );
    }

    const suggestions = parsed.points
      .map((point) => {
        const snapped = snapToRoute(
          routeMetrics,
          point.longitude,
          point.latitude,
        );
        return {
          id: temporaryId('suggestion'),
          name: point.name,
          description: point.description,
          longitude: snapped?.longitude ?? point.longitude,
          latitude: snapped?.latitude ?? point.latitude,
          distanceMeters: snapped ? Math.round(snapped.distanceMeters) : 0,
          percent: snapped?.percent ?? 0,
        };
      })
      .filter((suggestion) => {
        // Drop point placemarks that sit on top of the route start/end.
        // These are common in Google My Maps exports and show up as a
        // non-editable marker at the start.
        const total = routeMetrics.totalMeters || 0;
        if (total <= 0) return true;
        const d = Number(suggestion.distanceMeters) || 0;
        const EDGE_METERS = 75;
        if (d <= EDGE_METERS || d >= total - EDGE_METERS) return false;
        const first = coordinates[0];
        const last = coordinates[coordinates.length - 1];
        const near = (a, b) => {
          const dx = (a[0] - b[0]) * 111320 * Math.cos((a[1] * Math.PI) / 180);
          const dy = (a[1] - b[1]) * 110540;
          return Math.sqrt(dx * dx + dy * dy) <= 100;
        };
        const p = [suggestion.longitude, suggestion.latitude];
        if (first && near(p, first)) return false;
        if (last && near(p, last)) return false;
        return true;
      });

    setDraft((prev) => ({
      ...prev,
      fileName: fileName ?? prev.fileName,
      importError: null,
      importWarnings: warnings,
      coordinates,
      geometry: routeFeatureCollection(coordinates),
      bounds: routeBounds(coordinates),
      lengthMeters: routeMetrics.lengthMeters,
      // A new route invalidates previously placed landmarks/suggestions.
      landmarks: [],
      suggestions,
      achievements: [],
      savedRouteId: null,
    }));
    return true;
  }, []);

  const setTitle = useCallback((title) => {
    setDraft((prev) => ({ ...prev, title }));
  }, []);

  const setDescription = useCallback((description) => {
    setDraft((prev) => ({ ...prev, description }));
  }, []);

  const setImportError = useCallback((importError) => {
    setDraft((prev) => ({ ...prev, importError }));
  }, []);

  const addLandmarkAt = useCallback(
    (longitude, latitude, name = '') => {
      if (!metrics) {
        return null;
      }
      const landmark = snappedLandmark(metrics, {
        name,
        description: '',
        longitude,
        latitude,
      });
      if (!landmark) {
        return null;
      }
      setDraft((prev) => {
        if (prev.savedRouteId) {
          return prev;
        }
        return { ...prev, landmarks: [...prev.landmarks, landmark] };
      });
      return landmark;
    },
    [metrics],
  );

  const updateLandmark = useCallback(
    (id, patch) => {
      setDraft((prev) => {
        if (prev.savedRouteId) {
          return prev;
        }
        return {
          ...prev,
          landmarks: prev.landmarks.map((landmark) => {
            if (landmark.id !== id) {
              return landmark;
            }
            const next = { ...landmark, ...patch, id: landmark.id };
            if (patch.longitude != null || patch.latitude != null) {
              const snapped = metrics
                ? snapToRoute(
                    metrics,
                    next.longitude,
                    next.latitude,
                  )
                : null;
              if (snapped) {
                next.longitude = snapped.longitude;
                next.latitude = snapped.latitude;
                next.distanceMeters = Math.round(snapped.distanceMeters);
                next.percent = snapped.percent;
              }
            }
            return next;
          }),
        };
      });
    },
    [metrics],
  );

  const deleteLandmark = useCallback((id) => {
    setDraft((prev) => {
      if (prev.savedRouteId) {
        return prev;
      }
      return {
        ...prev,
        landmarks: prev.landmarks.filter((landmark) => landmark.id !== id),
        // A reach achievement cannot outlive the landmark it points at.
        achievements: prev.achievements.filter(
          (achievement) =>
            !(achievement.triggerType === 'reach_landmark' &&
              achievement.landmarkId === id),
        ),
      };
    });
  }, []);

  /** Adds a newly created achievement definition to the draft. Returns it. */
  const addDraftAchievement = useCallback((achievement) => {
    const entry = {
      id: temporaryId('achievement'),
      achievementId: null,
      name: achievement.name ?? '',
      description: achievement.description ?? '',
      expReward: achievement.expReward ?? 0,
      triggerType: achievement.triggerType,
      triggerAmount: achievement.triggerAmount ?? null,
      landmarkId: achievement.landmarkId ?? null,
      image: achievement.image ?? null,
    };
    setDraft((prev) => {
      if (prev.savedRouteId) {
        return prev;
      }
      return { ...prev, achievements: [...prev.achievements, entry] };
    });
    return entry;
  }, []);

  /** Updates a draft achievement (local draft only). */
  const updateDraftAchievement = useCallback((id, patch) => {
    if (!id || !patch || typeof patch !== 'object') return;
    setDraft((prev) => {
      if (prev.savedRouteId) return prev;
      return {
        ...prev,
        achievements: prev.achievements.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      };
    });
  }, []);

  /** Adds an existing catalog achievement as a route association. */
  const addExistingDraftAchievement = useCallback((catalog, landmarkId) => {
    const entry = {
      id: temporaryId('achievement'),
      achievementId: catalog.id,
      name: catalog.name ?? '',
      description: catalog.description ?? '',
      expReward: catalog.expReward ?? 0,
      triggerType: catalog.triggerType,
      triggerAmount: catalog.triggerAmount ?? null,
      landmarkId: landmarkId ?? null,
      image: catalog.imagePath
        ? { kind: 'remote', path: catalog.imagePath, url: catalog.imageUrl ?? null }
        : null,
    };
    setDraft((prev) => {
      if (prev.savedRouteId) {
        return prev;
      }
      // Same catalog achievement + landmark twice is a duplicate.
      const duplicate = prev.achievements.some(
        (item) =>
          item.achievementId === entry.achievementId &&
          item.landmarkId === entry.landmarkId,
      );
      if (duplicate) {
        return prev;
      }
      return { ...prev, achievements: [...prev.achievements, entry] };
    });
    return entry;
  }, []);

  /** Removes a draft association. Never deletes a catalog definition. */
  const removeDraftAchievement = useCallback((id) => {
    setDraft((prev) => {
      if (prev.savedRouteId) {
        return prev;
      }
      return {
        ...prev,
        achievements: prev.achievements.filter((item) => item.id !== id),
      };
    });
  }, []);

  const updateSuggestion = useCallback((id, patch) => {
    setDraft((prev) => ({
      ...prev,
      suggestions: prev.suggestions.map((suggestion) =>
        suggestion.id === id
          ? { ...suggestion, ...patch, id: suggestion.id }
          : suggestion,
      ),
    }));
  }, []);

  const acceptSuggestion = useCallback(
    (id) => {
      setDraft((prev) => {
        if (prev.savedRouteId || !metrics) {
          return prev;
        }
        const suggestion = prev.suggestions.find((item) => item.id === id);
        if (!suggestion) {
          return prev;
        }
        const landmark = snappedLandmark(metrics, suggestion);
        if (!landmark) {
          return prev;
        }
        return {
          ...prev,
          suggestions: prev.suggestions.filter((item) => item.id !== id),
          landmarks: [...prev.landmarks, landmark],
        };
      });
    },
    [metrics],
  );

  const ignoreSuggestion = useCallback((id) => {
    setDraft((prev) => ({
      ...prev,
      suggestions: prev.suggestions.filter((item) => item.id !== id),
    }));
  }, []);

  const markSaved = useCallback((savedRouteId) => {
    setDraft((prev) => ({ ...prev, savedRouteId }));
  }, []);

  const resetDraft = useCallback(() => {
    setDraft(EMPTY_DRAFT);
  }, []);

  const value = useMemo(
    () => ({
      draft,
      metrics,
      importKmlText,
      setTitle,
      setDescription,
      setImportError,
      addLandmarkAt,
      updateLandmark,
      deleteLandmark,
      updateSuggestion,
      acceptSuggestion,
      ignoreSuggestion,
      addDraftAchievement,
      updateDraftAchievement,
      addExistingDraftAchievement,
      removeDraftAchievement,
      markSaved,
      resetDraft,
    }),
    [
      draft,
      metrics,
      importKmlText,
      setTitle,
      setDescription,
      setImportError,
      addLandmarkAt,
      updateLandmark,
      deleteLandmark,
      updateSuggestion,
      acceptSuggestion,
      ignoreSuggestion,
      addDraftAchievement,
      updateDraftAchievement,
      addExistingDraftAchievement,
      removeDraftAchievement,
      markSaved,
      resetDraft,
    ],
  );

  return <DraftContext.Provider value={value}>{children}</DraftContext.Provider>;
}

export function useAdminRouteDraft() {
  const context = useContext(DraftContext);
  if (!context) {
    throw new Error(
      'useAdminRouteDraft must be used within an AdminRouteDraftProvider.',
    );
  }
  return context;
}

/** Distance label for a landmark, e.g. "2.4 mi · 37%". */
export function formatLandmarkPosition(landmark) {
  const miles = (Number(landmark?.distanceMeters) || 0) / 1609.344;
  const percent = Math.round(Number(landmark?.percent) || 0);
  return `${miles.toFixed(1)} mi · ${percent}% of route`;
}
