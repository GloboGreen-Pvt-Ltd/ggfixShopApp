/**
 * Shared employee assignment list (technician jobs, pickups, deliveries).
 * - Reloads eligibility each time `active` turns true.
 * - Eligible employees first and selectable; checked-out / not-checked-in / inactive below, disabled, with times.
 * - Auto-selects only when exactly one employee is eligible.
 * - Re-reads eligibility right before confirming; the server still enforces attendance.
 * - An attendance error (409 / check-in message) refreshes the list and is shown inline.
 *
 * EmployeeAssignPanel: embed inside an existing sheet.
 * EmployeeAssignModal: standalone popup wrapping the panel.
 * Props: currentId, keyOf (employee → id the API needs; default e.id), filter (employee predicate),
 *        onConfirm(employee) → Promise (throw to keep the popup open), onDone(employee), emptyText.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { Check, RefreshCw, UserCog, X } from 'lucide-react-native';
import SafeModal from './SafeModal';
import { STATUS_LABEL, errorMessage, fetchAssignableEmployees, isAttendanceError, timeLabel } from '../api/employeeEligibility';

const TEAL = '#035C6C';
const TONE = {
  ELIGIBLE: ['#E3F6EA', '#15803D'],
  OWNER: ['#E5F3F5', TEAL],
  CHECKED_OUT: ['#FFF4DC', '#B45309'],
  NOT_CHECKED_IN: ['#F3F4F6', '#6B7280'],
  INACTIVE: ['#FDECEC', '#B42318'],
};
const defaultKey = (e) => e.id;

export function EmployeeAssignPanel({
  active = true, currentId, keyOf = defaultKey, filter, onConfirm, onDone,
  emptyText = 'No employees yet. Add one from Employee Management.', maxHeight,
}) {
  const { height: winH } = useWindowDimensions();
  const [list, setList] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const filterRef = useRef(filter);
  filterRef.current = filter;
  const cur = currentId != null ? String(currentId) : null;
  const keyStr = (e) => { const k = keyOf(e); return k != null && k !== '' ? String(k) : null; };
  const canPick = (e) => e.eligible && keyStr(e) && keyStr(e) !== cur;

  const load = useCallback(async () => {
    setList(null);
    try {
      const all = await fetchAssignableEmployees();
      const rows = filterRef.current ? all.filter(filterRef.current) : all;
      setList(rows);
      return rows;
    } catch (e) {
      setError(errorMessage(e, 'Could not load employees.'));
      setList([]);
      return [];
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    setError('');
    setSelected(null);
    load().then((rows) => {
      const ok = rows.filter(canPick);
      if (ok.length === 1) setSelected(keyStr(ok[0]));
    });
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const rows = list || [];
  const pick = rows.find((e) => keyStr(e) === selected);
  const noneEligible = list !== null && !rows.some(canPick);

  const confirm = async () => {
    if (!pick || saving) return;
    setSaving(true);
    setError('');
    try {
      // Attendance may have changed while the popup was open.
      const fresh = (await load()).find((e) => keyStr(e) === selected);
      if (!fresh || !fresh.eligible) {
        setError(`${pick.name} is no longer available (${STATUS_LABEL[fresh?.status] || 'not found'}). Choose a checked-in employee.`);
        setSelected(null);
        return;
      }
      await onConfirm(fresh);
      onDone?.(fresh);
    } catch (e) {
      if (isAttendanceError(e)) {
        await load();
        setSelected(null);
      }
      setError(errorMessage(e, 'Could not assign. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-[11px] text-gray-500 flex-1 pr-2">Only checked-in employees can be assigned.</Text>
        <Pressable onPress={() => { setError(''); load(); }} disabled={saving || list === null} hitSlop={8}
          accessibilityLabel="Refresh attendance" className="w-8 h-8 rounded-full items-center justify-center bg-gray-100">
          <RefreshCw size={14} color={TEAL} />
        </Pressable>
      </View>

      {error ? (
        <Text accessibilityRole="alert" className="text-[12px] font-semibold rounded-xl px-3 py-2 mb-2"
          style={{ backgroundColor: '#FEF3F2', color: '#B42318' }}>{error}</Text>
      ) : null}

      <ScrollView style={{ maxHeight: maxHeight ?? winH * 0.5 }} contentContainerStyle={{ paddingBottom: 4 }} showsVerticalScrollIndicator={false}>
        {list === null ? (
          <View style={{ paddingVertical: 28 }}><ActivityIndicator size="small" color={TEAL} /></View>
        ) : rows.length === 0 ? (
          <Text className="text-[12px] text-gray-500 py-5 px-1">{emptyText}</Text>
        ) : rows.map((e) => {
          const key = keyStr(e);
          const on = selected === key;
          const isCurrent = key && key === cur;
          const can = canPick(e);
          const [bg, fg] = TONE[e.status] || TONE.NOT_CHECKED_IN;
          const time = e.status === 'CHECKED_OUT'
            ? [e.checkInTime && `In ${timeLabel(e.checkInTime)}`, `Out ${timeLabel(e.checkOutTime)}`].filter(Boolean).join(' · ')
            : e.checkInTime ? `In ${timeLabel(e.checkInTime)}` : '';
          return (
            <Pressable key={`${e.status}-${e.id}`} onPress={() => can && setSelected(key)} disabled={!can || saving}
              accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !can }}
              className="flex-row items-center rounded-2xl p-3 mb-2"
              style={{ borderWidth: 1, borderColor: on ? TEAL : '#E5E7EB', backgroundColor: on ? '#E5F3F5' : '#FFFFFF', opacity: can ? 1 : 0.55 }}>
              <View className="w-9 h-9 rounded-full items-center justify-center mr-3" style={{ backgroundColor: e.eligible ? TEAL : '#98A2B3' }}>
                <Text className="text-[14px] font-extrabold text-white">{(e.name || '?').charAt(0).toUpperCase()}</Text>
              </View>
              <View className="flex-1 pr-2">
                <Text className="text-[13px] font-extrabold text-gray-900" numberOfLines={1}>{e.name}</Text>
                <Text className="text-[11px] text-gray-500 mt-0.5" numberOfLines={1}>
                  {[isCurrent ? 'Currently assigned' : e.role, e.phone].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <View className="items-end">
                <Text className="text-[10px] font-bold rounded-full px-2 py-0.5 overflow-hidden" style={{ backgroundColor: bg, color: fg }}>
                  {STATUS_LABEL[e.status]}
                </Text>
                {time ? <Text className="text-[10px] text-gray-500 mt-0.5">{time}</Text> : null}
              </View>
              {on ? <Check size={16} color={TEAL} style={{ marginLeft: 6 }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {noneEligible && rows.length > 0 ? (
        <Text className="text-[12px] text-gray-600 mt-1 mb-1 text-center">
          No employee is checked in right now. Ask an employee to check in, then refresh.
        </Text>
      ) : null}

      <Pressable onPress={confirm} disabled={!pick || saving}
        className="mt-2 rounded-full py-3 items-center" style={{ backgroundColor: TEAL, opacity: !pick || saving ? 0.5 : 1 }}>
        {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : (
          <Text className="text-[14px] font-extrabold text-white" numberOfLines={1}>
            {pick ? `Confirm Assignment · ${pick.name}` : 'Confirm Assignment'}
          </Text>
        )}
      </Pressable>
    </View>
  );
}

export default function EmployeeAssignModal({ visible, title = 'Assign Employee', subtitle, onClose, onDone, ...panel }) {
  return (
    <SafeModal visible={!!visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} className="flex-1 items-center justify-center px-4" style={{ backgroundColor: 'rgba(11,23,57,0.4)' }}>
        <Pressable onPress={() => {}} className="w-full rounded-3xl bg-white p-4" style={{ maxWidth: 460 }}>
          <View className="flex-row items-center mb-3">
            <View className="w-10 h-10 rounded-full items-center justify-center mr-3" style={{ backgroundColor: '#E5F3F5' }}>
              <UserCog size={18} color={TEAL} />
            </View>
            <View className="flex-1">
              <Text className="text-[16px] font-extrabold text-gray-900">{title}</Text>
              {subtitle ? <Text className="text-[12px] text-gray-500" numberOfLines={1}>{subtitle}</Text> : null}
            </View>
            <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Close" className="w-8 h-8 rounded-full items-center justify-center bg-gray-100">
              <X size={14} color="#111111" />
            </Pressable>
          </View>
          <EmployeeAssignPanel active={!!visible} onDone={(e) => { onDone?.(e); onClose?.(); }} {...panel} />
        </Pressable>
      </Pressable>
    </SafeModal>
  );
}
