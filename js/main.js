// Render icons
if (window.lucide) window.lucide.createIcons();

const RED = '#db0011';
const GREY = '#d7d8d6';

/* ---------- Mobile sidebar toggle ---------- */
const sidebar = document.getElementById('sidebar');
const menuBtn = document.getElementById('menuBtn');
if (menuBtn && sidebar) {
  menuBtn.addEventListener('click', () => sidebar.classList.toggle('is-open'));
  sidebar.querySelectorAll('.sidenav__link').forEach((l) =>
    l.addEventListener('click', () => sidebar.classList.remove('is-open'))
  );
}

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('is-show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('is-show');
    setTimeout(() => (el.hidden = true), 250);
  }, 2200);
}

/* ---------- Easing ---------- */
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

/* ---------- Count-up balances ---------- */
function fmtMoney(n, prefix) {
  const neg = n < 0;
  const s = Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (neg ? '−' : '') + prefix + s;
}
function countUp(el) {
  const target = parseFloat(el.dataset.count);
  const prefix = el.dataset.prefix || '';
  const dur = 1100;
  let start = null;
  function step(ts) {
    if (start === null) start = ts;
    const p = Math.min((ts - start) / dur, 1);
    el.textContent = fmtMoney(target * easeOut(p), prefix);
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ---------- Crisp canvas ---------- */
function setupCanvas(canvas, cssWidth, cssHeight) {
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  canvas.width = cssWidth * dpr;
  canvas.height = cssHeight * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
function roundRect(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

/* ---------- Cash flow chart data ---------- */
const FLOW_FULL = {
  labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
  in:     [4900, 5100, 4700, 5300, 5000, 5200, 4800, 5100, 5400, 5000, 5600, 5300],
  out:    [4200, 3900, 4400, 4000, 4300, 3800, 4100, 3600, 4300, 3900, 4200, 2140],
};
let flowRange = 6;
let flowGeom = null;     // bar hit-boxes for tooltip
let flowProgress = 1;    // animation 0..1

function flowSlice() {
  const n = flowRange;
  return {
    labels: FLOW_FULL.labels.slice(-n),
    in: FLOW_FULL.in.slice(-n),
    out: FLOW_FULL.out.slice(-n),
  };
}

function drawFlow() {
  const canvas = document.getElementById('flowChart');
  if (!canvas) return;
  const host = canvas.parentElement;
  const w = host.clientWidth;
  const h = 260;
  const ctx = setupCanvas(canvas, w, h);
  const data = flowSlice();
  const max = 6000;
  const padL = 46, padB = 28, padT = 10;
  const chartW = w - padL;
  const chartH = h - padB - padT;

  ctx.clearRect(0, 0, w, h);
  ctx.font = '11px ' + getComputedStyle(document.body).fontFamily;

  // gridlines + y labels
  ctx.strokeStyle = '#eee';
  ctx.fillStyle = '#6b6b6b';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const val = (max / 4) * i;
    const y = padT + chartH - (val / max) * chartH;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(w, y);
    ctx.stroke();
    ctx.textAlign = 'right';
    ctx.fillText('£' + val / 1000 + 'k', padL - 8, y + 4);
  }

  const groupW = chartW / data.labels.length;
  const barW = Math.min(15, groupW * 0.3);
  const gap = 5;
  flowGeom = [];
  ctx.textAlign = 'center';

  data.labels.forEach((m, i) => {
    const cx = padL + groupW * i + groupW / 2;
    const inH = (data.in[i] / max) * chartH * flowProgress;
    const outH = (data.out[i] / max) * chartH * flowProgress;
    const inX = cx - barW - gap / 2;
    const outX = cx + gap / 2;

    ctx.fillStyle = RED;
    roundRect(ctx, inX, padT + chartH - inH, barW, inH, 3);
    ctx.fillStyle = GREY;
    roundRect(ctx, outX, padT + chartH - outH, barW, outH, 3);

    ctx.fillStyle = '#5c5c5c';
    ctx.fillText(m, cx, h - 8);

    flowGeom.push({ cx, x0: inX, x1: outX + barW, label: m, in: data.in[i], out: data.out[i] });
  });
}

function animateFlow() {
  flowProgress = 0;
  const dur = 850;
  let start = null;
  function step(ts) {
    if (start === null) start = ts;
    flowProgress = Math.min((ts - start) / dur, 1);
    drawFlow();
    if (flowProgress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* Cash-flow tooltip */
function initFlowTooltip() {
  const canvas = document.getElementById('flowChart');
  const tip = document.getElementById('flowTip');
  if (!canvas || !tip) return;
  canvas.addEventListener('mousemove', (e) => {
    if (!flowGeom) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const hit = flowGeom.find((g) => x >= g.x0 - 4 && x <= g.x1 + 4);
    if (!hit) { tip.hidden = true; return; }
    tip.hidden = false;
    tip.style.left = hit.cx + 'px';
    tip.style.top = '8px';
    tip.innerHTML =
      `<div class="tip-label">${hit.label}</div>` +
      `<div class="tip-row"><span class="dot dot--in"></span>In <strong>£${hit.in.toLocaleString('en-GB')}</strong></div>` +
      `<div class="tip-row"><span class="dot dot--out"></span>Out <strong>£${hit.out.toLocaleString('en-GB')}</strong></div>`;
  });
  canvas.addEventListener('mouseleave', () => (tip.hidden = true));
}

/* Range toggle */
function initRangeToggle() {
  const wrap = document.getElementById('rangeToggle');
  if (!wrap) return;
  wrap.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg__btn');
    if (!btn) return;
    wrap.querySelectorAll('.seg__btn').forEach((b) => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    flowRange = parseInt(btn.dataset.range, 10);
    animateFlow();
  });
}

/* ---------- Spending donut ---------- */
const categories = [
  { name: 'Housing', amt: 820, color: '#db0011' },
  { name: 'Groceries', amt: 460, color: '#1c1c1c' },
  { name: 'Transport', amt: 320, color: '#8a8a8a' },
  { name: 'Leisure', amt: 290, color: '#e0707a' },
  { name: 'Utilities', amt: 250, color: '#c9c9c7' },
];
const donutTotal = categories.reduce((s, c) => s + c.amt, 0);
let donutGeom = [];
let donutProgress = 1;
let donutHover = -1;

function drawDonut() {
  const canvas = document.getElementById('donutChart');
  if (!canvas) return;
  const size = 180;
  const ctx = setupCanvas(canvas, size, size);
  const cx = size / 2, cy = size / 2, r = 72;

  ctx.clearRect(0, 0, size, size);
  let start = -Math.PI / 2;
  donutGeom = [];
  categories.forEach((c, idx) => {
    const angle = (c.amt / donutTotal) * Math.PI * 2 * donutProgress;
    const thick = idx === donutHover ? 32 : 26;
    ctx.beginPath();
    ctx.arc(cx, cy, r, start, start + angle);
    ctx.strokeStyle = c.color;
    ctx.lineWidth = thick;
    ctx.stroke();
    donutGeom.push({ start, end: start + angle, idx });
    start += angle;
  });
}

function animateDonut() {
  donutProgress = 0;
  const dur = 900;
  let s = null;
  function step(ts) {
    if (s === null) s = ts;
    donutProgress = Math.min((ts - s) / dur, 1);
    drawDonut();
    if (donutProgress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function initDonutHover() {
  const canvas = document.getElementById('donutChart');
  const center = document.getElementById('donutCenter');
  if (!canvas || !center) return;
  const defaultHTML = '<span>Spent</span><strong>£' + donutTotal.toLocaleString('en-GB') + '</strong>';
  center.innerHTML = defaultHTML;

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const dx = e.clientX - rect.left - 90;
    const dy = e.clientY - rect.top - 90;
    const dist = Math.hypot(dx, dy);
    let ang = Math.atan2(dy, dx);
    if (ang < -Math.PI / 2) ang += Math.PI * 2;
    let hover = -1;
    if (dist > 50 && dist < 92) {
      const g = donutGeom.find((s) => ang >= s.start && ang < s.end);
      if (g) hover = g.idx;
    }
    if (hover !== donutHover) {
      donutHover = hover;
      drawDonut();
      if (hover >= 0) {
        const c = categories[hover];
        const pct = Math.round((c.amt / donutTotal) * 100);
        center.innerHTML = `<span class="donut-cat">${c.name} · ${pct}%</span><strong>£${c.amt}</strong>`;
      } else {
        center.innerHTML = defaultHTML;
      }
    }
  });
  canvas.addEventListener('mouseleave', () => {
    if (donutHover !== -1) { donutHover = -1; drawDonut(); center.innerHTML = defaultHTML; }
  });
}

function renderCatList() {
  const ul = document.getElementById('catList');
  if (!ul) return;
  ul.innerHTML = categories
    .map(
      (c) => `<li>
        <span class="swatch" style="background:${c.color}"></span>
        <span class="cat-name">${c.name}</span>
        <span class="cat-amt">£${c.amt}</span>
      </li>`
    )
    .join('');
}

/* ---------- Transactions ---------- */
const transactions = [
  { desc: 'Tesco Superstore', icon: 'shopping-cart', cat: 'Groceries', date: '2 Jun', amt: -64.20 },
  { desc: 'Salary — Northwind Ltd', icon: 'briefcase', cat: 'Income', date: '1 Jun', amt: 3250.00 },
  { desc: 'TfL Travel', icon: 'train-front', cat: 'Transport', date: '1 Jun', amt: -18.40 },
  { desc: 'Netflix', icon: 'tv', cat: 'Leisure', date: '31 May', amt: -10.99 },
  { desc: 'British Gas', icon: 'flame', cat: 'Utilities', date: '30 May', amt: -96.50 },
  { desc: 'Transfer to Savings', icon: 'piggy-bank', cat: 'Transfer', date: '29 May', amt: -500.00 },
  { desc: 'Pret A Manger', icon: 'coffee', cat: 'Food', date: '29 May', amt: -7.85 },
  { desc: 'Amazon UK', icon: 'package', cat: 'Shopping', date: '28 May', amt: -42.30 },
];

function renderTxns(filter = '') {
  const tb = document.getElementById('txnBody');
  const empty = document.getElementById('txnEmpty');
  if (!tb) return;
  const q = filter.trim().toLowerCase();
  const rows = transactions.filter(
    (t) => !q || t.desc.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q)
  );
  if (empty) empty.hidden = rows.length > 0;
  tb.innerHTML = rows
    .map((t) => {
      const pos = t.amt > 0;
      const val = (pos ? '+' : '−') + '£' + Math.abs(t.amt).toFixed(2);
      return `<tr>
        <td><span class="txn__desc"><span class="txn__icon"><i data-lucide="${t.icon}"></i></span>${t.desc}</span></td>
        <td><span class="tag">${t.cat}</span></td>
        <td>${t.date}</td>
        <td class="txn__amt"><span class="${pos ? 'amt-pos' : 'amt-neg'}">${val}</span></td>
      </tr>`;
    })
    .join('');
  if (window.lucide) window.lucide.createIcons();
}

function initSearch() {
  const input = document.getElementById('txnSearch');
  if (!input) return;
  input.addEventListener('input', () => renderTxns(input.value));
}

/* ---------- Card freeze ---------- */
function initFreeze() {
  const btn = document.getElementById('freezeBtn');
  const card = document.getElementById('bankcard');
  if (!btn || !card) return;
  btn.addEventListener('click', () => {
    const frozen = card.classList.toggle('is-frozen');
    btn.classList.toggle('is-active', frozen);
    btn.innerHTML = frozen
      ? '<i data-lucide="snowflake"></i> Frozen'
      : '<i data-lucide="snowflake"></i> Freeze';
    if (window.lucide) window.lucide.createIcons();
    toast(frozen ? 'Card frozen — payments are blocked' : 'Card unfrozen — ready to use');
  });
}

/* ---------- Quick actions + add funds (demo toasts) ---------- */
function initButtons() {
  document.querySelectorAll('.qa').forEach((b) =>
    b.addEventListener('click', () => toast(b.textContent.trim() + ' — coming soon'))
  );
  const addBtn = document.querySelector('.btn--block');
  if (addBtn) addBtn.addEventListener('click', () => toast('Opening transfer to savings…'));
}

/* ---------- Reveal on load (staggered) ---------- */
function initReveal() {
  const items = document.querySelectorAll('.reveal');
  items.forEach((el, i) => {
    setTimeout(() => el.classList.add('is-in'), 80 * i);
  });
}

/* ---------- Goal fill ---------- */
function initGoal() {
  const fill = document.querySelector('.goal__fill');
  if (!fill) return;
  setTimeout(() => { fill.style.width = fill.dataset.fill + '%'; }, 400);
}

/* ---------- Init ---------- */
function init() {
  document.querySelectorAll('.balance-card__amount[data-count]').forEach(countUp);
  renderCatList();
  renderTxns();
  drawFlow();
  drawDonut();
  animateFlow();
  animateDonut();
  initFlowTooltip();
  initRangeToggle();
  initDonutHover();
  initSearch();
  initFreeze();
  initButtons();
  initGoal();
  initReveal();
}
init();

let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => { drawFlow(); drawDonut(); }, 150);
});
