import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const User = sequelize.define('User', {
  telegram_chat_id: { type: DataTypes.STRING, allowNull: true },
  // حماية تسجيل الدخول: عدد المحاولات الغلط ومقفول لحد إمتى
  failed_logins: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  locked_until: { type: DataTypes.DATE, allowNull: true },
  reset_code_hash: { type: DataTypes.STRING, allowNull: true },
  reset_code_expires: { type: DataTypes.DATE, allowNull: true },
  reset_attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  telegram_link_token: { type: DataTypes.STRING(64), allowNull: true },
  telegram_link_expires: { type: DataTypes.DATE, allowNull: true },
  name: { type: DataTypes.STRING(100), allowNull: false },
  phone: { type: DataTypes.STRING(20), allowNull: false, unique: true },
  password_hash: { type: DataTypes.TEXT, allowNull: false },
  role: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'owner' },
}, { tableName: 'users' });

export default User;
