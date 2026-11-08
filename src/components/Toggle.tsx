import { Platform, Switch } from 'react-native';

import { useColors } from '@/theme';

// Interruptor monocromo: el rojo queda reservado para lo que está pasando ahora.
export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
  disabled = false,
}: {
  value: boolean;
  onValueChange: (v: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}) {
  const c = useColors();
  const thumb = value ? c.bg : c.muted;
  return (
    <Switch
      value={value}
      disabled={disabled}
      onValueChange={onValueChange}
      accessibilityLabel={accessibilityLabel}
      trackColor={{ true: c.text, false: c.line }}
      thumbColor={thumb}
      className={disabled ? 'opacity-40' : ''}
      {...(Platform.OS === 'web' ? { activeThumbColor: c.bg } : {})}
    />
  );
}
