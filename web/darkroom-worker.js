import { expose, develop } from "./darkroom-codec.js";

self.onmessage = ({data}) => {
  try {
    const wav = data.wav ?? expose(...data.layers);
    const {layers, samples} = develop(wav);
    self.postMessage({id: data.id, layers, samples, wav}, [
      wav, ...layers.map((a) => a.buffer), ...samples.map((a) => a.buffer),
    ]);
  } catch (error) {
    self.postMessage({id: data.id, error: error.message});
  }
};
