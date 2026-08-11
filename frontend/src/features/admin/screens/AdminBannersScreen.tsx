import React, { useState, useCallback } from 'react';
import { View, Image, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { launchImageLibrary } from 'react-native-image-picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, ThemeColors } from '../../../app/theme/ThemeContext';
import { AdminStackParamList } from '../../../navigation/AdminNavigator';
import ScreenHeader from '../../../components/common/ScreenHeader';
import EmptyState from '../../../components/common/EmptyState';
import { ModalScrollView } from '../../../components/layouts/ModalScrollViews';
import ThemedRefreshControl from '../../../components/layouts/ThemedRefreshControl';
import { useRefresh } from '../../../hooks/useRefresh';
import Button from '../../../components/buttons/Button';
import { showAlert } from '../../../components/dialogs/CustomAlert';
import { showToast } from '../../../utils/toast';
import { adminApi } from '../../../features/admin/api/adminApi';
import { logger } from '../../../utils/logger';
import { SPACING, RADIUS, SEMANTIC, shadow } from '../../../app/theme/design';

type Props = NativeStackScreenProps<AdminStackParamList, 'AdminBanners'>;

interface BannerItem {
  _id: string;
  imageUrl: string;
}

const AdminBannersScreen = ({ navigation: _navigation }: Props) => {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchBanners = useCallback(async () => {
    try {
      const res = await adminApi.getBanners();
      setBanners(res.data.banners);
    } catch (e) {
      logger.error('AdminBannersScreen: fetchBanners error', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchBanners();
    }, [fetchBanners]),
  );

  const { refreshing, onRefresh } = useRefresh(
    useCallback(async () => {
      await fetchBanners();
    }, [fetchBanners]),
  );

  const handleAddBanner = () => {
    if (uploading) return;
    launchImageLibrary({ mediaType: 'photo', quality: 0.8, maxWidth: 1600, maxHeight: 900 }, async (resp) => {
      if (resp.didCancel) return;
      const asset = resp.assets?.[0];
      if (!asset?.uri) return;

      setUploading(true);
      try {
        await adminApi.createBanner({
          uri: asset.uri,
          name: asset.fileName ?? `banner_${Date.now()}.jpg`,
          type: asset.type ?? 'image/jpeg',
        });
        showToast.success('Banner added.');
        await fetchBanners();
      } catch (e: any) {
        logger.error('AdminBannersScreen: createBanner error', e);
        const message = e?.response?.data?.error?.message || 'Failed to add banner. Please try again.';
        showToast.error(message);
      } finally {
        setUploading(false);
      }
    });
  };

  const handleDeleteBanner = (id: string) => {
    showAlert({
      title: 'Delete Banner',
      message: 'Are you sure you want to remove this banner? It will no longer show on the home screen.',
      variant: 'warning',
      actions: [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeletingId(id);
            try {
              await adminApi.deleteBanner(id);
              setBanners(prev => prev.filter(b => b._id !== id));
              showToast.success('Banner removed.');
            } catch (e) {
              logger.error('AdminBannersScreen: deleteBanner error', e);
              showToast.error('Failed to remove banner. Please try again.');
            } finally {
              setDeletingId(null);
            }
          },
        },
      ],
    });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
      <ScreenHeader title="Home Banners" />
      <ModalScrollView
        contentContainerStyle={styles.content}
        refreshControl={<ThemedRefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Button
          title={uploading ? 'Uploading...' : '+ Add Banner'}
          onPress={handleAddBanner}
          loading={uploading}
          disabled={uploading}
          style={styles.addButton}
        />

        {loading ? (
          <ActivityIndicator size="large" color={colors.primary} style={styles.loadingIndicator} />
        ) : banners.length === 0 ? (
          <EmptyState
            icon="images-outline"
            title="No banners yet"
            subtitle="Add a banner to show it in the carousel at the top of the home screen."
          />
        ) : (
          <View style={styles.grid}>
            {banners.map(banner => (
              <View key={banner._id} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Image source={{ uri: banner.imageUrl }} style={styles.thumb} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDeleteBanner(banner._id)}
                  disabled={deletingId === banner._id}
                  activeOpacity={0.7}
                >
                  {deletingId === banner._id ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="trash-outline" size={16} color="#fff" />
                  )}
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </ModalScrollView>
    </SafeAreaView>
  );
};

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    content: { padding: SPACING.screen, flexGrow: 1 },
    addButton: { marginBottom: SPACING.lg },
    loadingIndicator: { marginTop: SPACING.xl },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.md },
    card: {
      width: '47%',
      borderRadius: RADIUS.md,
      borderWidth: 1,
      overflow: 'hidden',
      ...shadow(1),
    },
    thumb: { width: '100%', height: 90, backgroundColor: colors.surface },
    deleteBtn: {
      position: 'absolute',
      top: SPACING.xs,
      right: SPACING.xs,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: SEMANTIC.danger,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });

export default AdminBannersScreen;
