import * as scheduleService from '../services/scheduleService.js';

export async function setSchedule(req, res, next) {
  try {
    const rows = await scheduleService.setSchedule(req.params.id, req.body.days);
    res.json(rows);
  } catch (err) { next(err); }
}

export async function getSchedule(req, res, next) {
  try {
    res.json(await scheduleService.getSchedule(req.params.id));
  } catch (err) { next(err); }
}

export async function createClosure(req, res, next) {
  try {
    const closure = await scheduleService.createClosure(req.params.id, req.body);
    res.status(201).json(closure);
  } catch (err) { next(err); }
}

export async function listClosures(req, res, next) {
  try {
    res.json(await scheduleService.listClosures(req.params.id));
  } catch (err) { next(err); }
}

export async function deleteClosure(req, res, next) {
  try {
    await scheduleService.deleteClosure(req.params.id, req.params.closureId);
    res.status(204).end();
  } catch (err) { next(err); }
}
