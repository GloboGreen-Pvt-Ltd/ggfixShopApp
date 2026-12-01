import React, { useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { ArrowRight, Check, CircleCheck, CircleHelp, Power } from 'lucide-react-native';
import { getConditionGroups, getConditionOptions, getFunctionalIssues, getScreeningQuestions } from '../../../api/masterData';
import {
  ConditionGroupsSection, FunctionalIssuesSection, ScreeningSection, applyPick, categoryKey, optionIdOf,
  seedAnswers, seedConditions, useConditionMaster,
} from '../../../components/deviceCondition';
import { rf } from '../../../utils/responsive';
import { C, CONTENT_MAX, FieldLabel, PickerModal, PrimaryButton, Section, Segmented, SelectField, SellScreen, TextField, reportErrors } from './kit';
import { LISTING_TYPES, useSellDraft, sellDraftStore } from './draft';
import ConditionArt, { artFor } from './conditionArt';
import { SellPhotosSection, photosCheck } from './SellStepPhotosScreen';
import { notify } from '../../../components/confirm';

// Page 4 (step 2 of 4) — working state, description, defects, missing parts,
// accessories in the box and warranty.

const WORKING = [
  { value: 'WORKING', label: 'Working', sub: 'Fully functional', icon: CircleCheck },
  { value: 'DEAD', label: 'Dead', sub: 'Not working / for parts', icon: Power },
  { value: 'UNVERIFIED', label: 'Unverified', sub: 'Not tested yet', icon: CircleHelp },
];
// Per device family (no Earphones — rarely boxed any more).
const ACCESSORY_SETS = {
  mobile: ['Original Box', 'Charging Cable', 'Adapter', 'Bill / Invoice'],
  laptop: ['Original Box', 'Charger', 'Laptop Bag', 'Bill / Invoice'],
  tablet: ['Original Box', 'Charging Cable', 'Adapter', 'Stylus / Pen', 'Bill / Invoice'],
  watch: ['Original Box', 'Charging Cable', 'Extra Strap', 'Bill / Invoice'],
  audio: ['Original Box', 'Charging Case', 'Charging Cable', 'Bill / Invoice'],
};
const familyOf = (p) => {
  const t = `${p?.categoryCode || ''} ${p?.categoryName || ''}`.toLowerCase();
  if (/laptop|notebook|macbook/.test(t)) return 'laptop';
  if (/tab|ipad/.test(t)) return 'tablet';
  if (/watch/.test(t)) return 'watch';
  if (/audio|ear|head|bud|speaker/.test(t)) return 'audio';
  return 'mobile';
};
const ITEM_CONDITIONS = [
  { value: 'NEW', label: 'New' },
  { value: 'USED', label: 'Used' },
  { value: 'REFURBISHED', label: 'Refurbished' },
];

// Illustrated, tappable card for a problem or an accessory (selected: coloured
// border, tinted art, tick). `danger` marks a selected problem in red.
function ArtCard({ label, kind, on, onPress, width, danger }) {
  const ring = on ? (danger ? C.red : C.teal) : C.border;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      className="active:opacity-85"
      style={{ width, borderRadius: 12, borderWidth: on ? 1.6 : 1, borderColor: ring, backgroundColor: '#FFFFFF', overflow: 'hidden' }}
    >
      <View style={{ alignItems: 'center', justifyContent: 'center', paddingTop: 12, paddingBottom: 8, backgroundColor: on ? (danger ? C.redBg : C.mint) : '#FFFFFF' }}>
        <ConditionArt kind={kind} size={Math.min(64, Math.round(width * 0.5))} />
      </View>
      <View style={{ minHeight: 42, justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 6, backgroundColor: '#F7F8FA' }}>
        <Text numberOfLines={2} style={{ fontSize: rf(10.5), fontWeight: '700', color: C.text, textAlign: 'center', lineHeight: rf(13.5) }}>{label}</Text>
      </View>
      {on ? (
        <View style={{ position: 'absolute', top: 6, right: 6, height: 18, width: 18, borderRadius: 9, backgroundColor: danger ? C.red : C.teal, alignItems: 'center', justifyContent: 'center' }}>
          <Check size={12} color="#FFFFFF" strokeWidth={3} />
        </View>
      ) : null}
    </Pressable>
  );
}
const WARRANTY = [
  { id: 'NONE', label: 'No warranty' },
  { id: 'MANUFACTURER', label: 'Manufacturer Warranty' },
  { id: 'SHOP', label: 'Shop Warranty' },
];
const DESC_LIMIT = { DETAILED: 500, SHORT: 150 };
const DESC_MIN = { DETAILED: 20, SHORT: 10 };

// Accepts 12 Oct 2025, 12/10/2025, 2025-10-12 → ISO date, or null.
// Typed digits → "DD/MM/YYYY" (slashes added as you type).
function maskDate(text) {
  const d = String(text || '').replace(/\D/g, '').slice(0, 8);
  return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join('/');
}
// Stored ISO "YYYY-MM-DD" shown back as "DD/MM/YYYY".
function showDate(v) {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v || '');
}
const addMonths = (n) => {
  const d = new Date();
  d.setMonth(d.getMonth() + n);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
};

function parseDate(text) {
  const s = String(text || '').trim();
  if (!s) return null;
  let d = null;
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) d = new Date(`${s}T00:00:00`);
  else if (dmy) {
    d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    // Reject roll-overs like 31/02 → 03/03.
    if (d.getDate() !== Number(dmy[1]) || d.getMonth() !== Number(dmy[2]) - 1) return null;
  }
  else d = new Date(s);
  return !Number.isNaN(d.getTime()) ? d : null;
}

export default function SellStepConditionScreen({ navigation }) {
  const { draft, ready } = useSellDraft();
  const c = draft.condition;
  const type = draft.listingType;
  const isDevice = type === LISTING_TYPES.DEVICE;
  const isAccessory = type === LISTING_TYPES.ACCESSORY;
  const set = (values) => sellDraftStore.patch('condition', values);

  // Card grid: 3 per row on phones, 4 on large phones / small tablets, 6 on tablets.
  const { width: winW } = useWindowDimensions();
  const gridW = Math.min(winW, CONTENT_MAX) - 32;
  const cols = winW >= 900 ? 6 : winW >= 560 ? 4 : 3;
  const gap = 10;
  const cardW = Math.floor((gridW - gap * (cols - 1)) / cols);
  const product = draft.product;
  const setProduct = (values) => sellDraftStore.patch('product', values);
  const [warrantyOpen, setWarrantyOpen] = useState(false);
  const [errors, setErrors] = useState({});

  // Same master data, question IDs and category-specific sets as Customer Sell / Partner Buy
  // inspection / Employee pickup inspection (shared deviceCondition module).
  const flow = c.working === 'DEAD' ? 'DEAD' : 'WORKING';
  const master = useConditionMaster(
    { getScreeningQuestions, getConditionGroups, getConditionOptions, getFunctionalIssues },
    ready && isDevice ? draft.product.categoryId : null, flow, categoryKey(product),
  );
  const questions = isDevice ? master.questions : [];
  const groups = isDevice ? master.groups : [];
  const issueRows = isDevice ? master.issues : [];
  const issues = issueRows.map((it) => it.name);
  // Draft keeps its stored shape ([{questionId, question, answer}], [{groupCode, groupName, optionId, optionLabel}], [names]).
  const answers = seedAnswers(questions, c.screeningAnswers || []);
  const selected = seedConditions(groups, master.optsByGroup, c.conditions || []);
  const answerFor = (q) => answers[q.id];
  const setAnswer = (qid, opt) => {
    const q = questions.find((x) => x.id === qid);
    const next = { ...answers, [qid]: answers[qid] === opt ? undefined : opt };
    set({ screeningAnswers: questions.filter((x) => next[x.id]).map((x) => ({ questionId: x.id, answer: next[x.id], question: x.question })) });
    if (q) setErrors((e) => ({ ...e, screening: null }));
  };
  const toConditions = (sel) => Object.values(sel).map((v) => ({ groupCode: v.groupCode, groupName: v.groupName, optionId: optionIdOf(v), optionLabel: v.label }));
  const setPick = (g, o) => { set({ conditions: toConditions(applyPick(selected, g, o)) }); setErrors((e) => ({ ...e, physical: null })); };
  const pickedIssueIds = issueRows.filter((it) => (c.issues || []).includes(it.name)).map((it) => it.id);

  const toggleIn = (key, value) => set({ [key]: c[key].includes(value) ? c[key].filter((x) => x !== value) : [...c[key], value] });
  const limit = DESC_LIMIT[c.descriptionMode] || 500;
  const needsWorking = !isAccessory;
  // Dead / Unverified: only the description — no device check, physical condition or problems.
  const deadFlow = c.working === 'DEAD' || c.working === 'UNVERIFIED';
  const showDefects = isDevice && !deadFlow && issues.length > 0;
  const family = familyOf(product);
  const isMobile = family === 'mobile';
  const ACCESSORIES = ACCESSORY_SETS[family];
  // Description only for devices that are Dead / Unverified (accessories & parts keep it).
  const showDescription = !needsWorking || c.working === 'DEAD' || c.working === 'UNVERIFIED';
  // A Working device must carry its IMEI (phones) or serial number (others).
  // IMEI / serial is optional now; its format is still checked when entered.
  const idRequired = false;

  const validate = () => {
    const e = {};
    if (isDevice && !product.itemCondition) e.itemCondition = 'Select the condition type';
    const imei = String(product.imei || '').replace(/\s/g, '');
    if (idRequired && !imei) e.imei = isMobile ? 'Enter the 15-digit IMEI' : 'Enter the serial number';
    else if (isDevice && imei && isMobile && !/^\d{15}$/.test(imei)) e.imei = 'IMEI must be 15 digits';
    else if (isDevice && imei && !isMobile && !/^[A-Za-z0-9-]{4,30}$/.test(imei)) e.imei = 'Serial number: 4-30 letters or digits';
    if (needsWorking && !c.working) e.working = 'Select the item condition';
    const len = c.description.trim().length;
    if (showDescription && len < DESC_MIN[c.descriptionMode]) e.description = `Write at least ${DESC_MIN[c.descriptionMode]} characters`;
    if (showDescription && len > limit) e.description = `Keep it under ${limit} characters`;
    if (isDevice && c.working === 'DEAD' && showDefects && !c.issues.length && !c.missingParts.trim()) {
      e.issues = 'Tell buyers what is not working';
    }
    if (isDevice && !deadFlow && questions.some((q) => !answerFor(q))) e.screening = 'Answer every device check question';
    if (isDevice && !deadFlow && groups.some((g) => !selected[g.id])) e.physical = 'Pick the condition for every part';
    if (c.warrantyType !== 'NONE') {
      const d = parseDate(c.warrantyValidTill);
      if (!d) e.warranty = 'Enter the warranty end date, e.g. 12/10/2026';
      else if (d < new Date(new Date().toDateString())) e.warranty = 'This warranty has already ended';
    }
    setErrors(e);
    return reportErrors(e);
  };

  const next = () => {
    if (!validate()) return;
    // Keep only answers for the questions shown (the flow may have switched).
    if (isDevice) {
      set({
        screeningAnswers: deadFlow ? [] : questions.filter((q) => answerFor(q)).map((q) => ({ questionId: q.id, answer: answerFor(q), question: q.question })),
        conditions: deadFlow ? [] : toConditions(selected),
        ...(deadFlow ? { issues: [], missingParts: '' } : null),
      });
    }
    if (c.warrantyType !== 'NONE') {
      const d = parseDate(c.warrantyValidTill);
      // Local calendar date: toISOString() is UTC and shifts it a day back in IST.
      set({ warrantyValidTill: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` });
    } else if (c.warrantyValidTill) {
      set({ warrantyValidTill: '' });
    }
    const pe = photosCheck();
    if (pe) { setErrors((x) => ({ ...x, photos: pe })); notify('Photos', pe); return; }
    navigation.navigate('SellStepPrice');
  };

  return (
    <SellScreen
      title="Condition & Description"
      subtitle="Step 2 of 3 • Condition, info & photos"
      step={2}
      stepLabels={['Device', 'Details', 'Price']}
      onBack={() => navigation.goBack()}
      footer={<PrimaryButton title="Next" iconRight={ArrowRight} onPress={next} disabled={!ready} />}
    >
      {needsWorking ? (
        <View style={{ marginTop: 10 }}>
          <FieldLabel label="Item Condition" required />
          <Segmented options={WORKING} value={c.working} onChange={(v) => { set({ working: v }); setErrors((e) => ({ ...e, working: null })); }} />
          {errors.working ? <Text style={{ fontSize: rf(11), color: C.red, marginTop: 4 }}>{errors.working}</Text> : null}
        </View>
      ) : null}

      {isDevice ? (
        <View style={{ marginTop: 16 }}>
          <FieldLabel label="Condition Type" required />
          <Segmented options={ITEM_CONDITIONS} value={product.itemCondition} onChange={(v) => { setProduct({ itemCondition: v }); setErrors((e) => ({ ...e, itemCondition: null })); }} />
          {errors.itemCondition ? <Text style={{ fontSize: rf(11), color: C.red, marginTop: 4 }}>{errors.itemCondition}</Text> : null}
          <TextField
            label={isMobile ? 'IMEI Number' : 'Serial Number'}
            required={idRequired}
            hint={idRequired ? undefined : '(Optional)'}
            value={product.imei}
            onChangeText={(t) => { setProduct({ imei: isMobile ? t.replace(/[^0-9]/g, '') : t.replace(/[^A-Za-z0-9-]/g, '').toUpperCase() }); setErrors((e) => ({ ...e, imei: null })); }}
            placeholder={isMobile ? '15-digit IMEI (dial *#06#)' : 'Serial number on the device label'}
            keyboardType={isMobile ? 'number-pad' : 'default'}
            maxLength={isMobile ? 15 : 30}
            error={errors.imei}
          />
        </View>
      ) : null}

      {showDescription ? (
      <View style={{ marginTop: 16 }}>
        <FieldLabel label="Description" required />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {[{ v: 'DETAILED', l: 'Detailed (Recommended)' }, { v: 'SHORT', l: 'Short' }].map(({ v, l }) => {
            const on = c.descriptionMode === v;
            return (
              <Pressable
                key={v}
                onPress={() => set({ descriptionMode: v })}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                className="active:opacity-80"
                style={{ borderRadius: 999, paddingHorizontal: 12, height: 30, justifyContent: 'center', borderWidth: 1, borderColor: on ? C.teal : C.border, backgroundColor: on ? C.mint : '#FFFFFF' }}
              >
                <Text style={{ fontSize: rf(11.5), fontWeight: '800', color: on ? C.teal : C.muted }}>{l}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextField
          value={c.description}
          onChangeText={(t) => { set({ description: t }); setErrors((e) => ({ ...e, description: null })); }}
          placeholder={c.descriptionMode === 'SHORT'
            ? 'e.g. Excellent condition, battery 92%, no scratches.'
            : 'Overall condition, scratches or dents, battery health, repairs done, ownership, box contents…'}
          multiline
          maxLength={limit}
          counter
          error={errors.description}
          style={{ marginTop: 8 }}
        />
      </View>
      ) : null}

      {isDevice && !deadFlow ? (
        <View style={{ marginTop: 16 }}>
          <ScreeningSection questions={questions} answers={answers} onAnswer={setAnswer} />
          {errors.screening ? <Text style={{ fontSize: rf(11), color: C.red, marginBottom: 8 }}>{errors.screening}</Text> : null}
          <ConditionGroupsSection groups={groups} optsByGroup={master.optsByGroup} selected={selected} onPick={setPick} device={product} />
          {errors.physical ? <Text style={{ fontSize: rf(11), color: C.red, marginBottom: 8 }}>{errors.physical}</Text> : null}
        </View>
      ) : null}

      {showDefects ? (
        <View style={{ marginTop: 0 }}>
          <FunctionalIssuesSection
            issues={issueRows}
            picked={pickedIssueIds}
            onToggle={(id) => { const it = issueRows.find((x) => x.id === id); if (it) toggleIn('issues', it.name); setErrors((e) => ({ ...e, issues: null })); }}
          />
          {errors.issues ? <Text style={{ fontSize: rf(11), color: C.red, marginTop: 6 }}>{errors.issues}</Text> : null}
        </View>
      ) : null}

      {!isAccessory ? (
        <TextField
          label="Missing or Damaged Parts"
          hint="(Optional)"
          value={c.missingParts}
          onChangeText={(t) => { set({ missingParts: t }); setErrors((e) => ({ ...e, issues: null })); }}
          placeholder="e.g. Back glass cracked, SIM tray missing"
          maxLength={200}
          style={{ marginTop: 16 }}
        />
      ) : null}

      {isDevice ? (
        <Section title="Do you have the following?" sub="Select the accessories included with the device">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
            {ACCESSORIES.map((a) => (
              <ArtCard key={a} label={a} kind={artFor(a)} width={cardW} on={c.accessories.includes(a)} onPress={() => toggleIn('accessories', a)} />
            ))}
          </View>
          <TextField value={c.accessoriesOther} onChangeText={(t) => set({ accessoriesOther: t })} placeholder="Other (specify)" maxLength={80} style={{ marginTop: 10 }} />
        </Section>
      ) : null}

      <Section title="Warranty Information">
        <SelectField
          value={WARRANTY.find((w) => w.id === c.warrantyType)?.label}
          placeholder="Select warranty"
          onPress={() => setWarrantyOpen(true)}
          style={{ marginTop: 0 }}
        />
        {c.warrantyType !== 'NONE' ? (
          <TextField
            label="Valid Till"
            required
            value={showDate(c.warrantyValidTill)}
            onChangeText={(t) => { set({ warrantyValidTill: maskDate(t) }); setErrors((e) => ({ ...e, warranty: null })); }}
            placeholder="DD/MM/YYYY"
            maxLength={10}
            keyboardType="number-pad"
            error={errors.warranty}
          />
        ) : null}
        {c.warrantyType !== 'NONE' ? (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            {[[3, '3 months'], [6, '6 months'], [12, '1 year']].map(([n, label]) => (
              <Pressable key={n} onPress={() => { set({ warrantyValidTill: addMonths(n) }); setErrors((e) => ({ ...e, warranty: null })); }}
                accessibilityRole="button" accessibilityLabel={`Warranty ${label} from today`}
                style={{ paddingHorizontal: 12, height: 30, borderRadius: 999, borderWidth: 1, borderColor: C.border, justifyContent: 'center', backgroundColor: '#FFFFFF' }}>
                <Text style={{ fontSize: rf(11.5), fontWeight: '800', color: C.teal }}>+{label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Section>

      <Section title="Photos" sub="Camera or gallery · tap a photo to set cover, reorder or remove">
        <SellPhotosSection />
        {errors.photos ? <Text style={{ fontSize: rf(11), color: C.red, marginTop: 6 }}>{errors.photos}</Text> : null}
      </Section>

      <PickerModal
        visible={warrantyOpen}
        title="Warranty"
        options={WARRANTY}
        searchable={false}
        selectedId={c.warrantyType}
        onSelect={(o) => { setWarrantyOpen(false); set({ warrantyType: o.id }); setErrors((e) => ({ ...e, warranty: null })); }}
        onClose={() => setWarrantyOpen(false)}
      />
    </SellScreen>
  );
}
