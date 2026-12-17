import { encodeWav } from "./audio.js";
import { COLUMN, pack, transmit, readWav, receive } from "./postcard-codec.js";

self.onmessage = ({ data }) => {
  const { id, station, message, flips, noise } = data;
  const importing = data.importing === true;
  try {
    let wav = data.wav ?? encodeWav(transmit(pack(station, message), flips, noise));
    // Measure the exported, quantized samples, exactly as for an imported file.
    let samples = readWav(wav);
    const result = receive(samples, data.nearby ? 11 : 2);
    if (data.nearby) {
      // Only retain the detected chirp and data for replay.
      const start = Math.max(0, result.offset - 5 * COLUMN);
      samples = samples.slice(start, result.offset + result.count * COLUMN);
      result.offset -= start;
      wav = encodeWav(samples);
    }
    self.postMessage({ id, importing, result, wav, samples }, [wav, samples.buffer, result.levels.buffer]);
  } catch (error) {
    self.postMessage({ id, importing, error: error.message });
  }
};
