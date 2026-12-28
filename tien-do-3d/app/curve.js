// Biểu đồ kế hoạch / thực tế / dự báo dùng chung cho màn 3D và màn mặt bằng.
window.Curve = function (E, COL, o) {
  const { W, d0, d1, now, first, curve, day } = o, H = o.H || 104, a = 34, b = 8, t = 8, B = 20, n = d1 - d0, X = d => a + (d - d0) / n * (W - a - b), Y = v => t + (1 - v) * (H - t - B);
  const path = (i, f) => curve.filter(f).map((c, k) => (k ? "L" : "M") + X(c[0]).toFixed(1) + " " + Y(c[i]).toFixed(1)).join(""); let g = "";
  for (const v of [0, .5, 1]) g += `<line x1="${a}" x2="${W - b}" y1="${Y(v)}" y2="${Y(v)}" stroke="#e1e7ec"/><text x="${a - 5}" y="${Y(v) + 4}" text-anchor="end">${v * 100}%</text>`;
  let last = -99; for (let d = d0; d <= d1; d++) { const q = new Date(d * 864e5); if (q.getUTCDate() === 1 && X(d) - last > 44) { last = X(d); g += `<line x1="${X(d)}" x2="${X(d)}" y1="${t}" y2="${H - B}" stroke="#e1e7ec"/><text x="${X(d) + 2}" y="${H - 6}">T${q.getUTCMonth() + 1}/${String(q.getUTCFullYear()).slice(2)}</text>`; } }
  g += `<path d="${path(1, () => 1)}" fill="none" stroke="#7a8da1" stroke-width="2"/><path d="${path(2, c => c[0] <= first)}" fill="none" stroke="${COL.doing}" stroke-width="2" opacity=".4"/><path d="${path(2, c => c[0] >= first && c[0] <= now)}" fill="none" stroke="${COL.doing}" stroke-width="2.5"/><path d="${path(2, c => c[0] >= now)}" fill="none" stroke="${COL.late}" stroke-width="2" stroke-dasharray="5 4"/>`;
  if (!o.H) g += `<text x="${a + 8}" y="${t + 10}"><tspan fill="#5f7286">Kế hoạch</tspan><tspan dx="10" fill="${COL.doing}">Thực tế</tspan><tspan dx="10" fill="${COL.late}">Dự báo</tspan></text>`;
  g += `<g id="hd" transform="translate(${X(day)})"><line y1="2" y2="${H - B}" stroke="#1d4971" stroke-width="2"/><circle cy="${H - B}" r="6" fill="#1d4971"/></g>`;
  return { X, gx: { a, w: W - a - b }, html: `<svg viewBox="0 0 ${W} ${H}" role="slider" tabindex="0" aria-label="Ngày đang xem" aria-valuemin="${d0}" aria-valuemax="${d1}" aria-valuenow="${day}" aria-valuetext="${E.vn(day)}">${g}</svg>` };
};
