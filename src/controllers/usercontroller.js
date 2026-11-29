
import { registerUser, loginUser, getUserById, updateUser, forgotPassword as forgot, resetPassword as reset, createTelegramLink } from '../services/userService.js';

export async function register(req, res, next) {
  try {
    const { name, phone, password } = req.body;
    res.status(201).json(await registerUser({ name, phone, password }));
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { phone, password } = req.body;
    res.json(await loginUser({ phone, password }));
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    res.json(await getUserById(req.user.id));
  } catch (err) {
    next(err);
  }
}

export async function updateMe(req, res, next) {
  try {
    const { name, password, current_password } = req.body;
    res.json(await updateUser(req.user.id, { name, password, current_password }));
  } catch (err) {
    next(err);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    await forgot(req.body.phone);
    res.json({ message: 'If the phone is registered and linked to Telegram, a code was sent' });
  } catch (err) { next(err); }
}

export async function resetPassword(req, res, next) {
  try {
    await reset(req.body);
    res.json({ message: 'Password updated' });
  } catch (err) { next(err); }
}

export async function telegramLink(req, res, next) {
  try {
    res.json(await createTelegramLink(req.user.id));
  } catch (err) { next(err); }
}
