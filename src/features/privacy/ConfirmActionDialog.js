import { useEffect, useRef, useState } from 'react';

import { FloatingInput } from '@/components/ui/floating-input';

import { AppDialog } from '../../components';

/**
 * Confirmation dialog for sensitive account actions. When `confirmWord` is
 * set the action stays disabled until the user types it exactly.
 */
export function ConfirmActionDialog({
  visible,
  title,
  description,
  children,
  confirmLabel = 'Confirm',
  confirmWord,
  tone = 'default',
  pending = false,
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
  }, [visible]);

  const matches = !confirmWord || confirmation === confirmWord;
  const destructive = tone === 'destructive';

  return (
    <AppDialog
      open={visible}
      onOpenChange={(next) => {
        if (!next && !pending && !confirmedRef.current) onCancel?.();
      }}
      variant={destructive ? 'destructive' : 'default'}
      title={title}
      description={description}
      error={error ?? undefined}
      dismissible={!pending}
      loading={pending}
      actions={[
        {
          label: 'Cancel',
          role: 'cancel',
          disabled: pending,
        },
        {
          label: confirmLabel,
          role: destructive ? 'destructive' : 'primary',
          disabled: !matches || pending,
          onPress: () => {
            if (!matches || pending) return false;
            confirmedRef.current = true;
            onConfirm();
          },
        },
      ]}
    >
      {children}
      {confirmWord ? (
        <FloatingInput
          label={`Type ${confirmWord} to confirm`}
          helper="The confirmation must match exactly."
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={confirmWord.length}
          editable={!pending}
        />
      ) : null}
    </AppDialog>
  );
}
