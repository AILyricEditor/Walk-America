import { useLocalSearchParams } from 'expo-router';

import { useSectionBack } from '../../hooks/useSectionBack';
import { MapScreen } from '../map/MapScreen';

/**
 * /route-creation: the same map and planner UI as the Map tab, but without
 * the saved routes drawn on the map. A routeId param loads that saved route
 * into the planner instead.
 */
export function RoutePlannerScreen() {
  const params = useLocalSearchParams();
  const routeId =
    typeof params.routeId === 'string' && params.routeId
      ? params.routeId
      : null;
  const goBack = useSectionBack();

  return (
    <MapScreen
      onBack={goBack}
      initialRouteId={routeId}
      showStoredRoutes={false}
      autoOpenPlanner={!routeId}
    />
  );
}
