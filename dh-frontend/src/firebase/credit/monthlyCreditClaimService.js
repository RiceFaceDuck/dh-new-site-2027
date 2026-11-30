import { httpsCallable } from 'firebase/functions';
import { functions } from '../config';
import { invalidateCreditHistoryCache } from './creditConfig';

const THAI_SHORT_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

/**
 * Returns canonical Bangkok (UTC+7) month key `YYYY-MM`.
 */
export const getBangkokMonthKey = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit'
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  return `${year}-${month}`;
};

/**
 * Returns human-friendly Thai next reset label, e.g. `1 ธ.ค. เวลา 00:00 น.`
 */
export const getNextMonthlyResetLabel = (date = new Date()) => {
  const monthKey = getBangkokMonthKey(date);
  const [, monthStr] = monthKey.split('-');
  const currentMonthIndex = Math.max(0, Math.min(11, parseInt(monthStr, 10) - 1));
  const nextMonthIndex = (currentMonthIndex + 1) % 12;
  return `1 ${THAI_SHORT_MONTHS[nextMonthIndex]} เวลา 00:00 น.`;
};

/**
 * Calls secure Cloud Function `claimMonthlyCredit` (asia-southeast1).
 */
export const claimMonthlyFreeCredit = async (uid) => {
  const callable = httpsCallable(functions, 'claimMonthlyCredit');
  const response = await callable({});
  if (uid) {
    invalidateCreditHistoryCache(uid);
  }
  return response.data;
};
