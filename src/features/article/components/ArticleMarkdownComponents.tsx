import {
  Children,
  cloneElement,
  createElement,
  isValidElement,
  lazy,
  Suspense,
  type CSSProperties,
  type HTMLAttributes,
  type ImgHTMLAttributes,
  type ReactElement,
  type ReactNode,
  useState,
} from 'react';
import type { Components } from 'react-markdown';
import '@m3e/web/card';
import '@m3e/web/chips';
import '@m3e/web/divider';
import '@m3e/web/loading-indicator';
import '@m3e/web/toolbar';
import { M3eSnackbar } from '@m3e/web/snackbar';

import { isArticleWordToken, splitArticleTextTokens } from '../lib/article-words';
import { getLanguageLabel, normalizeCodeLanguage } from '../lib/code-highlighting';

const TikZRenderer = lazy(() => import('./TikZRenderer'));
const InteractiveSandbox = lazy(() => import('./InteractiveSandbox'));
const AnimatedCodeBlock = lazy(() => import('./AnimatedCodeBlock'));
const hexColorPattern = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;

type BookmarkElementProps = HTMLAttributes<HTMLElement> & {
  children?: ReactNode;
  node?: unknown;
};

type MarkdownImageProps = ImgHTMLAttributes<HTMLImageElement> & {
  'data-webp-src'?: string;
  node?: unknown;
};

type BookmarkTagName = 'p' | 'li' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'blockquote';

function getDeclaredSandboxHeight(code: string) {
  const match = /<!--\s*sandbox-height:\s*(\d+)\s*-->/i.exec(code);
  const parsedHeight = match ? Number(match[1]) : 0;

  if (!Number.isFinite(parsedHeight) || parsedHeight <= 0) {
    return 320;
  }

  return Math.min(760, Math.max(260, parsedHeight));
}

function TikzFallback() {
  return (
    <div className="tikz-wrapper">
      <div className="tikz-loading" role="status" aria-live="polite">
        <m3e-loading-indicator variant="contained" aria-label="Loading article block" />
        <span>Loading block</span>
      </div>
    </div>
  );
}

function SandboxFallback({ code }: { code: string }) {
  const resolvedHeight = getDeclaredSandboxHeight(code);
  const sandboxStyle: CSSProperties = {
    height: `${resolvedHeight}px`,
    minHeight: `${resolvedHeight}px`,
  };
  const sandboxChromeNone = new RegExp(String.raw`<!--\s*sandbox-chrome:\s*none\s*-->`, 'i').test(code);
  const sandboxDiagram = new RegExp(String.raw`<!--\s*sandbox-type:\s*diagram\s*-->`, 'i').test(code);

  return (
    <div
      className={`sandbox-wrapper${sandboxChromeNone ? ' sandbox-wrapper-no-chrome' : ''}${sandboxDiagram ? ' sandbox-wrapper-diagram' : ''}`}
      style={sandboxStyle}
    >
      <div
        className={`sandbox-loading${sandboxChromeNone ? ' sandbox-loading-no-chrome' : ''}`}
        style={sandboxStyle}
        role="status"
        aria-live="polite"
      >
        <m3e-loading-indicator variant="contained" aria-label="Loading interactive demo" />
        <span>Preparing sandbox...</span>
      </div>
    </div>
  );
}

function CopyCodeButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      M3eSnackbar.open('Code copied', { duration: 2000 });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      M3eSnackbar.open('Could not copy the code', true, { duration: 3600 });
    }
  };

  return (
    <m3e-icon-button
      className={`article-code-copy-btn ${copied ? 'is-copied' : ''}`}
      onClick={handleCopy}
      aria-label={copied ? 'Code copied' : 'Copy code'}
      size="extra-small"
      variant="tonal"
    >
      <m3e-icon
        aria-hidden="true"
        filled
        name={copied ? 'check' : 'content_copy'}
        variant="rounded"
      />
    </m3e-icon-button>
  );
}

function wrapArticleText(text: string) {
  return splitArticleTextTokens(text).map((token, tokenIndex) => {
    if (!isArticleWordToken(token)) {
      return token;
    }

    return (
      <span
        className="article-word"
        key={tokenIndex}
      >
        {token}
      </span>
    );
  });
}

function shouldSkipArticleWrap(element: ReactElement) {
  return (
    element.type === 'code' ||
    element.type === 'pre' ||
    element.type === markdownComponents.code ||
    element.type === markdownComponents.pre
  );
}

function wrapArticleNode(node: ReactNode): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === 'string') {
      return wrapArticleText(child);
    }

    if (!isValidElement(child) || shouldSkipArticleWrap(child)) {
      return child;
    }

    const childProps = child.props as { children?: ReactNode };

    if (!childProps.children) {
      return child;
    }

    return cloneElement(child as ReactElement<{ children?: ReactNode }>, {
      children: wrapArticleNode(childProps.children),
    });
  });
}

function createBookmarkElement(tagName: BookmarkTagName) {
  return function BookmarkElement(props: BookmarkElementProps) {
    const { children, node, ...rest } = props;

    void node;

    return createElement(tagName, rest, wrapArticleNode(children));
  };
}

function getLanguageFromClassName(className: unknown) {
  const value = Array.isArray(className) ? className.join(' ') : String(className ?? '');
  const match = /(?:^|\s)language-([^\s]+)/.exec(value);

  return match ? match[1] : '';
}

function MarkdownImage({ alt = '', 'data-webp-src': webpSrc, node, ...props }: MarkdownImageProps) {
  void node;

  const width = Number(props.width);
  const height = Number(props.height);
  const dimensions = width > 0 && height > 0 ? {
    '--article-image-width': `${width}px`,
    aspectRatio: `auto ${width} / ${height}`,
  } : undefined;
  const image = (
    <img
      {...props}
      data-intrinsic-size={dimensions ? '' : undefined}
      style={dimensions ? { ...dimensions, ...props.style } : props.style}
      alt={alt}
      decoding={props.decoding ?? 'async'}
      loading={props.loading ?? 'lazy'}
    />
  );

  return webpSrc ? (
    <picture>
      <source srcSet={webpSrc} type="image/webp" />
      {image}
    </picture>
  ) : image;
}

const markdownComponents = {
  img: MarkdownImage,
  hr({ node, ...props }) {
    void node;

    return <m3e-divider {...props} className="article-divider" />;
  },
  code({ className, children, node, ...props }) {
    void node;

    const language = getLanguageFromClassName(className);
    const codeString = String(children).replace(/\n$/, '');
    const isBlock = Boolean(codeString.includes('\n') || language);

    if (language === 'tikz') {
      return (
        <Suspense fallback={<TikzFallback />}>
          <TikZRenderer content={codeString} />
        </Suspense>
      );
    }

    if (language === 'html-live') {
      return (
        <Suspense fallback={<SandboxFallback code={codeString} />}>
          <InteractiveSandbox code={codeString} />
        </Suspense>
      );
    }

    if (isBlock && language) {
      return (
        <Suspense fallback={<code className={className} {...props}>{codeString}</code>}>
          <AnimatedCodeBlock
            code={codeString}
            language={language}
            className={className}
          />
        </Suspense>
      );
    }

    if (!isBlock && hexColorPattern.test(codeString.trim())) {
      const color = codeString.trim().toUpperCase();

      return (
        <span className="article-hex-chip">
          <span className="article-hex-chip-code">{color}</span>
          <span
            aria-hidden="true"
            className="article-hex-chip-swatch"
            style={{ backgroundColor: color }}
          />
        </span>
      );
    }

    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  },
  pre({ children, node, ...props }) {
    void node;
    if (isValidElement<{ className?: string; children?: ReactNode }>(children) && children.type === markdownComponents.code) {
      if (children.props.className) {
        const language = getLanguageFromClassName(children.props.className);
        if (language === 'html-live' || language === 'tikz') {
          return <>{children}</>;
        }

        if (language) {
          const normalizedLanguage = normalizeCodeLanguage(language);
          const rawCode = typeof children.props.children === 'string' ? children.props.children : '';

          return (
            <m3e-card
              className="article-code-frame"
              data-language={language}
              data-code-language={normalizedLanguage}
              orientation="vertical"
              variant="filled"
            >
              <m3e-toolbar
                aria-label={`${getLanguageLabel(language)} code block tools`}
                className="article-code-header"
                shape="rounded"
                variant="vibrant"
              >
                <m3e-chip className="article-code-language-chip" aria-hidden="true" variant="outlined">
                  <m3e-icon filled name="data_object" slot="icon" variant="rounded" />
                  {getLanguageLabel(language)}
                </m3e-chip>
                {rawCode && <CopyCodeButton code={rawCode} />}
              </m3e-toolbar>
              <pre {...props}>{children}</pre>
            </m3e-card>
          );
        }
      }
    }
    return <pre {...props}>{children}</pre>;
  },
} as Components;

export const bookmarkComponents: Components = {
  ...markdownComponents,
  p: createBookmarkElement('p'),
  li: createBookmarkElement('li'),
  h1: createBookmarkElement('h1'),
  h2: createBookmarkElement('h2'),
  h3: createBookmarkElement('h3'),
  h4: createBookmarkElement('h4'),
  h5: createBookmarkElement('h5'),
  h6: createBookmarkElement('h6'),
  blockquote: createBookmarkElement('blockquote'),
};
