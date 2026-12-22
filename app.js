'use strict';
/* EcoGhar – save money and help the planet at home.
   Data is stored in this browser (localStorage). An optional demo account syncs it online (see README.md). */

const KEY = 'ecoghar.v1';
const DEMO = new URLSearchParams(location.search).has('demo');
const DEMO_HREF = location.pathname + '?demo=1#home'; // sample data, never saved
const EXIT_HREF = location.pathname + '#home';         // back to your own data
const DEFAULT_PRICE = 8; // ₹ per unit, used only until the family enters a bill that shows units
const DEFAULT_UNITS = 250; // units a month: the middle answer (median) in my survey, used when no bill is entered

/* ============================================================ content */
const CHALLENGES = [
  { id: 'lights', area: 'electricity', title: 'Lights-off champions', desc: 'Switch off every light and fan when you leave a room, all month.' },
  { id: 'standby', area: 'electricity', title: 'No standby', desc: 'Switch the TV, set-top box and chargers off at the plug every night.' },
  { id: 'taps', area: 'water', title: 'Leak hunters', desc: 'Find and fix every leaking tap or pipe at home.' },
  { id: 'bucket', area: 'water', title: 'Bucket bath month', desc: 'Use a bucket instead of a shower for the whole month.' },
  { id: 'compost', area: 'waste', title: 'Compost crew', desc: 'Put vegetable peels into a compost pot instead of the bin.' },
  { id: 'clothbag', area: 'waste', title: 'No plastic bags', desc: 'Carry cloth bags for all your shopping this month.' },
];

const TIPS = {
  electricity: [
    'Switch off lights and fans when you leave a room.',
    'Switch appliances off at the plug instead of leaving them on standby.',
    'Use daylight instead of lights during the day.',
    'Set the AC to 24°C and use a fan with it.',
    'Switch the geyser off as soon as the water is hot.',
  ],
  water: [
    'Fix leaking taps quickly. A small drip wastes a lot of water over a month.',
    'Turn off the tap while brushing your teeth.',
    'Use a bucket instead of a shower.',
    'Collect RO waste water for mopping and watering plants.',
    'Wash clothes in full loads only.',
  ],
  waste: [
    'Keep separate bins for wet and dry waste.',
    'Compost vegetable peels and other wet waste.',
    'Carry your own cloth bag when shopping.',
    'Sell newspapers, cardboard and bottles to the kabadiwala instead of throwing them away.',
    'Give away old clothes, books and toys instead of throwing them out.',
  ],
};

/* Habit check (onboarding). */
const HABIT_QS = [
  { group: 'electricity', id: 'lights', q: 'When you leave a room, do you switch off the lights and fans?', opts: [['always', 'Always'], ['sometimes', 'Sometimes'], ['rarely', 'Rarely']] },
  { group: 'electricity', id: 'standby', q: 'At night, are the TV, set-top box and chargers switched off at the plug?', opts: [['yes', 'Yes'], ['sometimes', 'Sometimes'], ['no', 'No, they stay on standby']] },
  { group: 'electricity', id: 'bulbs', q: 'What lights do you mostly use?', opts: [['led', 'LED'], ['mix', 'A mix'], ['old', 'Old tube lights or bulbs']] },
  { group: 'electricity', id: 'ac', q: 'Do you use an AC? What temperature is it usually set to?', opts: [['none', 'No AC'], ['24', '24°C or higher'], ['22', '22–23°C'], ['21', '21°C or lower']] },
  { group: 'electricity', id: 'geyser', q: 'Do you have a geyser (water heater)?', opts: [['none', 'No geyser'], ['off', 'Yes, switched off after use'], ['on', 'Yes, often left on']] },
  { group: 'electricity', id: 'solar', q: 'Does your home have rooftop solar panels?', opts: [['yes', 'Yes'], ['no', 'No']] },
  { group: 'water', id: 'brush', q: 'While brushing your teeth, is the tap…', opts: [['off', 'Turned off'], ['on', 'Left running']] },
  { group: 'water', id: 'bath', q: 'How do most people in your home bathe?', opts: [['bucket', 'Bucket'], ['shower', 'Shower'], ['tub', 'Bathtub']] },
  { group: 'water', id: 'leaks', q: 'Are there any leaking taps or pipes at home right now?', opts: [['none', 'None'], ['one', 'One'], ['many', 'More than one']] },
  { group: 'water', id: 'ro', q: 'Do you have an RO water purifier? Where does its waste water go?', opts: [['none', 'No RO'], ['reuse', 'We reuse it'], ['drain', 'Down the drain']] },
  { group: 'water', id: 'laundry', q: 'How are clothes washed?', opts: [['full', 'Machine, full loads'], ['half', 'Machine, often half loads'], ['hand', 'By hand']] },
  { group: 'gas', id: 'cooking', q: 'When cooking, do you use a pressure cooker and cover pans with lids?', opts: [['always', 'Always'], ['sometimes', 'Sometimes'], ['rarely', 'Rarely']] },
  { group: 'waste', id: 'segregate', q: 'Do you keep wet and dry waste separate?', opts: [['always', 'Always'], ['sometimes', 'Sometimes'], ['no', 'No']] },
  { group: 'waste', id: 'compost', q: 'Do you compost vegetable peels and other wet waste?', opts: [['yes', 'Yes'], ['no', 'No']] },
  { group: 'waste', id: 'bags', q: 'When shopping, do you carry your own bag?', opts: [['yes', 'Always'], ['sometimes', 'Sometimes'], ['no', 'No, we take or buy bags']] },
  { group: 'waste', id: 'scrap', q: 'Do you sell old newspapers, cardboard and bottles to the kabadiwala?', opts: [['yes', 'Yes'], ['no', 'No, we throw them away']] },
];

const STEPS = [
  { title: 'Your home' },
  { title: 'Electricity habits', icon: 'zap', tone: 'amber', groups: ['electricity'] },
  { title: 'Water habits', icon: 'droplet', tone: 'blue', groups: ['water'] },
  { title: 'Kitchen and waste', icon: 'flame', tone: 'red', groups: ['gas', 'waste'] },
];

/* Money leaks: rough monthly savings if a habit is fixed, from simple typical-use assumptions.
   They are always shown to families as estimates; real savings come from the monthly check-ins.
   unit: kwh (units of electricity), litresPerPerson, litres, gasShare (share of gas spend), rupees */
const LEAKS = [
  { id: 'lights', habit: 'lights', when: { sometimes: 4, rarely: 8 }, unit: 'kwh', title: 'Lights and fans left on', fix: 'Switch them off every time you leave a room.' },
  { id: 'standby', habit: 'standby', when: { sometimes: 3, no: 6 }, unit: 'kwh', title: 'Appliances on standby', fix: 'Switch off the TV, set-top box and chargers at the plug at night.' },
  { id: 'bulbs', habit: 'bulbs', when: { mix: 5, old: 10 }, unit: 'kwh', title: 'Old tube lights and bulbs', fix: 'Replace them with LEDs, starting with the lights used most.' },
  { id: 'ac', habit: 'ac', when: { 22: 12, 21: 25 }, unit: 'kwh', title: 'AC set too cold', fix: 'Set the AC to 24°C and use a fan with it.' },
  { id: 'geyser', habit: 'geyser', when: { on: 15 }, unit: 'kwh', title: 'Geyser left on', fix: 'Switch it off as soon as the water is hot.' },
  { id: 'brush', habit: 'brush', when: { on: 240 }, unit: 'litresPerPerson', title: 'Tap running while brushing', fix: 'Turn the tap off while brushing.' },
  { id: 'bath', habit: 'bath', when: { shower: 1200, tub: 1500 }, unit: 'litresPerPerson', title: 'Showers and baths', fix: 'Use a bucket for bathing.' },
  { id: 'leaks', habit: 'leaks', when: { one: 450, many: 900 }, unit: 'litres', title: 'Leaking taps and pipes', fix: 'Get them fixed. A plumber visit pays for itself.' },
  { id: 'ro', habit: 'ro', when: { drain: 600 }, unit: 'litres', title: 'RO waste water down the drain', fix: 'Collect it in a bucket for mopping and plants.' },
  { id: 'laundry', habit: 'laundry', when: { half: 300 }, unit: 'litres', kwh: 2, title: 'Half-load washing', fix: 'Run the washing machine only when it is full.' },
  { id: 'cooking', habit: 'cooking', when: { sometimes: 0.05, rarely: 0.1 }, unit: 'gasShare', title: 'Cooking without lids or a cooker', fix: 'Use a pressure cooker and cover pans with lids.' },
  { id: 'scrap', habit: 'scrap', when: { no: 100 }, unit: 'rupees', title: 'Scrap thrown away', fix: 'Sell newspapers, cardboard and bottles to the kabadiwala.' },
  { id: 'bags', habit: 'bags', when: { sometimes: 15, no: 30 }, unit: 'rupees', title: 'Buying carry bags', fix: 'Keep a cloth bag in every school bag and handbag.' },
];

/* Typical wattage and hours a day. Families should check the label on their own appliance. */
const APPLIANCES = [
  ['Ceiling fan', 75, 10], ['BLDC fan', 30, 10], ['LED bulb', 9, 6], ['Old tube light (with choke)', 50, 6],
  ['AC (1.5 ton)', 1500, 6], ['Geyser', 2000, 1], ['Fridge (average)', 50, 24], ['TV', 80, 4],
  ['Washing machine', 500, 1], ['Iron', 1000, 0.5], ['Water pump', 750, 1], ['Laptop', 60, 4],
  ['Wi-Fi router', 10, 24], ['Microwave', 1200, 0.3],
];
const UPGRADES = [
  ['Old tube light → LED tube light', 50, 20, 6], ['Ordinary bulb → LED bulb', 60, 9, 6],
  ['Ordinary fan → BLDC fan', 75, 30, 10], ['Something else', '', '', ''],
];

const BADGES = [
  { id: 'first', ic: 'sprout', c1: '#81C784', c2: '#2E7D32', name: 'First step', desc: 'Complete your first check-in' },
  { id: 'three', ic: 'calendar', c1: '#64B5F6', c2: '#1565C0', name: 'Habit builder', desc: 'Track 3 months' },
  { id: 'saver', ic: 'coins', c1: '#FFD54F', c2: '#F57F17', name: 'Money saver', desc: 'Save money compared to your first month' },
  { id: 'save1000', ic: 'rupee', c1: '#FFCA28', c2: '#E65100', name: '₹1,000 club', desc: 'Save ₹1,000 in total' },
  { id: 'goal', ic: 'flag', c1: '#BA68C8', c2: '#6A1B9A', name: 'Goal reached', desc: 'Reach your savings goal' },
  { id: 'fixer', ic: 'wrench', c1: '#90A4AE', c2: '#37474F', name: 'Leak fixer', desc: 'Fix 3 money leaks' },
  { id: 'scrap', ic: 'package', c1: '#BCAAA4', c2: '#5D4037', name: 'Scrap seller', desc: 'Earn money by selling scrap' },
  { id: 'improver', ic: 'trending', c1: '#4DB6AC', c2: '#00695C', name: 'Improver', desc: 'Raise your eco-score from last month' },
  { id: 'green', ic: 'home', c1: '#AED581', c2: '#33691E', name: 'Green home', desc: 'Get an eco-score of 80 or more' },
  { id: 'segstar', ic: 'recycle', c1: '#66BB6A', c2: '#1B5E20', name: 'Segregation star', desc: 'Segregate waste for 3 months' },
  { id: 'challenger', ic: 'target', c1: '#FF8A65', c2: '#D84315', name: 'Challenger', desc: 'Complete a family challenge' },
  { id: 'champion', ic: 'trophy', c1: '#FFD54F', c2: '#FF6F00', name: 'Champion', desc: 'Complete 3 family challenges' },
];

/* ============================================================ helpers */
function $(sel, root) { return (root || document).querySelector(sel); }
function fmt(n) { return Math.round(n).toLocaleString('en-IN'); }
function rupees(n) { return '₹' + Math.round(Math.abs(n)).toLocaleString('en-IN'); }
function price2(n) { return '₹' + (Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
function isMonth(s) { return typeof s === 'string' && /^\d{4}-\d{2}$/.test(s); }
function optNum(v) {
  if (v === null || v === undefined || String(v).trim() === '') return null;
  const n = Number(v);
  return isFinite(n) && n >= 0 ? n : null;
}
function val(v) { return v === null || v === undefined ? '' : v; }
function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function thisMonth() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function addMonths(ym, k) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + k, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function daysIn(ym) { const [y, m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); }
function monthLabel(ym, long) {
  const [y, m] = ym.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleString('en-IN', long ? { month: 'long', year: 'numeric' } : { month: 'short' });
}
function sorted() { return state.months.slice().sort((a, b) => a.month.localeCompare(b.month)); }
function challengeById(id) { return CHALLENGES.find((c) => c.id === id); }
function toast(msg) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

/* ============================================================ state */
let state;
let draft = null; // habit check in progress

function blank() {
  return { setup: null, habits: null, leaksFixed: {}, goal: null, months: [], challenge: null, updatedAt: 0 };
}
function validMonth(m) { return m && isMonth(m.month) && isFinite(m.elec) && isFinite(m.waterL) && isFinite(m.bags); }
function normalize(s) {
  if (!s || typeof s !== 'object') return blank();
  return {
    setup: s.setup && typeof s.setup === 'object' ? s.setup : null,
    habits: s.habits && typeof s.habits === 'object' ? s.habits : null,
    leaksFixed: s.leaksFixed && typeof s.leaksFixed === 'object' ? s.leaksFixed : {},
    goal: s.goal && s.goal.amount > 0 ? { name: String(s.goal.name || 'Our goal').slice(0, 40), amount: Number(s.goal.amount) } : null,
    months: Array.isArray(s.months) ? s.months.filter(validMonth) : [],
    challenge: s.challenge || null,
    updatedAt: Number(s.updatedAt) || 0,
  };
}
function load() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return blank(); }
}
function save() {
  if (DEMO) return;
  state.updatedAt = Date.now();
  localStorage.setItem(KEY, JSON.stringify(state));
  Sync.push();
}
function needsOnboarding() { return !state.setup || !state.habits; }

/* ============================================================ eco-score
   Out of 100: electricity 40, water 30, waste 30 (20 for bags + 10 for segregating).
   Each part starts from a base value. Using less than last month raises it (a 15% cut or more
   gives full marks); using more lowers it (a 30% rise or more gives zero). */
function part(max, base, cur, prev) {
  if (prev == null || prev <= 0) return base;
  const cut = ((prev - cur) / prev) * 100;
  return cut >= 0 ? base + (max - base) * Math.min(1, cut / 15) : base * Math.max(0, 1 + cut / 30);
}
function scoreList() {
  const M = sorted();
  return M.map((m, i) => {
    const p = M[i - 1];
    const e = part(40, 25, m.elec, p && p.elec);
    const w = part(30, 18, m.waterL, p && p.waterL);
    const b = part(20, 10, m.bags, p && p.bags) + (m.seg ? 10 : 0);
    return { m, p, e, w, b, total: Math.round(e + w + b) };
  });
}
function verdict(score) {
  if (score >= 80) return 'Green home! 🌿';
  if (score >= 60) return 'Good going 👍';
  if (score >= 40) return 'Getting there';
  return 'Room to improve';
}

/* ============================================================ money */
function elecPrice() { return (state.setup && state.setup.elecPrice) || DEFAULT_PRICE; }
function spendOf(m) {
  const s = state.setup || {};
  const elec = m.elecBill != null ? m.elecBill : m.elec * elecPrice();
  const water = m.waterBill != null ? m.waterBill : (s.waterPrice ? (m.waterL / 1000) * s.waterPrice : (s.waterBill || 0));
  const gas = m.gas != null ? m.gas : (s.gasSpend || 0);
  return { elec, water, gas, total: elec + water + gas, scrap: m.scrap || 0 };
}
/* Money saved by using less: units saved × price, plus metered water and gas (when both months have it). */
function moneyBetween(older, newer) {
  if (!older || !newer) return 0;
  const s = state.setup || {};
  let v = (older.elec - newer.elec) * elecPrice();
  if (s.waterPrice) v += ((older.waterL - newer.waterL) / 1000) * s.waterPrice;
  if (older.gas != null && newer.gas != null) v += older.gas - newer.gas;
  return v;
}
function totalSaved() {
  const M = sorted();
  return M.slice(1).reduce((t, m) => t + moneyBetween(M[0], m), 0);
}
function totalScrap() { return state.months.reduce((t, m) => t + (m.scrap || 0), 0); }
function goalProgress() { return Math.max(0, totalSaved()) + totalScrap(); }
function monthlyPace() {
  const n = state.months.length;
  return n >= 2 ? goalProgress() / (n - 1) : 0;
}
function yearly() {
  const n = state.months.length;
  if (n >= 2) return { value: (totalSaved() / (n - 1)) * 12, label: 'on track to save this year' };
  return { value: potential().rs * 12, label: 'you could save in a year' };
}
function baselineSpend() {
  const s = state.setup || {};
  const M = sorted();
  const real = s.elecBill != null && !s.billEstimated;
  const elec = real ? s.elecBill : (M.length ? spendOf(M[0]).elec : (s.elecBill || 0));
  return elec + (s.waterBill || 0) + (s.gasSpend || 0);
}
function leakList() {
  if (!state.setup || !state.habits) return [];
  const s = state.setup;
  return LEAKS.map((l) => {
    const v = l.when[state.habits[l.habit]];
    if (!v) return null;
    let kwh = l.unit === 'kwh' ? v : 0, litres = 0, rs = 0;
    if (l.unit === 'litresPerPerson') litres = v * (s.members || 1);
    if (l.unit === 'litres') litres = v;
    if (l.unit === 'gasShare') rs = v * (s.gasSpend || 0);
    if (l.unit === 'rupees') rs = v;
    if (l.kwh) kwh += l.kwh;
    rs += kwh * elecPrice() + (s.waterPrice ? (litres / 1000) * s.waterPrice : 0);
    return Object.assign({}, l, { kwh, litres, rs, fixed: !!state.leaksFixed[l.id] });
  }).filter(Boolean).sort((a, b) => (b.rs - a.rs) || (b.litres - a.litres));
}
function potential(includeFixed) {
  return leakList().filter((l) => includeFixed || !l.fixed)
    .reduce((t, l) => ({ rs: t.rs + l.rs, litres: t.litres + l.litres }), { rs: 0, litres: 0 });
}
function leakAmount(l) {
  if (l.rs >= 1) return `${rupees(l.rs)}<small>/month</small>`;
  if (l.litres) return `${fmt(l.litres)} L<small>/month</small>`;
  return l.unit === 'gasShare' ? 'Saves gas' : '';
}

/* ============================================================ icons (simple line icons, one matching set) */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  pencil: '<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>',
  rupee: '<path d="M6 3h12"/><path d="M6 8h12"/><path d="m6 13 8.5 8"/><path d="M6 13h3"/><path d="M9 13c6.667 0 6.667-10 0-10"/>',
  chart: '<path d="M3 3v18h18"/><path d="M8 17v-4"/><path d="M13 17V8"/><path d="M18 17v-7"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.48 12.89 17 22l-5-3-5 3 1.52-9.11"/>',
  gear: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  droplet: '<path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  package: '<path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  target: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  bulb: '<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="m9 14 2 2 4-4"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  sprout: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  trending: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  recycle: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  arrow: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  skip: '<path d="m6 17 5-5-5-5"/><path d="m13 17 5-5-5-5"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  play: '<path d="M7 4v16l13-8z"/>',
};
function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
function ib(name, tone) { return `<span class="ib ${tone || ''}">${icon(name)}</span>`; }

/* The welcome drawing: a green home with a leaf, and rupee coins. */
const ILLUS = `<svg class="illus" viewBox="0 0 280 190" role="img" aria-label="A green home saving money">
  <defs>
    <linearGradient id="ilHouse" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#43A047"/><stop offset="1" stop-color="#1B5E20"/></linearGradient>
    <linearGradient id="ilCoin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE082"/><stop offset="1" stop-color="#F9A825"/></linearGradient>
  </defs>
  <circle cx="140" cy="100" r="84" fill="var(--tab-on)"/>
  <ellipse cx="140" cy="178" rx="104" ry="8" fill="#000" opacity=".07"/>
  <path d="M140 34 L213 97 Q217 101 212 104 L198 104 L198 168 Q198 177 189 177 L91 177 Q82 177 82 168 L82 104 L68 104 Q63 101 67 97 Z" fill="url(#ilHouse)"/>
  <path d="M140 162 C106 146 107 114 140 86 C173 114 174 146 140 162 Z" fill="#AED581"/>
  <path d="M140 157 V100" stroke="#1B5E20" stroke-width="4" stroke-linecap="round"/>
  <path d="M140 136 L122 120 M140 118 L156 104 M140 149 L158 133" stroke="#1B5E20" stroke-width="3" stroke-linecap="round"/>
  <g>
    <rect x="214" y="162" width="40" height="10" rx="3" fill="#F9A825"/><ellipse cx="234" cy="162" rx="20" ry="5.5" fill="#FFD54F" stroke="#E6A100" stroke-width="1.5"/>
    <rect x="214" y="152" width="40" height="10" rx="3" fill="#F9A825"/><ellipse cx="234" cy="152" rx="20" ry="5.5" fill="#FFD54F" stroke="#E6A100" stroke-width="1.5"/>
    <rect x="214" y="142" width="40" height="10" rx="3" fill="#F9A825"/><ellipse cx="234" cy="142" rx="20" ry="5.5" fill="#FFD54F" stroke="#E6A100" stroke-width="1.5"/>
  </g>
  <g class="float"><circle cx="232" cy="78" r="21" fill="url(#ilCoin)" stroke="#E6A100" stroke-width="2"/><circle cx="232" cy="78" r="15" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>
    <text x="232" y="86" text-anchor="middle" font-size="22" font-weight="800" fill="#8A5A00" font-family="Poppins, Arial, sans-serif">₹</text></g>
  <g class="float b"><circle cx="46" cy="92" r="17" fill="url(#ilCoin)" stroke="#E6A100" stroke-width="2"/>
    <text x="46" y="99" text-anchor="middle" font-size="18" font-weight="800" fill="#8A5A00" font-family="Poppins, Arial, sans-serif">₹</text></g>
  <path d="M62 40 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#F9A825"/>
  <path d="M206 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#8BC34A"/>
  <path d="M34 146 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" fill="#8BC34A"/>
</svg>`;

/* ============================================================ UI pieces */
const REDUCED = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* A number that counts up when its tab opens. */
function count(v, pre) {
  const p = pre === undefined ? '₹' : pre;
  const n = Math.round(Math.abs(v));
  return `<span data-count="${n}" data-pre="${p}">${p}${n.toLocaleString('en-IN')}</span>`;
}
function countUp(root) {
  if (REDUCED()) return;
  root.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count), pre = el.dataset.pre || '';
    if (!target) return;
    const t0 = performance.now(), dur = 900;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = pre + Math.round(target * e).toLocaleString('en-IN');
      if (k < 1) requestAnimationFrame(step);
    };
    el.textContent = pre + '0';
    requestAnimationFrame(step);
  });
}
function confetti() {
  if (REDUCED()) return;
  const box = document.createElement('div');
  box.className = 'confetti';
  const colors = ['#43A047', '#8BC34A', '#F9A825', '#1E88E5', '#EF6C00', '#EC407A'];
  for (let i = 0; i < 80; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--x', Math.round(Math.random() * 240 - 120) + 'px');
    p.style.setProperty('--r', Math.round(Math.random() * 900 - 450) + 'deg');
    p.style.setProperty('--d', (1.8 + Math.random() * 1.4).toFixed(2) + 's');
    p.style.setProperty('--delay', (Math.random() * 0.5).toFixed(2) + 's');
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4000);
}
function badgeSet() { const g = earnedBadges(); return BADGES.filter((b) => g[b.id]).map((b) => b.id); }
/* After a change, celebrate any badge that was just earned. Returns true if there was one. */
function celebrateNew(before) {
  const fresh = badgeSet().filter((id) => !before.includes(id));
  if (!fresh.length) return false;
  confetti();
  toast('New badge: ' + fresh.map((id) => BADGES.find((b) => b.id === id).name).join(', ') + ' 🎉');
  return true;
}
function ring(score) {
  const r = 52, c = 2 * Math.PI * r, off = c * (1 - score / 100);
  return `<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Eco-score ${score} out of 100">
    <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9CCC65"/><stop offset="1" stop-color="#2E7D32"/></linearGradient></defs>
    <circle class="ring-bg" cx="60" cy="60" r="${r}"/>
    <circle class="ring-fg" cx="60" cy="60" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" style="--c:${c.toFixed(1)}" transform="rotate(-90 60 60)"/>
    <text class="ring-num" x="60" y="64" data-count="${score}" data-pre="">${score}</text>
    <text class="ring-sub" x="60" y="82">out of 100</text></svg>`;
}
function partBar(label, ic, v, max, color) {
  return `<div class="part"><span style="color:${color}">${icon(ic)}</span>${label} <b>${Math.round(v)}/${max}</b>
    <div class="bar"><i style="width:${Math.round((v / max) * 100)}%;background:${color}"></i></div></div>`;
}
/* Bar chart: one series, grouped series or stacked series. */
function chart(o) {
  const series = o.series, labels = o.labels, stacked = !!o.stacked;
  const valueText = o.valueText || fmt;
  const W = 340, H = 190, padX = 10, top = 22, bottom = 24;
  const totals = labels.map((_, i) => (stacked
    ? series.reduce((t, s) => t + (s.values[i] || 0), 0)
    : Math.max(...series.map((s) => s.values[i] || 0))));
  const max = Math.max(1, ...totals);
  const slot = (W - padX * 2) / labels.length;
  const gw = Math.min(slot * 0.68, series.length > 1 && !stacked ? 52 : 38);
  const hOf = (v) => ((H - top - bottom) * v) / max;
  let g = `<line class="base" x1="0" x2="${W}" y1="${H - bottom}" y2="${H - bottom}"/>`;
  labels.forEach((lab, i) => {
    const cx = padX + slot * (i + 0.5);
    const delay = `style="animation-delay:${(0.1 + i * 0.07).toFixed(2)}s"`;
    if (stacked) {
      let y = H - bottom;
      series.forEach((s) => {
        const h = hOf(s.values[i] || 0);
        y -= h;
        g += `<rect x="${(cx - gw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${gw.toFixed(1)}" height="${h.toFixed(1)}" fill="${s.color}" ${delay}/>`;
      });
      g += `<text class="v" x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}">${valueText(totals[i])}</text>`;
    } else {
      const bw = gw / series.length;
      series.forEach((s, k) => {
        const v = s.values[i] || 0, h = hOf(v), y = H - bottom - h;
        const x = cx - gw / 2 + k * bw;
        g += `<rect x="${(x + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="${s.color}" ${delay}/>`;
        if (series.length === 1) g += `<text class="v" x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}">${valueText(v)}</text>`;
      });
    }
    g += `<text class="l" x="${cx.toFixed(1)}" y="${H - 7}">${lab}</text>`;
  });
  const legend = series.length > 1
    ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>` : '';
  return `<div class="card"><h3>${o.icon ? ib(o.icon, o.tone) : ''}${o.title}</h3>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}">${g}</svg>${legend}
    ${o.note ? `<p class="muted small">${o.note}</p>` : ''}</div>`;
}
function obHead(skip) {
  return `<div class="obhead"><div class="dots" role="img" aria-label="Step ${draft.step + 1} of ${STEPS.length}">${STEPS.map((_, i) =>
    `<i class="${i === draft.step ? 'on' : i < draft.step ? 'done' : ''}"></i>`).join('')}</div>
    ${skip ? `<button type="button" class="skip" data-action="ob-skip">Skip ${icon('skip')}</button>` : ''}</div>`;
}
function chipGroup(q, current) {
  return `<div class="q" data-qblock="${q.id}"><p class="qt">${q.q}</p><div class="chips">${q.opts.map(([v, l]) =>
    `<button type="button" class="chip ${current === v ? 'on' : ''}" data-action="answer" data-q="${q.id}" data-v="${v}">${l}</button>`).join('')}</div></div>`;
}
function goalCard(compact) {
  const g = state.goal;
  if (!g) {
    if (compact) return '';
    return `<form class="card" data-form="goal"><h3>${ib('flag')}Savings goal</h3>
      <p class="muted" style="margin-top:0">What will your family do with the money you save? A goal keeps everyone motivated.</p>
      <label for="gname">Goal</label><input id="gname" name="name" type="text" maxlength="40" placeholder="e.g. Family movie night" required>
      <label for="gamount">Amount (₹)</label><input id="gamount" name="amount" type="number" min="1" step="1" required>
      <button class="btn" type="submit">Set goal</button></form>`;
  }
  const prog = goalProgress();
  const pct = Math.min(100, Math.round((prog / g.amount) * 100));
  const pace = monthlyPace();
  const eta = pct < 100 && pace > 0 ? Math.ceil((g.amount - prog) / pace) : null;
  const body = `<div class="goalbar"><i style="width:${pct}%"></i></div>
    <p style="margin:0"><b>${rupees(prog)}</b> of ${rupees(g.amount)} · ${pct}%${pct >= 100 ? ' 🎉 Goal reached!' : ''}</p>
    ${eta ? `<p class="small" style="margin:4px 0 0;opacity:.85">At this pace: about ${eta} more month${eta > 1 ? 's' : ''}.</p>` : ''}`;
  if (compact) return `<div class="goal-mini"><div class="small"><b>${icon('flag')} ${esc(g.name)}</b></div>${body}</div>`;
  return `<div class="card"><h3>${ib('flag')}${esc(g.name)}</h3>${body}
    <p class="muted small">Counts the money saved since your first check-in plus money earned from scrap.</p>
    <button class="btn ghost small" data-action="clear-goal">Change goal</button></div>`;
}
function challengeCard() {
  const c = state.challenge && challengeById(state.challenge.id);
  if (c) {
    return `<div class="card"><h3>${ib('target', 'red')}This month's family challenge</h3>
      <p style="margin:0"><b>${c.title}</b><span class="tag ${c.area}">${c.area}</span><br>${c.desc}</p>
      <p class="muted small">At your next check-in, tick whether you completed it to earn a badge.</p>
      <button class="btn ghost small" data-action="clear-challenge">Choose a different challenge</button></div>`;
  }
  return `<div class="card"><h3>${ib('target', 'red')}Pick a family challenge</h3>
    <p class="muted" style="margin-top:0">A small goal for this month. Complete it to earn badges.</p>
    ${CHALLENGES.map((ch) => `<button class="chal" data-action="pick-challenge" data-id="${ch.id}">
      <b>${ch.title}</b><span class="tag ${ch.area}">${ch.area}</span><br><span class="small">${ch.desc}</span></button>`).join('')}
  </div>`;
}
/* Questions left blank because a habit page was skipped. */
function unanswered() { const h = state.habits || {}; return HABIT_QS.filter((q) => !h[q.id]).length; }
function todoCard() {
  const n = state.habits ? unanswered() : 0;
  if (!n) return '';
  return `<div class="card todo">${ib('clipboard', 'amber')}<div><p><b>Finish your habit check</b></p>
    <p class="muted small" style="margin:2px 0 0">${n} question${n > 1 ? 's' : ''} left. Answering them finds more money leaks.</p></div>
    <button class="btn small" data-action="finish-habits" style="margin:0">Finish</button></div>`;
}

/* ============================================================ onboarding */
function startOnboarding(step) {
  draft = {
    step: step != null ? step : (state.setup ? 1 : 0), basics: null, habits: Object.assign({}, state.habits || {}),
    intro: step == null && !state.setup && !DEMO,
  };
}
function buildSetup(b, old) {
  old = old || {};
  let p = old.elecPrice || DEFAULT_PRICE;
  let estimated = old.elecPrice ? !!old.priceEstimated : true;
  const units = b.units > 0 ? b.units : null;
  let amount = b.amount > 0 ? b.amount : null;
  if (units && amount) { p = Math.round((amount / units) * 100) / 100; estimated = false; }
  const billEstimated = !amount;
  if (!amount) amount = Math.round((units || DEFAULT_UNITS) * p); // no amount given: units (or a typical month) × price
  return {
    members: b.members,
    elecBill: amount,
    elecUnits: units,
    billEstimated,
    elecPrice: p,
    priceEstimated: estimated,
    waterBill: b.waterBill || 0,
    waterPrice: old.waterPrice || 0,
    gasSpend: b.gasSpend || 0,
    bucketL: old.bucketL || 15,
    basicsSkipped: !!b.skipped,
  };
}
function renderOnboard() {
  if (!draft) startOnboarding(DEMO ? 1 : undefined);
  const el = $('#v-onboard');
  const st = STEPS[draft.step];
  if (draft.intro) {
    el.innerHTML = `<div class="card intro">
      ${ILLUS}
      <h1>Find the money your home is <em>wasting</em></h1>
      <p>EcoGhar checks your family's everyday habits and shows, in rupees, how much you could save on electricity, water and gas.</p>
      <ul class="benefits">
        <li>${ib('search')}<div><b>Find money leaks</b><span class="muted small">A 2-minute habit check shows where money is lost.</span></div></li>
        <li>${ib('rupee', 'amber')}<div><b>See your savings in rupees</b><span class="muted small">Track your bills and savings every month.</span></div></li>
        <li>${ib('lock', 'blue')}<div><b>Free and private</b><span class="muted small">No sign-up. Your answers stay on this phone.</span></div></li>
      </ul>
      <button class="btn" data-action="ob-start">Get started ${icon('arrow')}</button>
      <a class="btn ghost" href="?demo=1#home">Just looking? Try it with sample data</a>
      <p class="muted small">Already use EcoGhar? <a class="link" href="#settings">Log in or restore a backup</a></p>
    </div>`;
    return;
  }
  if (draft.step === 0) {
    const s = state.setup || {};
    const b = draft.basics || { members: s.members, units: s.elecUnits, amount: s.billEstimated ? null : s.elecBill, waterBill: s.waterBill, gasSpend: s.gasSpend };
    el.innerHTML = `
      <form class="card" data-form="basics">
        ${obHead(!state.setup)}
        <div class="steph">${ib('home')}<h2>${st.title}</h2></div>
        <p class="muted" style="margin-top:0">We use this to work out your money leaks in rupees.</p>
        <label for="members">People living in your home</label>
        <input id="members" name="members" type="number" min="1" max="30" step="1" required value="${val(b.members)}">
        <label>Your last electricity bill</label>
        <div class="grid2">
          <div><input name="amount" type="number" min="0" step="1" placeholder="Amount ₹ (optional)" aria-label="Bill amount in rupees" value="${val(b.amount || '')}"></div>
          <div><input name="units" type="number" min="0" step="1" placeholder="Units (optional)" aria-label="Units used" value="${val(b.units)}"></div>
        </div>
        <div class="hint">Both are optional. Units are printed on the bill as "units consumed". If you leave the amount empty, EcoGhar uses a typical bill of ${rupees(DEFAULT_UNITS * DEFAULT_PRICE)} until your first check-in.</div>
        <label for="waterBill">Monthly water bill (₹) <span class="muted">· optional</span></label>
        <input id="waterBill" name="waterBill" type="number" min="0" step="1" value="${val(b.waterBill || '')}">
        <label for="gasSpend">Spent on cooking gas in a month (₹) <span class="muted">· optional</span></label>
        <input id="gasSpend" name="gasSpend" type="number" min="0" step="1" value="${val(b.gasSpend || '')}">
        <button class="btn" type="submit">Next ${icon('arrow')}</button>
        ${state.setup ? '<button type="button" class="link" data-action="ob-cancel">Cancel</button>'
          : '<button type="button" class="link" data-action="ob-intro">Back</button>'}
      </form>`;
    return;
  }
  const qs = HABIT_QS.filter((q) => st.groups.includes(q.group));
  const last = draft.step === STEPS.length - 1;
  el.innerHTML = `
    <div class="card">
      ${obHead(true)}
      <div class="steph">${ib(st.icon, st.tone)}<h2>${st.title}</h2></div>
      <p class="muted" style="margin-top:0">Tap the answer that fits your home best. Be honest. It's only for you!</p>
      ${qs.map((q) => chipGroup(q, draft.habits[q.id])).join('')}
      <div class="navrow">
        <button class="btn ghost" data-action="ob-back">${icon('back')} Back</button>
        <button class="btn" data-action="ob-next">${last ? 'See my savings' : 'Next'} ${icon('arrow')}</button>
      </div>
      ${state.habits || DEMO ? '<button class="link" data-action="ob-cancel">Cancel</button>' : ''}
    </div>`;
}
function nextStep() {
  if (draft.step < STEPS.length - 1) { draft.step += 1; route(); } else finishOnboarding();
}
function finishOnboarding() {
  if (draft.basics) state.setup = buildSetup(draft.basics, state.setup);
  state.habits = Object.assign({}, draft.habits);
  const first = !state.months.length;
  draft = null;
  save();
  go(first ? 'home' : 'plan');
}

/* ============================================================ savings plan (first-use start page) */
function planHTML(first) {
  const pot = potential();
  const base = baselineSpend();
  const s = state.setup || {};
  const todo = unanswered();
  const ramp = [0.3, 0.55, 0.75, 0.9, 1, 1];
  const labels = ramp.map((_, i) => monthLabel(addMonths(thisMonth(), i)));
  let sum = 0;
  const cumulative = ramp.map((r) => (sum += pot.rs * r));
  const leaks = leakList().filter((l) => !l.fixed);
  const h = state.habits || {};
  const green = [];
  if (h.segregate && h.segregate !== 'always') green.push('Keep wet and dry waste separate. Segregating household waste is now compulsory.');
  if (h.compost === 'no') green.push('Compost vegetable peels. It turns waste into free fertiliser for plants.');
  if (h.ro === 'drain') green.push('RO waste water is perfect for mopping floors and washing vehicles.');
  const solar = h.solar === 'yes'
    ? 'You have solar! Run the washing machine, iron and water pump during sunny hours to use your own free electricity.'
    : 'Rooftop solar can cut electricity bills a lot. Ask your electricity company about government subsidies for rooftop solar.';
  const billsNow = base <= 0 ? '' : s.billEstimated && !state.months.length
    ? ` This uses a typical electricity bill of ${rupees(s.elecBill)} a month, because no bill amount was entered.`
    : ` Your bills now: about ${rupees(base)} a month.`;
  return `
    <div class="card hero">
      <div class="eyebrow">${first ? 'Your EcoGhar plan' : 'Your savings plan'}</div>
      ${pot.rs >= 1 ? `
        <p class="big-lead">Your home could save about</p>
        <div class="big-money">${count(pot.rs)}<small> a month</small></div>
        <p style="margin:4px 0 0">That's about <b>${rupees(pot.rs * 12)} a year</b>${pot.litres ? `, plus <b>${fmt(pot.litres)} litres</b> of water every month` : ''}.</p>`
      : todo ? `<p class="big-lead">Let's find your money leaks</p>
        <p style="margin:4px 0 0">Finish the habit check and EcoGhar will show how much your home could save.</p>`
      : `<p class="big-lead">Great habits already! 🌿</p>
        <p style="margin:4px 0 0">We couldn't find any big money leaks. EcoGhar will help you keep it that way.</p>`}
    </div>
    ${s.basicsSkipped ? `<div class="card notice small">You skipped your home details, so these numbers use typical values (${s.members} people, a ${rupees(s.elecBill || DEFAULT_UNITS * elecPrice())} electricity bill, ${price2(elecPrice())} a unit). Add your real details in <a href="#settings">Settings</a> or at your first check-in.</div>` : ''}
    ${todoCard()}
    ${pot.rs >= 1 ? chart({
      title: 'Money you could save in 6 months', icon: 'rupee', tone: 'amber',
      labels,
      series: [{ color: 'var(--green)', values: cumulative }],
      valueText: (v) => '₹' + fmt(v),
      note: `Total saved so far, if your family fixes the money leaks step by step.${billsNow} This is an estimate based on your answers and typical use; your real savings show after each monthly check-in.`,
    }) : ''}
    <div class="card"><h3>${ib('search', 'red')}Biggest money leaks</h3>
      ${leaks.length ? leaks.slice(0, 4).map((l) => `<div class="leak"><div class="lk"><b>${l.title}</b><span>${l.fix}</span></div><div class="amt">${leakAmount(l)}</div></div>`).join('')
        : `<p class="muted">${todo ? 'Finish the habit check to find them.' : 'None found. Nice work!'}</p>`}
      ${leaks.length > 4 ? `<p class="muted small">+ ${leaks.length - 4} more in the Money tab.</p>` : ''}
    </div>
    ${green.length ? `<div class="card"><h3>${ib('leaf')}Green wins</h3>${green.map((t) => `<p class="small" style="margin:6px 0">• ${t}</p>`).join('')}</div>` : ''}
    <div class="card tip"><div class="area">${icon('sun')}Solar</div><p style="margin:6px 0 0">${solar}</p></div>
    <div class="wide">${first ? `<a class="btn" href="#checkin">Start my first check-in ${icon('arrow')}</a><p class="muted small center">Keep this month's electricity bill handy.</p>`
      : '<a class="btn ghost" href="#money">Back to Money</a>'}</div>`;
}
function renderPlan() { $('#v-plan').innerHTML = planHTML(false); }

/* ============================================================ home */
function renderHome() {
  const el = $('#v-home');
  const list = scoreList();
  if (!list.length) { el.innerHTML = planHTML(true); return; }
  const last = list[list.length - 1];
  const m = last.m, s = state.setup;
  const diff = moneyBetween(last.p, m);
  const total = totalSaved();
  const yr = yearly();
  const pot = potential();
  const weakest = [['electricity', last.e / 40], ['water', last.w / 30], ['waste', last.b / 30]].sort((a, b) => a[1] - b[1])[0][0];
  const tips = TIPS[weakest];
  const tip = tips[list.length % tips.length];
  el.innerHTML = `
    <div class="card hero">
      <div class="eyebrow">${monthLabel(m.month, true)}</div>
      ${last.p ? (diff >= 0
        ? `<p class="big-lead">You saved</p><div class="big-money">${count(diff)}</div><p style="margin:2px 0 0">compared to last month 🎉</p>`
        : `<p class="big-lead">You spent</p><div class="big-money warn">${count(diff)}</div><p style="margin:2px 0 0">more than last month. Check the tip below.</p>`)
      : '<p class="big-lead">First check-in done! ✅</p><p style="margin:2px 0 0">Next month EcoGhar will show how much you saved.</p>'}
      <div class="grid2" style="margin-top:14px">
        <div class="stat"><div class="num">${list.length > 1 ? (total < 0 ? '−' : '') + count(total) : '–'}</div><div class="lbl">saved since you started</div></div>
        <div class="stat"><div class="num">${count(Math.max(0, yr.value))}</div><div class="lbl">${yr.label}</div></div>
      </div>
      ${goalCard(true)}
    </div>
    ${todoCard()}
    <div class="card">
      <h3>${ib('leaf')}Eco-score</h3>
      <div class="row">
        ${ring(last.total)}
        <div class="parts">
          <div class="verdict">${verdict(last.total)}</div>
          ${partBar('Electricity', 'zap', last.e, 40, 'var(--amber)')}
          ${partBar('Water', 'droplet', last.w, 30, 'var(--blue)')}
          ${partBar('Waste', 'trash', last.b, 30, 'var(--brown)')}
        </div>
      </div>
      <p class="muted small">${fmt(m.elec / s.members)} units of electricity and ${fmt(m.waterL / s.members / daysIn(m.month))} litres of water a day per person.</p>
    </div>
    ${pot.rs >= 1 ? `<a class="card leakteaser" href="#money">${ib('search', 'red')}<div><b>${rupees(pot.rs)} a month</b> is still leaking out of your home.<br><span>See money leaks →</span></div></a>` : ''}
    <div class="card tip"><div class="area">${icon('bulb')}Tip for you · ${weakest}</div><p style="margin:6px 0 0">${tip}</p></div>
    ${challengeCard()}`;
}

/* ============================================================ check-in */
function renderCheckin(monthValue) {
  const el = $('#v-checkin');
  const month = monthValue || thisMonth();
  const ex = state.months.find((x) => x.month === month);
  const wi = ex ? ex.waterInput || { mode: 'litres', value: ex.waterL } : { mode: 'buckets', value: '' };
  const ch = state.challenge && challengeById(state.challenge.id);
  el.innerHTML = `
    <form class="card" data-form="checkin">
      <div class="steph">${ib('pencil')}<h2>Monthly check-in</h2></div>
      <p class="muted" style="margin-top:0">Takes under two minutes. Keep your bills handy.</p>
      <label for="month">Month</label>
      <input id="month" name="month" type="month" required value="${month}" max="${thisMonth()}">
      ${ex ? '<div class="hint">You already checked in for this month. Saving will update it.</div>' : ''}

      <label for="elec"><span style="color:var(--amber)">${icon('zap')}</span>Electricity used (units)</label>
      <input id="elec" name="elec" type="number" min="0" step="1" required value="${ex ? ex.elec : ''}">
      <div class="hint">"Units consumed" on your electricity bill (1 unit = 1 kWh).</div>

      <label><span style="color:var(--blue)">${icon('droplet')}</span>Water used</label>
      <div class="seg" role="radiogroup">
        <label><input type="radio" name="wmode" value="buckets" ${wi.mode !== 'litres' ? 'checked' : ''}><span>Buckets a day</span></label>
        <label><input type="radio" name="wmode" value="litres" ${wi.mode === 'litres' ? 'checked' : ''}><span>Litres from bill</span></label>
      </div>
      <input id="water" name="water" type="number" min="0" step="0.5" required value="${val(wi.value)}" style="margin-top:8px" aria-label="Water used">
      <div class="hint" id="waterHint"></div>

      <label for="bags"><span style="color:var(--brown)">${icon('trash')}</span>Bags of waste thrown out this month</label>
      <input id="bags" name="bags" type="number" min="0" step="1" required value="${ex ? ex.bags : ''}">
      <label class="check"><input type="checkbox" name="seg" ${ex && ex.seg ? 'checked' : ''}>
        <span>We segregated our waste (wet and dry kept separate)</span></label>

      <h3 class="sub">${ib('rupee', 'amber')}<span>Money <span class="muted small">· optional, makes your money dashboard exact</span></span></h3>
      <div class="grid2">
        <div><label for="elecBill">Electricity bill (₹)</label><input id="elecBill" name="elecBill" type="number" min="0" step="1" value="${ex ? val(ex.elecBill) : ''}"></div>
        <div><label for="waterBill2">Water bill (₹)</label><input id="waterBill2" name="waterBill" type="number" min="0" step="1" value="${ex ? val(ex.waterBill) : ''}"></div>
        <div><label for="gas">Cooking gas (₹)</label><input id="gas" name="gas" type="number" min="0" step="1" value="${ex ? val(ex.gas) : ''}"></div>
        <div><label for="scrap">Earned from scrap (₹)</label><input id="scrap" name="scrap" type="number" min="0" step="1" value="${ex && ex.scrap ? ex.scrap : ''}"></div>
      </div>

      ${ch ? `<label class="check"><input type="checkbox" name="done">
        <span>We completed our challenge: <b>${ch.title}</b></span></label>` : ''}
      <button class="btn" type="submit">${icon('check')} Save check-in</button>
    </form>`;
  updateWaterHint();
}
function updateWaterHint() {
  const form = $('[data-form="checkin"]');
  if (!form) return;
  const mode = new FormData(form).get('wmode');
  $('#waterHint').textContent = mode === 'litres'
    ? 'Total litres used this month, from your water bill or meter.'
    : `About how many ${state.setup.bucketL || 15}-litre buckets your whole family uses in a day (bathing, washing, cleaning, cooking). EcoGhar works out the monthly total.`;
}

/* ============================================================ money */
let showAllLeaks = false;
const LEAKS_SHOWN = 5;
function renderMoney() {
  const el = $('#v-money');
  const M = sorted();
  const s = state.setup;
  const leaks = leakList();
  const ordered = leaks.filter((l) => !l.fixed).concat(leaks.filter((l) => l.fixed)); // still leaking first
  const pot = potential();
  const fixedRs = leaks.filter((l) => l.fixed).reduce((t, l) => t + l.rs, 0);
  let html = '<h2>Money</h2>';
  if (s.priceEstimated) {
    html += `<div class="card notice small wide">We're using <b>${price2(elecPrice())} per unit</b> as an estimate. Add your bill amount at your next check-in to make every number exact.</div>`;
  }
  if (M.length) {
    const lastM = M[M.length - 1];
    const sp = spendOf(lastM);
    const diff = moneyBetween(M[M.length - 2], lastM);
    const yr = yearly();
    const saved = totalSaved();
    html += `
      <div class="card"><h3>${ib('calendar')}${monthLabel(lastM.month, true)} bills</h3>
        <table class="bills">
          <tr><td><span style="color:var(--amber)">${icon('zap')}</span>Electricity</td><td>${rupees(sp.elec)}</td></tr>
          <tr><td><span style="color:var(--blue)">${icon('droplet')}</span>Water</td><td>${rupees(sp.water)}</td></tr>
          <tr><td><span style="color:var(--orange)">${icon('flame')}</span>Cooking gas</td><td>${rupees(sp.gas)}</td></tr>
          <tr class="tot"><td>Total</td><td>${rupees(sp.total)}</td></tr>
          ${sp.scrap ? `<tr class="good"><td>${icon('package')}Earned from scrap this month</td><td>+${rupees(sp.scrap)}</td></tr>` : ''}
        </table>
      </div>
      <div class="grid2 cards2">
        <div class="stat card"><div class="num ${diff >= 0 ? 'good' : 'bad'}">${M.length > 1 ? (diff < 0 ? '−' : '') + count(diff) : '–'}</div><div class="lbl">saved vs last month</div></div>
        <div class="stat card"><div class="num ${saved >= 0 ? 'good' : 'bad'}">${M.length > 1 ? (saved < 0 ? '−' : '') + count(saved) : '–'}</div><div class="lbl">saved since you started</div></div>
        <div class="stat card"><div class="num">${count(Math.max(0, yr.value))}</div><div class="lbl">${yr.label}</div></div>
        <div class="stat card"><div class="num good">${count(totalScrap())}</div><div class="lbl">earned from scrap since you started</div></div>
      </div>`;
  } else {
    html += `<div class="card empty"><div class="bigic">${icon('rupee')}</div><p>Your bills and savings will appear here after your first check-in.</p><a class="btn" href="#checkin">Check in now</a></div>`;
  }
  html += goalCard(false);
  html += `<div class="card"><h3>${ib('search', 'red')}Money leaks in your home</h3>
    <p class="muted" style="margin-top:0">From your habit check. Tap <b>Fix it</b> once your family has changed the habit.</p>
    ${ordered.length ? `<div class="leaksum"><span><b class="bad">${rupees(pot.rs)}</b>/month still leaking</span><span><b class="good">${rupees(fixedRs)}</b>/month fixed</span></div>
      <div class="leaks ${showAllLeaks ? 'all' : ''}">${ordered.map((l, i) => `<div class="leak ${l.fixed ? 'fixed' : ''} ${i >= LEAKS_SHOWN ? 'more' : ''}"><div class="lk"><b>${l.title}</b><span>${l.fix}</span></div>
        <div class="amt">${leakAmount(l)}</div>
        <button class="pill ${l.fixed ? 'on' : ''}" data-action="toggle-leak" data-id="${l.id}">${l.fixed ? '✓ Fixed' : 'Fix it'}</button></div>`).join('')}</div>
      ${ordered.length > LEAKS_SHOWN ? `<button class="link" data-action="show-leaks" data-n="${ordered.length}" style="display:block;margin:10px auto 4px">${showAllLeaks ? 'Show fewer' : `Show all ${ordered.length} leaks`}</button>` : ''}`
      : `<p>${unanswered() ? 'Finish your habit check to find your money leaks.' : 'No money leaks found from your habit check. 🌿'}</p>`}
    <p class="muted small">Amounts are estimates based on typical use.</p>
    <a class="link" href="#plan">See your savings plan</a> · <button class="link" data-action="redo-habits">Redo the habit check</button>
  </div>`;
  if (M.length) {
    const recent = M.slice(-6);
    const sps = recent.map(spendOf);
    html += chart({
      title: 'Home bills (₹)', icon: 'chart',
      labels: recent.map((m) => monthLabel(m.month)),
      stacked: true,
      series: [
        { name: 'Electricity', color: 'var(--amber)', values: sps.map((x) => x.elec) },
        { name: 'Water', color: 'var(--blue)', values: sps.map((x) => x.water) },
        { name: 'Cooking gas', color: 'var(--orange)', values: sps.map((x) => x.gas) },
      ],
      valueText: (v) => '₹' + fmt(v),
    });
  }
  html += `
    <div class="card" data-calc="appliance"><h3>${ib('plug', 'amber')}What does it cost to run?</h3>
      <label for="capp">Appliance</label>
      <select id="capp" name="app">${APPLIANCES.map((a, i) => `<option value="${i}">${a[0]}</option>`).join('')}</select>
      <div class="grid2">
        <div><label for="cw">Watts</label><input id="cw" name="w" type="number" min="0" step="1" value="${APPLIANCES[0][1]}"></div>
        <div><label for="ch">Hours a day</label><input id="ch" name="h" type="number" min="0" max="24" step="0.5" value="${APPLIANCES[0][2]}"></div>
      </div>
      <label for="cq">How many?</label><input id="cq" name="q" type="number" min="1" step="1" value="1">
      <div class="calc-out" data-out></div>
      <p class="hint">Watts are typical values. Check the label on your appliance for the exact number. Uses your price of ${price2(elecPrice())} per unit.</p>
    </div>
    <div class="card" data-calc="upgrade"><h3>${ib('bulb', 'amber')}Is an upgrade worth it?</h3>
      <p class="muted" style="margin-top:0">An efficient appliance is like an investment: it pays you back every month.</p>
      <label for="uup">Upgrade</label>
      <select id="uup" name="up">${UPGRADES.map((u, i) => `<option value="${i}">${u[0]}</option>`).join('')}</select>
      <div class="grid2">
        <div><label for="uold">Old watts</label><input id="uold" name="old" type="number" min="0" step="1" value="${UPGRADES[0][1]}"></div>
        <div><label for="unew">New watts</label><input id="unew" name="new" type="number" min="0" step="1" value="${UPGRADES[0][2]}"></div>
        <div><label for="uh">Hours a day</label><input id="uh" name="h" type="number" min="0" max="24" step="0.5" value="${UPGRADES[0][3]}"></div>
        <div><label for="uq">How many?</label><input id="uq" name="q" type="number" min="1" step="1" value="1"></div>
      </div>
      <label for="ucost">Total cost of the upgrade (₹)</label>
      <input id="ucost" name="cost" type="number" min="0" step="1" placeholder="Check the price in a shop or online">
      <div class="calc-out" data-out></div>
    </div>`;
  el.innerHTML = html;
  el.querySelectorAll('[data-calc]').forEach(calc);
}
function calc(card) {
  const f = (n) => Number(card.querySelector(`[name="${n}"]`).value) || 0;
  const out = card.querySelector('[data-out]');
  const p = elecPrice();
  if (card.dataset.calc === 'appliance') {
    const units = (f('w') * f('h') * Math.max(1, f('q')) * 30) / 1000;
    out.innerHTML = `About <b>${fmt(units)} units</b> a month = <b>${rupees(units * p)} a month</b><br>That's <b>${rupees(units * p * 12)} a year</b> (${price2((units * p) / 30)} a day).`;
  } else {
    const units = ((f('old') - f('new')) * f('h') * Math.max(1, f('q')) * 30) / 1000;
    const monthly = units * p;
    const cost = f('cost');
    if (monthly <= 0) { out.innerHTML = 'The new one does not use less power, so it will not save money on electricity.'; return; }
    let txt = `Saves about <b>${fmt(units)} units</b> = <b>${rupees(monthly)} a month</b> (${rupees(monthly * 12)} a year).`;
    if (cost > 0) {
      const months = cost / monthly;
      const ret = ((monthly * 12) / cost) * 100;
      txt += `<br>Pays for itself in <b>${months < 1 ? 'less than a month' : Math.ceil(months) + ' months'}</b>.
        <br>That's like earning <b>${fmt(ret)}% a year</b> on the money you spend. Compare that with the interest a bank fixed deposit pays!`;
    } else txt += '<br>Enter the cost to see how fast it pays for itself.';
    out.innerHTML = txt;
  }
}

/* ============================================================ progress + badges */
function renderProgress() {
  const el = $('#v-progress');
  const list = scoreList();
  if (!list.length) {
    el.innerHTML = `<h2>Your progress</h2><div class="card empty"><div class="bigic">${icon('chart')}</div>
      <p>Your charts will appear here after your first check-in.</p><a class="btn" href="#checkin">Check in now</a></div>`;
    return;
  }
  const recent = list.slice(-6);
  const lab = recent.map((x) => monthLabel(x.m.month));
  el.innerHTML = `
    <h2>Your progress</h2>
    ${chart({ title: 'Eco-score', icon: 'leaf', labels: lab, series: [{ color: 'var(--green)', values: recent.map((x) => x.total) }], note: 'Out of 100. Higher is better.' })}
    ${chart({ title: 'Electricity (units)', icon: 'zap', tone: 'amber', labels: lab, series: [{ color: 'var(--amber)', values: recent.map((x) => x.m.elec) }] })}
    ${chart({ title: 'Water (litres)', icon: 'droplet', tone: 'blue', labels: lab, series: [{ color: 'var(--blue)', values: recent.map((x) => x.m.waterL) }], valueText: (v) => (v / 1000).toFixed(1) + 'k', note: 'k = thousand litres' })}
    ${chart({ title: 'Waste (bags)', icon: 'trash', tone: 'brown', labels: lab, series: [{ color: 'var(--brown)', values: recent.map((x) => x.m.bags) }] })}
    <div class="card wide"><h3>${ib('calendar')}All check-ins</h3>
      <table><thead><tr><th>Month</th><th>Score</th><th>Units</th><th>Litres</th><th>Bags</th><th></th></tr></thead><tbody>
      ${list.slice().reverse().map((x) => `<tr><td>${monthLabel(x.m.month, true)}${x.m.seg ? ` <span class="good" title="Waste segregated">${icon('recycle')}</span>` : ''}</td><td><b>${x.total}</b></td>
        <td>${fmt(x.m.elec)}</td><td>${fmt(x.m.waterL)}</td><td>${fmt(x.m.bags)}</td>
        <td><button class="x" title="Delete" aria-label="Delete ${monthLabel(x.m.month, true)}" data-action="delete" data-month="${x.m.month}">✕</button></td></tr>`).join('')}
      </tbody></table>
      <p class="muted small"><span class="good">${icon('recycle')}</span> = waste segregated that month.</p>
    </div>`;
}
function earnedBadges() {
  const list = scoreList();
  const M = list.map((x) => x.m);
  const done = M.filter((m) => m.challengeDone).length;
  const saved = totalSaved();
  return {
    first: M.length >= 1,
    three: M.length >= 3,
    saver: M.length > 1 && saved > 0,
    save1000: saved >= 1000,
    goal: !!state.goal && goalProgress() >= state.goal.amount,
    fixer: Object.values(state.leaksFixed).filter(Boolean).length >= 3,
    scrap: totalScrap() > 0,
    improver: list.some((x, i) => i > 0 && x.total > list[i - 1].total),
    green: list.some((x) => x.total >= 80),
    segstar: M.filter((m) => m.seg).length >= 3,
    challenger: done >= 1,
    champion: done >= 3,
  };
}
function renderBadges() {
  const got = earnedBadges();
  const n = Object.values(got).filter(Boolean).length;
  $('#v-badges').innerHTML = `
    <div class="badgehead"><h2>Badges</h2><span class="muted">${n} of ${BADGES.length} earned</span></div>
    <div class="bar" style="margin:0 4px 16px;height:10px"><i style="width:${Math.round((n / BADGES.length) * 100)}%;background:linear-gradient(90deg,#9CCC65,#43A047)"></i></div>
    <div class="badges">
      ${BADGES.map((b) => `<div class="badge ${got[b.id] ? '' : 'locked'}"><div class="medal" style="--c1:${b.c1};--c2:${b.c2}">${icon(b.ic)}</div><b>${b.name}</b><span>${b.desc}</span></div>`).join('')}
    </div>`;
}

/* ============================================================ settings */
const THEME_KEY = 'ecoghar.theme';
function themePref() { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; } }
function applyTheme() {
  const pref = themePref();
  const t = pref === 'auto' ? (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : pref;
  document.documentElement.dataset.theme = t;
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.content = t === 'dark' ? '#0D140F' : '#1B5E20';
}
let installPrompt = null; // the browser's "install this app" offer, when it makes one
function installCard() {
  if (DEMO || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone) return '';
  const head = `<h3>${ib('phone')}Install the app</h3>`;
  if (installPrompt) {
    return `<div class="card">${head}<p class="muted" style="margin-top:0">Add EcoGhar to your home screen. It opens like a normal app and works without internet.</p>
      <button class="btn" data-action="install">${icon('download')} Install EcoGhar</button></div>`;
  }
  if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
    return `<div class="card">${head}<p class="muted" style="margin-top:0">In Safari, tap the <b>Share</b> button, then <b>Add to Home Screen</b>. EcoGhar then opens like a normal app.</p></div>`;
  }
  return '';
}
function syncCard() {
  if (DEMO) return '';
  const head = `<h3>${ib('cloud', 'blue')}Account and sync</h3>`;
  if (!Sync.enabled) {
    return `<div class="card">${head}<p class="muted" style="margin-top:0">Sync is switched off in this copy of EcoGhar, so your data stays on this device. Use <b>Download backup</b> to move it to another phone.</p></div>`;
  }
  const err = Sync.status === 'error' && Sync.error ? `<p class="bad small">${esc(Sync.error)}</p>` : '';
  if (!Sync.session) {
    return `<form class="card" data-form="account">${head}
      <p style="margin-top:0">Create a free account to keep a copy of your data online and use EcoGhar on more than one phone.</p>
      <label for="auser">Username</label>
      <input id="auser" name="user" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="20" required value="${esc(Sync.lastUser)}">
      <label for="apw">Password</label>
      <input id="apw" name="pw" type="password" autocomplete="current-password" required>
      ${err}${Sync.status === 'syncing' ? '<p class="muted small">Please wait…</p>' : ''}
      <div class="navrow"><button class="btn" name="mode" value="login">Log in</button><button class="btn ghost" name="mode" value="signup">Create account</button></div>
      <p class="hint">This is a demo version. Please don't use a password you use anywhere else.</p></form>`;
  }
  const time = Sync.lastSynced ? new Date(Sync.lastSynced).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '';
  const st = Sync.status === 'syncing' ? 'Syncing…' : Sync.status === 'synced' ? `All changes synced ✓ ${time}` : err;
  return `<div class="card">${head}
    <p style="margin-top:0">Logged in as <b>${esc(Sync.session.user)}</b></p>
    <div class="muted small">${st}</div>
    <p class="muted small">Log in with the same username on another phone to see the same data.</p>
    <div class="navrow"><button class="btn ghost" data-action="sync-now">Sync now</button><button class="btn ghost" data-action="log-out">Log out</button></div></div>`;
}
function renderSettings() {
  const s = state.setup;
  $('#v-settings').innerHTML = `
    <h2>Settings</h2>
    ${DEMO ? `<div class="card notice wide"><h3>You are viewing sample data</h3><p class="muted" style="margin-top:0">Nothing here is saved. Leave the sample to use EcoGhar with your own home.</p>
      <a class="btn" href="${EXIT_HREF}">Leave sample data</a></div>` : ''}
    ${syncCard()}
    ${installCard()}
    <div class="card"><h3>${ib('moon', 'blue')}Appearance</h3>
      <div class="seg" role="radiogroup" aria-label="Colour theme">
        ${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => `<label><input type="radio" name="theme" value="${v}" ${themePref() === v ? 'checked' : ''}><span>${l}</span></label>`).join('')}
      </div>
      <p class="hint">Auto follows your phone's light or dark setting.</p></div>
    ${DEMO ? '' : `<div class="card"><h3>${ib('play', 'amber')}Try the demo</h3>
      <p class="muted" style="margin-top:0">See EcoGhar filled with six months of sample data. Your own data is not changed, and nothing in the demo is saved.</p>
      <a class="btn ghost" href="${DEMO_HREF}">${icon('play')} Open the demo</a></div>`}
    ${s ? `<form class="card" data-form="setup"><h3>${ib('home')}Your home</h3>
      <label for="smembers">People living in your home</label>
      <input id="smembers" name="members" type="number" min="1" max="30" step="1" required value="${s.members}">
      <label for="sprice">Electricity price per unit (₹)</label>
      <input id="sprice" name="elecPrice" type="number" min="0" step="0.01" required value="${elecPrice()}">
      <div class="hint">Bill amount ÷ units used. EcoGhar updates this when you add a bill at check-in.</div>
      <label for="swbill">Usual monthly water bill (₹)</label>
      <input id="swbill" name="waterBill" type="number" min="0" step="1" value="${val(s.waterBill || '')}">
      <label for="swprice">Water price per 1,000 litres (₹) <span class="muted">· only with a water meter</span></label>
      <input id="swprice" name="waterPrice" type="number" min="0" step="0.01" value="${val(s.waterPrice || '')}">
      <label for="sgas">Usual monthly cooking gas spend (₹)</label>
      <input id="sgas" name="gasSpend" type="number" min="0" step="1" value="${val(s.gasSpend || '')}">
      <label for="sbucket">Size of your bucket (litres)</label>
      <input id="sbucket" name="bucketL" type="number" min="1" max="50" step="1" required value="${s.bucketL || 15}">
      <button class="btn" type="submit">Save</button></form>
      <div class="card"><h3>${ib('clipboard')}Habit check</h3><p class="muted" style="margin-top:0">Changed some habits? Redo the check to update your money leaks.</p>
      <button class="btn ghost" data-action="redo-habits">Redo the habit check</button></div>` : ''}
    <div class="card"><h3>${ib('download')}Backup</h3>
      <p class="muted" style="margin-top:0">Download a backup file to keep your data safe or move it to a new phone.</p>
      <button class="btn ghost" data-action="export">Download backup</button>
      <label class="btn ghost" style="font-weight:700">Restore from backup<input type="file" accept="application/json,.json" data-action="import" hidden></label>
      <button class="btn danger" data-action="reset">Delete all my data</button>
    </div>
    <div class="card"><h3>${ib('info')}About EcoGhar</h3>
      <p class="muted" style="margin-top:0">EcoGhar helps families save money by cutting electricity, water and waste. No ads.
      ${Sync.session ? 'Your data is stored on this device and in your EcoGhar account.' : 'Your data stays on this device unless you create an account.'}
      <br><i>Har ghar, hara ghar</i>: every home, a green home.</p></div>`;
}

/* ============================================================ sync (optional demo accounts)
   Accounts are rows in the owner's Google Sheet, reached through a small Apps Script web app
   (sheet-sync.gs). The password is sent and kept only as a SHA-256 hash. This is a simple demo,
   not a secure login system. */
const SESSION_KEY = 'ecoghar.session';
async function hashPw(user, pw) {
  const text = 'ecoghar:' + user + ':' + pw;
  if (window.crypto && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return 'f' + (h >>> 0).toString(16);
}
const SYNC_ERRORS = {
  taken: 'That username is taken. Try another one.',
  missing: 'No account with that username.',
  wrong: 'Wrong password.',
  big: 'Your data is too big to sync. Download a backup instead.',
  bad: 'Username: 3 to 20 letters or numbers (- and _ are allowed too).',
  server: 'The sync server had a problem. Try again.',
};
const Sync = {
  enabled: !!(window.ECOGHAR_SHEET_URL && !DEMO),
  session: null, status: 'off', error: '', lastSynced: 0, lastUser: '', timer: null, busy: false,
  // Plain-text POST: Apps Script web apps accept it from any website without a CORS preflight.
  async call(body) {
    let r;
    try {
      r = await fetch(window.ECOGHAR_SHEET_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    } catch (e) { throw new Error('Could not reach the sync server. Check your internet and try again.'); }
    if (!r.ok) throw new Error('The sync server is busy (' + r.status + '). Try again.');
    let j;
    try { j = await r.json(); } catch (e) { throw new Error('The sync server sent a strange reply. Check the link in sync-config.js.'); }
    if (!j.ok) { const err = new Error(SYNC_ERRORS[j.error] || SYNC_ERRORS.server); err.code = j.error; throw err; }
    return j;
  },
  send(action, extra) {
    return this.call(Object.assign({ action, user: this.session.user, pw: this.session.hash }, extra));
  },
  stateBody() { return { data: JSON.stringify(state), updatedAt: state.updatedAt || Date.now() }; },
  // The account was deleted or its password changed on another phone.
  lost(e) {
    if (e.code === 'missing' || e.code === 'wrong') {
      this.forget();
      e.message = 'Your account was changed or removed. Please log in again.';
    }
    throw e;
  },
  async write() {
    try { await this.send('save', this.stateBody()); } catch (e) { this.lost(e); }
  },
  setStatus(st, err) {
    this.status = st;
    this.error = err || '';
    if (st === 'synced') this.lastSynced = Date.now();
    refreshSettings();
  },
  init() {
    if (!this.enabled) return;
    try { this.session = JSON.parse(localStorage.getItem(SESSION_KEY)); } catch (e) { this.session = null; }
    if (this.session) this.pull();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.session) this.pull(); });
  },
  forget() { this.session = null; localStorage.removeItem(SESSION_KEY); },
  async account(mode, user, pw) {
    user = String(user || '').trim().toLowerCase();
    this.lastUser = user;
    if (!/^[a-z0-9_-]{3,20}$/.test(user)) { this.setStatus('error', SYNC_ERRORS.bad); return; }
    if (String(pw || '').length < 4) { this.setStatus('error', 'Password: at least 4 characters.'); return; }
    this.busy = true;
    this.setStatus('syncing');
    try {
      this.session = { user, hash: await hashPw(user, pw) };
      if (mode === 'signup') {
        if (!state.updatedAt) state.updatedAt = Date.now();
        await this.send('signup', this.stateBody());
      } else {
        const remote = await this.send('login');
        if (remote.data) adopt(remote, true); else await this.write();
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify(this.session));
      this.setStatus('synced');
      toast(mode === 'signup' ? 'Account created ✓' : 'Logged in ✓');
    } catch (e) {
      this.session = null;
      this.setStatus('error', e.message);
    }
    this.busy = false;
  },
  async pull() {
    if (!this.session || this.busy) return;
    this.busy = true;
    this.setStatus('syncing');
    try {
      let remote;
      try { remote = await this.send('login'); } catch (e) { this.lost(e); }
      if ((remote.updatedAt || 0) > (state.updatedAt || 0)) adopt(remote);
      else if ((state.updatedAt || 0) > (remote.updatedAt || 0)) await this.write();
      this.setStatus('synced');
    } catch (e) {
      this.setStatus('error', e.message);
    }
    this.busy = false;
  },
  push() {
    if (!this.enabled || !this.session) return;
    clearTimeout(this.timer);
    this.status = 'syncing';
    this.timer = setTimeout(() => {
      this.write().then(() => this.setStatus('synced')).catch((e) => this.setStatus('error', e.message));
    }, 1500);
  },
  async logout() {
    clearTimeout(this.timer);
    try { await this.write(); } catch (e) {
      if (this.session && !confirm('Your latest changes could not be synced. Log out anyway?')) return;
    }
    this.forget();
    localStorage.removeItem(KEY);
    state = blank();
    draft = null;
    this.setStatus('off');
    toast('Logged out. Your data is saved in your account.');
    go('home');
  },
  async deleteAccount() {
    try { await this.send('delete'); } catch (e) { /* ignore */ }
    this.forget();
  },
};
function adopt(remote, quiet) {
  try {
    state = normalize(JSON.parse(remote.data));
    localStorage.setItem(KEY, JSON.stringify(state));
    draft = null;
    route(true);
    if (!quiet) toast('Updated from your account');
  } catch (e) { /* ignore a broken copy */ }
}
function refreshSettings() { if ($('#v-settings').classList.contains('active')) renderSettings(); }

/* ============================================================ routing */
const VIEWS = {
  onboard: renderOnboard, plan: renderPlan, home: renderHome, checkin: renderCheckin,
  money: renderMoney, progress: renderProgress, badges: renderBadges, settings: renderSettings,
};
let enterTimer = null;
function route(keepScroll) {
  let name = (location.hash || '#home').slice(1);
  if (!VIEWS[name]) name = 'home';
  if (needsOnboarding() && name !== 'settings') name = 'onboard';
  if (name === 'onboard' && !needsOnboarding() && !draft && !DEMO) name = 'home';
  VIEWS[name]();
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === 'v-' + name));
  const view = $('#v-' + name);
  if (!keepScroll) { // a fresh visit: cards slide in, numbers count up, bars grow
    view.classList.remove('enter');
    void view.offsetWidth;
    view.classList.add('enter');
    clearTimeout(enterTimer);
    enterTimer = setTimeout(() => view.classList.remove('enter'), 1600);
    countUp(view);
  } else {
    document.querySelectorAll('.view.enter').forEach((v) => v.classList.remove('enter'));
  }
  const tab = name === 'plan' ? 'money' : name;
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === tab));
  document.body.classList.toggle('onboarding', name === 'onboard');
  if (!keepScroll) window.scrollTo(0, 0);
}
function go(tab) { if (location.hash === '#' + tab) route(); else location.hash = tab; }

/* ============================================================ events */
document.addEventListener('submit', (e) => {
  const form = e.target;
  const kind = form.dataset.form;
  if (!kind) return;
  e.preventDefault();
  const f = new FormData(form);
  if (kind === 'basics') {
    draft.basics = {
      members: Math.max(1, parseInt(f.get('members'), 10) || 1),
      amount: optNum(f.get('amount')),
      units: optNum(f.get('units')),
      waterBill: optNum(f.get('waterBill')),
      gasSpend: optNum(f.get('gasSpend')),
    };
    draft.step = 1;
    route();
  } else if (kind === 'setup') {
    const p = optNum(f.get('elecPrice'));
    Object.assign(state.setup, {
      members: Math.max(1, parseInt(f.get('members'), 10) || 1),
      elecPrice: p || state.setup.elecPrice,
      priceEstimated: p && p !== state.setup.elecPrice ? false : state.setup.priceEstimated,
      waterBill: optNum(f.get('waterBill')) || 0,
      waterPrice: optNum(f.get('waterPrice')) || 0,
      gasSpend: optNum(f.get('gasSpend')) || 0,
      bucketL: optNum(f.get('bucketL')) || 15,
      basicsSkipped: false,
    });
    save();
    toast('Saved');
    go('home');
  } else if (kind === 'goal') {
    const amount = optNum(f.get('amount'));
    if (!amount) return;
    const before = badgeSet();
    state.goal = { name: String(f.get('name') || 'Our goal').trim().slice(0, 40) || 'Our goal', amount };
    save();
    if (!celebrateNew(before)) toast('Goal set! 🎯');
    route(true);
  } else if (kind === 'account') {
    Sync.account(e.submitter && e.submitter.value === 'signup' ? 'signup' : 'login', f.get('user'), f.get('pw'));
  } else if (kind === 'checkin') {
    const month = f.get('month');
    if (!isMonth(month)) return;
    const before = badgeSet();
    const mode = f.get('wmode') === 'litres' ? 'litres' : 'buckets';
    const wv = optNum(f.get('water')) || 0;
    const rec = {
      month,
      elec: optNum(f.get('elec')) || 0,
      waterInput: { mode, value: wv },
      waterL: mode === 'litres' ? wv : wv * (state.setup.bucketL || 15) * daysIn(month),
      bags: optNum(f.get('bags')) || 0,
      seg: f.get('seg') === 'on',
      elecBill: optNum(f.get('elecBill')),
      waterBill: optNum(f.get('waterBill')),
      gas: optNum(f.get('gas')),
      scrap: optNum(f.get('scrap')) || 0,
      challengeId: null,
      challengeDone: false,
    };
    const old = state.months.find((x) => x.month === month);
    if (old) { rec.challengeId = old.challengeId; rec.challengeDone = old.challengeDone; }
    if (state.challenge) {
      rec.challengeId = state.challenge.id;
      rec.challengeDone = f.get('done') === 'on';
      state.challenge = null;
    }
    if (rec.elecBill && rec.elec > 0) {
      state.setup.elecPrice = Math.round((rec.elecBill / rec.elec) * 100) / 100;
      state.setup.priceEstimated = false;
    }
    state.months = state.months.filter((x) => x.month !== month).concat(rec);
    save();
    if (!celebrateNew(before)) toast(rec.challengeDone ? 'Saved! Challenge complete 🎯' : 'Check-in saved');
    go('home');
  }
});

document.addEventListener('input', (e) => {
  const card = e.target.closest('[data-calc]');
  if (card) calc(card);
});

document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.name === 'wmode') updateWaterHint();
  if (t.name === 'theme') {
    try { localStorage.setItem(THEME_KEY, t.value); } catch (err) { /* private mode */ }
    applyTheme();
  }
  if (t.id === 'month' && isMonth(t.value)) renderCheckin(t.value);
  if (t.name === 'app' || t.name === 'up') {
    const card = t.closest('[data-calc]');
    if (t.name === 'app') {
      const a = APPLIANCES[t.value];
      card.querySelector('[name="w"]').value = a[1];
      card.querySelector('[name="h"]').value = a[2];
    } else {
      const u = UPGRADES[t.value];
      card.querySelector('[name="old"]').value = u[1];
      card.querySelector('[name="new"]').value = u[2];
      card.querySelector('[name="h"]').value = u[3];
    }
    calc(card);
  }
  if (t.dataset.action === 'import' && t.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const s = JSON.parse(reader.result);
        if (!s || !Array.isArray(s.months)) throw new Error('bad file');
        state = normalize(s);
        save();
        draft = null;
        toast('Backup restored');
        go('home');
      } catch (err) {
        toast('That file is not an EcoGhar backup');
      }
    };
    reader.readAsText(t.files[0]);
  }
});

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action]');
  if (!b || b.tagName === 'INPUT') return;
  const a = b.dataset.action;
  if (a === 'answer') {
    draft.habits[b.dataset.q] = b.dataset.v;
    const block = b.closest('.q');
    block.classList.remove('missing');
    block.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b));
  } else if (a === 'ob-next') {
    const qs = HABIT_QS.filter((q) => STEPS[draft.step].groups.includes(q.group));
    const missing = qs.filter((q) => !draft.habits[q.id]);
    if (missing.length) {
      missing.forEach((q) => $(`[data-qblock="${q.id}"]`).classList.add('missing'));
      $(`[data-qblock="${missing[0].id}"]`).scrollIntoView({ behavior: 'smooth', block: 'center' });
      toast('Please answer every question');
      return;
    }
    nextStep();
  } else if (a === 'ob-skip') {
    if (draft.step === 0) draft.basics = { members: 4, amount: null, units: null, waterBill: null, gasSpend: null, skipped: true };
    nextStep();
  } else if (a === 'ob-start') {
    draft.intro = false;
    route();
  } else if (a === 'ob-intro') {
    draft.intro = true;
    route();
  } else if (a === 'finish-habits') {
    const h = state.habits || {};
    const i = STEPS.findIndex((st) => st.groups && HABIT_QS.some((q) => st.groups.includes(q.group) && !h[q.id]));
    startOnboarding(i > 0 ? i : 1);
    go('onboard');
  } else if (a === 'show-leaks') {
    showAllLeaks = !showAllLeaks;
    b.parentElement.querySelector('.leaks').classList.toggle('all', showAllLeaks);
    b.textContent = showAllLeaks ? 'Show fewer' : `Show all ${b.dataset.n} leaks`;
  } else if (a === 'install') {
    if (installPrompt) {
      installPrompt.prompt();
      installPrompt.userChoice.finally(() => { installPrompt = null; refreshSettings(); });
    }
  } else if (a === 'ob-back') {
    draft.step = Math.max(0, draft.step - 1);
    route();
  } else if (a === 'ob-cancel') {
    draft = null;
    go(DEMO ? 'home' : 'settings');
  } else if (a === 'redo-habits') {
    startOnboarding(1);
    go('onboard');
  } else if (a === 'toggle-leak') {
    const before = badgeSet();
    state.leaksFixed[b.dataset.id] = !state.leaksFixed[b.dataset.id];
    save();
    if (state.leaksFixed[b.dataset.id] && !celebrateNew(before)) toast('Nice! Leak fixed 🔧');
    route(true);
  } else if (a === 'clear-goal') {
    state.goal = null; save(); route(true);
  } else if (a === 'pick-challenge') {
    state.challenge = { id: b.dataset.id }; save(); toast('Challenge accepted!'); route(true);
  } else if (a === 'clear-challenge') {
    state.challenge = null; save(); route(true);
  } else if (a === 'delete') {
    if (confirm('Delete the check-in for ' + monthLabel(b.dataset.month, true) + '?')) {
      state.months = state.months.filter((x) => x.month !== b.dataset.month);
      save();
      route(true);
    }
  } else if (a === 'export') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'ecoghar-backup-' + thisMonth() + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } else if (a === 'reset') {
    const msg = Sync.session ? 'Delete all EcoGhar data on this device AND your online account? This cannot be undone.'
      : 'Delete all EcoGhar data on this device? This cannot be undone.';
    if (confirm(msg)) {
      if (Sync.session) Sync.deleteAccount();
      if (!DEMO) localStorage.removeItem(KEY);
      state = blank();
      draft = null;
      go('home');
    }
  } else if (a === 'sync-now') {
    Sync.pull();
  } else if (a === 'log-out') {
    Sync.logout();
  }
});

window.addEventListener('hashchange', () => route());

/* ============================================================ sample data (?demo=1, never saved) */
function sampleState() {
  const end = thisMonth();
  const elec = [312, 298, 290, 266, 251, 236];
  const buckets = [14, 14, 13, 12, 12, 11];
  const bags = [18, 17, 15, 14, 12, 11];
  const seg = [false, false, true, true, true, true];
  const gas = [950, 950, 900, 900, 880, 850];
  const scrap = [0, 0, 0, 120, 90, 110];
  const chal = [null, 'lights', null, 'taps', 'compost', 'clothbag'];
  const done = [false, true, false, true, false, false];
  const months = elec.map((e, i) => {
    const month = addMonths(end, i - 5);
    return {
      month, elec: e, waterInput: { mode: 'buckets', value: buckets[i] },
      waterL: buckets[i] * 15 * daysIn(month), bags: bags[i], seg: seg[i],
      elecBill: Math.round(e * 7.5), waterBill: 300, gas: gas[i], scrap: scrap[i],
      challengeId: chal[i], challengeDone: done[i],
    };
  });
  return {
    setup: { members: 4, elecBill: 2340, elecUnits: 312, elecPrice: 7.5, priceEstimated: false, waterBill: 300, waterPrice: 0, gasSpend: 950, bucketL: 15 },
    habits: {
      lights: 'sometimes', standby: 'no', bulbs: 'mix', ac: '22', geyser: 'on', solar: 'no',
      brush: 'on', bath: 'shower', leaks: 'one', ro: 'drain', laundry: 'half',
      cooking: 'sometimes', segregate: 'sometimes', compost: 'no', bags: 'sometimes', scrap: 'no',
    },
    leaksFixed: { standby: true, leaks: true, scrap: true },
    goal: { name: 'A new bicycle', amount: 3000 },
    months,
    challenge: { id: 'standby' },
    updatedAt: 0,
  };
}

/* ============================================================ start */
document.querySelectorAll('.tabs a').forEach((a) => { a.querySelector('.ic').innerHTML = icon(a.dataset.icon); });
applyTheme();
if (window.matchMedia) {
  const mq = matchMedia('(prefers-color-scheme: dark)');
  if (mq.addEventListener) mq.addEventListener('change', applyTheme); else if (mq.addListener) mq.addListener(applyTheme);
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; refreshSettings(); });
window.addEventListener('appinstalled', () => { installPrompt = null; refreshSettings(); });
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* offline mode is optional */ });
}
state = DEMO ? sampleState() : load();
if (DEMO && new URLSearchParams(location.search).get('demo') === 'start') {
  state.months = []; state.leaksFixed = {}; state.goal = null; state.challenge = null; // first-use view
}
if (DEMO) {
  $('#demoBadge').href = EXIT_HREF;
  $('#demoBadge').hidden = false;
} else {
  $('#demoLink').href = DEMO_HREF;
  $('#demoLink').innerHTML = icon('play') + 'Try demo';
  $('#demoLink').hidden = false;
}
route();
Sync.init();
