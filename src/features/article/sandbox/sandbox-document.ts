import { TOOLTIP_SCRIPT, TOOLTIP_STYLES } from '@/lib/client/tooltip-suppression';
import { SANDBOX_FONT_SCRIPT } from './sandbox-font';
import { BASE_STYLES, THEME_STYLES } from './sandbox-styles';

export function createSandboxDocument(code: string, isDiagram: boolean) {
  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>${BASE_STYLES}${TOOLTIP_STYLES}</style>
    <script>${SANDBOX_FONT_SCRIPT}${TOOLTIP_SCRIPT}</script>
  </head>
  <body>
    ${code}
    ${isDiagram ? '' : `<style data-interactive-orange-theme>${THEME_STYLES}</style>`}
  </body>
</html>`;
}
