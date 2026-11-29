-- ملحوظة: السيرفر بيطبّق الخطوات دي لوحده عند كل تشغيل (src/config/initDb.js).
-- الملف ده للمرجع، أو لو عايز تشغّله يدوي في pgAdmin (Query Tool) على داتابيز field_booking

-- 1) حجز الـ 11 (صفّين بنفس group_id)
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS group_id UUID;

-- 2) نسيت الباسورد (OTP)
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_hash VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_expires TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_attempts INTEGER NOT NULL DEFAULT 0;

-- 3) ربط تليجرام بتوكن مؤقت (بدل /start رقم_الموبايل)
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_token VARCHAR(64);
ALTER TABLE users ADD COLUMN IF NOT EXISTS telegram_link_expires TIMESTAMPTZ;

-- 4) تأكد إن منع التداخل موجود (لو عملته قبل كده هيطلع تنبيه بس)
CREATE EXTENSION IF NOT EXISTS btree_gist;
DO $$ BEGIN
  ALTER TABLE bookings ADD CONSTRAINT no_overlapping_bookings
  EXCLUDE USING gist (field_id WITH =, tstzrange(start_at, end_at) WITH &&)
  WHERE (status IN ('pending', 'confirmed'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
