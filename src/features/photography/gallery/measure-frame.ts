/** Ignores transforms, such as the zoom behind an open photo. */
export function measureFrame(frame: HTMLElement) {
  let pageTop = 0;
  for (let node: Element | null = frame; node instanceof HTMLElement; node = node.offsetParent) pageTop += node.offsetTop;
  return { pageTop, width: frame.offsetWidth };
}
