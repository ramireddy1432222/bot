import { useState } from 'react';

import { AppButton } from './form-controls';

/**
 * Port of the web app's SaveButton: a button that shows a busy state while its
 * (possibly async) action runs.
 */
export default function SaveButton({
  label,
  onClick,
  color = 'primary',
  variant = 'contained',
  disabled,
  loading,
  loadingLabel,
}: {
  label: string;
  onClick: () => void | Promise<void>;
  color?: 'primary' | 'error';
  variant?: 'contained' | 'outlined';
  disabled?: boolean;
  loading?: boolean;
  loadingLabel?: string;
}) {
  const [busy, setBusy] = useState(false);

  const press = async () => {
    setBusy(true);
    try {
      await onClick();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppButton
      label={label}
      variant={variant}
      color={color === 'error' ? '#d32f2f' : '#185FA5'}
      disabled={disabled}
      loading={busy || loading}
      loadingLabel={loadingLabel}
      onPress={press}
    />
  );
}
