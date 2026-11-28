import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

const Fields = sequelize.define('Fields', {
  owner_id: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING(100), allowNull: false },
  type: { type: DataTypes.STRING(50) },
  description: { type: DataTypes.TEXT },
  image_url: { type: DataTypes.TEXT },
  is_active: { type: DataTypes.BOOLEAN, defaultValue: true },
  price_per_hour: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
}, { tableName: 'fields' });

export default Fields;
