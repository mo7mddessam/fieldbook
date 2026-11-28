import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const FieldSchedule = sequelize.define('FieldSchedule', {
  field_id: { type: DataTypes.INTEGER, allowNull: false },
  day_of_week: { type: DataTypes.INTEGER, allowNull: false },
  open_time: { type: DataTypes.TIME, allowNull: false },
  close_time: { type: DataTypes.TIME, allowNull: false },
}, { tableName: 'field_schedules' });

export default FieldSchedule;
