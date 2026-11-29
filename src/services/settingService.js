import { Setting } from '../models/index.js';

// price_11_per_hour فاضي = سعر الـ 11 هو مجموع سعر الخماسي والسباعي
const DEFAULTS = { hold_minutes: '15', price_11_per_hour: '' };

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
