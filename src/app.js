import express from 'express';
import cors from 'cors';
import userRoutes from './routes/userroutes.js';
import fieldRoutes from './routes/fieldRoutes.js';
import { errorMiddleware } from './middleware/errorMiddleware.js';
import settingRoutes from './routes/settingRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import fixedRoutes from './routes/fixedRoutes.js';
import telegramRoutes from './routes/telegramRoutes.js';
import photoRoutes from './routes/photoRoutes.js';

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN || true }));
// قبل express.json العام لأن رفع الصور له حد حجم أكبر
app.use('/photos', photoRoutes);
app.use(express.json());
app.use('/telegram', telegramRoutes);
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/user', userRoutes);
app.use('/fields', fieldRoutes);
app.get('/', (req, res) => {
  res.json({ message: 'Fieldbook API is running' });
});
app.use('/bookings', bookingRoutes);
app.use('/fixed', fixedRoutes);
app.use('/settings', settingRoutes);
app.use(errorMiddleware);
export default app;
