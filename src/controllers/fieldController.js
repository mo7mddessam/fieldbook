import * as fieldService from '../services/fieldService.js';

export async function create(req, res, next) {
  try {
    const field = await fieldService.createField(req.user.id, req.body);
    res.status(201).json(field);
  } catch (err) { next(err); }
}

export async function list(req, res, next) {
  try {
    res.json(await fieldService.listFields());
  } catch (err) { next(err); }
}

export async function getOne(req, res, next) {
  try {
    res.json(await fieldService.getFieldById(req.params.id));
  } catch (err) { next(err); }
}

export async function update(req, res, next) {
  try {
    res.json(await fieldService.updateField(req.params.id, req.body));
  } catch (err) { next(err); }
}

export async function remove(req, res, next) {
  try {
    await fieldService.deactivateField(req.params.id);
    res.status(204).end();
  } catch (err) { next(err); }
}

export async function center(req, res, next) {
  try {
    res.json(await fieldService.getCenter());
  } catch (err) { next(err); }
}
