import { Fields } from '../models/index.js';

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function createField(ownerId, data) {
  const { name, type, description, image_url, price_per_hour } = data;
  return Fields.create({ owner_id: ownerId, name, type, description, image_url, price_per_hour });
}

export async function listFields() {
  return Fields.findAll({ where: { is_active: true }, order: [['id', 'ASC']] });
}

export async function getFieldById(id) {
  const field = await Fields.findByPk(id);
  if (!field) throw httpError('field is not found', 404);
  return field;
}

export async function updateField(id, data) {
  const field = await getFieldById(id);
  const allowed = ['name', 'type', 'description', 'image_url', 'price_per_hour', 'is_active'];
  for (const key of allowed) {
    if (data[key] !== undefined) field[key] = data[key];
  }
  await field.save();
  return field;
}

export async function deactivateField(id) {
  const field = await getFieldById(id);
  field.is_active = false;
  await field.save();
  return field;
}
