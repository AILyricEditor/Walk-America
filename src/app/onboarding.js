import { useAuth } from '../providers/AuthProvider';
import { OnboardingScreen } from '../features/onboarding/OnboardingScreen';

export default function OnboardingRoute() {
  const { session, profile } = useAuth();
  const userId = session?.user?.id;
  const currentProfile = userId && profile?.id === userId ? profile : null;

  // An already-onboarded user must never see the onboarding UI, even if a
  // pending navigation briefly lands on this route during startup.
  if (currentProfile?.onboarding_completed_at) {
    return null;
  }

  return <OnboardingScreen />;
}
