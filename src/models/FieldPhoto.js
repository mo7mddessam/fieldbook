import { DataTypes } from 'sequelize';
import sequelize from '../config/db.js';

// صورة لكل نوع ملعب (5 / 7 / 11) متخزنة base64 لأن Vercel مفيهوش تخزين ملفات
const FieldPhoto = sequelize.define('FieldPhoto', {
  type: { type: DataTypes.STRING(2), primaryKey: true },
  image: { type: DataTypes.TEXT, allowNull: false },
}, { tableName: 'field_photos' });

export default FieldPhoto;
