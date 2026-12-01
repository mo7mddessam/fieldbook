import * as bookingService from '../services/bookingService.js';

export async function create(req, res, next) {
  try {
    const booking = await bookingService.createBooking(req.user, req.body);
    res.status(201).json(booking);
  } catch (err) { next(err); }
}
export async function confirm(req, res, next) {
  try {
    res.json(await bookingService.confirmBooking(req.params.id));
  } catch (err) { next(err); }
}

export async function reject(req, res, next) {
  try {
    res.json(await bookingService.rejectBooking(req.params.id));
  } catch (err) { next(err); }
}

export async function restore(req, res, next) {
  try {
    res.json(await bookingService.restoreBooking(req.params.id));
  } catch (err) { next(err); }
}

export async function deposit(req, res, next) {
  try {
    res.json(await bookingService.setDepositPaid(req.params.id, req.body.paid));
  } catch (err) { next(err); }
}

export async function createManual(req, res, next) {
  try {
    res.status(201).json(await bookingService.createManualBooking(req.user, req.body));
  } catch (err) { next(err); }
}

export async function cancel(req, res, next) {
  try {
    res.json(await bookingService.cancelBooking(req.user, req.params.id));
  } catch (err) { next(err); }
}
export async function listMine(req, res, next) {
  try {
    res.json(await bookingService.listMyBookings(req.user));
  } catch (err) { next(err); }
}

export async function listAll(req, res, next) {
  try {
    res.json(await bookingService.listAllBookings(req.query));
  } catch (err) { next(err); }
}

export async function stats(req, res, next) {
  try {
    res.json(await bookingService.getStats());
  } catch (err) { next(err); }
}
export async function remove(req, res, next) {
  try {
    await bookingService.deleteBooking(req.params.id);
    res.json({ deleted: 1 });
  } catch (err) { next(err); }
}

export async function removeMany(req, res, next) {
  try {
    const { scope } = req.query;
    if (scope !== 'all' && scope !== 'inactive') {
      return res.status(400).json({ message: 'Scope must be all or inactive' });
    }
    res.json({ deleted: await bookingService.deleteBookings(scope) });
  } catch (err) { next(err); }
}
