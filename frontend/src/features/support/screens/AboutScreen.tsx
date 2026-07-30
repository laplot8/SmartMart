import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLanguage } from '../../../context/LanguageContext';
import LegalLayout, { LegalSection } from '../../../components/layouts/LegalLayout';
import { RootStackParamList } from '../../../navigation/AppNavigator';

const APP_VERSION = '1.0.0';

type Props = NativeStackScreenProps<RootStackParamList, 'About'>;

const AboutScreen = ({}: Props) => {
  const { t } = useLanguage();

  const sections: LegalSection[] = [
    { body: t('about.tagline') },
    { body: t('about.about') },
    { title: t('about.missionTitle'), body: t('about.mission') },
    { title: t('about.contactTitle'), body: t('about.contact') },
  ];

  return (
    <LegalLayout
      title={t('settings.aboutApp')}
      sections={sections}
      footer={`SmartMart v${APP_VERSION}`}
    />
  );
};

export default AboutScreen;
