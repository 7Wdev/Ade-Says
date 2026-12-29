import '@m3e/web/icon-button';

interface CloseButtonProps {
  readonly label: string;
  readonly onClick: () => void;
}

export function CloseButton({ label, onClick }: CloseButtonProps) {
  return (
    <m3e-icon-button
      aria-label={label}
      className="audio-close-button"
      onClick={onClick}
      size="extra-small"
      type="button"
      variant="tonal"
    >
      <m3e-icon aria-hidden="true" filled name="close" variant="rounded" />
    </m3e-icon-button>
  );
}
