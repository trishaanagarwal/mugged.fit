// The rent checker. Same maths as check_room in Functions/fit_rent_model.ipynb (statsmodels get_prediction, HC3).
// model.json is written by the notebook's last cell.
function checkRoom(m, room) {
  const x = m.terms.map(t => {
    if (t === "Intercept") return 1;
    const c = t.match(/^C\((\w+)\)\[T\.(.+)\]$/);
    return c ? (String(room[c[1]]) === c[2] ? 1 : 0) : Number(room[t]);
  });
  let mean = 0, varMean = 0;
  for (let i = 0; i < x.length; i++) {
    mean += x[i] * m.params[i];
    for (let j = 0; j < x.length; j++) varMean += x[i] * m.cov[i][j] * x[j];
  }
  const se = Math.sqrt(varMean + m.scale);            // prediction (obs) standard error, log scale
  const r = {
    expected: Math.exp(mean),
    low80: Math.exp(mean - m.q80 * se), high80: Math.exp(mean + m.q80 * se),
    high95: Math.exp(mean + m.q95 * se),
  };
  r.verdict = room.rent > r.high80 ? "mugged" : room.rent < r.low80 ? "bargain" : "fit";
  r.overpriced = room.rent > r.high95;               // check_room's OVERPRICED
  return r;
}
if (typeof module !== "undefined") module.exports = { checkRoom };
