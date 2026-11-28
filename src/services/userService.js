import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { User } from '../models/index.js';

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

export async function registerUser({ name, phone, password }) {
  const exists = await User.findOne({ where: { phone } });
  if (exists) throw httpError(409, 'Phone already used');

  const password_hash = await bcrypt.hash(password, 10);

  const user = await User.create({ name, phone, password_hash, role: 'player' });

  return { id: user.id, name: user.name, phone: user.phone, role: user.role };
}

export async function loginUser({ phone, password }) {

  const user = await User.findOne({ where: { phone } });

  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    throw httpError(401, 'Invalid phone or password');
  }
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });
  return { token, user: { id: user.id, name: user.name, phone: user.phone, role: user.role } };
}

export async function getUserById(id) {
  const user = await User.findByPk(id, { attributes: { exclude: ['password_hash'] } });
  if (!user) throw httpError(404, 'User not found');
  return user;
}

export async function updateUser(id, { name, password }) {
  const user = await User.findByPk(id);
  if (!user) throw httpError(404, 'User not found');

  if (name) user.name = name;
  if (password) user.password_hash = await bcrypt.hash(password, 10);

  await user.save();
  return { id: user.id, name: user.name, phone: user.phone, role: user.role };
}
