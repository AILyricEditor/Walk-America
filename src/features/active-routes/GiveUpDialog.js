import { useEffect, useRef, useState } from 'react';

import { FloatingInput } from '@/components/ui/floating-input';

import { AppDialog } from '../../components';

const CONFIRMATION = 'GIVE UP';

export function GiveUpDialog({
  visible,
  journey,
  isPending = false,
  error = null,
  onCancel,
  onConfirm,
}) {
  const [confirmation, setConfirmation] = useState('');
  const confirmedRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setConfirmation('');
      confirmedRef.current = false;
    }
  }, [visible, journey?.id]);

  const matches = confirmation === CONFIRMATION;

  return (
    <AppDialog
      open={visible}
      onOpenChange={(next) => {
        if (!next && !isPending && !confirmedRef.current) onCancel?.();
      }}
      variant="destructive"
      title="Give up this route?"
      description={
        journey
          ? `“${journey.name}” will move to Finished Routes as Given Up. The saved route stays in Saved Routes.`
          : 'This journey will move to Finished Routes as Given Up. The saved route stays in Saved Routes.'
      }
      error={error ?? undefined}
      dismissible={!isPending}
      loading={isPending}
      actions={[
        {
          label: 'Cancel',
          role: 'cancel',
          disabled: isPending,
        },
        {
          label: 'Give Up',
          role: 'destructive',
          disabled: !matches || isPending,
          onPress: () => {
            if (!matches || isPending) return false;
            confirmedRef.current = true;
            onConfirm();
          },
        },
      ]}
    >
      <FloatingInput
        label="Type GIVE UP to confirm"
        helper="The confirmation must match exactly."
        value={confirmation}
        onChangeText={setConfirmation}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={CONFIRMATION.length}
        editable={!isPending}
      />
    </AppDialog>
  );
}
