import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import ModalSheet from '../layouts/ModalSheet';
import { ModalFlatList } from '../layouts/ModalScrollViews';
import { useTheme } from '../../app/theme/ThemeContext';
import { SPACING, RADIUS, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';
import { Order, OrderStatus } from './types';

interface MyOrdersModalProps {
  visible: boolean;
  onClose: () => void;
  orders: Order[];
  onOrderPress: (order: Order) => void;
}

const TABS: { key: OrderStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'processing', label: 'Processing' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
];

const STATUS_META: Record<OrderStatus, { label: string; color: string }> = {
  processing: { label: 'Processing', color: '#F5A623' },
  shipped: { label: 'Shipped', color: '#4A90D9' },
  delivered: { label: 'Delivered', color: '#3FB950' },
  cancelled: { label: 'Cancelled', color: '#E5484D' },
};

const MyOrdersModal = ({
  visible,
  onClose,
  orders,
  onOrderPress,
}: MyOrdersModalProps) => {
  const { colors } = useTheme();
  const [tab, setTab] = useState<OrderStatus | 'all'>('all');

  const filtered = useMemo(
    () => (tab === 'all' ? orders : orders.filter(o => o.status === tab)),
    [orders, tab],
  );

  const renderItem = ({ item }: { item: Order }) => {
    const meta = STATUS_META[item.status];
    return (
      <TouchableOpacity
        style={[styles.card, { borderColor: colors.border }]}
        onPress={() => onOrderPress(item)}
        activeOpacity={0.7}
      >
        {item.thumbnail ? (
          <Image source={{ uri: item.thumbnail }} style={styles.thumb} />
        ) : (
          <View
            style={[
              styles.thumb,
              styles.thumbPlaceholder,
              { backgroundColor: colors.border },
            ]}
          >
            <Ionicons
              name="cube-outline"
              size={20}
              color={colors.textSecondary}
            />
          </View>
        )}
        <View style={styles.cardBody}>
          <Text style={[styles.orderNumber, { color: colors.text }]}>
            {item.orderNumber}
          </Text>
          <Text style={[styles.orderMeta, { color: colors.textSecondary }]}>
            {item.date} · {item.itemCount} item{item.itemCount !== 1 ? 's' : ''}
          </Text>
          <Text style={[styles.orderTotal, { color: colors.text }]}>
            ${item.total.toFixed(2)}
          </Text>
        </View>
        <View style={styles.cardRight}>
          <View style={[styles.badge, { backgroundColor: meta.color + '22' }]}>
            <Text style={[styles.badgeText, { color: meta.color }]}>
              {meta.label}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textSecondary}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ModalSheet visible={visible} onClose={onClose} title="My Orders">
      <View style={styles.tabsWrap}>
        <FlatList
          horizontal
          data={TABS}
          keyExtractor={t => t.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: SPACING.lg,
            gap: SPACING.sm,
          }}
          renderItem={({ item }) => {
            const selected = tab === item.key;
            return (
              <TouchableOpacity
                onPress={() => setTab(item.key)}
                style={[
                  styles.tab,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                  },
                  selected ? { backgroundColor: colors.primary } : styles.tabTransparent,
                ]}
              >
                <Text
                  style={{
                    color: selected ? colors.primaryText : colors.text,
                    fontSize: FONT_SIZE.md,
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons
            name="receipt-outline"
            size={40}
            color={colors.textSecondary}
          />
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            No orders in this category yet.
          </Text>
        </View>
      ) : (
        <ModalFlatList
          data={filtered}
          keyExtractor={o => o.id}
          renderItem={renderItem}
          contentContainerStyle={{ padding: SPACING.lg, gap: SPACING.md }}
        />
      )}
    </ModalSheet>
  );
};

const styles = StyleSheet.create({
  tabsWrap: {
    paddingVertical: SPACING.md,
  },
  tab: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  tabTransparent: {
    backgroundColor: 'transparent',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    marginLeft: SPACING.md,
  },
  orderNumber: {
    fontSize: FONT_SIZE.lg,
    fontWeight: FONT_WEIGHT.semibold,
  },
  orderMeta: {
    fontSize: FONT_SIZE.sm,
    marginTop: 2,
  },
  orderTotal: {
    fontSize: FONT_SIZE.md,
    marginTop: 4,
    fontWeight: FONT_WEIGHT.medium,
  },
  cardRight: {
    alignItems: 'flex-end',
    gap: SPACING.xs,
  },
  badge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: FONT_SIZE.sm,
    fontWeight: FONT_WEIGHT.semibold,
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xxl,
  },
  emptyText: {
    marginTop: SPACING.md,
    fontSize: FONT_SIZE.lg,
    textAlign: 'center',
  },
});

export default MyOrdersModal;
