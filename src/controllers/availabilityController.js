import { getAvailability, getAvailabilityByFormat } from '../services/availabilityService.js';

export async function availability(req, res, next) {
  try {
    res.json(await getAvailability(req.params.id, req.query.date));
  } catch (err) { next(err); }
}

export async function availabilityByFormat(req, res, next) {
  try {
    const { format, date } = req.validatedQuery;
    res.json(await getAvailabilityByFormat(format, date));
  } catch (err) { next(err); }
}
