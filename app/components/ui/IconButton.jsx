'use client';
import { Button } from './Button';

export function IconButton({
  icon: Icon,
  onClick,
  title,
  active = false,
  variant = 'default',
  size = 'icon',
  disabled = false,
  onHaptic,
  hapticPattern = 15,
  iconSize,
  style = {}
}) {
  const finalIconSize = iconSize || (size === 'sm' ? 15 : (size === 'lg' ? 20 : 17));
  const buttonDimension = size === 'sm' ? '33px' : (size === 'lg' ? '46px' : '38px');

  return (
    <Button
      onClick={onClick}
      variant={variant}
      size={size}
      active={active}
      disabled={disabled}
      title={title}
      onHaptic={onHaptic}
      hapticPattern={hapticPattern}
      style={{
        width: buttonDimension,
        height: buttonDimension,
        minWidth: buttonDimension,
        minHeight: buttonDimension,
        padding: 0,
        flexShrink: 0,
        ...style
      }}
    >
      {Icon && <Icon size={finalIconSize} />}
    </Button>
  );
}
