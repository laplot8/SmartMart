import React from 'react';
import {
  BaseToast,
  ErrorToast,
  type BaseToastProps,
} from 'react-native-toast-message';

export const toastConfig = {
  success: (props: BaseToastProps) =>
    React.createElement(BaseToast, {
      ...props,
      style: {
        borderLeftColor: '#22C55E',
        borderLeftWidth: 6,
        borderRadius: 12,
        backgroundColor: '#fff',
        elevation: 6,
        shadowColor: '#000',
        shadowOpacity: 0.15,
        shadowRadius: 6,
        shadowOffset: {
          width: 0,
          height: 2,
        },
        width: '92%',
      },
      contentContainerStyle: {
        paddingHorizontal: 15,
      },
      text1Style: {
        fontSize: 15,
        fontWeight: '700',
        color: '#222',
      },
    }),

  error: (props: BaseToastProps) =>
    React.createElement(ErrorToast, {
      ...props,
      style: {
        borderLeftColor: '#EF4444',
        borderLeftWidth: 6,
        borderRadius: 12,
        backgroundColor: '#fff',
        elevation: 6,
        width: '92%',
      },
      text1Style: {
        fontSize: 15,
        fontWeight: '700',
      },
    }),

  info: (props: BaseToastProps) =>
    React.createElement(BaseToast, {
      ...props,
      style: {
        borderLeftColor: '#3B82F6',
        borderLeftWidth: 6,
        borderRadius: 12,
        backgroundColor: '#fff',
        elevation: 6,
        width: '92%',
      },
      text1Style: {
        fontSize: 15,
        fontWeight: '700',
      },
    }),
};
