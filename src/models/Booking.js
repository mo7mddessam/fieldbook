import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Booking = sequelize.define('Booking', {
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  field_id: { type: DataTypes.INTEGER, allowNull: false },
  player_name: { type: DataTypes.STRING(100), allowNull: false },
  player_phone: { type: DataTypes.STRING(20), allowNull: false },
  start_at: { type: DataTypes.DATE, allowNull: false },
  end_at: { type: DataTypes.DATE, allowNull: false },
  total_price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  status: {
    type: DataTypes.ENUM('pending', 'confirmed', 'rejected', 'expired', 'cancelled'),
    allowNull: false,
    defaultValue: 'pending',
  },
  expires_at: { type: DataTypes.DATE },
  // حجز الـ 11 بيتسجل كصفين (خماسي + سباعي) بنفس الـ group_id
  group_id: { type: DataTypes.UUID, allowNull: true },
  // لو الصف ده تابع لميعاد ثابت
  fixed_id: { type: DataTypes.INTEGER, allowNull: true },
}, { tableName: 'bookings' });

export default Booking;
