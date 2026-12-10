export function formatDuration(seconds) {
  const totalMinutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours === 0) {
    return `${minutes} min`;
  }

  return minutes === 0 ? `${hours} hr` : `${hours} hr ${minutes} min`;
}

export function formatDistanceMiles(miles) {
  if (!Number.isFinite(miles)) {
    return '';
  }

  if (miles > 0 && miles < 0.01) {
    return '<0.01 mi';
  }

  return `${miles.toFixed(2)} mi`;
}
