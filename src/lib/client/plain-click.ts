/** A press of the main button without a key that would open a new tab. */
export function isPlainClick({ altKey, button, ctrlKey, metaKey, shiftKey }: MouseEvent) {
  return button === 0 && !(altKey || ctrlKey || metaKey || shiftKey);
}
