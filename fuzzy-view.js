// Shared by fuzzy-logic.html and journal.html. All fuzzy maths comes from fuzzy.js.
const INPUTS = [
  { key: 'sanity', mu: 'muSanity', label: 'Sanity', unit: '%', min: 0, max: 100, step: 1, start: 100,
    sets: [['Low', '#f43f5e', x => trapmf(x, -1, 0, 25, 45)], ['Moderate', '#fbbf24', x => trimf(x, 30, 55, 80)], ['High', '#10b981', x => trapmf(x, 65, 85, 100, 101)]] },
  { key: 'temp', mu: 'muTemp', label: 'Temperature', unit: '°C', min: -10, max: 32, step: 0.5, start: 21,
    sets: [['Cold', '#38bdf8', x => trapmf(x, -15, -10, 0, 6)], ['Warm', '#34d399', x => trimf(x, 3, 15, 24)], ['Hot', '#f97316', x => trapmf(x, 21, 26, 35, 40)]] },
  { key: 'emf', mu: 'muEMF', label: 'EMF', unit: 'mG', min: 0, max: 5.5, step: 0.1, start: 1.2,
    sets: [['Low', '#38bdf8', x => trapmf(x, -1, 0, 1.8, 2.6)], ['Medium', '#fbbf24', x => trimf(x, 2.0, 3.1, 4.1)], ['High', '#f43f5e', x => trapmf(x, 3.6, 4.3, 5.5, 6.0)]] },
  { key: 'orbs', mu: 'muOrbs', label: 'Ghost Orbs', unit: '', min: 0, max: 1, step: 0.01, start: 0,
    sets: [['Absent', '#94a3b8', x => trapmf(x, -0.1, 0, 0.14, 0.28)], ['Faint', '#c084fc', x => trimf(x, 0.22, 0.48, 0.74)], ['Clear', '#34d399', x => trapmf(x, 0.68, 0.84, 1.0, 1.1)]] },
  { key: 'flower', mu: 'muFlower', label: 'Spirit Flower', unit: '%', min: 0, max: 100, step: 1, start: 100,
    sets: [['Withered', '#f43f5e', x => trapmf(x, -1, 0, 22, 42)], ['Wilting', '#fbbf24', x => trimf(x, 28, 52, 76)], ['Live', '#10b981', x => trapmf(x, 62, 82, 100, 101)]] }
];

const OUTPUT_SETS = [
  ['Dormant', '#38bdf8', x => trapmf(x, -1, 0, 20, 40)],
  ['Agitated', '#fbbf24', x => trimf(x, 30, 50, 70)],
  ['Hunting', '#f43f5e', x => trapmf(x, 60, 80, 100, 101)]
];

// Readings travel between pages in the address bar, so this also works by double-click.
const readings = {};
const params = new URLSearchParams(location.search);
INPUTS.forEach(i => {
  const v = params.has(i.key) ? Number(params.get(i.key)) : i.start;
  readings[i.key] = Number.isFinite(v) ? Math.min(i.max, Math.max(i.min, v)) : i.start;
});

const currentState = () => computeFuzzyState({
  sanity: readings.sanity, currentTemp: readings.temp, currentEMF: readings.emf,
  currentOrbs: readings.orbs, flowerHealth: readings.flower
});

const readingsQuery = () => '?' + new URLSearchParams(readings).toString();

// The term with the highest degree, e.g. "High"
const topTerm = (input, state) => {
  const degrees = Object.values(state[input.mu]);
  return input.sets[degrees.indexOf(Math.max(...degrees))][0];
};

function buildSliders(container, onChange) {
  container.innerHTML = INPUTS.map(i => `
    <label class="flex items-center gap-2 text-xs">
      <span class="w-28 shrink-0">${i.label}${i.unit ? ` (${i.unit})` : ''}</span>
      <input type="range" data-key="${i.key}" min="${i.min}" max="${i.max}" step="${i.step}" value="${readings[i.key]}" class="flex-1 min-w-0 accent-amber-400">
      <span id="val-${i.key}" class="w-10 text-right font-mono">${readings[i.key]}</span>
    </label>`).join('');
  container.addEventListener('input', e => {
    const key = e.target.dataset.key;
    readings[key] = Number(e.target.value);
    document.getElementById('val-' + key).textContent = e.target.value;
    history.replaceState(null, '', readingsQuery() + location.hash);
    onChange();
  });
}

function drawChart(canvas, min, max, value, sets, clip) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const px = x => ((x - min) / (max - min)) * w;
  const py = mu => h - 4 - mu * (h - 10);
  ctx.clearRect(0, 0, w, h);

  if (clip) { // clipped and combined output shape
    ctx.fillStyle = 'rgba(52, 211, 153, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, py(0));
    for (let x = min; x <= max; x++) ctx.lineTo(px(x), py(Math.max(...sets.map(s => Math.min(clip[s[0]], s[2](x))))));
    ctx.lineTo(w, py(0));
    ctx.fill();
  }

  ctx.lineWidth = 2;
  sets.forEach(([, color, fn]) => {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (let i = 0; i <= w; i += 2) ctx.lineTo(i, py(fn(min + (i / w) * (max - min))));
    ctx.stroke();
  });

  if (value === null) return;
  const cx = Math.min(w - 2, Math.max(2, px(value)));
  ctx.strokeStyle = '#fbbf24';
  ctx.setLineDash([3, 3]);
  ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h); ctx.stroke();
  ctx.setLineDash([]);
}
