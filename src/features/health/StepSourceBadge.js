import { Pressable } from 'react-native';

import { Badge } from '../../components';
import { useHealthSettings } from '../../providers/HealthSettingsProvider';

/**
 * Step-source status pill. When the source can be simulated it doubles as a
 * switch: pressing "Simulated" turns simulation off and shows a grey
 * "Unsimulated" pill, which turns it back on when pressed again.
 */
export function StepSourceBadge({ simulated, canToggle, label, tone }) {
  const { setSimulateStepsEnabled } = useHealthSettings();

  if (!canToggle) {
    return <Badge label={label} tone={tone} dot />;
  }

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={simulated ? 'Simulated steps' : 'Unsimulated steps'}
      accessibilityHint={
        simulated ? 'Turns simulated steps off' : 'Turns simulated steps on'
      }
      accessibilityState={{ checked: simulated }}
      hitSlop={8}
      onPress={() => setSimulateStepsEnabled(!simulated)}
      style={({ pressed }) => [pressed && { opacity: 0.7 }]}
    >
      <Badge
        label={simulated ? 'Simulated' : 'Unsimulated'}
        tone={simulated ? 'warning' : 'neutral'}
        dot
      />
    </Pressable>
  );
}
