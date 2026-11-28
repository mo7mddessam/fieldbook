import { getSetting, setSetting } from '../services/settingService.js';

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

    if (key !== 'hold_minutes') {
      return res.status(400).json({ message: 'Unknown set' });
    }
    if (!Number.isInteger(Number(value)) || Number(value) < 1) {
      return res.status(400).json({ message: 'Must be more than zero bro' });
    }

    await setSetting(key, value);
    res.json({ key, value: String(value) });
  } catch (err) { next(err); }
}
