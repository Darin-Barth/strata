"""Make the Hollow's emergency broadcast: its sound and its static texture.

Usage: python tools/strata-tweaks/art/make_broadcast.py <dir with line0.wav .. line4.wav>

Needs numpy and soundfile (for the Ogg Vorbis encoder). Everything is made here from scratch: the alert tone
(620 + 1010 Hz, not the real Emergency Alert System pair), the static and the hum are generated, and the voice
lines are 22.05 kHz mono WAV files from a speech synthesizer (see the README), which this script trims, slows,
narrows to a radio band and overdrives. It prints when each line starts; those times are the CUES in
client/BroadcastClient.java.
"""
import pathlib
import struct
import sys
import zlib

import numpy as np
import soundfile as sf

HERE = pathlib.Path(__file__).resolve().parent
ASSETS = HERE.parent / 'resources/assets/strata_tweaks'
RATE = 22050
TONE_START, TONE_END = 0.35, 2.45
GAP = 0.3


def band(x, low, high):
    spectrum = np.fft.rfft(x)
    freqs = np.fft.rfftfreq(len(x), 1 / RATE)
    spectrum[(freqs < low) | (freqs > high)] = 0
    return np.fft.irfft(spectrum, len(x))


def voice_line(path):
    data, rate = sf.read(path, dtype='float64')
    if rate != RATE or data.ndim != 1:
        sys.exit(f'{path}: expected {RATE} Hz mono')
    loud = np.nonzero(np.abs(data) > 0.02)[0]
    data = data[max(loud[0] - 400, 0):loud[-1] + 1200]
    # Slower and lower: read the samples at 0.88 speed.
    at = np.arange(0, len(data) - 1, 0.88)
    data = np.interp(at, np.arange(len(data)), data)
    data = band(data, 380, 2900)
    data = np.tanh(data / np.max(np.abs(data)) * 3.2)
    return data * 0.62


def write_png(path, pixels):
    """8-bit greyscale PNG from a 2D uint8 array."""
    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body))
    height, width = pixels.shape
    raw = b''.join(b'\x00' + pixels[y].tobytes() for y in range(height))
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 0, 0, 0, 0))
                     + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    rng = np.random.default_rng(1122)
    lines = [voice_line(pathlib.Path(sys.argv[1]) / f'line{i}.wav') for i in range(5)]
    cues, at = [], TONE_END + GAP
    for line in lines:
        cues.append(at)
        at += len(line) / RATE + GAP
    total = at + 0.55
    n = int(total * RATE)
    t = np.arange(n) / RATE

    static = band(rng.standard_normal(n), 900, 7000)
    static /= np.max(np.abs(static))
    level = np.full(n, 0.07)
    level[t < 0.3] = 0.55
    level[t > total - 0.5] = 0.6
    pops = (rng.random(n) > 0.9996).astype(float)
    pops = np.convolve(pops, np.exp(-np.arange(300) / 40.0))[:n] * rng.choice([-1, 1], n)
    out = static * level + pops * 0.18 + np.sin(2 * np.pi * 60 * t) * 0.035

    tone = np.sign(np.sin(2 * np.pi * 620 * t)) * 0.5 + np.sign(np.sin(2 * np.pi * 1010 * t)) * 0.5
    gate = ((t >= TONE_START) & (t < TONE_END) & (((t - TONE_START) % 0.72) < 0.58)).astype(float)
    gate = np.convolve(gate, np.ones(60) / 60, 'same')
    out += band(tone, 300, 5000) * gate * 0.3

    for cue, line in zip(cues, lines):
        start = int(cue * RATE)
        out[start:start + len(line)] += line

    out = np.clip(out / np.max(np.abs(out)) * 0.92, -1, 1)
    target = ASSETS / 'sounds/broadcast.ogg'
    target.parent.mkdir(parents=True, exist_ok=True)
    sf.write(target, out, RATE, format='OGG', subtype='VORBIS')

    noise = rng.integers(0, 256, (128, 128), dtype=np.uint8)
    write_png(ASSETS / 'textures/gui/broadcast_static.png', noise)

    print('length ms:', round(total * 1000))
    print('line cues ms:', [round(c * 1000) for c in cues])


if __name__ == '__main__':
    main()
