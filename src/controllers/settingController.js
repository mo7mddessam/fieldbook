import { getSetting, setSetting, getDeposit, setDeposit, getRules, setRules } from '../services/settingService.js';

const ALLOWED = ['hold_minutes', 'price_11_per_hour'];

export async function getOne(req, res, next) {
  try {
    const value = await getSetting(req.params.key);
    res.json({ key: req.params.key, value });
  } catch (err) { next(err); }
}

export async function update(req, res, next) {
  try {
    const { key } = req.params;
    const { value } = req.body;

    if (!ALLOWED.includes(key)) return res.status(400).json({ message: 'Unknown setting' });

    const isEmpty = value === '' || value === null;
    if (key === 'price_11_per_hour' && isEmpty) {
      await setSetting(key, '');
      return res.json({ key, value: '' });
    }
    const min = key === 'hold_minutes' ? 1 : 0;
    if (!Number.isInteger(Number(value)) || Number(value) < min || isEmpty) {
      return res.status(400).json({ message: 'Value must be a whole number' + (min ? ' greater than zero' : '') });
    }

    await setSetting(key, value);
    res.json({ key, value: String(value) });
  } catch (err) { next(err); }
}

export async function readDeposit(req, res, next) {
  try {
    res.json(await getDeposit());
  } catch (err) { next(err); }
}

export async function updateDeposit(req, res, next) {
  try {
    res.json(await setDeposit(req.body));
  } catch (err) { next(err); }
}

export async function readRules(req, res, next) {
  try {
    res.json(await getRules());
  } catch (err) { next(err); }
}

export async function updateRules(req, res, next) {
  try {
    res.json(await setRules(req.body));
  } catch (err) { next(err); }
}
