import * as fixedService from '../services/fixedService.js';

export async function list(req, res, next) {
  try {
    await fixedService.syncFixedBookings();
    res.json(await fixedService.listFixed());
  } catch (err) { next(err); }
}

export async function create(req, res, next) {
  try {
    res.status(201).json(await fixedService.createFixed(req.user.id, req.body));
  } catch (err) { next(err); }
}

export async function skip(req, res, next) {
  try {
    await fixedService.skipDay(req.params.id, req.params.date);
    res.status(204).end();
  } catch (err) { next(err); }
}

export async function restore(req, res, next) {
  try {
    await fixedService.restoreDay(req.params.id, req.params.date);
    res.status(204).end();
  } catch (err) { next(err); }
}

export async function cancel(req, res, next) {
  try {
    await fixedService.cancelFixed(req.params.id);
    res.status(204).end();
  } catch (err) { next(err); }
}
