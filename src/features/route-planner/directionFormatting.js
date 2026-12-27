import { formatDistanceMiles, formatDuration } from './routeFormatting';

/**
 * Shared formatting for pedestrian directions, used by the route overview and
 * the current-route preview card.
 */

const RIGHT_TYPES = new Set([2, 9, 10, 11, 18, 20, 23]);
const LEFT_TYPES = new Set([3, 14, 15, 16, 19, 21, 24]);
const ARRIVAL_TYPES = new Set([4, 5, 6]);
const ROUNDABOUT_TYPES = new Set([26, 27]);

export function directionIcon(type) {
  if (ARRIVAL_TYPES.has(type)) {
    return 'flag';
  }
  if (ROUNDABOUT_TYPES.has(type)) {
    return 'repeat';
  }
  if (RIGHT_TYPES.has(type)) {
    return 'arrow-forward';
  }
  if (LEFT_TYPES.has(type)) {
    return 'arrow-back';
  }
  return 'arrow-up';
}

export function directionDetails(direction) {
  return [
    direction.streetNames?.[0],
    formatDistanceMiles(direction.distanceMiles),
    formatDuration(direction.durationSeconds),
  ]
    .filter(Boolean)
    .join(' · ');
}
