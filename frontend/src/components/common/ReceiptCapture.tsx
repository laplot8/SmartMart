import React, { forwardRef, useRef, useImperativeHandle } from 'react';
import { View, StyleSheet } from 'react-native';
import ViewShot, { ViewShotRef, captureRef } from 'react-native-view-shot';
import OrderReceipt from './OrderReceipt';
import { PrintReceiptData } from '../../utils/printReceipt';

export interface ReceiptCaptureHandle {
  
  capture: (options?: {
    format?: 'png' | 'jpg' | 'webm';
    quality?: number;
    result?: 'tmpfile' | 'base64' | 'data-uri';
    backgroundColor?: string;
  }) => Promise<string>;
}

interface Props {
  data: PrintReceiptData;
  
  visible?: boolean;
}


const ReceiptCapture = forwardRef<ReceiptCaptureHandle, Props>(
  ({ data, visible = true }, ref) => {
    const shotRef = useRef<ViewShotRef>(null);

    useImperativeHandle(ref, () => ({
      capture: options => {
        if (!shotRef.current) {
          return Promise.reject(new Error('Receipt not ready'));
        }
        
        return captureRef(shotRef, {
          format: 'png',
          quality: 0.95,
          result: 'tmpfile',
          ...options,
        }) as unknown as Promise<string>;
      },
    }));

    return (
      <View style={visible ? styles.container : styles.offscreen} collapsable={false}>
      <ViewShot
        ref={shotRef}
        options={{ format: 'png', quality: 0.95, result: 'tmpfile' }}
        style={[styles.shot, styles.shotSurface]}
      >
          <OrderReceipt
            storeName={data.storeName}
            orderId={data.orderId}
            date={data.date}
            time={data.time}
            customerName={data.customerName}
            paymentMethod={data.paymentMethod}
            items={data.items}
            subtotal={data.subtotal}
            discounts={data.discounts}
            grandTotal={data.grandTotal}
            cancelled={data.cancelled}
            cancelledDate={data.cancelledDate}
            cancelledTime={data.cancelledTime}
          />
        </ViewShot>
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    alignItems: 'stretch',
  },
  shot: {
    // backgroundColor applied inline via colors.card
  },
  shotSurface: {
    backgroundColor: '#FFFFFF',
  },
  offscreen: {
    position: 'absolute',
    left: -9999,
    top: 0,
    width: 320,
    opacity: 0,
  },
});

export default ReceiptCapture;
