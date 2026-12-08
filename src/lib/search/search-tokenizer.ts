/** Normalizes searchable prose while retaining letters and digits from every script. */
export function tokenizeSearchText(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[#*_`~[\](){}|>!\\]/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

export function createBigrams(word: string): Set<string> {
  const bigrams = new Set<string>();

  for (let index = 0; index < word.length - 1; index += 1) {
    bigrams.add(word.slice(index, index + 2));
  }

  return bigrams;
}

export function calculateDiceCoefficient(first: Set<string>, second: Set<string>): number {
  if (first.size === 0 && second.size === 0) {
    return 1;
  }

  let intersectionSize = 0;
  for (const bigram of first) {
    if (second.has(bigram)) {
      intersectionSize += 1;
    }
  }

  return (2 * intersectionSize) / (first.size + second.size);
}

/** Returns early when the edit distance cannot remain within the requested bound. */
export function calculateBoundedEditDistance(
  first: string,
  second: string,
  maximumDistance = 2,
): number {
  if (Math.abs(first.length - second.length) > maximumDistance) {
    return Number.POSITIVE_INFINITY;
  }

  let previousRow = new Uint16Array(second.length + 1);
  let currentRow = new Uint16Array(second.length + 1);

  for (let column = 0; column <= second.length; column += 1) {
    previousRow[column] = column;
  }

  for (let row = 1; row <= first.length; row += 1) {
    currentRow[0] = row;
    let rowMinimum = row;

    for (let column = 1; column <= second.length; column += 1) {
      const substitutionCost = first[row - 1] === second[column - 1] ? 0 : 1;
      currentRow[column] = Math.min(
        previousRow[column] + 1,
        currentRow[column - 1] + 1,
        previousRow[column - 1] + substitutionCost,
      );
      rowMinimum = Math.min(rowMinimum, currentRow[column]);
    }

    if (rowMinimum > maximumDistance) {
      return Number.POSITIVE_INFINITY;
    }

    [previousRow, currentRow] = [currentRow, previousRow];
  }

  return previousRow[second.length];
}
