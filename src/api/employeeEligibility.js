/**
 * Assignment eligibility for the shop's employees, from real backend data:
 *   GET {TICKET}/technicians              — employees with isAvailable and the server's checkedIn flag
 *   GET {TICKET}/technicians/presence     — today's checkedIn / checkInTime / checkOutTime (owner only)
 *   GET {TICKET}/tickets/owner-technician — Owner as Technician ({ enabled, technicianId })
 * Mirrors the server rule (EmployeeAttendance.isAssignable):
 *   active AND (owner with Owner as Technician on OR checked in today and not checked out).
 * The server still re-checks on every assign call; this only drives the UI.
 */
import { ticketApi } from './client';
import { getSession } from '../auth/session';

const STATUS_ORDER = { OWNER: 0, ELIGIBLE: 0, CHECKED_OUT: 1, NOT_CHECKED_IN: 2, INACTIVE: 3 };
export const STATUS_LABEL = {
  ELIGIBLE: 'Checked in',
  OWNER: 'Owner · Technician',
  CHECKED_OUT: 'Checked out',
  NOT_CHECKED_IN: 'Not checked in',
  INACTIVE: 'Inactive',
};

export function timeLabel(v) {
  if (!v) return '';
  const s = String(v);
  const d = /T/.test(s) ? new Date(s) : null;
  const pad = (n) => String(n).padStart(2, '0');
  const fmt = (h, m) => `${pad(h % 12 || 12)}:${pad(m)} ${h < 12 ? 'AM' : 'PM'}`;
  if (d && !Number.isNaN(d.getTime())) return fmt(d.getHours(), d.getMinutes());
  const m = s.match(/(\d{1,2}):(\d{2})/);
  return m ? fmt(Number(m[1]), Number(m[2])) : '';
}

const asList = (d) => (Array.isArray(d) ? d : d?.content ?? d?.data ?? []);

export async function fetchAssignableEmployees() {
  const [techs, presence, ownerTech, session] = await Promise.all([
    ticketApi.get('/technicians'),
    ticketApi.get('/technicians/presence').catch(() => null),
    ticketApi.get('/tickets/owner-technician').catch(() => null),
    getSession().catch(() => null),
  ]);
  const byId = new Map((presence?.employees || []).map((p) => [String(p.employeeId), p]));
  const rows = asList(techs).map((t) => {
    const p = byId.get(String(t.id));
    let status;
    if (t.isAvailable === false) status = 'INACTIVE';
    else if (t.checkedIn === true) status = 'ELIGIBLE';
    else if (p?.checkOutTime) status = 'CHECKED_OUT';
    else status = 'NOT_CHECKED_IN';
    return {
      ...t,
      id: String(t.id),
      userId: t.userId ? String(t.userId) : null,
      name: t.name || 'Employee',
      phone: t.phone || t.mobile || '',
      role: t.roleLabel || 'Employee',
      status,
      eligible: status === 'ELIGIBLE',
      checkInTime: p?.checkInTime || null,
      checkOutTime: p?.checkOutTime || null,
    };
  });
  // Owner as Technician: assignable without attendance, only while switched on.
  if (ownerTech?.enabled === true && ownerTech.technicianId && !rows.some((r) => r.id === String(ownerTech.technicianId))) {
    const me = session || {};
    rows.push({
      id: String(ownerTech.technicianId),
      userId: me.userId ? String(me.userId) : null,
      name: me.name || me.ownerName || 'Me (Owner)',
      phone: me.mobile || '',
      role: 'Shop Owner',
      roleLabel: 'Shop Owner',
      status: 'OWNER',
      eligible: true,
      checkInTime: null,
      checkOutTime: null,
    });
  }
  return rows.sort((a, b) => Number(b.eligible) - Number(a.eligible)
    || (STATUS_ORDER[a.status] ?? 0) - (STATUS_ORDER[b.status] ?? 0)
    || a.name.localeCompare(b.name));
}

export const isAttendanceError = (e) => e?.status === 409
  || /check(ed)?[ -]?in|checked out|attendance/i.test(String(e?.body?.message || e?.body?.error || e?.message || e || ''));

export const errorMessage = (e, fallback) => e?.body?.message || e?.body?.error || e?.message || fallback;
