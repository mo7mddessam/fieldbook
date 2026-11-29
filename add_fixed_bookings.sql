-- شغّل الملف ده مرة واحدة في Neon (SQL Editor) قبل ما ترفع الكود
CREATE TABLE IF NOT EXISTS fixed_bookings (
  id SERIAL PRIMARY KEY,
  player_name VARCHAR(100) NOT NULL,
  player_phone VARCHAR(20) NOT NULL,
  format VARCHAR(2) NOT NULL,
  day_of_week INTEGER NOT NULL,
  start_time VARCHAR(5) NOT NULL,
  duration_minutes INTEGER NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INTEGER NOT NULL,
  "createdAt" TIMESTAMPTZ NOT NULL,
  "updatedAt" TIMESTAMPTZ NOT NULL
);
ALTER TABLE bookings ADD COLUMN IF NOT EXISTS fixed_id INTEGER;
