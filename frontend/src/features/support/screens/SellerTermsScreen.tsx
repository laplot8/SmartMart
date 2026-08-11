import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LegalLayout, { LegalSection } from '../../../components/layouts/LegalLayout';
import { RootStackParamList } from '../../../navigation/AppNavigator';

type Props = NativeStackScreenProps<RootStackParamList, 'SellerTerms'>;

const sections: LegalSection[] = [
  {
    body:
      'These Seller Terms & Service govern your use of SmartMart as a seller, in addition to our general Terms of Service.',
  },
  {
    title: 'Listings',
    body:
      'You are responsible for the accuracy of your product listings, including images, descriptions, pricing, and stock levels. Listings must not be misleading — for example, using a photo of one product while describing a different one.',
  },
  {
    title: 'Orders & Fulfillment',
    body:
      'You must fulfil orders promptly and keep their status up to date. Repeated failure to fulfil orders, or shipping items that do not match their listing, may result in a suspension of your account.',
  },
  {
    title: 'Customer Reports & Suspension',
    body:
      'Customers may report listings they believe are inaccurate or fraudulent. Accounts with a pattern of reports may be suspended for a period while under review, and may be permanently removed for serious or repeated violations.',
  },
  {
    title: 'Payouts',
    body:
      'Withdrawal requests are reviewed and processed by our team. Available balance is calculated from delivered orders, minus any pending or already-paid withdrawals.',
  },
  {
    title: 'Account Termination',
    body:
      'You may close your seller account at any time from Settings. We may also suspend or close accounts that violate these terms.',
  },
];

const SellerTermsScreen = ({}: Props) => {
  return (
    <LegalLayout
      title="Seller Terms & Service"
      sections={sections}
      footer="By using the seller features of SmartMart, you agree to these terms."
    />
  );
};

export default SellerTermsScreen;
