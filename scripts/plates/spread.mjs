// Grows (on = 1) or shrinks (on = 0) a 0/1 mask by r pixels
export function spread(m, w, h, r, on) {
  for (const [du, n, len, line] of [[1, h, w, w], [w, w, h, 1]]) {
    const o = m.slice()
    for (let a = 0; a < n; a++) for (let b = 0; b < len; b++) {
      const i = a * line + b * du
      if (m[i] === on) for (let c = Math.max(0, b - r); c <= Math.min(len - 1, b + r); c++) o[a * line + c * du] = on
    }
    m = o
  }
  return m
}
