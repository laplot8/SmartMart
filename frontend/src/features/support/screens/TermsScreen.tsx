import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLanguage } from '../../../context/LanguageContext';
import LegalLayout, { LegalSection } from '../../../components/layouts/LegalLayout';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Terms'>;

const TermsScreen = ({}: Props) => {
  const { t } = useLanguage();

  const sections: LegalSection[] = [
    { body: t('terms.intro') },
    { title: t('terms.useTitle'), body: t('terms.use') },
    { title: t('terms.accountTitle'), body: t('terms.account') },
    { title: t('terms.ordersTitle'), body: t('terms.orders') },
    { title: t('terms.liabilityTitle'), body: t('terms.liability') },
  ];

  return (
    <LegalLayout
      title={t('settings.terms')}
      sections={sections}
      footer={t('terms.updated')}
    />
  );
};

export default TermsScreen;
