import 'dotenv/config';
import app from './app.js';
import { initDb } from './config/initDb.js';
import { startTelegramPolling } from './services/notifier.js';

const missing = ['DB_NAME', 'DB_USER', 'JWT_SECRET'].filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`❌ ناقص في ملف .env: ${missing.join(', ')}\nانسخ .env.example لـ .env واملا القيم.`);
  process.exit(1);
}

try {
  await initDb();
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(1);
}

const PORT = process.env.PORT || 3000;


app.listen(PORT, (err) => {
  if (err) {
    console.error(
      err.code === 'EADDRINUSE'
        ? `❌ البورت ${PORT} مشغول ببرنامج تاني (غالباً نسخة قديمة من السيرفر). قفلها أو غيّر PORT في .env`
        : `❌ السيرفر مقدرش يشتغل: ${err.message}`
    );
    process.exit(1);
  }
  console.log(`Server is running on port ${PORT}`);
  startTelegramPolling();
});
