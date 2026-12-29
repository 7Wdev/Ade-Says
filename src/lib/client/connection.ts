interface Connection {
  downlink?: number;
  effectiveType?: string;
  saveData?: boolean;
}

/** Empty in Safari and Firefox, which keep this to themselves. */
export function getConnection(): Connection {
  return (navigator as Navigator & { connection?: Connection }).connection ?? {};
}
