import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT, SEMANTIC } from '../../app/theme/design';

export interface TimelineItem {
  id: string;
  title: string;
  description?: string;
  date: string;
  status?: 'active' | 'completed' | 'upcoming' | 'error';
  icon?: string;
}

interface TimelineProps {
  items: TimelineItem[];
  currentIndex?: number;
  showDate?: boolean;
}

const STATUS_CONFIG: Record<string, { color: string; icon: string }> = {
  active: { color: SEMANTIC.info, icon: 'ellipse-outline' },
  completed: { color: SEMANTIC.success, icon: 'checkmark-circle' },
  upcoming: { color: SEMANTIC.muted, icon: 'ellipse-outline' },
  error: { color: SEMANTIC.danger, icon: 'close-circle' },
};

const Timeline = ({ items, currentIndex, showDate = true }: TimelineProps) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.container}>
      {items.map((item, index) => {
        const status = item.status ?? (index < (currentIndex ?? 0) ? 'completed' : index === (currentIndex ?? 0) ? 'active' : 'upcoming');
        const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.upcoming;
        const isLast = index === items.length - 1;
        const isPast = index < (currentIndex ?? 0);

        return (
          <React.Fragment key={item.id}>
            {index > 0 ? (
              <View style={[styles.connector, { backgroundColor: isPast ? SEMANTIC.success : colors.border }]} />
            ) : null}
            <View style={styles.item}>
              <View style={[styles.iconContainer, { backgroundColor: config.color + '20' }]}>
                <Text style={{ color: config.color, fontSize: FONT_SIZE.lg }}>{config.icon === 'checkmark-circle' ? '✓' : config.icon === 'close-circle' ? '✕' : '●'}</Text>
              </View>
              <View style={styles.content}>
                <Text style={[styles.title, { color: status === 'upcoming' ? colors.textSecondary : colors.text }]}>{item.title}</Text>
                {item.description ? (
                  <Text style={[styles.description, { color: colors.textSecondary }]} numberOfLines={2}>{item.description}</Text>
                ) : null}
                {showDate ? (
                  <Text style={[styles.date, { color: colors.textSecondary }]}>{item.date}</Text>
                ) : null}
              </View>
            </View>
          </React.Fragment>
        );
      })}
    </ScrollView>
  );
};

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: { flexDirection: 'row', paddingHorizontal: SPACING.screen, paddingVertical: SPACING.md },
    connector: { width: 24, height: 2, alignSelf: 'center', marginHorizontal: SPACING.xs, marginTop: 12 },
    item: { flexDirection: 'row', alignItems: 'flex-start', width: 160, paddingRight: SPACING.md },
    iconContainer: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: SPACING.sm },
    content: { flex: 1, gap: SPACING.xxs },
    title: { fontSize: FONT_SIZE.md, fontWeight: FONT_WEIGHT.semibold },
    description: { fontSize: FONT_SIZE.xs, lineHeight: 16 },
    date: { fontSize: FONT_SIZE.xs },
  });

export default Timeline;