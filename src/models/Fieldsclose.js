import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const FieldClosure = sequelize.define('FieldClosure', {
  field_id: { type: DataTypes.INTEGER, allowNull: false },
  start_at: { type: DataTypes.DATE, allowNull: false },
  end_at: { type: DataTypes.DATE, allowNull: false },
  reason: { type: DataTypes.TEXT },
}, { tableName: 'field_closures' });

export default FieldClosure;
