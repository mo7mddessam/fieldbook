import sequelize from './db.js';
import '../models/index.js';

const STEPS = [
  {
    label: 'bookings.group_id',
    sql: 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS group_id UUID',
  },
  {
    label: 'bookings.fixed_id',
    sql: 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS fixed_id INTEGER',
  },
  {
    label: 'bookings.deposit_due',
    sql: 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_due INTEGER',
  },
  {
    label: 'bookings.deposit_paid',
    sql: 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS deposit_paid BOOLEAN NOT NULL DEFAULT FALSE',
  },
  {
    label: 'bookings.is_manual',
    sql: 'ALTER TABLE bookings ADD COLUMN IF NOT EXISTS is_manual BOOLEAN NOT NULL DEFAULT FALSE',
  },
  {
    label: 'users.failed_logins',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_logins INTEGER NOT NULL DEFAULT 0',
  },
  {
    label: 'users.locked_until',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ',
  },
  {
    label: 'users.reset_code_hash',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_hash VARCHAR(255)',
  },
  {
    label: 'users.reset_code_expires',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_expires TIMESTAMPTZ',
  },
  {
    label: 'users.reset_attempts',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_attempts INTEGER NOT NULL DEFAULT 0',
  },
  {
    label: 'users.telegram_link_token',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_token VARCHAR(64)',
  },
  {
    label: 'users.telegram_link_expires',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_expires TIMESTAMPTZ',
  },
  {
    label: 'users.telegram_chat_id',
    sql: 'ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_chat_id VARCHAR(255)',
  },
  {
    label: 'extension btree_gist',
    sql: 'CREATE EXTENSION IF NOT EXISTS btree_gist',
  },
  {
    label: 'settings.max_pending_per_player',
    sql: 'ALTER TABLE settings ADD COLUMN IF NOT EXISTS max_pending_per_player INTEGER NOT NULL DEFAULT 0',
  },
  {
    label: 'settings.expired_ban_threshold',
    sql: 'ALTER TABLE settings ADD COLUMN IF NOT EXISTS expired_ban_threshold INTEGER NOT NULL DEFAULT 0',
  },
  {
    label: 'settings.deposit_refund_policy',
    sql: 'ALTER TABLE settings ADD COLUMN IF NOT EXISTS deposit_refund_policy TEXT',
  },
  {
    label: 'منع تداخل الحجوزات',
    sql: `DO $$ BEGIN
            ALTER TABLE bookings ADD CONSTRAINT no_overlapping_bookings
            EXCLUDE USING gist (field_id WITH =, tstzrange(start_at, end_at) WITH &&)
            WHERE (status IN ('pending', 'confirmed'));
          EXCEPTION WHEN duplicate_object THEN NULL; END $$`,
  },
];

async function connectToDatabase() {
  try {
    await sequelize.authenticate();
  } catch (err) {
    const host = process.env.DB_HOST || 'localhost';
    const port = process.env.DB_PORT || 5432;
    const name = process.env.DB_NAME;
    const user = process.env.DB_USER;

    throw new Error(
      `مش قادر أتصل بالداتابيز (${host}:${port}/${name}) بمستخدم "${user}": ${err.message}\n` +
      'اتأكد إن PostgreSQL شغال وإن الداتابيز موجودة وبيانات .env صح.'
    );
  }
}

async function runSteps() {
  for (const step of STEPS) {
    try {
      await sequelize.query(step.sql);
    } catch (err) {
      console.warn(`⚠️  خطوة الداتابيز "${step.label}" فشلت: ${err.message}`);
    }
  }
}

export async function initDb() {
  await connectToDatabase();
  await sequelize.sync();
  await runSteps();
}
