import User from './User.js';
import Fields from './Fields.js';
import FieldSchedule from './Fieldsschechule.js';
import FieldClosure from './Fieldsclose.js';
import Booking from './Booking.js';
import Setting from './Setting.js';
import FixedBooking from './FixedBooking.js';
import FieldPhoto from './FieldPhoto.js';

User.hasMany(Fields, { foreignKey: 'owner_id' });
Fields.belongsTo(User, { foreignKey: 'owner_id' });

Fields.hasMany(FieldSchedule, { foreignKey: 'field_id' });
FieldSchedule.belongsTo(Fields, { foreignKey: 'field_id' });

Fields.hasMany(FieldClosure, { foreignKey: 'field_id' });
FieldClosure.belongsTo(Fields, { foreignKey: 'field_id' });

Fields.hasMany(Booking, { foreignKey: 'field_id' });
Booking.belongsTo(Fields, { foreignKey: 'field_id' });

User.hasMany(Booking, { foreignKey: 'user_id' });
Booking.belongsTo(User, { foreignKey: 'user_id' });
export { User, Fields, FieldSchedule, FieldClosure, Booking, Setting, FixedBooking, FieldPhoto };
