'use strict';

const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { AppError } = require('../utils/AppError');

class AuthService {
  async register(name, email, password, role = 'USER') {
    const existing = await User.findOne({ email });
    if (existing) throw new AppError('Email already registered', 409, 'EMAIL_EXISTS');

    const user = await User.create({ name, email, passwordHash: password, role });
    const token = this.generateToken(user);
    return { user: user.toSafeObject(), token };
  }

  async login(email, password) {
    const user = await User.findOne({ email, isActive: true, deletedAt: null });
    if (!user) throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');

    const valid = await user.comparePassword(password);
    if (!valid) throw new AppError('Invalid credentials', 401, 'INVALID_CREDENTIALS');

    const token = this.generateToken(user);
    return { user: user.toSafeObject(), token };
  }

  generateToken(user) {
    return jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
  }

  async getMe(userId) {
    const user = await User.findById(userId);
    if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');
    return user.toSafeObject();
  }
}

module.exports = new AuthService();
