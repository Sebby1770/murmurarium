import { buildTransmission, encodeRelay, decodeRelay, seedToInt, eventSeed, dailyHunt, _sha256Hex } from "../web/engine.js";

const cmd = process.argv[2] || "tx";
if (cmd === "sha") {
  process.stdout.write(_sha256Hex(process.argv[3] || "abc"));
} else if (cmd === "seed") {
  process.stdout.write(seedToInt(process.argv[3] || "").toString());
} else if (cmd === "event") {
  process.stdout.write(eventSeed(process.argv[3]));
} else if (cmd === "hunt") {
  process.stdout.write(JSON.stringify(dailyHunt(process.argv[3])));
} else if (cmd === "relay") {
  const p = JSON.parse(process.argv[3]);
  process.stdout.write(encodeRelay(p));
} else if (cmd === "relay-decode") {
  process.stdout.write(JSON.stringify(decodeRelay(process.argv[3])));
} else {
  const p = JSON.parse(process.argv[2] || "{}");
  process.stdout.write(JSON.stringify(buildTransmission(p)));
}
