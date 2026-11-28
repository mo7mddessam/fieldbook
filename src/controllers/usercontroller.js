
import { registerUser, loginUser, getUserById, updateUser } from '../services/userService.js';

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
    const { name, password } = req.body;
    res.json(await updateUser(req.user.id, { name, password }));
  } catch (err) {
    next(err);
  }
}
