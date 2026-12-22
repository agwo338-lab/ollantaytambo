// Fetches files whole, off the main thread: read there, a download stands
// still for as long as the thread is busy (setting up tiles, waiting for
// shader programs). Takes { url, size }, answers { url, got } now and then
// and { url, bytes } at the end, null where the file cannot be had.
self.onmessage = async ({ data: { url, size } }) => {
  let bytes = null;
  try {
    const r = await fetch(url);
    if (r.ok) {
      const whole = new Uint8Array(size), reader = r.body.getReader();
      let at = 0, told = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        whole.set(value, at);
        at += value.length;
        if (at - told > size / 100) { self.postMessage({ url, got: at }); told = at; }
      }
      if (at === size) bytes = whole.buffer;
    }
  } catch { /* null */ }
  self.postMessage({ url, bytes }, bytes ? [bytes] : []);
};
