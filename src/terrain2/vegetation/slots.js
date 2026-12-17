// Ranges of an instance buffer handed out to chunks (./index.js, the far
// level): each chunk keeps its range while it is drawn, so a chunk that
// joins or leaves writes and uploads only its own instances. First fit over
// a sorted list of free ranges, merged with their neighbours when freed;
// what lies between used ranges below `end` is drawn as dead instances.
// Pure.

export function createSlots(capacity) {
  let free = capacity > 0 ? [[0, capacity]] : []; // [start, length], sorted by start, never touching
  let used = 0;
  return {
    get capacity() { return capacity; },
    get used() { return used; },
    /** The end of the last used range: the instances to draw. */
    get end() {
      const last = free[free.length - 1];
      return last && last[0] + last[1] === capacity ? last[0] : capacity;
    },
    /** A range of n (> 0) instances: its start, or -1 if none is free that long. */
    alloc(n) {
      for (let i = 0; i < free.length; i++) {
        const f = free[i];
        if (f[1] < n) continue;
        const start = f[0];
        if (f[1] === n) free.splice(i, 1);
        else { f[0] += n; f[1] -= n; }
        used += n;
        return start;
      }
      return -1;
    },
    /** Gives back [start, start + n) (part of a used range, or all of it). */
    free(start, n) {
      if (n <= 0) return;
      let i = 0;
      while (i < free.length && free[i][0] < start) i++;
      const prev = free[i - 1], next = free[i];
      if ((prev && prev[0] + prev[1] > start) || (next && start + n > next[0]) || start < 0 || start + n > capacity) throw new Error(`slots: freeing ${start}+${n}, not in use`);
      used -= n;
      if (prev && prev[0] + prev[1] === start) {
        prev[1] += n;
        if (next && prev[0] + prev[1] === next[0]) { prev[1] += next[1]; free.splice(i, 1); }
      } else if (next && start + n === next[0]) { next[0] = start; next[1] += n; }
      else free.splice(i, 0, [start, n]);
    },
    /** Takes `more` instances on at the end (the buffer grew). */
    grow(more) {
      const last = free[free.length - 1];
      if (last && last[0] + last[1] === capacity) last[1] += more;
      else free.push([capacity, more]);
      capacity += more;
    },
    /** Every range free again. */
    clear() { free = capacity > 0 ? [[0, capacity]] : []; used = 0; },
  };
}
