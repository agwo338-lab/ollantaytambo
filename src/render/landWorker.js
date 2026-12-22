// Draws the landscape's patterns (landMaps.js) off the main thread, a layer at a time.
import { drawCanopy, drawLeaves, drawRelief, drawRock } from './landMaps.js';

self.onmessage = ({ data: { sun, size } }) => {
  const send = (layer, { data, ...rest }) => self.postMessage({ layer, data, ...rest }, [data.buffer]);
  send(0, drawCanopy(sun, size));
  send(2, drawRelief(size));
  send(1, drawRock(size));
  send(3, drawLeaves(size));
  self.postMessage({ done: true });
};
