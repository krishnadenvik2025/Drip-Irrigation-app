import React, { useEffect, useMemo, useState } from 'react';
import {ActivityIndicator,Alert,Modal,
  NativeScrollEvent,NativeSyntheticEvent,SafeAreaView,ScrollView,
  StyleSheet,Switch,Text,TouchableOpacity,useWindowDimensions,View,} from 'react-native';

type ScheduleSlot = {
  onTime: string;
  offTime: string;
};

type DaySchedule = {
  key: string;
  label: string;
  enabled: boolean;
  slots: ScheduleSlot[];
};

type PickerTarget = {
  dayKey: string;
  slotIndex: number;
  field: keyof ScheduleSlot;
};

type ApiSlot = {
  on_hour: string;
  on_min: string;
  off_hour: string;
  off_min: string;
};

type ApiDaySchedule = {
  state: number;
  schedule: Record<string, ApiSlot>;
};

type ApiSchedule = Record<string, ApiDaySchedule>;

const API_BASE_URL = 'http://65.2.113.241';

const DAY_ORDER = [
  'sunday',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
];

const DAY_LABELS: Record<string, string> = {
  sunday:    'Sunday',
  monday:    'Monday',
  tuesday:   'Tuesday',
  wednesday: 'Wednesday',
  thursday:  'Thursday',
  friday:    'Friday',
  saturday:  'Saturday',
};

function apiTimeToDisplay(hour: string, min: string): string {
  const h = parseInt(hour, 10);
  const m = parseInt(min, 10);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function displayTimeToApi(time: string): { hour: string; min: string } {
  const match = time.match(/^(\d{1,2}):(\d{2})\s?(AM|PM)$/i);
  if (!match) return { hour: '06', min: '00' };
  let h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const period = match[3].toUpperCase();
  if (period === 'PM' && h !== 12) h += 12;
  if (period === 'AM' && h === 12) h = 0;
  return { hour: String(h).padStart(2, '0'), min: String(m).padStart(2, '0') };
}

function apiToInternal(api: ApiSchedule): DaySchedule[] {
  return DAY_ORDER.map(key => {
    const dayData = api[key];
    if (!dayData) {
      return { key, label: DAY_LABELS[key], enabled: false, slots: [] };
    }
    const slots: ScheduleSlot[] = Object.values(dayData.schedule ?? {}).map(s => ({
      onTime:  apiTimeToDisplay(s.on_hour,  s.on_min),
      offTime: apiTimeToDisplay(s.off_hour, s.off_min),
    }));
    return { key, label: DAY_LABELS[key], enabled: dayData.state === 1, slots };
  });
}

function internalToApi(days: DaySchedule[]): ApiSchedule {
  const result: ApiSchedule = {};
  for (const day of days) {
    const schedule: Record<string, ApiSlot> = {};
    day.slots.forEach((slot, i) => {
      const on  = displayTimeToApi(slot.onTime);
      const off = displayTimeToApi(slot.offTime);
      schedule[String(i + 1).padStart(2, '0')] = {
        on_hour:  on.hour,  on_min:  on.min,
        off_hour: off.hour, off_min: off.min,
      };
    });
    result[day.key] = { state: day.enabled ? 1 : 0, schedule };
  }
  return result;
}

type ScheduleScreenProps = {
  gatewayId: string;
  onNavigate: (screen: 'home' | 'schedule') => void;
};

function ScheduleScreen({ gatewayId, onNavigate }: ScheduleScreenProps) {
  const [schedules,     setSchedules]     = useState<DaySchedule[]>([]);
  const [isLoading,     setIsLoading]     = useState(true);
  const [isSaving,      setIsSaving]      = useState(false);
  const [statusMsg,     setStatusMsg]     = useState('');
  const [statusKind,    setStatusKind]    = useState<'success' | 'error' | ''>('');
  const [pickerTarget,  setPickerTarget]  = useState<PickerTarget | null>(null);
  const [activeDayIdx,  setActiveDayIdx]  = useState(0);
  const scrollRef = React.useRef<ScrollView | null>(null);
  const { width } = useWindowDimensions();
  const pageWidth = Math.min(width, 672);

  useEffect(() => { fetchSchedule(); }, [gatewayId]);

  const fetchSchedule = async () => {
    try {
      setIsLoading(true);
      setStatusMsg('');
      setStatusKind('');
      const res = await fetch(`${API_BASE_URL}/schedule/${gatewayId}/fetch`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error(`Server responded with ${res.status}`);
      const data: ApiSchedule = await res.json();
      setSchedules(apiToInternal(data));
    } catch (err: any) {
      setStatusMsg('Could not load schedule. Check your connection and try again.');
      setStatusKind('error');
      setSchedules(DAY_ORDER.map(key => ({ key, label: DAY_LABELS[key], enabled: false, slots: [] })));
    } finally {
      setIsLoading(false);
    }
  };

  const saveSchedule = async () => {
    try {
      setIsSaving(true);
      setStatusMsg('');
      setStatusKind('');
      const body = internalToApi(schedules);
      const res = await fetch(`${API_BASE_URL}/schedule/${gatewayId}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`Server responded with ${res.status}`);
      setStatusMsg('Schedule saved successfully.');
      setStatusKind('success');
      Alert.alert('Saved', 'Irrigation schedule has been updated.');
    } catch (err: any) {
      setStatusMsg('Failed to save schedule. Please try again.');
      setStatusKind('error');
      Alert.alert('Save Failed', 'Unable to reach the server. Check your connection.');
    } finally {
      setIsSaving(false);
    }
  };

  const toggleDay = (key: string) =>
    setSchedules(cur => cur.map(d => d.key === key ? { ...d, enabled: !d.enabled } : d));

  const updateSlotTime = (dayKey: string, idx: number, field: keyof ScheduleSlot, val: string) =>
    setSchedules(cur =>
      cur.map(d =>
        d.key === dayKey
          ? { ...d, slots: d.slots.map((s, i) => i === idx ? { ...s, [field]: val } : s) }
          : d,
      ),
    );

  const addSlot = (dayKey: string) =>
    setSchedules(cur =>
      cur.map(d =>
        d.key === dayKey && d.slots.length < 3
          ? { ...d, slots: [...d.slots, { onTime: '06:00 AM', offTime: '06:15 AM' }] }
          : d,
      ),
    );

  const deleteSlot = (dayKey: string, idx: number) =>
    setSchedules(cur =>
      cur.map(d =>
        d.key === dayKey ? { ...d, slots: d.slots.filter((_, i) => i !== idx) } : d,
      ),
    );

  const selectedTime = useMemo(() => {
    if (!pickerTarget) return '06:00 AM';
    const day = schedules.find(d => d.key === pickerTarget.dayKey);
    return day?.slots[pickerTarget.slotIndex]?.[pickerTarget.field] || '06:00 AM';
  }, [pickerTarget, schedules]);

  const handlePickerDone = (time: string) => {
    if (pickerTarget) updateSlotTime(pickerTarget.dayKey, pickerTarget.slotIndex, pickerTarget.field, time);
    setPickerTarget(null);
  };

  const scrollToDay = (idx: number) => {
    setActiveDayIdx(idx);
    scrollRef.current?.scrollTo({ x: idx * pageWidth, animated: true });
  };

  const handleDaySwipe = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
    setActiveDayIdx(Math.max(0, Math.min(next, schedules.length - 1)));
  };

  const totalSlots    = schedules.reduce((n, d) => n + (d.enabled ? d.slots.length : 0), 0);
  const activeDays    = schedules.filter(d => d.enabled && d.slots.length > 0).length;

  return (
    <SafeAreaView style={styles.safeArea}>

      <View style={styles.appBar}>
        <View style={styles.appBarLeft}>
          <TouchableOpacity style={styles.iconBtn} onPress={() => onNavigate('home')}>
            <Text style={styles.iconBtnText}>←</Text>
          </TouchableOpacity>
          <View>
            <Text style={styles.brandText}>FarmsensAI</Text>
            <Text style={styles.gatewayLabel}>Gateway · {gatewayId}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={[styles.iconBtn, isLoading && styles.iconBtnDisabled]}
          onPress={fetchSchedule}
          disabled={isLoading}>
          <Text style={styles.iconBtnText}>↻</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.screen}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>

        <View style={styles.headerBlock}>
          <Text style={styles.pageTitle}>Irrigation Schedule</Text>
          <Text style={styles.pageSubtitle}>
            Set watering windows for each day of the week
          </Text>
          {!isLoading && (
            <View style={styles.statsRow}>
              <StatChip icon="💧" value={`${totalSlots}`} label="slots" />
              <StatChip icon="📅" value={`${activeDays}`} label="active days" />
            </View>
          )}
        </View>

        {isLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color="#2E7D32" size="large" />
            <Text style={styles.loadingText}>Loading schedule…</Text>
          </View>
        ) : (
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dayTabRow}
              style={styles.dayTabScroller}>
              {schedules.map((day, idx) => {
                const active = idx === activeDayIdx;
                const hasDots = day.enabled && day.slots.length > 0;
                return (
                  <TouchableOpacity
                    key={day.key}
                    activeOpacity={0.75}
                    onPress={() => scrollToDay(idx)}
                    style={[styles.dayTab, active && styles.dayTabActive]}>
                    <Text style={[styles.dayTabText, active && styles.dayTabTextActive]}>
                      {day.label.slice(0, 3)}
                    </Text>
                    {hasDots && (
                      <View style={[styles.dot, active && styles.dotActive]} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Day pager */}
            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              decelerationRate="fast"
              disableIntervalMomentum
              showsHorizontalScrollIndicator={false}
              snapToInterval={pageWidth}
              snapToAlignment="start"
              onMomentumScrollEnd={handleDaySwipe}>
              {schedules.map(day => (
                <View key={day.key} style={[styles.dayPage, { width: pageWidth }]}>
                  <DayCard
                    day={day}
                    onToggle={toggleDay}
                    onAdd={addSlot}
                    onDelete={deleteSlot}
                    onOpenPicker={setPickerTarget}
                  />
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Status banner */}
        {statusMsg ? (
          <View style={[styles.statusBanner, statusKind === 'success' ? styles.bannerSuccess : styles.bannerError]}>
            <Text style={[styles.statusText, statusKind === 'success' ? styles.statusSuccess : styles.statusError]}>
              {statusKind === 'success' ? '✓  ' : '⚠  '}{statusMsg}
            </Text>
          </View>
        ) : null}

      </ScrollView>

      {/* ── Save bar ── */}
      <View style={styles.saveBar}>
        <TouchableOpacity
          style={[styles.saveBtn, (isLoading || isSaving) && styles.saveBtnDisabled]}
          activeOpacity={0.8}
          disabled={isLoading || isSaving}
          onPress={saveSchedule}>
          {isSaving
            ? <ActivityIndicator color="#fff" />
            : <Text style={styles.saveBtnText}>Save Schedule</Text>}
        </TouchableOpacity>
      </View>

      {/* ── Bottom nav ── */}
      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => onNavigate('home')}>
          <Text style={styles.navIcon}>🏠</Text>
          <Text style={styles.navLabel}>Home</Text>
        </TouchableOpacity>
        <View style={styles.navItemActive}>
          <Text style={styles.navIcon}>📅</Text>
          <Text style={styles.navLabelActive}>Schedule</Text>
        </View>
      </View>

      {/* ── Time picker modal ── */}
      <TimePickerModal
        visible={Boolean(pickerTarget)}
        initialTime={selectedTime}
        onClose={() => setPickerTarget(null)}
        onDone={handlePickerDone}
      />
    </SafeAreaView>
  );
}

// ─── StatChip ─────────────────────────────────────────────────────────────────

function StatChip({ icon, value, label }: { icon: string; value: string; label: string }) {
  return (
    <View style={styles.statChip}>
      <Text style={styles.statIcon}>{icon}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

// ─── DayCard ──────────────────────────────────────────────────────────────────

type DayCardProps = {
  day: DaySchedule;
  onToggle: (key: string) => void;
  onAdd: (key: string) => void;
  onDelete: (key: string, idx: number) => void;
  onOpenPicker: (target: PickerTarget) => void;
};

function DayCard({ day, onToggle, onAdd, onDelete, onOpenPicker }: DayCardProps) {
  const hasSlots = day.enabled && day.slots.length > 0;
  return (
    <View style={[styles.dayCard, !day.enabled && styles.dayCardOff]}>

      {/* Header row */}
      <View style={[styles.dayCardHeader, hasSlots && styles.dayCardHeaderBorder]}>
        <View>
          <Text style={styles.dayName}>{day.label}</Text>
          <Text style={styles.dayMeta}>
            {day.enabled
              ? day.slots.length === 0
                ? 'No slots — tap + to add'
                : `${day.slots.length} slot${day.slots.length > 1 ? 's' : ''} scheduled`
              : 'Watering disabled for this day'}
          </Text>
        </View>
        <Switch
          value={day.enabled}
          onValueChange={() => onToggle(day.key)}
          trackColor={{ false: '#CFD8DC', true: '#81C784' }}
          thumbColor={day.enabled ? '#2E7D32' : '#B0BEC5'}
          ios_backgroundColor="#CFD8DC"
        />
      </View>

      {/* Slots */}
      {day.enabled && (
        <View style={styles.slotStack}>
          {day.slots.map((slot, i) => (
            <SlotRow
              key={`${day.key}-${i}`}
              slot={slot}
              slotNumber={i + 1}
              dayKey={day.key}
              slotIndex={i}
              onOpenPicker={onOpenPicker}
              onDelete={() => onDelete(day.key, i)}
            />
          ))}

          {day.slots.length < 3 ? (
            <TouchableOpacity
              style={styles.addSlotBtn}
              activeOpacity={0.7}
              onPress={() => onAdd(day.key)}>
              <Text style={styles.addSlotPlus}>+</Text>
              <Text style={styles.addSlotText}>Add Time Slot</Text>
            </TouchableOpacity>
          ) : (
            <Text style={styles.maxNote}>Maximum of 3 slots per day reached</Text>
          )}
        </View>
      )}
    </View>
  );
}

// ─── SlotRow ──────────────────────────────────────────────────────────────────

type SlotRowProps = {
  slot: ScheduleSlot;
  slotNumber: number;
  dayKey: string;
  slotIndex: number;
  onOpenPicker: (target: PickerTarget) => void;
  onDelete: () => void;
};

function SlotRow({ slot, slotNumber, dayKey, slotIndex, onOpenPicker, onDelete }: SlotRowProps) {
  const duration = getDurationLabel(slot.onTime, slot.offTime);
  return (
    <View style={styles.slotBox}>
      {/* Slot header */}
      <View style={styles.slotBoxTop}>
        <View style={styles.slotNumBadge}>
          <Text style={styles.slotNumText}>#{slotNumber}</Text>
        </View>
        <View style={styles.durationBadge}>
          <Text style={styles.durationBadgeText}>⏱ {duration}</Text>
        </View>
        <TouchableOpacity style={styles.deleteBtn} onPress={onDelete} activeOpacity={0.75}>
          <Text style={styles.deleteBtnText}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* On / Off buttons */}
      <View style={styles.timeRow}>
        <TouchableOpacity
          style={styles.timeCard}
          onPress={() => onOpenPicker({ dayKey, slotIndex, field: 'onTime' })}>
          <View style={[styles.timeCardDot, styles.dotOn]} />
          <View>
            <Text style={styles.timeCardLabel}>START</Text>
            <Text style={styles.timeCardValue}>{slot.onTime}</Text>
          </View>
        </TouchableOpacity>

        <Text style={styles.timeArrow}>→</Text>

        <TouchableOpacity
          style={styles.timeCard}
          onPress={() => onOpenPicker({ dayKey, slotIndex, field: 'offTime' })}>
          <View style={[styles.timeCardDot, styles.dotOff]} />
          <View>
            <Text style={styles.timeCardLabel}>STOP</Text>
            <Text style={styles.timeCardValue}>{slot.offTime}</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// ─── TimePickerModal ──────────────────────────────────────────────────────────

type TimePickerModalProps = {
  visible: boolean;
  initialTime: string;
  onClose: () => void;
  onDone: (time: string) => void;
};

function TimePickerModal({ visible, initialTime, onClose, onDone }: TimePickerModalProps) {
  const parsed = parseTimeParts(initialTime);
  const [hour,   setHour]   = useState(parsed.hour);
  const [minute, setMinute] = useState(parsed.minute);
  const [period, setPeriod] = useState(parsed.period);

  useEffect(() => {
    if (visible) {
      const p = parseTimeParts(initialTime);
      setHour(p.hour);
      setMinute(p.minute);
      setPeriod(p.period);
    }
  }, [initialTime, visible]);

  const hours   = Array.from({ length: 12 }, (_, i) => i + 1);
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  return (
    <Modal animationType="slide" transparent visible={visible}>
      <View style={styles.overlay}>
        <View style={styles.pickerSheet}>
          <View style={styles.sheetHandle} />

          <View style={styles.pickerTopBar}>
            <TouchableOpacity onPress={onClose}>
              <Text style={styles.pickerCancel}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.pickerTitle}>Select Time</Text>
            <TouchableOpacity onPress={() => onDone(`${pad(hour)}:${pad(minute)} ${period}`)}>
              <Text style={styles.pickerDone}>Done</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.pickerCols}>
            <PickerCol items={hours}       selected={hour}   onSelect={setHour}   format={pad} />
            <Text style={styles.pickerColon}>:</Text>
            <PickerCol items={minutes}     selected={minute} onSelect={setMinute} format={pad} />
            <PickerCol items={['AM','PM']} selected={period} onSelect={setPeriod} format={s => String(s)} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// ─── PickerCol ────────────────────────────────────────────────────────────────

type PickerColProps<T extends string | number> = {
  items: T[];
  selected: T;
  onSelect: (v: T) => void;
  format: (v: T) => string;
};

function PickerCol<T extends string | number>({ items, selected, onSelect, format }: PickerColProps<T>) {
  return (
    <ScrollView
      style={styles.pickerColScroll}
      contentContainerStyle={styles.pickerColContent}
      showsVerticalScrollIndicator={false}>
      {items.map(item => {
        const sel = item === selected;
        return (
          <TouchableOpacity
            key={String(item)}
            onPress={() => onSelect(item)}
            style={[styles.pickerItem, sel && styles.pickerItemSel]}>
            <Text style={[styles.pickerItemText, sel && styles.pickerItemTextSel]}>
              {format(item)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

// ─── Utility functions ────────────────────────────────────────────────────────

function parseTimeParts(time: string) {
  const m = time.match(/^(\d{1,2}):(\d{2})\s?(AM|PM)$/i);
  if (!m) return { hour: 6, minute: 0, period: 'AM' };
  return { hour: Number(m[1]), minute: Number(m[2]), period: m[3].toUpperCase() };
}

function parseToMins(time: string) {
  const { hour, minute, period } = parseTimeParts(time);
  const h = hour === 12 ? 0 : hour;
  return h * 60 + minute + (period === 'PM' ? 720 : 0);
}

function getDurationLabel(on: string, off: string) {
  const s = parseToMins(on);
  let e   = parseToMins(off);
  if (e <= s) e += 1440;
  const diff = e - s;
  const h = Math.floor(diff / 60), m = diff % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0)           return `${h}h`;
  return `${m}m`;
}

function pad(n: number | string) {
  return String(n).padStart(2, '0');
}

const C = {
  green900: '#1B5E20',
  green800: '#2E7D32',
  green700: '#388E3C',
  green200: '#A5D6A7',
  green100: '#C8E6C9',
  green50:  '#E8F5E9',
  lime50:   '#F9FBE7',
  lime100:  '#F0F4C3',
  limeB:    '#DCEDC8',
  red:      '#E53935',
  redBg:    '#FFEBEE',
  grey900:  '#263238',
  grey700:  '#455A64',
  grey500:  '#78909C',
  grey300:  '#B0BEC5',
  grey200:  '#CFD8DC',
  grey100:  '#ECEFF1',
  white:    '#FFFFFF',
  bg:       '#F4F9F4',
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: C.bg },
  screen:   { flex: 1 },
  content:  {
    alignSelf: 'center',
    maxWidth: 672,
    paddingBottom: 180,
    paddingTop: 20,
    width: '100%',
  },

  appBar: {
    alignItems: 'center',
    backgroundColor: C.green800,
    elevation: 4,
    flexDirection: 'row',
    height: 66,
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  appBarLeft: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  brandText:  { color: C.white, fontSize: 19, fontWeight: '800', letterSpacing: 0.4 },
  gatewayLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '500', marginTop: 1 },
  iconBtn: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 10,
    height: 36,
    justifyContent: 'center',
    width: 36,
  },
  iconBtnDisabled: { opacity: 0.45 },
  iconBtnText: { color: C.white, fontSize: 18, fontWeight: '700' },

  headerBlock: { marginBottom: 20, paddingHorizontal: 20 },
  pageTitle: {
    color: C.green900,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: 0.2,
    marginTop: 4,
  },
  pageSubtitle: { color: C.grey500, fontSize: 14, lineHeight: 20, marginTop: 4 },
  statsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  statChip: {
    alignItems: 'center',
    backgroundColor: C.green50,
    borderRadius: 10,
    flexDirection: 'row',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statIcon:  { fontSize: 13 },
  statValue: { color: C.green800, fontSize: 13, fontWeight: '800' },
  statLabel: { color: C.grey500, fontSize: 12, fontWeight: '500' },

  loadingCard: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.green100,
    borderRadius: 18,
    borderWidth: 1.5,
    elevation: 2,
    gap: 14,
    marginHorizontal: 20,
    padding: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  loadingText: { color: C.grey500, fontSize: 15, fontWeight: '500' },

  dayTabScroller: { marginBottom: 14 },
  dayTabRow: { gap: 8, paddingHorizontal: 20 },
  dayTab: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.grey200,
    borderRadius: 12,
    borderWidth: 1.5,
    elevation: 1,
    justifyContent: 'center',
    minHeight: 52,
    minWidth: 52,
    paddingHorizontal: 12,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  dayTabActive: {
    backgroundColor: C.green800,
    borderColor: C.green800,
    elevation: 3,
    shadowOpacity: 0.18,
  },
  dayTabText:       { color: C.grey500, fontSize: 13, fontWeight: '800', letterSpacing: 0.3 },
  dayTabTextActive: { color: C.white },
  dot:       { backgroundColor: C.green800, borderRadius: 3, height: 5, marginTop: 4, width: 5 },
  dotActive: { backgroundColor: C.green200 },

  dayPage: { paddingHorizontal: 20 },
  dayCard: {
    backgroundColor: C.white,
    borderColor: C.green100,
    borderRadius: 20,
    borderWidth: 1.5,
    elevation: 3,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
  },
  dayCardOff: { backgroundColor: '#FAFAFA', opacity: 0.75 },
  dayCardHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCardHeaderBorder: {
    borderBottomColor: C.green50,
    borderBottomWidth: 1.5,
    marginBottom: 16,
    paddingBottom: 16,
  },
  dayName: { color: C.green900, fontSize: 21, fontWeight: '800' },
  dayMeta: { color: C.grey500, fontSize: 12, fontWeight: '500', marginTop: 2 },

  slotStack: { gap: 12 },
  slotBox: {
    backgroundColor: C.lime50,
    borderColor: C.limeB,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
    padding: 14,
  },
  slotBoxTop: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  slotNumBadge: {
    backgroundColor: C.green800,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  slotNumText: { color: C.white, fontSize: 11, fontWeight: '800', letterSpacing: 0.4 },
  durationBadge: {
    backgroundColor: C.green50,
    borderRadius: 7,
    flex: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  durationBadgeText: { color: C.green700, fontSize: 11, fontWeight: '700' },
  deleteBtn: {
    alignItems: 'center',
    backgroundColor: C.redBg,
    borderRadius: 8,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  deleteBtnText: { color: C.red, fontSize: 12, fontWeight: '800' },

  timeRow:   { alignItems: 'center', flexDirection: 'row', gap: 8 },
  timeCard: {
    alignItems: 'center',
    backgroundColor: C.white,
    borderColor: C.limeB,
    borderRadius: 12,
    borderWidth: 1.5,
    flex: 1,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  timeCardDot:  { borderRadius: 6, height: 10, width: 10 },
  dotOn:        { backgroundColor: C.green700 },
  dotOff:       { backgroundColor: C.red },
  timeCardLabel: { color: C.grey500, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  timeCardValue: { color: C.grey900, fontSize: 17, fontWeight: '800', letterSpacing: -0.3, marginTop: 1 },
  timeArrow:     { color: C.grey300, fontSize: 16, fontWeight: '700' },

  addSlotBtn: {
    alignItems: 'center',
    backgroundColor: C.lime50,
    borderColor: C.green200,
    borderRadius: 12,
    borderStyle: 'dashed',
    borderWidth: 2,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
    minHeight: 46,
    paddingVertical: 10,
  },
  addSlotPlus: { color: C.green800, fontSize: 20, fontWeight: '700' },
  addSlotText: { color: C.green800, fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },
  maxNote:     { color: C.grey300, fontSize: 12, fontWeight: '500', textAlign: 'center', paddingVertical: 4 },

  statusBanner: {
    borderRadius: 12,
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  bannerSuccess: { backgroundColor: C.green50 },
  bannerError:   { backgroundColor: C.redBg },
  statusText:    { fontSize: 13, fontWeight: '600', lineHeight: 20 },
  statusSuccess: { color: C.green800 },
  statusError:   { color: '#C62828' },

  saveBar: {
    backgroundColor: C.white,
    borderTopColor: C.green100,
    borderTopWidth: 1,
    bottom: 60,
    elevation: 5,
    left: 0,
    paddingHorizontal: 20,
    paddingVertical: 10,
    position: 'absolute',
    right: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
  },
  saveBtn: {
    alignItems: 'center',
    backgroundColor: C.green800,
    borderRadius: 14,
    elevation: 3,
    height: 52,
    justifyContent: 'center',
    shadowColor: C.green800,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  saveBtnDisabled: { opacity: 0.6, shadowOpacity: 0 },
  saveBtnText: { color: C.white, fontSize: 17, fontWeight: '800', letterSpacing: 0.4 },

  bottomNav: {
    backgroundColor: C.white,
    borderTopColor: C.green100,
    borderTopWidth: 1,
    bottom: 0,
    elevation: 3,
    flexDirection: 'row',
    justifyContent: 'space-around',
    left: 0,
    paddingBottom: 14,
    paddingTop: 8,
    position: 'absolute',
    right: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  navItem: {
    alignItems: 'center',
    borderRadius: 12,
    justifyContent: 'center',
    minWidth: 80,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  navItemActive: {
    alignItems: 'center',
    backgroundColor: C.green50,
    borderRadius: 12,
    justifyContent: 'center',
    minWidth: 96,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  navIcon:       { fontSize: 20, lineHeight: 24 },
  navLabel:      { color: C.grey500, fontSize: 11, fontWeight: '700', letterSpacing: 0.4, lineHeight: 16 },
  navLabelActive:{ color: C.green800, fontSize: 11, fontWeight: '800', letterSpacing: 0.4, lineHeight: 16 },

  overlay: {
    backgroundColor: 'rgba(0,0,0,0.42)',
    flex: 1,
    justifyContent: 'flex-end',
  },
  pickerSheet: {
    backgroundColor: C.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    elevation: 12,
    paddingBottom: 36,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
  },
  sheetHandle: {
    alignSelf: 'center',
    backgroundColor: C.grey200,
    borderRadius: 2,
    height: 4,
    marginBottom: 4,
    marginTop: 12,
    width: 40,
  },
  pickerTopBar: {
    alignItems: 'center',
    borderBottomColor: C.grey100,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  pickerCancel: { color: C.grey500, fontSize: 15, fontWeight: '600' },
  pickerTitle:  { color: C.grey900, fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  pickerDone:   { color: C.green800, fontSize: 15, fontWeight: '800' },
  pickerCols: {
    alignItems: 'center',
    flexDirection: 'row',
    height: 220,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  pickerColon:     { color: C.grey700, fontSize: 24, fontWeight: '800', marginBottom: 10, paddingHorizontal: 4 },
  pickerColScroll: { flex: 1 },
  pickerColContent:{ paddingVertical: 76 },
  pickerItem: {
    alignItems: 'center',
    borderRadius: 10,
    height: 44,
    justifyContent: 'center',
    marginVertical: 2,
  },
  pickerItemSel:     { backgroundColor: C.green50 },
  pickerItemText:    { color: C.grey300, fontSize: 18, fontWeight: '600' },
  pickerItemTextSel: { color: C.green800, fontSize: 22, fontWeight: '800' },
});

export default ScheduleScreen;
