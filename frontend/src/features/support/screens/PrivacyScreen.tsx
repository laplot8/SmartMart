import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLanguage } from '../../../context/LanguageContext';
import LegalLayout, { LegalSection } from '../../../components/layouts/LegalLayout';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'Privacy'>;

const PrivacyScreen = ({}: Props) => {
  const { t } = useLanguage();

  const sections: LegalSection[] = [
    { body: t('privacy.intro') },
    { title: t('privacy.collectTitle'), body: t('privacy.collect') },
    { title: t('privacy.useTitle'), body: t('privacy.use') },
    { title: t('privacy.shareTitle'), body: t('privacy.share') },
    { title: t('privacy.rightsTitle'), body: t('privacy.rights') },
  ];

  return (
    <LegalLayout
      title={t('settings.privacy')}
      sections={sections}
      footer={t('privacy.updated')}
    />
  );
};

export default PrivacyScreen;
