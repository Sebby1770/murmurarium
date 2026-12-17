# M1 audio postcards

M1 carries a Murmurarium station and short message in a sequence of audible chords. One 20 ms chord represents one byte. Copying just the PCM samples into another lossless WAV preserves the payload. Receivers do not read tags or filenames.

## Frame

All integers in the frame are unsigned and big-endian. Text is UTF-8 without a length prefix or terminator of its own.

| Offset | Bytes | Value |
| --- | --- | --- |
| 0 | 2 | ASCII `M1` |
| 2 | 2 | Frame length in bytes including checksum |
| 4 | 2 | Station seed length A, in bytes |
| 6 | 2 | Second seed length B, zero if absent |
| 8 | 2 | Frequency in kHz, 1000–19900 |
| 10 | 2 | Noise multiplied by 1000, 0–1000 |
| 12 | 1 | Packet count, 6–40 |
| 13 | 1 | Mode index, starting with zero for voice, followed by numbers, morse, hex, sstv, fax and beacon |
| 14 | 1 | Modulation index, starting with zero for am, followed by fm and noise-burst |
| 15 | 2 | Mix amount multiplied by 1000, 0–1000 |
| 17 | A + B | Station seed, then second seed, each normalized to at most 256 Unicode code points |
| 17 + A + B | 1–240 | Message containing at least one non-whitespace character |
| Final 4 bytes | 4 | IEEE CRC-32 of all preceding bytes, as returned by Python's zlib.crc32 |

A frame contains 23–2309 bytes. Round positive scaled values to the nearest integer, rounding halves up. Reject impossible lengths, invalid UTF-8, unknown settings, uncorrectable words and checksum mismatches. A valid checksum gives no assurance about the sender.

## Protect a byte

Number bit positions 1 through 13. Put the data bits, least significant first, into positions 3, 5, 6, 7, 9, 10, 11 and 12. Compute the XOR of the positions containing a one. Store that four-bit value in positions 1, 2, 4 and 8, respectively, from low to high. Set bit 13 to give the entire word even parity.

For reception, take the XOR of set positions 1 through 12 and check the parity of all 13 positions.

| XOR | Parity | Action |
| --- | --- | --- |
| 0 | Even | Accept the word |
| 0 | Odd | Repair position 13 |
| 1–12 | Odd | Flip the bit at the indicated position |
| Any other combination | Either | Reject the word |

This extended Hamming code corrects one error per word and detects two. Larger errors can masquerade as a repair. Always verify the frame CRC before exposing its contents.

## Play and receive

The reference WAV uses 24,000 samples per second, mono signed 16-bit little-endian PCM.

1. Begin with 40 ms of silence, an 80 ms linear sweep from 450 Hz to 3400 Hz, then 20 ms of silence. The sweep is a sine with phase in cycles equal to `450t + 1475t² / 0.08` for t in seconds. Fade each edge over 3 ms.
2. Send the bytes in order. Each 480-sample column plays 13 sine waves simultaneously. For zero-based lane k from 0 to 12, play `600 + 200k` Hz for a zero or `700 + 200k` Hz for a one. Lane 0 carries position 1. Reset the oscillators each column. The reference encoder uses amplitude 0.044 per tone, initial phase `0.37j²` radians for carrier index `j = 2k + bit`, and 20-sample linear fades at the edges.
3. End with 60 ms of silence. Total duration is `0.2 + frame_bytes / 50` seconds.
4. Locate the sweep by normalized correlation. Start reading columns 100 ms after the beginning of the sweep. Compare the energy of the two carriers in each lane using the Goertzel algorithm. The higher-energy carrier determines the received bit. Decode four bytes first to obtain the frame length, then decode the remaining words.

See [the JavaScript codec](../web/postcard-codec.js), [the Python codec](../src/murmurarium/postcard.py) and [the interoperability test](../tests/test_postcard.py).
