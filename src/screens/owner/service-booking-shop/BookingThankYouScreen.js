import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, ActivityIndicator, BackHandler,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { notify } from '../../../components/confirm';
import QrLabelSheet, { MultiQrPrintSheet } from '../AllBooking/QrLabelSheet';
import { openSmsComposer } from '../../../lib/smsShare';
import {
  paymentAcrossTickets, BookingReceipt, buildBookingConfirmSms, loadReceiptShop, withNote, receiptComplaint, warrantySummary,
} from '../AllBooking/ReceiptCard';
import { rs } from '../../../utils/responsive';
import { useResponsive } from '../../../theme/responsive';
import { resolveSpecCategory, specDisplayParts } from '../../../utils/deviceSpecs';
import { imeiApplies } from '../../../utils/imeiPolicy';
import TechnicianAssignPanel from './TechnicianAssignPanel';
import SafeModal from '../../../components/SafeModal';

// GGFIX palette.
const ACCENT = '#035C6C';       // GGFIX green — fills, icons
const PRIMARY = '#035C6C';      // deeper green — green TEXT, gradient partner
const MINT = '#E5F3F5';
const MINT_LINE = '#C7E6EA';
const TEXT_SECONDARY = '#6B7280';

export default function BookingThankYouScreen({ navigation, route }) {
  const { customer = {}, devices = [], tickets = [] } = route?.params || {};
  const trackingId = tickets[0]?.trackingId || '—';
  const total = devices.reduce(
    (sum, d) => sum + (d.services || []).reduce((s, x) => s + (Number(x.price) || 0), 0),
    0,
  );

  // Read back off the created tickets, not off the payment the user typed on
  // the previous screen. If the backend didn't record it, the receipt must not
  // claim it did — a printed "Advance Paid ₹5,000" that no row backs up is a
  // dispute at the counter later.
  const payment = paymentAcrossTickets(tickets, total);

  // The real shop name + picture come from the logged-in shop session, not
  // the customer.
  const [shop, setShop] = useState({ name: customer.shopName || '', imageUrl: null });
  // The WhatsApp confirmation (receipt image + text) is sent by the server
  // after the booking saves (ticket-service WhatsApp outbox) — no manual share.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await loadReceiptShop();
        if (cancelled) return;
        setShop((prev) => ({ name: next.name || prev.name, imageUrl: next.imageUrl, phone: next.phone }));
      } catch {}
    })();
    return () => { cancelled = true; };
  }, []);

  // Booking time printed on the receipt: the ticket's own createdAt, else the
  // moment this screen opened (it opens right after submit).
  const [bookedAt] = useState(() => tickets[0]?.createdAt || new Date().toISOString());

  // Props for the on-screen <BookingReceipt> (AllBooking/ReceiptCard) and the SMS text.
  const receiptProps = {
    shop,
    createdAt: bookedAt,
    customer,
    devices: devices.map((d, i) => ({
      modelName: d.modelName,
      // Booking Confirmed card details (tickets[i] is this device's saved ticket).
      brandName: d.brandName || null,
      categoryName: d.categoryName || null,
      ramStorage: specDisplayParts(d).join(' / ') || null,
      color: d.color || null,
      serialNumber: imeiApplies(resolveSpecCategory(d.deviceCategory, d.categoryCode, d.categoryName)) ? null : d.serialNumber || null,
      serviceLines: (d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() !== 'SERVICE_CHARGE')
        .map((x) => ({ name: withNote(x.serviceName, x.note) || 'Service', amount: Number(x.price) || 0, warranty: x.warranty || null })),
      imageUrl: d.imageUrl,
      // "8GB+128GB, Black" — RAM+storage, then colour.
      variant: [specDisplayParts(d).join('+'), d.color].filter(Boolean).join(', '),
      // "6GB/128GB" — the short spec for the WhatsApp confirmation.
      spec: specDisplayParts(d).map((p) => String(p).replace(/\s+/g, '')).join('/'),
      // IMEI is printed for mobile phones only.
      imei: imeiApplies(resolveSpecCategory(d.deviceCategory, d.categoryCode, d.categoryName)) ? d.imei || null : null,
      modelNumber: d.modelNumber || null,
      // Repair issues only — the auto "Service charge" row is shown as its own line.
      serviceNames: (d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() !== 'SERVICE_CHARGE').map((x) => withNote(x.serviceName, x.note)).filter(Boolean),
      serviceCharge: (d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() === 'SERVICE_CHARGE').reduce((sum, x) => sum + (Number(x.price) || 0), 0) || null,
      warranty: warrantySummary((d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() !== 'SERVICE_CHARGE').map((x) => ({ name: x.serviceName, warranty: x.warranty }))),
      complaint: receiptComplaint(d.complaint, (d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() !== 'SERVICE_CHARGE').map((x) => x.serviceName)),
      accessories: d.accessories || null,
      missingParts: d.missingParts || tickets[i]?.missingPartsJson || null,
      estimatedReadyIso: d.estimatedReadyIso || null,
      estimatedDeliveryIso: tickets[i]?.estimatedDeliveryAt || d.estimatedDeliveryIso || null,
      price: (d.services || []).reduce((sum, x) => sum + (Number(x.price) || 0), 0),
      // Service Information price breakdown: repairs first, Service charge last.
      priceLines: [
        ...(d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() !== 'SERVICE_CHARGE'),
        ...(d.services || []).filter((x) => String(x.serviceCode || '').toUpperCase() === 'SERVICE_CHARGE'),
      ].map((x) => ({ label: x.serviceName || 'Service charge', amount: Number(x.price) || 0 })),
    })),
    trackingId,
    statusLabel: 'Order Placed',
    total,
    payment,
  };

  // Every created ticket's ID ("GTS-102, GTS-103") for the SMS text.
  const confirmProps = {
    ...receiptProps,
    trackingId: tickets.map((t) => t?.trackingId).filter(Boolean).join(', ') || trackingId,
  };
  const buildSmsMessage = () => buildBookingConfirmSms(confirmProps);

  // Tickets that were actually created — Assign and Barcode Print act on these.
  // tickets[i] is devices[i]'s ticket (ServiceBookingDevicesList posts in order).
  const bookedTickets = tickets
    .map((t, i) => (t?.id ? { ticket: t, device: devices[i] || {} } : null))
    .filter(Boolean);
  const [barcodePickerOpen, setBarcodePickerOpen] = useState(false);
  const [assignedTech, setAssignedTech] = useState(null);
  const [assignedMap, setAssignedMap] = useState(null); // ticketId → tech, survives popup close
  const [assignOpen, setAssignOpen] = useState(false); // Assign Technician popup
  const [qrTicketId, setQrTicketId] = useState(null); // Print QR Label popup
  // Technician assignment is mandatory: Done / Back stay blocked until every
  // booked ticket has one. The only exit without it is a shop with no
  // assignable technician at all (otherwise the screen would be a dead end).
  const [noTechs, setNoTechs] = useState(false);
  const allAssigned = bookedTickets.length > 0 && bookedTickets.every(({ ticket }) => assignedMap?.[ticket.id] || ticket.assignedTechnicianId);
  const firstAssigned = assignedTech || Object.values(assignedMap || {})[0] || null;
  const assignedName = firstAssigned?.name || firstAssigned?.fullName || bookedTickets[0]?.ticket?.assignedTechnicianName || '';

  // Assign — scrolls up to the inline Assign Technician section (Assign All /
  // Individually / Later for a bulk booking, one picker for a single device).
  const scrollRef = useRef(null);
  const assignTechnician = () => {
    if (allAssigned) return; // assigned once here; reassignment stays in Booking Details
    if (!bookedTickets.length) {
      notify('Not available', 'This booking has no ticket to assign yet.');
      return;
    }
    setAssignOpen(true);
  };

  // SMS — the short booking confirmation, in the customer's SMS app.
  const shareSms = () => openSmsComposer({ phone: customer.phone, message: buildSmsMessage() });

  // Barcode Print — same Barcode / QR screen the Bookings list opens. It
  // prints one ticket, so a multi-device booking asks which device first.
  const openBarcodeFor = (ticket) => {
    // Let the device picker modal close first — opening a second modal in
    // the same frame is dropped on Android/iOS, so the label popup never shows.
    const fromPicker = barcodePickerOpen;
    setBarcodePickerOpen(false);
    if (fromPicker) setTimeout(() => setQrTicketId(ticket.id), 350);
    else setQrTicketId(ticket.id);
  };
  const printBarcode = () => {
    if (!bookedTickets.length) {
      notify('Not available', 'This booking has no ticket to print yet.');
      return;
    }
    if (bookedTickets.length === 1) {
      openBarcodeFor(bookedTickets[0].ticket);
      return;
    }
    setBarcodePickerOpen(true);
  };

  // `expo-clipboard` is already a project dependency (used nowhere in this
  // file before) — a real copy, not a decorative icon with no handler.
  const copyTrackingId = async () => {
    try {
      await Clipboard.setStringAsync(trackingId);
      notify('Copied', `Tracking ID #${trackingId} copied.`);
    } catch (e) {
      notify('Copy failed', e?.message || 'Could not copy the tracking ID.');
    }
  };

  // The booking is done, so Back (header, Android hardware back, iOS swipe)
  // goes to Home — never back into the wizard screen before this one.
  // popTo, not navigate: in React Navigation 7 navigate() PUSHES a second
  // OwnerTabs above the booking stack, so Back from that Home came straight
  // back here. popTo returns to the existing tabs and drops the finished
  // booking stack (wizard + this screen) from the back history.
  const goHome = useCallback(() => navigation.popTo('OwnerTabs', { screen: 'Home' }), [navigation]);
  const finish = useCallback(() => {
    if (allAssigned || noTechs) { goHome(); return; }
    notify('Assign a technician', 'Assign a technician to this booking before you finish.');
    setAssignOpen(true);
  }, [allAssigned, noTechs, goHome]);
  useEffect(() => { navigation.setOptions({ gestureEnabled: false }); }, [navigation]);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { finish(); return true; });
    return () => sub.remove();
  }, [finish]));

  const r = useResponsive();
  const insets = useSafeAreaInsets();
  // Tablet / large-screen: cap the column and centre it, same convention as
  // the other booking-flow screens.
  const colStyle = r.isTablet ? { width: Math.min(r.width - rs(48), 960), alignSelf: 'center' } : null;

  return (
    <View className="flex-1" style={{ backgroundColor: '#F3F4F6' }}>
      {/* popToTop() only unwinds to the top of the BOOKING stack, which lands on
          the first wizard step — Back from a finished booking would restart the
          one just completed. Go to Home instead: the booking is done, so the
          wizard is not somewhere to return to. */}
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingTop: insets.top + rs(4), paddingBottom: rs(16) }}>

        {/* On-screen Thank You receipt — shown here, never sent. */}
        <BookingReceipt
          {...receiptProps}
          padding={rs(14)}
          contentStyle={colStyle}
          onCopyTrackingId={copyTrackingId}
        />

      </ScrollView>

      {/* Booking confirmed + actions — Assign · SMS · Barcode Print —
          fixed at the bottom of the screen (was a popup that opened by itself). */}
      <View
        style={{
          backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, borderColor: '#E5E7EB',
          paddingHorizontal: rs(14), paddingTop: rs(12), paddingBottom: insets.bottom + rs(12),
          shadowColor: '#111111', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: -3 }, elevation: 10,
        }}
      >
        <View style={colStyle}>
          <View
            className="flex-row items-center"
            style={{ borderRadius: 14, paddingHorizontal: 10, paddingVertical: 9, backgroundColor: MINT, borderWidth: 1, borderColor: MINT_LINE }}
          >
            <View className="items-center justify-center" style={{ height: 32, width: 32, borderRadius: 11, marginRight: 10, backgroundColor: ACCENT }}>
              <Ionicons name="checkmark-circle-outline" size={17} color="#FFFFFF" />
            </View>
            <View className="flex-1">
              <Text className="font-extrabold" style={{ fontSize: 13, color: PRIMARY }}>Booking confirmed!</Text>
              <Text style={{ fontSize: 11, color: TEXT_SECONDARY, marginTop: 1 }} numberOfLines={2}>
                {allAssigned ? 'Technician assigned. You can finish the booking.' : 'Assign a technician to finish this booking.'}
              </Text>
            </View>
          </View>

          <View className="flex-row" style={{ marginHorizontal: -4, marginTop: rs(12) }}>
            {allAssigned ? (
              <ActionTile icon="checkmark-circle" label={assignedName ? `Assigned · ${assignedName}` : 'Assigned'} color={PRIMARY} tint={MINT} onPress={null} disabled done />
            ) : (
              <ActionTile icon="person-add-outline" label="Assign" color={PRIMARY} tint={MINT} onPress={assignTechnician} />
            )}
            <ActionTile icon="chatbubble-ellipses-outline" label="SMS" color="#2563EB" tint="#E4EEFF" onPress={shareSms} />
            <ActionTile icon="barcode-outline" label="QR Print" color="#B45309" tint="#FFF0D2" onPress={printBarcode} />
          </View>
          <Pressable
            onPress={finish}
            disabled={!allAssigned && !noTechs}
            accessibilityRole="button"
            accessibilityLabel="Done"
            accessibilityState={{ disabled: !allAssigned && !noTechs }}
            className="items-center justify-center active:opacity-80"
            style={{ marginTop: rs(10), height: rs(44), borderRadius: 12, borderWidth: 1.5, borderColor: ACCENT, backgroundColor: '#FFFFFF', opacity: !allAssigned && !noTechs ? 0.45 : 1 }}
          >
            <Text style={{ fontSize: 14, fontWeight: '800', color: ACCENT }}>Done</Text>
          </Pressable>
        </View>
      </View>

      {/* Multi-device booking: pick whose barcode to print. */}
      <SafeModal visible={assignOpen} transparent animationType="fade" onRequestClose={() => setAssignOpen(false)}>
        <Pressable onPress={() => setAssignOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: rs(16) }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: '#FFFFFF', borderRadius: 20, paddingVertical: rs(8), maxHeight: '85%', width: '100%', maxWidth: 520, alignSelf: 'center' }}>
            <ScrollView style={{ flexShrink: 1 }} keyboardShouldPersistTaps="handled">
            <TechnicianAssignPanel items={bookedTickets} direct={bookedTickets.length === 1} assignedTo={assignedTech} assignedMap={assignedMap} allowLater={false} onTechsLoaded={(n) => setNoTechs(n === 0)} onAssigned={(t, map) => { setAssignedTech(t); setAssignedMap(map); setAssignOpen(false); notify('Technician assigned', `Assigned to ${t?.name || t?.fullName || 'technician'}.`); }} onClose={() => setAssignOpen(false)} />
            </ScrollView>
          </Pressable>
        </Pressable>
      </SafeModal>
      {/* Multi-device booking: one popup, Select All by default, Print All Labels. */}
      <MultiQrPrintSheet
        visible={barcodePickerOpen}
        onClose={() => setBarcodePickerOpen(false)}
        items={bookedTickets.map(({ ticket, device }) => ({ id: ticket.id, trackingId: ticket.trackingId, name: device.modelName || ticket.deviceDisplayName, ticket }))}
      />
      <QrLabelSheet visible={!!qrTicketId} ticketId={qrTicketId} onClose={() => setQrTicketId(null)} />

    </View>
  );
}

/** One of the booking actions: tinted icon circle over a short label. */
function ActionTile({ icon, label, color, tint, onPress, busy = false, disabled = false, done = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-1 items-center active:opacity-80"
      style={{
        marginHorizontal: 4, paddingVertical: 10, paddingHorizontal: 4, borderRadius: 14,
        backgroundColor: done ? MINT : '#FFFFFF', borderWidth: 1, borderColor: done ? PRIMARY : '#F3F4F6', opacity: disabled && !busy && !done ? 0.5 : 1,
        shadowColor: '#111111', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 1,
      }}
    >
      <View className="items-center justify-center" style={{ height: 38, width: 38, borderRadius: 19, backgroundColor: tint }}>
        {busy ? <ActivityIndicator size="small" color={color} /> : <Ionicons name={icon} size={19} color={color} />}
      </View>
      <Text
        style={{ marginTop: 6, fontSize: 11.5, fontWeight: '800', color: '#111111', textAlign: 'center' }}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
      >
        {label}
      </Text>
    </Pressable>
  );
}
