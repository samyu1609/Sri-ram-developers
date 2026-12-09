import { CompanySettings } from '../types';

const STORAGE_KEY = 'src_company_settings';

const DEFAULT_SETTINGS: CompanySettings = {
  companyName: 'Sri Ram City Home Developers',
  registrationNumber: '',
  gstin: '',
  registeredOffice: 'Kumaran Building, Chinna Madathupalayam, Perundurai - 638 052, Tamil Nadu',
  contactEmail: 'contact@sriramcityhomedevelopers.com',
  contactPhone: '+91 97916 66137',
  companyShareBasePrice: 50000,
  customerJoiningFee: 10000,
  binaryReferralRatio: '1:2 (7 Levels)',
  tdsRatePercent: 5,
  supportHours: '09:30 AM – 06:30 PM (Mon–Sat)',
  twoFactorAuthRequired: true,
  autoApprovePayoutsUnder: 0,
};

const getSettingsData = (): CompanySettings => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      return { ...DEFAULT_SETTINGS, ...(JSON.parse(saved) as Partial<CompanySettings>) };
    }
  } catch {
    // Ignore storage read failure
  }
  return { ...DEFAULT_SETTINGS };
};

export const settingsService = {
  getSettings: async (): Promise<CompanySettings> => {
    return getSettingsData();
  },

  updateSettings: async (updates: Partial<CompanySettings>): Promise<CompanySettings> => {
    const current = getSettingsData();
    const updated = { ...current, ...updates };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage write failure
    }
    return updated;
  },
};
