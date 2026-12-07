// Opens a remote GeoTIFF (cloud-optimised) with HTTP range requests made by
// curl, which honours HTTPS_PROXY where Node's fetch does not by default.

import { execFile } from 'node:child_process';
import { BaseClient, BaseResponse, fromCustomClient } from 'geotiff';

class CurlResponse extends BaseResponse {
  constructor(status, headers, data) {
    super();
    this._status = status;
    this._headers = headers;
    this._data = data;
  }

  get status() { return this._status; }

  getHeader(name) { return this._headers[name.toLowerCase()]; }

  async getData() {
    return this._data.buffer.slice(this._data.byteOffset, this._data.byteOffset + this._data.byteLength);
  }
}

/** Runs curl (GET) and returns { status, headers, body } of the final response. */
export function curl(url, extraArgs = []) {
  return new Promise((resolve, reject) => {
    execFile('curl', ['-sS', '-L', '--retry', '3', '-D', '-', ...extraArgs, url],
      { encoding: 'buffer', maxBuffer: 1 << 30 }, (err, stdout, stderr) => {
        if (err) return reject(new Error(`curl ${url}: ${stderr}`));
        // Header blocks (one per redirect or proxy CONNECT) precede the body.
        let pos = 0, status = 0, headers = {};
        while (stdout.subarray(pos, pos + 5).toString() === 'HTTP/') {
          const end = stdout.indexOf('\r\n\r\n', pos);
          const lines = stdout.subarray(pos, end).toString().split('\r\n');
          status = Number(lines[0].split(' ')[1]);
          headers = {};
          for (const l of lines.slice(1)) {
            const i = l.indexOf(':');
            headers[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim();
          }
          pos = end + 4;
        }
        resolve({ status, headers, body: stdout.subarray(pos) });
      });
  });
}

class CurlClient extends BaseClient {
  async request({ headers = {} } = {}) {
    const args = Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]);
    // Object stores throttle bursts of range requests; retry with backoff.
    for (let attempt = 0; ; attempt++) {
      let r = null;
      try { r = await curl(this.url, args); } catch (err) { if (attempt >= 5) throw err; }
      if (r && (r.status < 500 && r.status !== 429 || attempt >= 5)) {
        return new CurlResponse(r.status, r.headers, r.body);
      }
      await new Promise((ok) => setTimeout(ok, 1000 * 2 ** attempt));
    }
  }
}

/** A GeoTIFF read lazily over HTTP, in blocks of `blockSize` bytes. */
export function openRemoteTiff(url, { blockSize = 1 << 20 } = {}) {
  return fromCustomClient(new CurlClient(url), { blockSize, cacheSize: 200 });
}
