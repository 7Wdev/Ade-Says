import { memo, type ReactNode } from 'react';

type NavigationButtonProps = {
  children: ReactNode;
  className?: string;
  current?: boolean;
  shape?: 'rounded' | 'square';
  size?: 'extra-small' | 'small' | 'medium' | 'large' | 'extra-large';
  href: string;
  toggle?: boolean;
  variant?: 'elevated' | 'filled' | 'tonal' | 'outlined' | 'text';
};

function NavigationButton({
  children,
  className,
  current = false,
  shape = 'rounded',
  size = 'small',
  href,
  toggle = false,
  variant = 'tonal',
}: NavigationButtonProps) {
  return (
    <m3e-button
      aria-current={current ? 'page' : undefined}
      className={className}
      href={href}
      role="link"
      selected={toggle ? current : undefined}
      shape={shape}
      size={size}
      toggle={toggle}
      variant={variant}
    >
      {children}
    </m3e-button>
  );
}

export default memo(NavigationButton);
