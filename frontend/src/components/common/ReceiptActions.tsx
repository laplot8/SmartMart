import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import RNPrint from 'react-native-print';
import Share from 'react-native-share';
import { CameraRoll } from '@react-native-camera-roll/camera-roll';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useTheme } from '../../app/theme/ThemeContext';
import Button from '../buttons/Button';
import { ReceiptCaptureHandle } from './ReceiptCapture';
import { showAlert } from '../dialogs/CustomAlert';
import { showToast } from '../../utils/toast';
import { buildReceiptHtml, PrintReceiptData } from '../../utils/printReceipt';
import { SPACING, FONT_SIZE, FONT_WEIGHT } from '../../app/theme/design';

const friendlyError = (raw: string | undefined): string => {
  const m = String(raw || '').toLowerCase();
  if (/permission|denied|reject/i.test(m)) {
    return 'Gallery access was denied. Enable the Photos permission in Settings to save the receipt.';
  }
  if (/network|timeout/i.test(m)) {
    return 'Could not save the receipt due to a network issue. Please try again.';
  }
  return 'Could not save the receipt. Please try again.';
};

interface Props {
  
  captureRef?: React.RefObject<ReceiptCaptureHandle | null> | null;
  
  data?: PrintReceiptData;
  label?: string;
}


const ReceiptActions = ({
  captureRef,
  data,
  label = 'Receipt',
}: Props) => {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const [printLoading, setPrintLoading] = useState(false);
  const [shareLoading, setShareLoading] = useState(false);
  const [saveLoading, setSaveLoading] = useState(false);

  const handlePrint = async () => {
    if (printLoading) return;
    if (!data) {
      showToast.error('Receipt is not available for printing.');
      return;
    }

    
    
    
    
    
    if (!RNPrint || typeof (RNPrint as any).print !== 'function') {
      showAlert({
        title: 'Printing unavailable',
        message:
          'Printing is not available because its native module is not linked in this build. Rebuild the app (run the native build / `pod install` on iOS) to enable the print dialog.',
        variant: 'error',
      });
      return;
    }

    setPrintLoading(true);
    try {
      const html = buildReceiptHtml(data);
      await RNPrint.print({
        html,
        jobName: `SmartMart Receipt ${data.orderId}`,
      });
    } catch (e: any) {
      
      
      const message = String(e?.message || e?.code || '');
      if (/cancel|user did cancel|cancelled/i.test(message)) return;

      
      
      if (
        /not (supported|available)|unavailable|no (printer|print)/i.test(
          message,
        )
      ) {
        showAlert({
          title: 'Printing not supported',
          message:
            'This device does not have a print service available. You can still save the receipt image from the options below.',
          variant: 'default',
        });
        return;
      }

      showAlert({
        title: 'Unable to print',
        message: message
          ? `Could not open the print dialog: ${message}`
          : 'Could not open the print dialog. Please try again.',
        variant: 'error',
      });
    } finally {
      setPrintLoading(false);
    }
  };

  const handleSaveImage = async () => {
    if (saveLoading) return;
    if (!captureRef || !captureRef.current) {
      showToast.error('Receipt preview is not available for this order.');
      return;
    }
    setSaveLoading(true);
    try {
      const uri = await captureRef.current.capture();
      await CameraRoll.save(uri, { type: 'photo', album: 'SmartMart' });
      showAlert({
        title: 'Done!',
        message: 'Receipt image has been saved successfully.',
        variant: 'success',
      });
    } catch (e: any) {
      showAlert({
        title: 'Save failed',
        message: friendlyError(e?.message),
        variant: 'error',
      });
    } finally {
      setSaveLoading(false);
    }
  };

  const handleShare = async () => {
    if (shareLoading) return;
    if (!captureRef || !captureRef.current) {
      showToast.error('Receipt preview is not available for this order.');
      return;
    }
    setShareLoading(true);
    try {
      const uri = await captureRef.current.capture();
      await Share.open({
        url: uri,
        type: 'image/png',
        title: 'SmartMart Receipt',
        subject: 'SmartMart Receipt',
        message: 'Here is your SmartMart receipt.',
      });
    } catch (e: any) {
      
      
      
      
      const message = String(e?.message || e || '');
      if (/cancel|dismiss|did not share|not shared|cancelled/i.test(message)) {
        return;
      }
      showToast.error('Could not open the share sheet. Please try again.');
    } finally {
      setShareLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <View style={styles.row}>
        <Button
          title="Print"
          variant="outline"
          size="sm"
          fullWidth={false}
          style={styles.button}
          leftIcon={
            <Ionicons name="print-outline" size={16} color={colors.primary} />
          }
          onPress={handlePrint}
          loading={printLoading}
          disabled={printLoading}
        />
        <Button
          title="Share"
          variant="secondary"
          size="sm"
          fullWidth={false}
          style={styles.button}
          leftIcon={
            <Ionicons name="share-outline" size={16} color={colors.text} />
          }
          onPress={handleShare}
          loading={shareLoading}
          disabled={shareLoading}
        />
        <Button
          title="Save Image"
          variant="secondary"
          size="sm"
          fullWidth={false}
          style={styles.button}
          leftIcon={
            <Ionicons name="image-outline" size={16} color={colors.text} />
          }
          onPress={handleSaveImage}
          loading={saveLoading}
          disabled={saveLoading}
        />
      </View>
    </View>
  );
};

const makeStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      marginTop: SPACING.lg,
      marginBottom: SPACING.md,
    },
    label: {
      fontSize: FONT_SIZE.lg,
      fontWeight: FONT_WEIGHT.bold,
      color: colors.text,
      marginBottom: SPACING.md,
    },
    row: {
      flexDirection: 'row',
      gap: SPACING.sm,
    },
    button: {
      flex: 1,
    },
  });

export default ReceiptActions;
