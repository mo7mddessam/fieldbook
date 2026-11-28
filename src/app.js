import express from 'express';
import userRoutes from './routes/userroutes.js';
import fieldRoutes from './routes/fieldRoutes.js';
import { errorMiddleware } from './middleware/errorMiddleware.js';
import settingRoutes from './routes/settingRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';

const app = express();
app.use(express.json());

app.use('/user', userRoutes);
app.use('/fields', fieldRoutes);

app.use('/bookings', bookingRoutes);
app.use('/settings', settingRoutes);
app.use(errorMiddleware);
export default app;
