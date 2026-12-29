const OVERLAYS = '[role="tooltip"], m3e-tooltip';
const ARTIFACTS = `[title], svg title, ${OVERLAYS}`;
const OBSERVED = { attributeFilter: ['title', 'role'], attributes: true, childList: true, subtree: true };

function suppress(element: Element) {
  element.removeAttribute('title');
  if (element.matches(`svg title, ${OVERLAYS}`)) element.remove();
}

/** Keeps native and M3E tooltips off the page. */
export function installTooltipSuppression() {
  document.querySelectorAll(ARTIFACTS).forEach(suppress);

  new MutationObserver((mutations) => {
    for (const { addedNodes, target, type } of mutations) {
      if (type === 'attributes') suppress(target as Element);
      for (const node of addedNodes) {
        if (!(node instanceof Element)) continue;
        suppress(node);
        if (node.childElementCount) node.querySelectorAll(ARTIFACTS).forEach(suppress);
      }
    }
  }).observe(document.documentElement, OBSERVED);
}

export const TOOLTIP_STYLES = `${OVERLAYS} { display: none !important; visibility: hidden !important; }`;

/** The same for a sandboxed frame, which cannot import modules. */
export const TOOLTIP_SCRIPT = `
  (() => {
    const suppress = (element) => {
      element.removeAttribute('title');
      if (element.matches('svg title, ${OVERLAYS}')) element.remove();
    };
    const suppressAll = (node) => {
      if (node instanceof Element) [node, ...node.querySelectorAll('${ARTIFACTS}')].forEach(suppress);
    };
    suppressAll(document.documentElement);
    new MutationObserver((mutations) => {
      for (const { addedNodes, target, type } of mutations) {
        if (type === 'attributes') suppress(target);
        addedNodes.forEach(suppressAll);
      }
    }).observe(document.documentElement, ${JSON.stringify(OBSERVED)});
  })();
`;
