import {
  clockDigitPatterns,
  clockHandMotionDurationMs,
  clockHands,
  getAlignedTimerDelay,
  getClockDigits,
  normalizeClockAngle,
  resolveClockHandAngles,
  type HandPair,
} from '../model/analogue-clock-model';

const MINUTE_MS = 60_000;
const TIMER_SLOP_MS = 16;
const HAND_SETTLE_MS = clockHandMotionDurationMs + 40;

function resolveVisitorTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function createTimeFormatter(timeZone?: string) {
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZoneName: 'short',
    timeZone,
  });
}

function bindClockFace(face: HTMLElement) {
  const hands = Array.from(face.querySelectorAll<HTMLElement>('.analogue-clock-hand'));
  let angles: readonly [number, number] = clockHands.idle;
  let target: HandPair = clockHands.idle;

  const setAngles = (nextAngles: readonly [number, number]) => {
    hands.forEach((hand, index) => {
      hand.style.transform = `translateX(-50%) rotate(${nextAngles[index]}deg)`;
    });
    angles = nextAngles;
  };

  return {
    update(nextTarget: HandPair, snap: boolean) {
      if (!snap && nextTarget === target) return;
      target = nextTarget;
      face.classList.toggle('is-idle', target === clockHands.idle);
      setAngles(snap ? target : resolveClockHandAngles(angles, target));
    },
    rebase() {
      if (angles.some((angle) => angle < 0 || angle >= 360)) {
        setAngles([normalizeClockAngle(angles[0]), normalizeClockAngle(angles[1])]);
      }
    },
  };
}

/** Updates the server-rendered faces on the visitor's wall clock without hydrating a framework. */
export function connectAnalogueClock(clock: HTMLTimeElement) {
  const accessibleTime = clock.querySelector('.clock-accessible-time');
  const digits = Array.from(clock.querySelectorAll('.analogue-clock-digit'), (digit) => (
    Array.from(digit.querySelectorAll<HTMLElement>('.analogue-clock-face'), bindClockFace)
  ));
  let updateTimer: number | undefined;
  let settleTimer: number | undefined;
  let releaseFrame: number | undefined;
  let lastMinute: number | undefined;
  let lastOffset: number | undefined;
  let lastMotionStartedAt: number | undefined;
  let timeZone: string | undefined;
  let timeFormatter = createTimeFormatter();

  const cancelHandUpdates = () => {
    window.clearTimeout(settleTimer);
    if (releaseFrame !== undefined) window.cancelAnimationFrame(releaseFrame);
    releaseFrame = undefined;
  };

  const withoutTransition = (updateHands: () => void) => {
    clock.classList.add('is-rebasing');
    updateHands();
    // Let the browser paint the rebased angles before re-enabling transitions.
    releaseFrame = window.requestAnimationFrame(() => {
      releaseFrame = window.requestAnimationFrame(() => {
        clock.classList.remove('is-rebasing');
        releaseFrame = undefined;
      });
    });
  };

  const update = (checkTimeZone = false, snap = false) => {
    window.clearTimeout(updateTimer);
    if (document.hidden) return;

    const timestamp = Date.now();
    const localDate = new Date(timestamp);
    const minute = Math.floor(timestamp / MINUTE_MS);
    const offset = localDate.getTimezoneOffset();
    const minuteChanged = minute !== lastMinute || offset !== lastOffset;
    const nextTimeZone = checkTimeZone || minuteChanged ? resolveVisitorTimeZone() : timeZone;
    if (nextTimeZone !== timeZone) {
      timeZone = nextTimeZone;
      timeFormatter = createTimeFormatter(timeZone);
      checkTimeZone = true;
    }

    if (minuteChanged || checkTimeZone || snap) {
      if (accessibleTime) accessibleTime.textContent = `Your local time is ${timeFormatter.format(localDate)}`;
      clock.dateTime = localDate.toISOString();
    }

    if (minuteChanged || snap) {
      const now = performance.now();
      const jumped = lastMinute !== undefined && Math.abs(minute - lastMinute) > 1;
      const offsetChanged = lastOffset !== undefined && offset !== lastOffset;
      const interrupted = lastMotionStartedAt !== undefined && now - lastMotionStartedAt < HAND_SETTLE_MS;
      const shouldSnap = snap || jumped || offsetChanged || interrupted;
      const timeDigits = getClockDigits(localDate.getHours(), localDate.getMinutes());
      const updateHands = () => digits.forEach((faces, index) => (
        faces.forEach((face, position) => face.update(clockDigitPatterns[timeDigits[index]][position], shouldSnap))
      ));

      cancelHandUpdates();
      if (shouldSnap) {
        withoutTransition(updateHands);
        lastMotionStartedAt = undefined;
      } else {
        clock.classList.remove('is-rebasing');
        updateHands();
        settleTimer = window.setTimeout(() => (
          withoutTransition(() => digits.forEach((faces) => faces.forEach((face) => face.rebase())))
        ), HAND_SETTLE_MS);
        lastMotionStartedAt = now;
      }
      lastMinute = minute;
      lastOffset = offset;
    }

    // Both the hands and accessible label display minutes. Align each wakeup
    // to wall time so a late frame never shifts the following minute.
    updateTimer = window.setTimeout(update, getAlignedTimerDelay(timestamp, MINUTE_MS, TIMER_SLOP_MS));
  };

  window.requestAnimationFrame(() => update(true));
  document.addEventListener('visibilitychange', () => update(true, true));
  window.addEventListener('focus', () => update(true));
  window.addEventListener('pageshow', (event) => update(true, event.persisted));
}
