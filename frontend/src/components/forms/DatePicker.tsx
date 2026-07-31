import React, { useState, useMemo } from 'react';
import { View, Text, TouchableOpacity, FlatList, Modal, StyleSheet } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, shadow } from '../../app/theme/design';
import Ionicons from 'react-native-vector-icons/Ionicons';

interface DatePickerProps {
  value: string;
  onChange: (date: string) => void;
  label?: string;
  minDate?: string;
  maxDate?: string;
  disabled?: boolean;
}

function formatDateLabel(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

const inc = (n: number) => n + 1;
const dec = (n: number) => n - 1;
const prevMonth = (m: number) => (m === 0 ? 11 : m - 1);
const nextMonth = (m: number) => (m === 11 ? 0 : m + 1);

const DatePicker = ({ value, onChange, label, minDate, maxDate, disabled = false }: DatePickerProps) => {
  const { colors } = useTheme();
  const [show, setShow] = useState(false);
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(value);

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const days = useMemo(() => {
    const result: Array<{ date: string; day: number; isOtherMonth: boolean; isToday: boolean }> = [];
    const prevMonthDays = getDaysInMonth(viewYear, viewMonth - 1);
    for (let i = firstDay - 1; i >= 0; i--) {
      const day = prevMonthDays - i;
      const m = viewMonth === 0 ? 12 : viewMonth;
      const y = viewMonth === 0 ? viewYear - 1 : viewYear;
      result.push({ date: `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`, day, isOtherMonth: true, isToday: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      result.push({ date: dateStr, day: d, isOtherMonth: false, isToday: dateStr === today });
    }
    const remaining = 42 - result.length;
    for (let d = 1; d <= remaining; d++) {
      const m = viewMonth === 11 ? 1 : viewMonth + 2;
      const y = viewMonth === 11 ? viewYear + 1 : viewYear;
      result.push({ date: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, day: d, isOtherMonth: true, isToday: false });
    }
    return result;
  }, [viewYear, viewMonth, firstDay, daysInMonth, today]);

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const isDateDisabled = (dateStr: string) => {
    if (minDate && dateStr < minDate) return true;
    if (maxDate && dateStr > maxDate) return true;
    return false;
  };

  return (
    <View>
      {label ? <Text style={[{ color: colors.text, fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold, marginBottom: SPACING.xs }]}>{label}</Text> : null}
      <TouchableOpacity
        style={[styles.trigger, { backgroundColor: colors.card, borderColor: colors.border }, disabled && styles.triggerDisabled]}
        onPress={() => !disabled && setShow(true)}
        activeOpacity={0.7}
      >
        <Text style={[styles.triggerText, { color: selectedDate ? colors.text : colors.textSecondary }]}>
          {selectedDate ? formatDateLabel(selectedDate) : 'Select date'}
        </Text>
        <Ionicons name="calendar-outline" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      <Modal visible={show} transparent animationType="fade" onRequestClose={() => setShow(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShow(false)}>
          <View style={[styles.picker, { backgroundColor: colors.card }, shadow(3)]}>
             <View style={styles.header}>
               <TouchableOpacity onPress={() => setViewYear(dec)} activeOpacity={0.5}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setViewMonth(prevMonth)} activeOpacity={0.5}>
                <Ionicons name="chevron-back" size={20} color={colors.primary} />
              </TouchableOpacity>
              <Text style={[styles.monthLabel, { color: colors.text }]}>{months[viewMonth]} {viewYear}</Text>
              <TouchableOpacity onPress={() => setViewMonth(nextMonth)} activeOpacity={0.5}>
                <Ionicons name="chevron-forward" size={20} color={colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setViewYear(inc)} activeOpacity={0.5}>
                <Ionicons name="chevron-forward" size={20} color={colors.text} />
              </TouchableOpacity>
            </View>
            <View style={styles.weekdayRow}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => (
                <Text key={d} style={[styles.weekday, { color: colors.textSecondary }]}>{d}</Text>
              ))}
            </View>
            <FlatList
              data={days}
              keyExtractor={item => item.date}
              numColumns={7}
              scrollEnabled={false}
              renderItem={({ item }) => {
                const isSelected = item.date === value;
                const isDisabled = isDateDisabled(item.date);
                const isToday = item.isToday;
                return (
                    <TouchableOpacity
                    style={styles.dayCell}
                    onPress={() => { if (!isDisabled) { setSelectedDate(item.date); onChange(item.date); setShow(false); } }}
                    disabled={isDisabled}
                    activeOpacity={0.5}
                  >
                    <Text style={[
                      styles.dayText,
                      { color: isDisabled ? colors.textSecondary : colors.text },
                      isSelected && [styles.daySelectedText, { backgroundColor: colors.primary }],
                      isToday && !isSelected && { color: colors.primary, fontWeight: FONT_WEIGHT.bold },
                    ]}>
                      {item.day}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
            <TouchableOpacity style={styles.doneBtn} onPress={() => setShow(false)} activeOpacity={0.7}>
              <Text style={[styles.doneBtnText, { color: colors.primary }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRadius: RADIUS.sm, borderWidth: 1 },
  triggerDisabled: { opacity: 0.5 },
  triggerText: { fontSize: FONT_SIZE.md, flex: 1 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', paddingHorizontal: SPACING.screen },
  picker: { borderRadius: RADIUS.lg, borderWidth: 1, padding: SPACING.lg, maxHeight: 360 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: SPACING.sm },
  monthLabel: { fontSize: FONT_SIZE.lg, fontWeight: FONT_WEIGHT.bold, flex: 1, textAlign: 'center' },
  weekdayRow: { flexDirection: 'row', marginBottom: SPACING.xs },
  weekday: { width: '14.28%', textAlign: 'center', fontSize: FONT_SIZE.xs, fontWeight: FONT_WEIGHT.semibold, paddingVertical: SPACING.xs },
  dayCell: { width: '14.28%', alignItems: 'center', paddingVertical: SPACING.xs, borderRadius: RADIUS.pill },
  dayText: { fontSize: FONT_SIZE.md, width: 32, textAlign: 'center' },
  daySelectedText: { color: '#fff' },
  doneBtn: { marginTop: SPACING.md, paddingVertical: SPACING.sm, alignItems: 'center', borderRadius: RADIUS.pill, borderWidth: 1, borderColor: 'transparent' },
  doneBtnText: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
});

export default DatePicker;