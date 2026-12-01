import sequelize from '../config/db.js';
import { Setting } from '../models/index.js';

// price_11_per_hour فاضي = سعر الـ 11 هو مجموع سعر الخماسي والسباعي
const DEFAULTS = {
  hold_minutes: '15',
  price_11_per_hour: '',
  // العربون: off = مقفول، fixed = مبلغ ثابت، percent = نسبة من سعر الحجز
  deposit_type: 'off',
  deposit_value: '0',
  deposit_required: 'false',
  vodafone_cash: '',
  instapay: '',
  owner_whatsapp: '',
  // قواعد الحجز (0 = من غير حد)
  max_pending: '1',
  max_expired: '3',
  refund_policy: '',
};

export async function getSetting(key) {
  const row = await Setting.findByPk(key);
  return row ? row.value : DEFAULTS[key];
}

export async function setSetting(key, value) {
  await Setting.upsert({ key, value: String(value) });
}

export async function getHoldMinutes() {
  return Number(await getSetting('hold_minutes'));
}

export async function getPrice11() {
  const v = await getSetting('price_11_per_hour');
  return v === '' || v === undefined ? null : Number(v);
}

export async function getDeposit() {
  return {
    type: await getSetting('deposit_type'),
    value: Number(await getSetting('deposit_value')),
    required: (await getSetting('deposit_required')) === 'true',
    vodafone_cash: await getSetting('vodafone_cash'),
    instapay: await getSetting('instapay'),
    whatsapp: await getSetting('owner_whatsapp'),
  };
}

export async function setDeposit(data) {
  const rows = {
    deposit_type: data.type,
    deposit_value: data.value,
    deposit_required: data.required,
    vodafone_cash: data.vodafone_cash,
    instapay: data.instapay,
    owner_whatsapp: data.whatsapp,
  };
  await sequelize.transaction(async (t) => {
    for (const [key, value] of Object.entries(rows)) await Setting.upsert({ key, value: String(value) }, { transaction: t });
  });
  return getDeposit();
}

// مبلغ العربون لحجز معين (مبيزيدش عن سعر الحجز). null = مفيش عربون
export function depositFor(deposit, total) {
  if (!['fixed', 'percent'].includes(deposit.type)) return null;
  const raw = deposit.type === 'fixed' ? deposit.value : Math.ceil((total * deposit.value) / 100);
  const amount = Math.min(raw, total);
  return amount > 0 ? amount : null;
}

export async function getRules() {
  return {
    max_pending: Number(await getSetting('max_pending')),
    max_expired: Number(await getSetting('max_expired')),
    refund_policy: await getSetting('refund_policy'),
  };
}

export async function setRules(data) {
  await sequelize.transaction(async (t) => {
    for (const [key, value] of Object.entries(data)) await Setting.upsert({ key, value: String(value) }, { transaction: t });
  });
  return getRules();
}
