import sequelize from './db.js';
import '../models/index.js'; // لازم يتحمّل قبل sync عشان العلاقات تتعرّف

// خطوات آمنة تتنفّذ كل مرة (IF NOT EXISTS) — نفس محتوى migrations.sql
const STEPS = [
  ['bookings.group_id', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS group_id UUID'],
  ['bookings.fixed_id', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS fixed_id INTEGER'],
  ['bookings.deposit_due', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_due INTEGER'],
  ['bookings.deposit_paid', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_paid BOOLEAN NOT NULL DEFAULT FALSE'],
  ['bookings.is_manual', 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_manual BOOLEAN NOT NULL DEFAULT FALSE'],
  ['users.failed_logins', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_logins INTEGER NOT NULL DEFAULT 0'],
  ['users.locked_until', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ'],
  ['users.reset_code_hash', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_hash VARCHAR(255)'],
  ['users.reset_code_expires', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_expires TIMESTAMPTZ'],
  ['users.reset_attempts', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_attempts INTEGER NOT NULL DEFAULT 0'],
  ['users.telegram_link_token', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_token VARCHAR(64)'],
  ['users.telegram_link_expires', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_expires TIMESTAMPTZ'],
  ['users.telegram_chat_id', 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(255)'],
  ['extension btree_gist', 'CREATE EXTENSION IF NOT EXISTS btree_gist'],
  [
    'منع تداخل الحجوزات',
    `DO $$ BEGIN
       ALTER TABLE bookings ADD CONSTRAINT no_overlapping_bookings
       EXCLUDE USING gist (field_id WITH =, tstzrange(start_at, end_at) WITH &&)
       WHERE (status IN ('pending', 'confirmed'));
     EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  ],
];

export async function initDb() {
  try {
    await sequelize.authenticate();
  } catch (err) {
    const where = `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME}`;
    throw new Error(`مش قادر أتصل بالداتابيز (${where}) بمستخدم "${process.env.DB_USER}": ${err.message}\nاتأكد إن PostgreSQL شغال وإن الداتابيز موجودة وبيانات .env صح.`);
  }

  // بيعمل الجداول الناقصة بس، ومبيعدّلش على الموجود
  await sequelize.sync();

  // الأعمدة الجديدة + منع تداخل الحجوزات (لو واحدة فشلت بنكمل ونحذّر)
  for (const [label, sql] of STEPS) {
    try {
      await sequelize.query(sql);
    } catch (err) {
      console.warn(`⚠️  خطوة الداتابيز "${label}" فشلت: ${err.message}`);
    }
  }
}
