"""SplitMix64 RNG shared with web/engine.js for bit-identical stations."""

from __future__ import annotations


MASK64 = 0xFFFFFFFFFFFFFFFF
GOLDEN = 0x9E3779B97F4A7C15
MIX1 = 0xBF58476D1CE4E5B9
MIX2 = 0x94D049BB133111EB
TWO53 = 9007199254740992.0


class SeededRng:
    """Deterministic 64-bit generator. Same seed yields the same stream in JS."""

    __slots__ = ("state",)

    def __init__(self, seed: int) -> None:
        state = int(seed) & MASK64
        self.state = GOLDEN if state == 0 else state

    def next_u64(self) -> int:
        self.state = (self.state + GOLDEN) & MASK64
        z = self.state
        z = ((z ^ (z >> 30)) * MIX1) & MASK64
        z = ((z ^ (z >> 27)) * MIX2) & MASK64
        return z ^ (z >> 31)

    def random(self) -> float:
        return (self.next_u64() >> 11) / TWO53

    def uniform(self, low: float, high: float) -> float:
        return low + (high - low) * self.random()

    def randrange(self, start: int, stop: int | None = None) -> int:
        if stop is None:
            start, stop = 0, start
        span = int(stop) - int(start)
        if span <= 0:
            raise ValueError("empty range")
        return int(start) + int(self.random() * span)

    def randint(self, low: int, high: int) -> int:
        return self.randrange(low, high + 1)

    def choice(self, seq):
        return seq[self.randrange(0, len(seq))]

    def sample(self, population, k: int):
        pool = list(population)
        count = len(pool)
        if k > count:
            raise ValueError("sample larger than population")
        picked: list = []
        for index in range(k):
            swap = index + self.randrange(0, count - index)
            pool[index], pool[swap] = pool[swap], pool[index]
            picked.append(pool[index])
        return picked
