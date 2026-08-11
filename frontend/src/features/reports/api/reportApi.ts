import { api } from '../../../services/api/httpClient';

export type ReportCategory = 'misleading_listing' | 'counterfeit' | 'abusive_content' | 'product_quality' | 'other';

// Only 'product_quality' requires the reporter to have purchased the
// product — every other category is judgable from the listing itself.
export const PURCHASE_REQUIRED_CATEGORIES: ReportCategory[] = ['product_quality'];

export const REPORT_CATEGORY_OPTIONS: { value: ReportCategory; label: string; requiresPurchase: boolean }[] = [
  { value: 'misleading_listing', label: 'Misleading Listing (photos/description don’t match)', requiresPurchase: false },
  { value: 'counterfeit', label: 'Counterfeit / Fake Product', requiresPurchase: false },
  { value: 'abusive_content', label: 'Inappropriate / Abusive Content', requiresPurchase: false },
  { value: 'product_quality', label: 'Product Quality Issue', requiresPurchase: true },
  { value: 'other', label: 'Other', requiresPurchase: false },
];

export const reportCategoryLabel = (category: ReportCategory): string =>
  REPORT_CATEGORY_OPTIONS.find((o) => o.value === category)?.label ?? category;

export interface ApiReportMessage {
  from: 'customer' | 'seller' | 'admin';
  text: string;
  createdAt: string;
}

export interface ApiReportProduct {
  _id: string;
  name: string;
  slug: string;
  images?: Array<{ url: string; publicId: string }>;
  price?: number;
  status?: string;
}

export interface ApiReportSeller {
  _id: string;
  firstName?: string;
  lastName?: string;
}

export interface ApiReport {
  _id: string;
  reporterId: string;
  productId: string | ApiReportProduct | null;
  sellerId: string | ApiReportSeller;
  category: ReportCategory;
  reason: string;
  status: 'open' | 'resolved';
  messages: ApiReportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ReportsStats {
  total: number;
  open: number;
  resolved: number;
}

export interface ReportsResponse {
  success: boolean;
  data: {
    reports: ApiReport[];
    stats: ReportsStats;
    pagination: { page: number; limit: number; total: number; pages: number };
  };
}

export const reportApi = {
  create: async (
    productId: string,
    category: ReportCategory,
    reason: string,
  ): Promise<{ success: boolean; data: { report: ApiReport } }> => {
    const response = await api.post('/reports', { productId, category, reason });
    return response.data;
  },

  mine: async (page = 1, limit = 20): Promise<ReportsResponse> => {
    const response = await api.get<ReportsResponse>('/reports/mine', { params: { page, limit } });
    return response.data;
  },
};
