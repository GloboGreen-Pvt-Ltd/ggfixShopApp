// Shared Device Condition UI — IDENTICAL in all three apps (see theme.js).
// The Customer "Sell Device · Device Condition" page is the master design: the
// same cards, Yes/No buttons, picture tiles and colours are used to answer
// (Customer), inspect (Employee / Partner shop) and review (all apps, read-only,
// optionally compared with the customer's submission).
import React, { useEffect, useState } from 'react';
import { Image, Pressable, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Check, ClipboardList, Images, Info, MessageSquareText, Package, ShieldCheck, Smartphone, TriangleAlert, Wrench } from 'lucide-react-native';
import { BRAND, cardShadow, rf, rlh } from './theme';
import ConditionArt, { artKind, artVariant, deviceShape } from './ConditionArt';
import FunctionalArt from './FunctionalArt';
import {
  ACCESSORIES, FALLBACK_GROUPS, FALLBACK_ISSUES, FALLBACK_QUESTIONS, WARRANTY, diffCondition, groupIcon, groupOpts, isNoAnswer, norm, sortGroups,
} from './model';
import { issuesFor } from './questionSets';

export const ART = 52;
const LABEL_LH = rlh(14);
const TILE_H = 10 + ART + 6 + LABEL_LH * 3 + 8;
const DIFF = { line: BRAND.yellow, bg: BRAND.yellowSoft, ink: BRAND.amberInk };

// ── Building blocks ──────────────────────────────────────────────────────────
export function ConditionCard({ Icon, title, subtitle, right, children, style }) {
  return (
    <View style={[{ backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E8EAEE', padding: 12, marginTop: 10, ...cardShadow }, style]}>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 10 }}>
          {Icon ? (
            <View style={{ height: 32, width: 32, borderRadius: 9, backgroundColor: BRAND.greenSoft, alignItems: 'center', justifyContent: 'center', marginRight: 10 }}>
              <Icon size={17} color={BRAND.green} />
            </View>
          ) : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: rf(16), fontWeight: '800', color: BRAND.ink }}>{title}</Text>
            {subtitle ? <Text style={{ fontSize: rf(11.5), color: BRAND.muted, marginTop: 1 }}>{subtitle}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function TickBadge() {
  return (
    <View style={{ position: 'absolute', top: 5, right: 5, height: 18, width: 18, borderRadius: 9, backgroundColor: BRAND.green, alignItems: 'center', justifyContent: 'center' }}>
      <Check size={11} color="#FFFFFF" strokeWidth={3} />
    </View>
  );
}

/** Picture tile (condition option / functional issue). `caption` sits above the art; `flag` = differs from the customer. */
export function ArtTile({ cols, active, onPress, role, label, renderArt, caption, flag, dim }) {
  const bg = flag ? DIFF.bg : active ? BRAND.greenSoft : '#F7F8FB';
  const border = flag ? DIFF.line : active ? BRAND.green : '#ECEEF3';
  const Box = onPress ? TouchableOpacity : View;
  return (
    <View style={{ width: `${100 / cols}%`, padding: 3, opacity: dim ? 0.55 : 1 }}>
      <Box
        {...(onPress ? { activeOpacity: 0.85, onPress, accessibilityRole: role, accessibilityState: { checked: active } } : { accessible: true, accessibilityLabel: `${caption ? `${caption}: ` : ''}${label}` })}
        style={{ minHeight: TILE_H + (caption ? LABEL_LH : 0), borderRadius: 12, paddingTop: caption ? 6 : 10, paddingBottom: 8, paddingHorizontal: 4, alignItems: 'center', backgroundColor: bg, borderWidth: 1.5, borderColor: border }}
      >
        {caption ? <Text numberOfLines={1} style={{ fontSize: rf(10), lineHeight: LABEL_LH, fontWeight: '800', color: flag ? DIFF.ink : BRAND.green, marginBottom: 2 }}>{caption}</Text> : null}
        <View style={{ height: ART, justifyContent: 'center' }}>{renderArt(bg)}</View>
        <Text numberOfLines={3} style={{ marginTop: 6, textAlign: 'center', fontSize: rf(11), lineHeight: LABEL_LH, fontWeight: '700', color: active || flag ? BRAND.ink : BRAND.body }}>{label}</Text>
        {active && onPress ? <TickBadge /> : null}
      </Box>
    </View>
  );
}

/** One answer button (Yes = green tick, No = red cross). Without onPress it is a read-only pill. */
export function AnswerButton({ opt, active, onPress, layout, ghost }) {
  const isNo = isNoAnswer(opt);
  const tone = isNo ? BRAND.red : BRAND.green;
  const Box = onPress ? TouchableOpacity : View;
  const lay = layout === 'side' ? { width: 74, marginLeft: 8 } : layout === 'inline' ? { flex: 1, marginHorizontal: 3, marginTop: 8 } : layout === 'pill' ? { marginLeft: 8, paddingHorizontal: 12 } : { marginTop: 8 };
  return (
    <Box
      {...(onPress ? { activeOpacity: 0.85, onPress, accessibilityRole: 'radio', accessibilityState: { checked: active } } : {})}
      style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 34, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9,
        borderWidth: active ? 1.5 : 1, borderColor: active ? tone : '#E8EAEE', backgroundColor: active ? (isNo ? BRAND.redSoft : BRAND.greenSoft) : BRAND.bg,
        opacity: ghost ? 0.6 : 1, ...lay,
      }}
    >
      {active ? <Ionicons name={isNo ? 'close-circle' : 'checkmark-circle'} size={16} color={tone} style={{ marginRight: 5 }} /> : null}
      <Text style={{ flexShrink: 1, fontSize: rf(12.5), fontWeight: active ? '800' : '600', color: active ? tone : BRAND.ink, textAlign: 'center' }}>{opt}</Text>
    </Box>
  );
}

const QuestionText = ({ n, q }) => (
  <View style={{ flex: 1, minWidth: 0 }}>
    <Text style={{ fontSize: rf(13), lineHeight: rlh(18), fontWeight: '700', color: BRAND.ink }}>{n}. {q.question}</Text>
    {q.helperText ? <Text style={{ fontSize: rf(10.5), color: BRAND.muted, marginTop: 1 }}>{q.helperText}</Text> : null}
  </View>
);
const DiffNote = ({ text }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
    <TriangleAlert size={13} color={DIFF.ink} />
    <Text style={{ flex: 1, fontSize: rf(11), fontWeight: '700', color: DIFF.ink, marginLeft: 5 }}>{text}</Text>
  </View>
);

// ── Editable sections (Customer answers · Employee / Partner inspection) ─────
/** compare: { [questionText]: customerAnswer } — flags a different pick. */
export function ScreeningSection({ questions, answers, onAnswer, compare }) {
  if (!questions.length) return null;
  return (
    <ConditionCard Icon={ClipboardList} title="Screening Questions">
      {questions.map((q, i) => {
        const opts = q.options?.length ? q.options : ['Yes', 'No'];
        const side = opts.length <= 2 && opts.every((o) => String(o).length <= 6);
        const inline = opts.length <= 3 && opts.every((o) => String(o).length <= 14);
        const cust = compare?.[norm(q.question)];
        const differs = !!(cust && answers[q.id] && norm(cust) !== norm(answers[q.id]));
        const btns = opts.map((opt) => (
          <AnswerButton key={opt} opt={opt} active={answers[q.id] === opt} onPress={() => onAnswer(q.id, opt)} layout={side ? 'side' : inline ? 'inline' : 'stack'} />
        ));
        return (
          <View key={q.id} style={{ paddingVertical: 10, borderBottomWidth: i < questions.length - 1 ? 1 : 0, borderBottomColor: '#F1F2F4' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <QuestionText n={i + 1} q={q} />
              {side ? btns : null}
            </View>
            {side ? null : <View style={inline ? { flexDirection: 'row', marginHorizontal: -3 } : null}>{btns}</View>}
            {differs ? <DiffNote text={`Customer said: ${cust}`} /> : null}
          </View>
        );
      })}
    </ConditionCard>
  );
}

const colsFor = (opts) => {
  const longest = opts.reduce((m, o) => Math.max(m, String(o.label || '').length), 0);
  if (opts.length <= 1) return 1;
  if (longest <= 14 || (opts.length === 3 && longest <= 20)) return 3;
  if (longest <= 24) return 2;
  return 1;
};

/**
 * One card per condition group. A picked group collapses to one "Group: option  [Change]"
 * row; tapping the picked option again clears it (onPick(g, null)).
 * compare: { [groupName|groupCode]: customerOption }.
 */
export function ConditionGroupsSection({ groups, optsByGroup, selected, onPick, device, cols: tileCols = 3, compare }) {
  const [reopen, setReopen] = useState({}); // groupId -> true while a picked group is expanded via Change
  return <>{groups.map((g) => {
    const opts = groupOpts(g, optsByGroup);
    const kind = artKind(g);
    const cols = kind ? tileCols : colsFor(opts);
    const cust = compare?.[norm(g.code)] || compare?.[norm(g.name)];
    const pickedLabel = selected[g.id]?.label;
    const differs = !!(cust && pickedLabel && norm(cust) !== norm(pickedLabel));
    const pick = (o) => {
      if (selected[g.id]?.id === o.id) { onPick(g, null); return; }
      onPick(g, o);
      setReopen((m) => ({ ...m, [g.id]: false }));
    };
    if (selected[g.id] && !reopen[g.id]) {
      return (
        <View key={g.id} style={{ marginTop: 8, paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1, borderColor: differs ? DIFF.line : '#E8EAEE', backgroundColor: differs ? DIFF.bg : '#FFFFFF' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ height: 18, width: 18, borderRadius: 9, backgroundColor: BRAND.green, alignItems: 'center', justifyContent: 'center' }}>
              <Check size={11} color="#fff" strokeWidth={3} />
            </View>
            <Text numberOfLines={2} style={{ flex: 1, marginLeft: 8, fontSize: rf(12.5), color: BRAND.ink }}>
              <Text style={{ fontWeight: '800' }}>{g.name}: </Text>{selected[g.id].label}
            </Text>
            <TouchableOpacity
              onPress={() => setReopen((m) => ({ ...m, [g.id]: true }))}
              accessibilityRole="button"
              accessibilityLabel={`Change ${g.name}`}
              style={{ marginLeft: 8, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8, borderWidth: 1, borderColor: BRAND.green }}
            >
              <Text style={{ fontSize: rf(11.5), fontWeight: '700', color: BRAND.green }}>Change</Text>
            </TouchableOpacity>
          </View>
          {differs ? <DiffNote text={`Customer said: ${cust}`} /> : null}
        </View>
      );
    }
    return (
      <ConditionCard key={g.id} Icon={groupIcon(g)} title={g.name}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
          {opts.map((o) => {
            const active = selected[g.id]?.id === o.id;
            if (kind) {
              return (
                <ArtTile key={o.id} cols={cols} active={active} onPress={() => pick(o)} role="radio" label={o.label}
                  renderArt={(bg) => <ConditionArt kind={kind} variant={artVariant(o.label, kind)} size={ART} bg={bg} shape={deviceShape(device)} />} />
              );
            }
            return (
              <View key={o.id} style={{ width: `${100 / cols}%`, padding: 3 }}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => pick(o)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, borderRadius: 12, paddingVertical: 7, paddingHorizontal: cols === 3 ? 7 : 10, backgroundColor: active ? BRAND.greenSoft : BRAND.bg, borderWidth: active ? 1.5 : 1, borderColor: active ? BRAND.green : '#E8EAEE' }}
                >
                  {active ? (
                    <View style={{ height: 18, width: 18, borderRadius: 9, backgroundColor: BRAND.green, alignItems: 'center', justifyContent: 'center' }}>
                      <Check size={11} color="#fff" strokeWidth={3} />
                    </View>
                  ) : (
                    <View style={{ height: 18, width: 18, borderRadius: 9, borderWidth: 2, borderColor: BRAND.ring }} />
                  )}
                  <Text style={{ flex: 1, marginLeft: cols === 3 ? 6 : 8, fontSize: rf(cols === 3 ? 11.5 : 12.5), lineHeight: rlh(cols === 3 ? 14 : 16), fontWeight: active ? '700' : '600', color: active ? BRAND.ink : BRAND.body }}>{o.label}</Text>
                </TouchableOpacity>
              </View>
            );
          })}
        </View>
        {differs ? <DiffNote text={`Customer said: ${cust}`} /> : null}
      </ConditionCard>
    );
  })}</>;
}

/** Functional issues (optional, multi-select). compare: Set of the customer's issue names (normalised). */
export function FunctionalIssuesSection({ issues, picked, onToggle, cols = 3, compare }) {
  if (!issues.length) return null;
  return (
    <ConditionCard Icon={Wrench} title="Functional Issues" subtitle="Select any that apply (optional)">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
        {issues.map((it) => {
          const on = picked.includes(it.id);
          const custHad = compare ? compare.has(norm(it.name)) : null;
          const flag = compare ? on !== custHad : false;
          return (
            <ArtTile key={it.id} cols={cols} active={on} onPress={() => onToggle(it.id)} role="checkbox" label={it.name}
              caption={flag ? (on ? 'Not reported' : 'Customer reported') : undefined} flag={flag}
              renderArt={() => <FunctionalArt name={it.name} size={ART} />} />
          );
        })}
      </View>
    </ConditionCard>
  );
}

/** Lookups the edit sections take as `compare`, built from a normalised customer submission. */
export function compareMaps(customer) {
  if (!customer) return {};
  const screening = {};
  customer.screening.forEach((q) => { screening[norm(q.question)] = q.answer; });
  const conditions = {};
  customer.conditions.forEach((c) => { if (c.groupCode) conditions[norm(c.groupCode)] = c.option; conditions[norm(c.group)] = c.option; });
  return { screening, conditions, issues: new Set(customer.issues.map(norm)) };
}

/** Accessories (multi) — chips in the master palette. compare: Set of the customer's accessory labels (normalised). */
export function AccessoriesSection({ selected, onToggle, items = ACCESSORIES, compare }) {
  return (
    <ConditionCard Icon={Package} title="Accessories" subtitle="Select what comes with the device (none is fine)">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
        {items.map((a) => {
          const on = selected.includes(a.id);
          const flag = compare ? on !== compare.has(norm(a.label)) : false;
          return (
            <View key={a.id} style={{ width: '33.333%', padding: 3 }}>
              <TouchableOpacity activeOpacity={0.85} onPress={() => onToggle(a.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={{ minHeight: 64, borderRadius: 12, padding: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: flag ? DIFF.bg : on ? BRAND.greenSoft : '#F7F8FB', borderWidth: 1.5, borderColor: flag ? DIFF.line : on ? BRAND.green : '#ECEEF3' }}>
                <Ionicons name={a.icon || 'cube-outline'} size={22} color={on ? BRAND.green : BRAND.body} />
                <Text numberOfLines={2} style={{ marginTop: 4, textAlign: 'center', fontSize: rf(11), fontWeight: '700', color: BRAND.ink }}>{a.label}</Text>
                {on ? <TickBadge /> : null}
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
    </ConditionCard>
  );
}

/** Warranty (single) — same option tiles. compare: the customer's warranty label. */
export function WarrantySection({ value, onPick, compare }) {
  const cust = compare ? WARRANTY.find((w) => norm(w.label) === norm(compare) || norm(w.short) === norm(compare)) : null;
  return (
    <ConditionCard Icon={ShieldCheck} title="Warranty">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
        {WARRANTY.map((w) => {
          const on = value === w.id;
          return (
            <View key={w.id} style={{ width: '33.333%', padding: 3 }}>
              <TouchableOpacity activeOpacity={0.85} onPress={() => onPick(w.id)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={{ minHeight: 44, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? BRAND.greenSoft : '#F7F8FB', borderWidth: 1.5, borderColor: on ? BRAND.green : '#ECEEF3' }}>
                <Text numberOfLines={1} style={{ fontSize: rf(11.5), fontWeight: on ? '800' : '600', color: on ? BRAND.green : BRAND.ink }}>{w.short}</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>
      {cust && value && cust.id !== value ? <DiffNote text={`Customer said: ${cust.label}`} /> : null}
    </ConditionCard>
  );
}

// ── Master data (questions / groups / options / issues) with the canonical fallbacks ──
/**
 * api: { getScreeningQuestions, getConditionGroups, getConditionOptions, getFunctionalIssues } from the app's master-data client.
 * catKey: categoryKey(device) — keeps only the functional issues that fit the category (null = all).
 */
export function useConditionMaster(api, categoryId, flow = 'WORKING', catKey = null) {
  const [state, setState] = useState({ loading: true, questions: [], groups: [], optsByGroup: {}, issues: [] });
  useEffect(() => {
    let alive = true;
    (async () => {
      const f = flow === 'DEAD' ? 'DEAD' : 'WORKING';
      const [qs, gs, is] = await Promise.all([
        api.getScreeningQuestions(f, categoryId).catch(() => []),
        api.getConditionGroups(categoryId).catch(() => null),
        api.getFunctionalIssues(categoryId).catch(() => []),
      ]);
      const groups = sortGroups(gs?.length ? gs : FALLBACK_GROUPS);
      const optsByGroup = {};
      if (gs?.length) {
        const rows = await Promise.all(groups.map((g) => api.getConditionOptions(g.id).catch(() => [])));
        groups.forEach((g, i) => { optsByGroup[g.id] = rows[i]; });
      }
      if (!alive) return;
      setState({
        loading: false,
        questions: qs?.length ? qs : FALLBACK_QUESTIONS[f],
        groups,
        optsByGroup,
        issues: issuesFor(is, catKey, FALLBACK_ISSUES),
      });
    })();
    return () => { alive = false; };
  }, [categoryId, flow, catKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

// ── Read-only summary (order details, review, comparison) ─────────────────────
function Chips({ items, flagged }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
      {items.map((t) => {
        const f = flagged?.has(norm(t));
        return (
          <View key={t} style={{ flexDirection: 'row', alignItems: 'center', margin: 3, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1.5, borderColor: f ? DIFF.line : BRAND.green, backgroundColor: f ? DIFF.bg : BRAND.greenSoft }}>
            <Check size={12} color={f ? DIFF.ink : BRAND.green} strokeWidth={3} />
            <Text style={{ marginLeft: 5, fontSize: rf(12), fontWeight: '700', color: BRAND.ink }}>{t}</Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * The submitted / verified condition in the master card design, read-only.
 * data / compareTo: normalizeCondition() output. With compareTo (the customer's
 * submission) each group shows the customer's and the verified tile side by side
 * and differences are highlighted. device: { brand, model, storage, color, … } rows.
 */
export function DeviceConditionSummary({ data, compareTo, device, deviceInfo, photos, remarks, cols = 3, verifiedLabel = 'Verified' }) {
  if (!data) return null;
  const cmp = compareTo || null;
  const cq = cmp ? Object.fromEntries(cmp.screening.map((q) => [q.key, q.answer])) : {};
  const cgByCode = cmp ? Object.fromEntries(cmp.conditions.filter((c) => c.groupCode).map((c) => [norm(c.groupCode), c.option])) : {};
  const cgByName = cmp ? Object.fromEntries(cmp.conditions.map((c) => [norm(c.group), c.option])) : {};
  const custIssues = cmp ? new Set(cmp.issues.map(norm)) : null;
  const verIssues = new Set(data.issues.map(norm));
  const issueTiles = [...data.issues.map((n) => ({ n, found: true })), ...(cmp ? cmp.issues.filter((n) => !verIssues.has(norm(n))).map((n) => ({ n, found: false })) : [])];
  const accFlag = cmp ? new Set(data.accessories.filter((a) => !cmp.accessories.map(norm).includes(norm(a))).map(norm)) : null;
  const shape = deviceShape(device);
  const rows = (deviceInfo || []).filter((r) => r && r.value);
  return (
    <View>
      {rows.length ? (
        <ConditionCard Icon={Smartphone} title="Basic Device Information">
          {rows.map((r, i) => (
            <View key={r.label} style={{ flexDirection: 'row', paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: '#F1F2F4' }}>
              <Text style={{ width: 110, fontSize: rf(12), color: BRAND.muted }}>{r.label}</Text>
              <Text style={{ flex: 1, fontSize: rf(12.5), fontWeight: '700', color: r.flag ? DIFF.ink : BRAND.ink }}>{r.value}</Text>
            </View>
          ))}
        </ConditionCard>
      ) : null}

      {data.workingCondition || data.screening.length ? (
        <ConditionCard Icon={ClipboardList} title="Screening Questions">
          {data.workingCondition ? <Text style={{ fontSize: rf(12), color: BRAND.muted, marginBottom: 4 }}>{`Device: ${data.workingCondition}`}</Text> : null}
          {data.screening.map((q, i) => {
            const cust = cq[q.key];
            const differs = !!(cust && norm(cust) !== norm(q.answer));
            return (
              <View key={`${q.key}-${i}`} style={{ paddingVertical: 10, borderBottomWidth: i < data.screening.length - 1 ? 1 : 0, borderBottomColor: '#F1F2F4' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <QuestionText n={i + 1} q={q} />
                  <AnswerButton opt={q.answer || '—'} active layout="pill" />
                </View>
                {differs ? <DiffNote text={`Customer said: ${cust}`} /> : null}
              </View>
            );
          })}
        </ConditionCard>
      ) : null}

      {data.conditions.map((c, i) => {
        const kind = artKind({ name: c.group, code: c.groupCode });
        const cust = cmp ? (c.groupCode && cgByCode[norm(c.groupCode)]) || cgByName[norm(c.group)] : null;
        const differs = !!(cust && norm(cust) !== norm(c.option));
        const art = (label) => (bg) => (kind
          ? <ConditionArt kind={kind} variant={artVariant(label, kind)} size={ART} bg={bg} shape={shape} />
          : <Check size={28} color={BRAND.green} />);
        return (
          <ConditionCard key={`${c.key}-${i}`} Icon={groupIcon(c)} title={c.group}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
              {cmp && cust ? <ArtTile cols={cols} active={!differs} label={cust} caption="Customer" renderArt={art(cust)} /> : null}
              <ArtTile cols={cols} active label={c.option || '—'} caption={cmp ? (differs ? verifiedLabel : 'Matches') : undefined} flag={differs} renderArt={art(c.option)} />
            </View>
            {differs ? <DiffNote text={`Changed from “${cust}” to “${c.option}”`} /> : null}
          </ConditionCard>
        );
      })}

      <ConditionCard Icon={Wrench} title="Functional Issues">
        {issueTiles.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }}>
            {issueTiles.map(({ n, found }) => {
              const flag = !!custIssues && (found ? !custIssues.has(norm(n)) : true);
              return (
                <ArtTile key={`${n}-${found}`} cols={cols} active={found} label={n} flag={flag} dim={!found}
                  caption={!custIssues ? undefined : found ? (flag ? 'Not reported' : 'Reported') : 'Not found'}
                  renderArt={() => <FunctionalArt name={n} size={ART} />} />
              );
            })}
          </View>
        ) : <Text style={{ fontSize: rf(12.5), color: BRAND.muted }}>No functional issues.</Text>}
      </ConditionCard>

      {data.accessories.length ? (
        <ConditionCard Icon={Package} title="Accessories"><Chips items={data.accessories} flagged={accFlag} /></ConditionCard>
      ) : null}
      {data.warranty ? (
        <ConditionCard Icon={ShieldCheck} title="Warranty"><Chips items={[data.warranty]} flagged={cmp?.warranty && norm(cmp.warranty) !== norm(data.warranty) ? new Set([norm(data.warranty)]) : null} /></ConditionCard>
      ) : null}
      {photos?.length ? <PhotosCard photos={photos} /> : null}
      {remarks || data.remarks ? (
        <ConditionCard Icon={MessageSquareText} title="Additional Remarks">
          <Text style={{ fontSize: rf(12.5), color: BRAND.ink }}>{remarks || data.remarks}</Text>
        </ConditionCard>
      ) : null}
    </View>
  );
}

export function PhotosCard({ photos, title = 'Device Images' }) {
  const [open, setOpen] = useState(null);
  return (
    <ConditionCard Icon={Images} title={`${title} (${photos.length})`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {photos.map((u) => (
          <Pressable key={u} onPress={() => setOpen(open === u ? null : u)} accessibilityRole="imagebutton" accessibilityLabel="Device image">
            <Image source={{ uri: u }} style={{ width: open === u ? 220 : 72, height: open === u ? 220 : 72, borderRadius: 10, backgroundColor: BRAND.bg }} resizeMode="cover" />
          </Pressable>
        ))}
      </View>
    </ConditionCard>
  );
}

/** Customer Submitted vs Actual Verified, one row per difference (+ remarks / price reason). */
export function DifferencesCard({ customer, verified, remarks, priceReason }) {
  const diffs = diffCondition(customer, verified);
  return (
    <ConditionCard Icon={diffs.length ? TriangleAlert : Info} title="Identified Differences" subtitle={diffs.length ? `${diffs.length} difference${diffs.length > 1 ? 's' : ''} from the customer's submission` : 'Matches the customer’s submission'}>
      {diffs.length ? (
        <View style={{ borderRadius: 12, borderWidth: 1, borderColor: '#E8EAEE', overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', backgroundColor: BRAND.bg, paddingVertical: 6, paddingHorizontal: 8 }}>
            <Text style={{ flex: 1.2, fontSize: rf(11), fontWeight: '800', color: BRAND.muted }}>Item</Text>
            <Text style={{ flex: 1, fontSize: rf(11), fontWeight: '800', color: BRAND.muted }}>Customer Submitted</Text>
            <Text style={{ flex: 1, fontSize: rf(11), fontWeight: '800', color: BRAND.muted }}>Actual Verified</Text>
          </View>
          {diffs.map((d, i) => (
            <View key={`${d.section}-${d.item}-${i}`} style={{ flexDirection: 'row', paddingVertical: 8, paddingHorizontal: 8, borderTopWidth: 1, borderTopColor: '#F1F2F4' }}>
              <Text style={{ flex: 1.2, fontSize: rf(11.5), fontWeight: '700', color: BRAND.ink, paddingRight: 4 }}>{d.item}</Text>
              <Text style={{ flex: 1, fontSize: rf(11.5), color: BRAND.body, paddingRight: 4 }}>{d.customer || '—'}</Text>
              <Text style={{ flex: 1, fontSize: rf(11.5), fontWeight: '800', color: DIFF.ink }}>{d.verified || '—'}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {remarks ? <Text style={{ fontSize: rf(12), color: BRAND.ink, marginTop: 8 }}>{`Inspection remarks: ${remarks}`}</Text> : null}
      {priceReason ? <Text style={{ fontSize: rf(12), color: BRAND.ink, marginTop: 4 }}>{`Price revision reason: ${priceReason}`}</Text> : null}
    </ConditionCard>
  );
}
