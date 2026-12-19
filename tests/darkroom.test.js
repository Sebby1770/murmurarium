import { test } from "node:test";
import assert from "node:assert/strict";
import { expose, develop, WIDTH, HEIGHT, SAMPLES, STEP, RATE, SIZE, FADE } from "../web/darkroom-codec.js";
import { readFileSync } from "node:fs";
import { offlinePlayer } from "../web/darkroom-export.js";

const count = WIDTH*HEIGHT;
const plane = n => new Uint8Array(count).fill(n);
const a = Uint8Array.from({length:count},(_,i) => (i*41+i%73)%256);
const b = Uint8Array.from({length:count},(_,i) => (i*i%319+97)%256);

test("every byte of a stereo print survives 16-bit quantization with no extra data", () => {
  const wav = expose(a,b);
  const header = new DataView(wav);
  assert.equal(wav.byteLength, 44+4*SAMPLES);
  assert.equal(header.getUint32(24,true),RATE);
  assert.equal(header.getUint16(22,true),2);
  assert.equal(header.getUint16(34,true),16);
  assert.equal(header.getUint32(40,true),4*SAMPLES);
  assert.deepEqual(develop(wav).layers,[a,b]);
  assert.deepEqual(expose(a,b),wav);
});

test("silent and saturated images round trip and the stereo signal has headroom", () => {
  for (const v of [0,255]) {
    const pixels = plane(v);
    const wav = expose(pixels,pixels);
    assert.deepEqual(develop(wav).layers,[pixels,pixels]);
    assert.ok(new Int16Array(wav,44).every(n => Math.abs(n) <= 29000));
  }
  assert.throws(()=>expose(a,b.slice(1)),/288/);
});

test("duplicating the mono downmix cancels only the difference image", () => {
  const wav = expose(a,b);
  const data = new DataView(wav);
  for (let i=44; i<wav.byteLength; i+=4) {
    const mono = Math.round((data.getInt16(i,true)+data.getInt16(i+2,true))/2);
    data.setInt16(i,mono,true); data.setInt16(i+2,mono,true);
  }
  assert.deepEqual(develop(wav).layers,[a,plane(0)]);
});

test("exchanging left and right reverses side polarity and preserves luminance", () => {
  const wav = expose(a,b);
  const data = new DataView(wav);
  for (let i=44; i<wav.byteLength; i+=4) {
    const left = data.getInt16(i,true);
    data.setInt16(i,data.getInt16(i+2,true),true); data.setInt16(i+2,left,true);
  }
  assert.deepEqual(develop(wav).layers,[a,b]);
});

test("an independently constructed cosine occupies exactly one row and column", () => {
  const wav = expose(plane(0),plane(0));
  const data = new DataView(wav);
  const x = 94, y = 59, pos = x*STEP+FADE/2;
  for (let i=0; i<SIZE; ++i) {
    const amplitude = Math.round(1380*Math.cos(2*Math.PI*(10+HEIGHT-1-y)*i/SIZE));
    const p = 44+4*(pos+i);
    data.setInt16(p,data.getInt16(p,true)+amplitude,true);
    data.setInt16(p+2,data.getInt16(p+2,true)-amplitude,true);
  }
  const expected = plane(0);
  expected[WIDTH*y+x] = 138;
  assert.deepEqual(develop(wav).layers,[plane(0),expected]);
});

test("bad headers, truncated frames and missing reference tones are rejected", () => {
  const wav = expose(a,b);
  for (const i of [0,8,12,16,20,22,24,32,34,36,40]) {
    const bad = wav.slice(0);
    new Uint8Array(bad)[i] ^= 1;
    assert.throws(()=>develop(bad),/stereo WAV/);
  }
  for (const n of [0,43,100,wav.byteLength-1]) assert.throws(()=>develop(wav.slice(0,n)));
  new Uint8Array(wav,44).fill(0);
  assert.throws(()=>develop(wav),/reference/);
});

test("odd-sized ancillary WAV chunks have no effect on the recovered image", () => {
  const input = new Uint8Array(expose(a,b));
  const out = new Uint8Array(input.length + 10);
  out.set(input.slice(0,36));
  out.set([74,85,78,75,1,0,0,0,13,0],36);
  out.set(input.slice(36),46);
  new DataView(out.buffer).setUint32(4,out.length-8,true);
  assert.deepEqual(develop(out.buffer).layers,[a,b]);
});

test("offline player embeds only the PCM asset and an independent browser scanner", async t => {
  t.mock.method(globalThis,"fetch",async url => new Response(readFileSync(url)));
  const print = await offlinePlayer([a,b]);
  const html = await print.text();
  assert.doesNotMatch(html,/\b(?:src|href)=["']https?:|WAV_DATA|\/\* SCANNER \*\//);
  const wav = Buffer.from(html.match(/atob\("([^"]+)"\)/)[1],"base64");
  assert.deepEqual(develop(wav.buffer.slice(wav.byteOffset,wav.byteOffset+wav.length)).layers,[a,b]);
});
