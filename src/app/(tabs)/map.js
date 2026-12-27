import { MapScreen } from '../../features/map/MapScreen';

// The Map tab is a map viewer; planning lives on /route-creation.
export default function MapTabScreen() {
  return <MapScreen showPlanner={false} />;
}
