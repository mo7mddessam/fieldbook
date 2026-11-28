import {Setting} from '../models/index.js';

const DEFAULTS = { hold_minutes: '15' };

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
