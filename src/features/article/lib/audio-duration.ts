function readAscii(view: DataView, offset: number, length: number) {
  let value = '';

  for (let index = 0; index < length; index += 1) {
    value += String.fromCharCode(view.getUint8(offset + index));
  }

  return value;
}

/** Reads PCM WAV duration directly from RIFF metadata. */
export function getWavDuration(buffer: ArrayBuffer) {
  const view = new DataView(buffer);

  if (
    view.byteLength < 44
    || readAscii(view, 0, 4) !== 'RIFF'
    || readAscii(view, 8, 4) !== 'WAVE'
  ) {
    return 0;
  }

  let blockAlign = 0;
  let dataSize = 0;
  let sampleRate = 0;
  let offset = 12;

  while (offset + 8 <= view.byteLength) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);

    if (chunkId === 'fmt ' && offset + 24 <= view.byteLength) {
      sampleRate = view.getUint32(offset + 12, true);
      blockAlign = view.getUint16(offset + 20, true);
    }

    if (chunkId === 'data') {
      dataSize = chunkSize;
      break;
    }

    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return sampleRate > 0 && blockAlign > 0 && dataSize > 0
    ? dataSize / (sampleRate * blockAlign)
    : 0;
}

export function formatAudioTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return '0:00';
  }

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60).toString().padStart(2, '0');

  return `${minutes}:${remainingSeconds}`;
}
