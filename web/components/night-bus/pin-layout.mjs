// All units are CSS pixels. Anchors are immutable projected coordinates.
const halfW = 42, halfH = 22, gap = 2.5, attribution = 30;
const offsets = [];
for (const r of [38, 58, 76, 101, 130, 166, 212, 270]) {
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12;
    offsets.push([Math.round(Math.sin(a) * r), -Math.round(Math.cos(a) * r)]);
  }
}

// Segment vs. padded rectangle. a.x and a.y are the button centre, so the
// midpoint is (a.x - a.dx/2, a.y - a.dy/2). Test both axes and the normal.
// Unlike sampling along a stem this catches even a corner clipped by a short line.
function hits(a, b) {
  const w = halfW + gap, h = halfH + gap;
  const x = b.x - a.x, y = b.y - a.y;
  return Math.abs(2 * x + a.dx) <= Math.abs(a.dx) + 2 * w &&
    Math.abs(2 * y + a.dy) <= Math.abs(a.dy) + 2 * h &&
    Math.abs(a.dx * y - a.dy * x) <= w * Math.abs(a.dy) + h * Math.abs(a.dx);
}

function conflicts(a, b) {
  if (Math.abs(a.x - b.x) < halfW * 2 + gap && Math.abs(a.y - b.y) < halfH * 2 + gap) return true;
  if (hits(a, b) || hits(b, a)) return true;
  // Avoid interleaving two stems even if both buttons would be clear.
  const d = a.dx * b.dy - a.dy * b.dx;
  if (!d) return false;
  const x = a.x - b.x, y = a.y - b.y;
  const s = (x * b.dy - y * b.dx) / d, t = (x * a.dy - y * a.dx) / d;
  return s > 0 && s < 1 && t > 0 && t < 1;
}

function candidates(p, dots, w, h) {
  const minX = halfW + gap, maxX = w - minX;
  const minY = halfH + gap, maxY = h - halfH - attribution;
  const options = [];
  if (maxX < minX || maxY < minY) return options;
  function add(x, y, edge = false) {
    const dx = x - p.x, dy = y - p.y;
    const length = Math.sqrt(dx * dx + dy * dy);
    // Prefer anchor-relative positions over slots fixed to the viewport.
    let cost = length + (edge ? 14 : 0);
    for (const q of dots) {
      if (Math.abs(x - q.x) < halfW + 11 && Math.abs(y - q.y) < halfH + 11) return;
      if (q === p) continue;
      const u = q.x - p.x, v = q.y - p.y;
      // Prefer a short stem directed away from nearby dots.
      if (u * dx + v * dy > 0 && u*u + v*v < length*length)
        cost += Math.max(0, 13 - Math.abs(u * dy - v * dx) / length) * 5;
    }
    options.push({x, y, dx, dy, cost, edge, index:p.index});
  }
  for (const [dx, dy] of offsets) {
    const x = p.x + dx, y = p.y + dy;
    if (x >= minX && x <= maxX && y >= minY && y <= maxY) add(x, y);
  }
  // Extra, evenly spaced edge slots when a cluster is panned into a corner.
  const cols = Math.max(1, Math.floor((maxX - minX) / (halfW * 2 + gap)));
  const rows = Math.max(1, Math.floor((maxY - minY) / (halfH * 2 + gap)));
  for (let i = 0; i <= cols; i += .5) {
    const x = minX + i * (maxX - minX) / cols;
    add(x, minY, true);
    add(x, maxY, true);
  }
  for (let i = .5; i < rows; i += .5) {
    const y = minY + i * (maxY - minY) / rows;
    add(minX, y, true);
    add(maxX, y, true);
  }
  return options.sort((a, b) => a.cost - b.cost);
}

// Output order matches the input. Null hides the entire marker, compact keeps
// the real dot visible and leaves selection available via the stop list.
export function place(points, w, h, activeIndex = -1) {
  const result = points.map(() => null), dots = [];
  points.forEach(({x, y}, index) => {
    if (x >= 0 && x <= w && y >= 0 && y <= h) {
      dots.push({x, y, index});
      result[index] = {compact:true, dx:0, dy:0};
    }
  });
  const pool = dots.map(p => candidates(p, dots, w, h)).filter(options => options.length);
  const chosen = [];
  let best = [], budget, priority = -1;
  function search(remaining) {
    if (chosen.length > best.length) best = chosen.slice();
    if (!remaining.length || budget < 0) return;
    // Keep a stable order while panning. Only move a stop ahead of others
    // when it has few options left or needs its selection restored.
    let first = 0;
    for (let i = 0; i < remaining.length; i++) {
      if (!chosen.length && remaining[i][0].index === priority) { first = i; break; }
      if (remaining[i].length < 6 && remaining[i].length < remaining[first].length) first = i;
    }
    const options = remaining[first], others = remaining.filter((_, i) => i !== first);
    for (const a of options) {
      if (budget < 0 || best.length === pool.length) return;
      const next = [];
      for (const other of others) {
        budget -= other.length;
        const viable = other.filter(b => !conflicts(a, b));
        if (viable.length) next.push(viable);
      }
      if (chosen.length + 1 + next.length <= best.length) continue;
      chosen.push(a);
      search(next);
      chosen.pop();
    }
  }
  function attempt() {
    // Bound work per drag frame. A second, narrower search fans the stems
    // out to perimeter slots if short stems blocked a dense cluster.
    budget = 25000;
    search(pool);
    if (best.length < pool.length) {
      budget = 50000;
      const edges = pool.map(options => options.filter(o => o.edge)).filter(options => options.length);
      if (priority < 0 || edges.some(options => options[0].index === priority)) search(edges);
    }
  }
  attempt();
  // Tapping an already visible button should not rearrange the other labels.
  if (pool.some(options => options[0].index === activeIndex) && !best.some(o => o.index === activeIndex)) {
    best = [];
    priority = activeIndex;
    attempt();
  }
  for (const {index, dx, dy} of best) result[index] = {dx, dy};
  return result;
}
