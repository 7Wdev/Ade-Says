import { whenNear } from '@/lib/client/observe';
import { scheduleHomeWarmup } from './home-warmup';

// Start early, so a fast scroll arrives at a finished component.
export const START_MARGIN = '800px 0px';

interface VisibleEffect<Module> {
  /** Prepares the code, usually with an `import()`. */
  load: () => Promise<Module>;
  start: (module: Module) => void;
  /** Starts in the first quiet moment, even far below the screen. */
  startsEarly?: boolean;
}

/** Loads an effect after the first paint and starts it when its section comes near. */
export function connectVisibleEffect<Module>(
  section: Element,
  { load, start, startsEarly = false }: VisibleEffect<Module>,
) {
  let module: Promise<Module> | undefined;
  let hasStarted = false;

  const prepare = () => {
    module ??= load().catch((error: unknown) => {
      // Try again next time.
      module = undefined;
      throw error;
    });
    return module;
  };
  const startOnce = () => {
    if (hasStarted) return;
    hasStarted = true;
    prepare().then(start).catch(() => undefined);
  };

  whenNear(section, startOnce, { rootMargin: START_MARGIN });
  scheduleHomeWarmup(() => {
    if (startsEarly) startOnce();
    else prepare().catch(() => undefined);
  });
}
