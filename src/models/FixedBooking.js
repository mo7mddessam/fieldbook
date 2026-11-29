import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

// ميعاد ثابت أسبوعي باسم شخص (الأدمن هو اللي بيعمله)
const FixedBooking = sequelize.define('FixedBooking', {
  player_name: { type: DataTypes.STRING(100), allowNull: false },
  player_phone: { type: DataTypes.STRING(20), allowNull: false },
  format: { type: DataTypes.STRING(2), allowNull: false },
  day_of_week: { type: DataTypes.INTEGER, allowNull: false },
  start_time: { type: DataTypes.STRING(5), allowNull: false },
  duration_minutes: { type: DataTypes.INTEGER, allowNull: false },
  is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  created_by: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'fixed_bookings' });

export default FixedBooking;
