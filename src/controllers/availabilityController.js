import { getAvailability } from '../services/availabilityService.js';

export async function availability(req, res, next) {
  try {
    res.json(await getAvailability(req.params.id, req.query.date));
  } catch (err) { next(err); }
}
