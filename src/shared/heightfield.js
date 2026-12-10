// The terrain heightfield, sampled exactly as the terrain mesh triangulates it,
// so that anything placed with heightAt() sits on the rendered surface.

export class HeightField {
  /**
   * @param heights Float32Array, row-major, row 0 = north.
   * @param meta heightmap.json: `size` vertices a side, or `width` by `height` (a region's corridor)
   */
  constructor(heights, meta) {
    this.h = heights;
    this.n = meta.width ?? meta.size; // vertices per row
    this.rows = meta.height ?? meta.size;
    this.spacing = meta.spacing;
    this.x0 = meta.originX;
    this.z0 = meta.originZ;
  }

  at(col, row) {
    return this.h[row * this.n + col];
  }

  /** Cell containing (x, z) and the fractional position inside it. */
  cell(x, z) {
    const fx = (x - this.x0) / this.spacing;
    const fz = (z - this.z0) / this.spacing;
    const col = Math.min(this.n - 2, Math.max(0, Math.floor(fx)));
    const row = Math.min(this.rows - 2, Math.max(0, Math.floor(fz)));
    return { col, row, u: fx - col, v: fz - row };
  }

  /**
   * Height at (x, z) on the terrain mesh. Each cell is split into triangles
   * (i, i+n, i+1) and (i+1, i+n, i+n+1): u + v <= 1 is the first.
   */
  heightAt(x, z) {
    const { col, row, u, v } = this.cell(x, z);
    const h00 = this.at(col, row), h10 = this.at(col + 1, row);
    const h01 = this.at(col, row + 1), h11 = this.at(col + 1, row + 1);
    if (u + v <= 1) return h00 + u * (h10 - h00) + v * (h01 - h00);
    return h11 + (1 - u) * (h01 - h11) + (1 - v) * (h10 - h11);
  }

  /** Upward unit normal of the terrain triangle under (x, z). */
  normalAt(x, z) {
    const { col, row, u, v } = this.cell(x, z);
    const s = this.spacing;
    let dx, dz;
    if (u + v <= 1) {
      dx = (this.at(col + 1, row) - this.at(col, row)) / s;
      dz = (this.at(col, row + 1) - this.at(col, row)) / s;
    } else {
      dx = (this.at(col + 1, row + 1) - this.at(col, row + 1)) / s;
      dz = (this.at(col + 1, row + 1) - this.at(col + 1, row)) / s;
    }
    const l = Math.hypot(dx, 1, dz);
    return [-dx / l, 1 / l, -dz / l];
  }

  /** Scene x/z of a grid vertex. */
  vertex(col, row) {
    return { x: this.x0 + col * this.spacing, z: this.z0 + row * this.spacing };
  }
}
