/** Perspective mapping between photo pixels and a flat ground plane (4 point pairs). */
export type Pt = [number, number]

export function homography(src: Pt[], dst: Pt[]): number[] {
  const A: number[][] = []
  const b: number[] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v)
  }
  const n = 8
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]
    ;[b[c], b[p]] = [b[p], b[c]]
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] / A[c][c]
      for (let k = c; k < n; k++) A[r][k] -= f * A[c][k]
      b[r] -= f * b[c]
    }
  }
  const h = new Array(n).fill(0)
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r]
    for (let k = r + 1; k < n; k++) s -= A[r][k] * h[k]
    h[r] = s / A[r][r]
  }
  return [...h, 1]
}

export const apply = (h: number[], [x, y]: Pt): Pt => {
  const w = h[6] * x + h[7] * y + h[8]
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]
}

/**
 * Ground frame from the existing slab: its first edge runs along the house.
 * Ground units are feet: x along the house from corner 1, z out from the house.
 */
export function groundFrom(existing: Pt[], widthFt: number, depthFt: number) {
  const W = widthFt > 0 ? widthFt : 1, D = depthFt > 0 ? depthFt : 1
  const g: Pt[] = [[0, 0], [W, 0], [W, D], [0, D]]
  return { toGround: homography(existing, g), toPhoto: homography(g, existing) }
}
