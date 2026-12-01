import { Fields, FieldPhoto } from '../models/index.js';
import { getHoldMinutes, getPrice11, getDeposit, getSetting } from './settingService.js';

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

// الملعب الكبير = ملعب خماسي (type '5') + ملعب سباعي (type '7')
// الـ 11 بياخد الاتنين مع بعض
export async function fieldsForFormat(format) {
  const types = format === '11' ? ['5', '7'] : [String(format)];
  const fields = await Fields.findAll({ where: { type: types, is_active: true }, order: [['type', 'ASC']] });
  if (fields.length !== types.length) throw httpError('This format is not available right now', 404);
  return fields;
}

// رقم نسخة لكل صورة مرفوعة: { '5': 1700000000000 }
async function photoVersions() {
  const rows = await FieldPhoto.findAll({ attributes: ['type', 'updatedAt'] });
  return Object.fromEntries(rows.map((r) => [r.type, r.updatedAt.getTime()]));
}

// بيانات المركز للصفحة العامة: الملعبين والأسعار (بما فيها سعر الـ 11)
export async function getCenter() {
  const fields = await Fields.findAll({
    where: { type: ['5', '7'], is_active: true },
    attributes: ['id', 'name', 'type', 'description', 'price_per_hour'],
    order: [['type', 'ASC']],
  });
  const sum = fields.reduce((s, f) => s + Number(f.price_per_hour), 0);
  const custom = await getPrice11();
  return {
    fields,
    price_11_per_hour: custom ?? sum,
    price_11_is_custom: custom !== null,
    hold_minutes: await getHoldMinutes(),
    deposit: await getDeposit(),
    refund_policy: await getSetting('refund_policy'),
    photos: await photoVersions(),
  };
}
