const createRandom = (seed) => {
  let cursor = seed | 0;
  return () => {
    cursor = (cursor + 0x6d2b79f5) | 0;
    let mixed = Math.imul(cursor ^ (cursor >>> 15), cursor | 1);
    const folded = Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    mixed ^= mixed + folded;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 0x100000000;
  };
};

export { createRandom };
