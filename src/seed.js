// تشغيل: npm run seed -- 01XXXXXXXXX   (الرقم = حساب مسجّل عندك هتحوّله أدمن)
// بيجهّز الداتابيز، ويعمل ملعب الخماسي والسباعي ومواعيد العمل، ويظبط الإعدادات
import 'dotenv/config';
import sequelize from './config/db.js';
import { initDb } from './config/initDb.js';
import { User, Fields, FieldSchedule, Setting } from './models/index.js';

await initDb();

const phoneArg = process.argv[2] || process.env.ADMIN_PHONE;
if (phoneArg) {
  const phone = '0' + String(phoneArg).replace(/\D/g, '').slice(-10);
  const target = await User.findOne({ where: { phone } });
  if (!target) {
    console.error(`مفيش حساب بالرقم ${phone}. سجّل حساب من الموقع الأول وبعدين شغّل الأمر تاني.`);
    process.exit(1);
  }
  if (target.role !== 'admin') {
    target.role = 'admin';
    await target.save();
    console.log(`تم تحويل ${target.name} (${phone}) لأدمن ✅`);
  }
}

const admin = await User.findOne({ where: { role: 'admin' } });
if (!admin) {
  console.error('مفيش أدمن. سجّل حساب من الموقع، وبعدين شغّل:\n  npm run seed -- 01XXXXXXXXX');
  process.exit(1);
}

const defs = [
  { type: '5', name: 'ملعب الخماسي', price_per_hour: 200, description: 'ملعب خماسي بنجيل صناعي، مناسب للمباريات السريعة.' },
  { type: '7', name: 'ملعب السباعي', price_per_hour: 300, description: 'ملعب سباعي أكبر مساحة، للفرق والبطولات الصغيرة.' },
];

for (const def of defs) {
  const [field, created] = await Fields.findOrCreate({ where: { type: def.type }, defaults: { ...def, owner_id: admin.id } });
  const hasSchedule = await FieldSchedule.count({ where: { field_id: field.id } });
  if (!hasSchedule) {
    await FieldSchedule.bulkCreate(
      [0, 1, 2, 3, 4, 5, 6].map((d) => ({ field_id: field.id, day_of_week: d, open_time: '16:00', close_time: '24:00' }))
    );
  }
  console.log(`${created ? 'تم إنشاء' : 'موجود'}: ${field.name} (id ${field.id})`);
}

await Setting.findOrCreate({ where: { key: 'hold_minutes' }, defaults: { value: '15' } });
await Setting.findOrCreate({ where: { key: 'price_11_per_hour' }, defaults: { value: '' } });
console.log('تمام ✅');
await sequelize.close();
