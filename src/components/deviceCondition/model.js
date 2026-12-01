// Shared Device Condition model — IDENTICAL in all three apps (see theme.js).
// One questionnaire config, one submission shape, one read-side normaliser and
// one diff, so Customer, Partner and Employee show the same answers the same way.
import { Smartphone, Hand, TabletSmartphone, Frame, BatteryMedium, Camera, Plug, ClipboardCheck } from 'lucide-react-native';

// ── Canonical fallbacks (Customer App questionnaire) — used only when master data is empty ──
export const FALLBACK_QUESTIONS = {
  DEAD: [
    { id: 'd1', question: 'What is the current condition of your phone?', helperText: '', options: ['Phone Dead (Not powering on)', 'Unknown Condition (Not sure / partially working)'] },
    { id: 'd2', question: "Is your phone's display original?", helperText: 'Choose Yes if never changed.', options: ['Yes', 'No'] },
  ],
  WORKING: [
    { id: 'w1', question: 'Is your phone working properly?', helperText: 'Check your phone powers on.', options: ['Yes', 'No'] },
    { id: 'w2', question: 'Is your touchscreen working properly?', helperText: 'Check touch functionality.', options: ['Yes', 'No'] },
    { id: 'w3', question: "Is your phone's display original?", helperText: 'Choose Yes if never changed.', options: ['Yes', 'No'] },
    { id: 'w4', question: 'Is your phone have a valid warranty?', helperText: '', options: ['Yes', 'No'] },
  ],
};
export const FALLBACK_GROUPS = [
  { id: 'SCREEN_VISIBLE', code: 'SCREEN_VISIBLE', name: 'Screen Condition on your Device', options: ['No Damage', 'Minor Spot or patches', 'Major Spot or patches', 'Multiple Visible line', 'Discoloration'] },
  { id: 'TOUCH_GLASS', code: 'TOUCH_GLASS', name: 'Touch Glass Condition on your device', options: ['No Damage', '1 or 2 Minor Scratches', 'Heavy Scratches', 'TouchGlass Broken'] },
  { id: 'BACK_PANEL', code: 'BACK_PANEL', name: 'Back Panel Condition on your Device', options: ['No Damage', '1 or 2 Minor Scratches', 'Heavy Scratches or deep scratches', 'Light Cover Marks on Body', 'Heavy Cover Marks on Body', 'Back Panel Broken'] },
  { id: 'SIDE_PANEL', code: 'SIDE_PANEL', name: 'side and Center Panel Condition on your device', options: ['No defects', 'Minor dent or scratches', 'Major dent or heavy scratches', 'Center panel broken or cracked or bend'] },
];
export const FALLBACK_ISSUES = ['Battery issue', 'Battery Replaced Local Market', 'Flash Light Not Working', 'Front Camera not working', 'Back Camera not working', 'Camera Glass Broken', 'Sim Slot Broken', 'Network issues', 'Speaker not working', 'Mic not working', 'Touch Id or Face Id not working', 'Volume Button not working', 'WiFi or Bluetooth not working', 'Charging Port not working', 'Proximity Sensor not working', 'Power button not working', 'Ear Speaker not working or low', 'Vibrator not working'];

// Accessories & warranty (Customer App lists — same ids everywhere: accessoryCode / warrantyCode).
export const ACCESSORIES = [
  { id: 'original_charger', label: 'Original Charger', icon: 'flash-outline' },
  { id: 'original_box', label: 'Original Box', icon: 'cube-outline' },
  { id: 'purchase_invoice', label: 'Purchase Bill / Invoice', icon: 'receipt-outline' },
];
export const WARRANTY = [
  { id: 'none', label: 'No Warranty', short: 'No Warranty' },
  { id: 'lt_3', label: 'Less then 3 months', short: '< 3 months' },
  { id: '3_6', label: '3 - 6 months', short: '3 - 6 months' },
  { id: '6_11', label: '6 - 11 months', short: '6 - 11 months' },
  { id: 'gt_11', label: 'More then 11 months', short: '> 11 months' },
];
// Laptop / audio / watch / tablet flows carry no warranty question.
export const NO_WARRANTY_KEYWORDS = ['LAPTOP', 'AUDIO', 'WATCH', 'HEADPHONE', 'EARBUD', 'TABLET'];
export const hasWarrantyQuestion = (device) => !NO_WARRANTY_KEYWORDS.some((k) => String(device?.categoryCode || device?.categoryName || '').toUpperCase().includes(k));

export const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
// "BATTERY_ISSUE" → "Battery issue"; mixed-case text keeps its casing.
export const human = (code) => {
  const t = String(code || '').replace(/[_-]+/g, ' ').trim().replace(/\s+/g, ' ');
  return (t === t.toUpperCase() ? t.toLowerCase() : t).replace(/^./, (c) => c.toUpperCase());
};
export const isNoAnswer = (opt) => /^no\b/i.test(String(opt).trim());
export const NO_DEFECTS = /no\s*(defect|damage)/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Display order: Screen → Touch Glass → Back Panel → Side & Center → (others, API order)
const orderRank = (g) => {
  const n = `${g.name || ''} ${g.code || ''}`.toLowerCase();
  if (n.includes('screen') || n.includes('display')) return 1;
  if (n.includes('touch')) return 2;
  if (n.includes('back')) return 3;
  if (n.includes('side') || n.includes('center')) return 4;
  return 99;
};
export const sortGroups = (arr) => [...arr].sort((a, b) => orderRank(a) - orderRank(b));

// Admin data sometimes glues two options into one label ("No defects   1 or 2Minor
// Scratches"): each part is its own tile, both keep the admin option id.
const splitMerged = (opts) => opts.flatMap((o) => {
  const parts = String(o.label || '').split(/\s{2,}/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return [o];
  return parts.map((p, k) => ({ ...o, id: k ? `${o.id}#${k}` : o.id, optionId: o.id, label: p.replace(/(\d)([A-Za-z])/g, '$1 $2') }));
});
// A group's options (master rows, else the fallback list). Back Panel always offers "No defects".
export const groupOpts = (g, optsByGroup) => {
  const opts = splitMerged(optsByGroup?.[g.id]?.length ? optsByGroup[g.id] : (g.options || []).map((o, i) => ({ id: `${g.id}-${i}`, label: o })));
  const isBack = /back/i.test(`${g.name || ''} ${g.code || ''}`);
  return isBack && !opts.some((o) => NO_DEFECTS.test(o.label)) ? [{ id: `${g.id}-no-defects`, label: 'No defects' }, ...opts] : opts;
};
// Server option ids are UUIDs; split tiles send their admin option id, fallback options send none.
export const optionIdOf = (s) => (UUID_RE.test(String(s.optionId || s.id)) ? (s.optionId || s.id) : null);

export const groupIcon = (g) => {
  const n = `${g?.name || g?.group || ''} ${g?.code || g?.groupCode || ''}`.toLowerCase();
  if (n.includes('touch')) return Hand;
  if (n.includes('screen') || n.includes('display')) return Smartphone;
  if (n.includes('back') || n.includes('body')) return TabletSmartphone;
  if (n.includes('side') || n.includes('center') || n.includes('frame')) return Frame;
  if (n.includes('battery') || n.includes('power')) return BatteryMedium;
  if (n.includes('camera')) return Camera;
  if (n.includes('charg') || n.includes('connect')) return Plug;
  return ClipboardCheck;
};

// ── Pre-selection from earlier answers (edit / inspection) ──
export function seedAnswers(questions, priorAnswers = []) {
  const seed = {};
  questions.forEach((q) => {
    const hit = priorAnswers.find((a) => a?.questionId && a.questionId === q.id)
      || priorAnswers.find((a) => a?.question && q.question && norm(a.question) === norm(q.question));
    if (hit?.answer) seed[q.id] = hit.answer;
  });
  return seed;
}
export function seedConditions(groups, optsByGroup, priorConditions = []) {
  const seed = {};
  groups.forEach((g) => {
    const p = priorConditions.find((c) => c?.groupCode && norm(c.groupCode) === norm(g.code))
      || priorConditions.find((c) => (c?.groupName || c?.group) && norm(c.groupName || c.group) === norm(g.name));
    if (!p) return;
    const opts = groupOpts(g, optsByGroup);
    const label = p.optionLabel || p.option;
    const opt = (label && opts.find((o) => norm(o.label) === norm(label))) || (p.optionId && opts.find((o) => o.id === p.optionId));
    if (opt) seed[g.id] = { id: opt.id, optionId: opt.optionId, label: opt.label, groupCode: g.code, groupName: g.name };
  });
  return seed;
}
export function seedIssues(issues, priorIssues = []) {
  const ids = new Set(); const keys = new Set();
  priorIssues.forEach((i) => {
    if (typeof i === 'string') { keys.add(norm(i)); keys.add(norm(human(i))); return; }
    if (i?.issueId) ids.add(i.issueId);
    [i?.issueCode, i?.name, i?.issueCode && human(i.issueCode)].filter(Boolean).forEach((k) => keys.add(norm(k)));
  });
  return issues.filter((it) => ids.has(it.id) || (it.code && keys.has(norm(it.code))) || keys.has(norm(it.name))).map((it) => it.id);
}

// Tap-to-pick / tap-again-to-clear for a condition group (o = null clears).
export function applyPick(selected, g, o) {
  if (!o || selected[g.id]?.id === o.id) { const n = { ...selected }; delete n[g.id]; return n; }
  return { ...selected, [g.id]: { id: o.id, optionId: o.optionId, label: o.label, groupCode: g.code, groupName: g.name } };
}

// ── One submission shape for every app ──
export function toSubmission({ questions = [], answers = {}, selected = {}, issues = [], picked = [] }) {
  return {
    screeningAnswers: questions.filter((q) => answers[q.id]).map((q) => ({ questionId: q.id, question: q.question, answer: answers[q.id] })),
    conditions: Object.values(selected).map((s) => ({ groupCode: s.groupCode, groupName: s.groupName, optionId: optionIdOf(s), optionLabel: s.label })),
    issues: issues.filter((it) => picked.includes(it.id)).map((it) => ({ issueId: it.id, issueCode: it.code || null, name: it.name })),
  };
}

// ── Read side: any stored shape → one view model ──
// Accepts the Customer/Employee submission (screeningAnswers, conditions{groupCode,
// groupName,optionLabel}, issues{issueId,issueCode,name}) and the Partner order's
// customerAnswers (screening{question,answer}, conditions{group,option}, issues[codes]).
// issueNames: optional { [issueId|issueCode]: name } from master data (issueNameMap) for id-only issues.
export function normalizeCondition(src, issueNames = {}) {
  if (!src) return null;
  const arr = (...xs) => xs.find(Array.isArray) || [];
  const screening = arr(src.screeningAnswers, src.screening)
    .filter((a) => a && (a.question || a.questionId))
    .map((a) => ({ key: norm(a.question || a.questionId), question: a.question || '', answer: a.answer || '' }));
  const conditions = arr(src.conditions)
    .filter(Boolean)
    .map((c) => {
      const group = c.groupName || c.group || human(c.groupCode);
      return { key: norm(c.groupCode || group), group, groupCode: c.groupCode || null, option: c.optionLabel || c.option || '' };
    })
    .filter((c) => c.group || c.option);
  // Employee pickup inspections keep a free-text `issues` string beside the structured `functionalIssues`.
  const issues = arr(src.functionalIssues, src.issues)
    .map((i) => (typeof i === 'string' ? human(i) : (i?.name || i?.label || i?.issueName || issueNames[i?.issueId] || issueNames[i?.issueCode] || human(i?.issueCode) || '')))
    .filter(Boolean);
  const accessories = arr(src.accessories)
    .map((a) => (typeof a === 'string' ? human(a) : a?.label || human(a?.accessoryCode)))
    .filter(Boolean);
  const warranty = src.warrantyLabel || (src.warrantyCode ? human(src.warrantyCode) : src.warranty || null);
  return {
    workingCondition: src.workingCondition ? human(String(src.workingCondition).toLowerCase()) : null,
    screening, conditions, issues: [...new Set(issues)], accessories, warranty,
    remarks: src.remarks || src.note || null,
  };
}
export const issueNameMap = (issues = []) => Object.fromEntries(issues.flatMap((it) => [[it.id, it.name], ...(it.code ? [[it.code, it.name]] : [])]));
// "Basic Device Information" rows for DeviceConditionSummary from any app's order / booking / listing object.
const inr = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : `₹${Number(v).toLocaleString('en-IN')}`);
export function deviceInfoRows(o) {
  if (!o) return [];
  const a = o.address || o.pickupAddress || {};
  const place = [a.line1 || a.addressLine, a.area, a.city || o.city, a.pincode].filter(Boolean).join(', ') || o.location || null;
  const fulfil = o.fulfilment || o.fulfilmentType || o.fulfillment;
  return [
    { label: 'Device', value: o.productName || o.modelName || o.deviceName || o.deviceDisplayName || null },
    { label: 'Brand', value: o.brandName || null },
    { label: 'Category', value: o.categoryName || null },
    { label: 'RAM / Storage', value: [o.ramLabel, o.storageLabel || o.storage].filter(Boolean).join(' / ') || null },
    { label: 'Colour', value: o.color || o.colour || null },
    { label: 'IMEI / Serial', value: o.imei || o.serial || null },
    { label: 'Age', value: o.deviceAge || o.ageLabel || null },
    { label: 'Repair history', value: o.repairHistory || null },
    { label: 'Expected price', value: inr(o.expectedPrice) },
    { label: 'Quoted price', value: inr(o.quotedPrice ?? o.quotationPrice) },
    { label: 'Final price', value: inr(o.finalPrice) },
    { label: 'Fulfilment', value: fulfil ? human(String(fulfil).toLowerCase()) : null },
    { label: 'Location', value: place },
  ].filter((r) => r.value);
}
export const hasConditionData = (n) => !!n && (n.screening.length || n.conditions.length || n.issues.length || n.accessories.length || n.warranty);

// Customer-submitted vs verified: one row per difference.
export function diffCondition(customer, verified) {
  if (!customer || !verified) return [];
  const out = [];
  const cq = Object.fromEntries(customer.screening.map((q) => [q.key, q]));
  verified.screening.forEach((q) => {
    const c = cq[q.key];
    if (c && norm(c.answer) !== norm(q.answer)) out.push({ section: 'Screening', item: q.question, customer: c.answer, verified: q.answer });
  });
  const byGroup = (list) => Object.fromEntries(list.map((c) => [norm(c.group), c]));
  const cg = byGroup(customer.conditions);
  const cgCode = Object.fromEntries(customer.conditions.filter((c) => c.groupCode).map((c) => [norm(c.groupCode), c]));
  verified.conditions.forEach((v) => {
    const c = (v.groupCode && cgCode[norm(v.groupCode)]) || cg[norm(v.group)];
    if (c && norm(c.option) !== norm(v.option)) out.push({ section: 'Condition', item: v.group, customer: c.option, verified: v.option });
  });
  const ci = new Set(customer.issues.map(norm));
  const vi = new Set(verified.issues.map(norm));
  verified.issues.filter((i) => !ci.has(norm(i))).forEach((i) => out.push({ section: 'Functional', item: i, customer: 'Not reported', verified: 'Found' }));
  customer.issues.filter((i) => !vi.has(norm(i))).forEach((i) => out.push({ section: 'Functional', item: i, customer: 'Reported', verified: 'Not found' }));
  const ca = new Set(customer.accessories.map(norm));
  const va = new Set(verified.accessories.map(norm));
  if (customer.accessories.length || verified.accessories.length) {
    customer.accessories.filter((a) => !va.has(norm(a))).forEach((a) => out.push({ section: 'Accessories', item: a, customer: 'Included', verified: 'Missing' }));
    verified.accessories.filter((a) => !ca.has(norm(a))).forEach((a) => out.push({ section: 'Accessories', item: a, customer: 'Not listed', verified: 'Included' }));
  }
  if (customer.warranty && verified.warranty && norm(customer.warranty) !== norm(verified.warranty)) {
    out.push({ section: 'Warranty', item: 'Warranty', customer: customer.warranty, verified: verified.warranty });
  }
  return out;
}
