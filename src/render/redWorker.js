// A shadow texture's one channel, taken out of its decoded image off the main
// thread: handed to the GPU as bytes, it uploads in a few milliseconds, where
// an image is first converted (up to 60 ms for a 4096 × 3000 atlas).
self.onmessage = ({ data: { id, image } }) => {
  const { width, height } = image;
  const ctx = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true });
  const red = new Uint8Array(width * height);
  const rows = 512; // at a time, to keep the four-byte copy small
  for (let y = 0; y < height; y += rows) {
    const h = Math.min(rows, height - y);
    ctx.drawImage(image, 0, y, width, h, 0, 0, width, h);
    const rgba = ctx.getImageData(0, 0, width, h).data;
    for (let i = 0, o = y * width; i < rgba.length; i += 4) red[o++] = rgba[i];
  }
  image.close();
  self.postMessage({ id, red }, [red.buffer]);
};
