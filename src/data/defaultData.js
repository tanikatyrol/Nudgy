import {
  Home,
  Car,
  Zap,
  Wifi,
  Tv,
  ShieldCheck,
  Heart,
  Wallet,
} from 'lucide-react';
import { clampDate, formatDateISO, formatMonthKey, getToday } from '../utils/dateUtils';

export const CATEGORIES = [
  {
    id: 'Housing',
    label: 'Housing',
    icon: Home,
    color: '#2563eb',
    tone: 'blue',
  },
  {
    id: 'Loans',
    label: 'Loans & Financing',
    icon: Car,
    color: '#6366f1',
    tone: 'indigo',
  },
  {
    id: 'Utilities',
    label: 'Utilities',
    icon: Zap,
    color: '#f59e0b',
    tone: 'amber',
  },
  {
    id: 'Internet & Phone',
    label: 'Internet & Phone',
    icon: Wifi,
    color: '#0ea5e9',
    tone: 'sky',
  },
  {
    id: 'Subscriptions',
    label: 'Subscriptions',
    icon: Tv,
    color: '#8b5cf6',
    tone: 'violet',
  },
  {
    id: 'Insurance',
    label: 'Insurance & Takaful',
    icon: ShieldCheck,
    color: '#0891b2',
    tone: 'teal',
  },
  {
    id: 'Personal',
    label: 'Personal & Lifestyle',
    icon: Heart,
    color: '#ec4899',
    tone: 'pink',
  },
  {
    id: 'Other',
    label: 'Other',
    icon: Wallet,
    color: '#64748b',
    tone: 'slate',
  },
];

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

export function getCategoryMeta(categoryId) {
  return CATEGORY_MAP[categoryId] || CATEGORY_MAP.Other;
}

export const CURRENCIES = [
  { code: 'MYR', label: 'MYR (RM) — Malaysian Ringgit' },
  { code: 'SGD', label: 'SGD (S$) — Singapore Dollar' },
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'AUD', label: 'AUD (A$) — Australian Dollar' },
];

export const COMMON_BILL_TEMPLATES = [
  {
    key: 'rent',
    name: 'House Rent / Mortgage',
    amount: 1200,
    dueDay: 1,
    category: 'Housing',
    isVariable: false,
    defaultSelected: true,
  },
  {
    key: 'car',
    name: 'Car Loan',
    amount: 750,
    dueDay: 5,
    category: 'Loans',
    isVariable: false,
    isInstallment: true,
    installmentTotal: 60,
    installmentCurrent: 12,
    defaultSelected: true,
  },
  {
    key: 'tnb',
    name: 'Electricity (TNB)',
    amount: 150,
    dueDay: 8,
    category: 'Utilities',
    isVariable: true,
    defaultSelected: true,
  },
  {
    key: 'water',
    name: 'Water Bill',
    amount: 35,
    dueDay: 10,
    category: 'Utilities',
    isVariable: true,
    defaultSelected: false,
  },
  {
    key: 'internet',
    name: 'Home Internet (Unifi / Time)',
    amount: 129,
    dueDay: 15,
    category: 'Internet & Phone',
    isVariable: false,
    defaultSelected: true,
  },
  {
    key: 'mobile',
    name: 'Mobile Postpaid',
    amount: 70,
    dueDay: 20,
    category: 'Internet & Phone',
    isVariable: false,
    defaultSelected: true,
  },
  {
    key: 'ptptn',
    name: 'PTPTN Study Loan',
    amount: 180,
    dueDay: 26,
    category: 'Loans',
    isVariable: false,
    defaultSelected: false,
  },
  {
    key: 'takaful',
    name: 'Medical / Life Takaful',
    amount: 200,
    dueDay: 28,
    category: 'Insurance',
    isVariable: false,
    defaultSelected: true,
  },
  {
    key: 'creditcard',
    name: 'Credit Card Statement',
    amount: 450,
    dueDay: 18,
    category: 'Personal',
    isVariable: true,
    defaultSelected: false,
  },
  {
    key: 'streaming',
    name: 'Netflix / Spotify',
    amount: 55,
    dueDay: 3,
    category: 'Subscriptions',
    isVariable: false,
    defaultSelected: false,
  },
];

export function createInitialData(today = getToday()) {
  const currentMonthKey = formatMonthKey(today.getFullYear(), today.getMonth());

  const salaryHistory = [1, 2, 3].map((monthsAgo) => {
    const payDate = clampDate(today.getFullYear(), today.getMonth() - monthsAgo, 25);
    const mKey = formatMonthKey(payDate.getFullYear(), payDate.getMonth());
    const isBonusMonth = monthsAgo === 3;
    return {
      id: `sal-hist-${monthsAgo}`,
      dateISO: formatDateISO(payDate),
      monthKey: mKey,
      amount: isBonusMonth ? 6400 : 6000,
      note: isBonusMonth ? 'Monthly salary + quarterly allowance' : 'Monthly salary credited',
      status: 'Received',
    };
  });

  const payments = [
    {
      id: 'pay-condo-maint',
      name: 'Condo Maintenance',
      amount: 180,
      dueDay: 1,
      category: 'Housing',
      frequency: 'monthly',
      notes: 'JMB management & sinking fund',
    },
    {
      id: 'pay-water',
      name: 'Water Bill (Air Selangor)',
      amount: 38,
      dueDay: 1,
      category: 'Utilities',
      frequency: 'monthly',
      isVariable: true,
      notes: 'Paid via JomPAY · Variable meter bill',
    },
    {
      id: 'pay-electricity',
      name: 'Electricity (TNB)',
      amount: 165,
      dueDay: 1,
      category: 'Utilities',
      frequency: 'monthly',
      isVariable: true,
      notes: 'Tenaga Nasional residential meter (variable)',
    },
    {
      id: 'pay-cloud',
      name: 'Cloud & Productivity',
      amount: 45,
      dueDay: 2,
      category: 'Subscriptions',
      frequency: 'monthly',
      notes: 'iCloud+ 2TB & Google Workspace',
    },
    {
      id: 'pay-streaming',
      name: 'Streaming Bundle',
      amount: 55,
      dueDay: 3,
      category: 'Subscriptions',
      frequency: 'monthly',
      notes: 'Netflix Standard & Spotify Duo',
    },
    {
      id: 'pay-car-loan',
      name: 'Car Loan',
      amount: 850,
      dueDay: 5,
      category: 'Loans',
      frequency: 'monthly',
      isInstallment: true,
      installmentTotal: 60,
      installmentCurrent: 24,
      installmentAnchorMonth: currentMonthKey,
      notes: 'Maybank Hire Purchase · Auto-debit',
    },
    {
      id: 'pay-house-loan',
      name: 'House Loan',
      amount: 1200,
      dueDay: 10,
      category: 'Housing',
      frequency: 'monthly',
      notes: 'CIMB Home Financing account',
    },
    {
      id: 'pay-internet',
      name: 'Internet',
      amount: 129,
      dueDay: 15,
      category: 'Internet & Phone',
      frequency: 'monthly',
      notes: 'Unifi 300Mbps Home Fibre',
    },
    {
      id: 'pay-phone',
      name: 'Phone Bill',
      amount: 80,
      dueDay: 20,
      category: 'Internet & Phone',
      frequency: 'monthly',
      notes: 'Maxis Postpaid 5G plan',
    },
    {
      id: 'pay-takaful',
      name: 'Medical Takaful',
      amount: 210,
      dueDay: 28,
      category: 'Insurance',
      frequency: 'monthly',
      notes: 'Comprehensive medical & life coverage',
    },
  ];

  const paidOccurrences = {
    [`pay-condo-maint::${currentMonthKey}`]: {
      paidAt: formatDateISO(clampDate(today.getFullYear(), today.getMonth(), 1)),
      actualAmount: 180,
    },
    [`pay-water::${currentMonthKey}`]: {
      paidAt: formatDateISO(clampDate(today.getFullYear(), today.getMonth(), 1)),
      actualAmount: 35.6,
      paidNote: 'Meter reading slightly lower this month',
    },
  };

  return {
    version: 2,
    isSample: true,
    salary: {
      amount: 6000,
      day: 25,
      currency: 'MYR',
      employer: 'Primary Monthly Salary',
      savingsTargetPercent: 20,
      history: salaryHistory,
    },
    extraIncomes: [],
    payments,
    paidOccurrences,
    reminderPrefs: {
      threeDaysBefore: true,
      oneDayBefore: true,
      onDueDate: true,
      onPayday: true,
      showOverdue: true,
    },
    dismissedAlerts: {},
  };
}
