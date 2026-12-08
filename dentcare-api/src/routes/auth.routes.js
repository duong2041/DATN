'use strict';
const express = require('express');
const router = express.Router();
const atomic = require('../middlewares/atomic.middleware');
const { body } = require('express-validator');
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const { validate } = require('../middlewares/validate.middleware');

const rateLimit=require('../middlewares/rate-limit.middleware');
const loginLimit=rateLimit({limit:20,skipSuccessful:true});
const recoveryLimit=rateLimit({limit:10});
const registrationLimit=rateLimit({limit:20,windowMs:3600000});

// Validation rules
const registerRules = [
  body('full_name').trim().notEmpty().withMessage('Họ tên là bắt buộc'),
  body('email').trim().isEmail().withMessage('Email không hợp lệ'),
  body('phone').optional().customSanitizer(value => typeof value === 'string' ? value.replace(/[\s()-]/g, '') : value).isMobilePhone('vi-VN').withMessage('Số điện thoại không hợp lệ'),
  body('password').isLength({ min: 6 }).withMessage('Mật khẩu phải có ít nhất 6 ký tự'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Email không hợp lệ'),
  body('password').notEmpty().withMessage('Mật khẩu là bắt buộc'),
];

// Routes
router.post('/register', registrationLimit, registerRules, validate, atomic(authController.register));
router.post('/login', loginLimit, loginRules, validate, authController.login);
router.post('/refresh-token', authController.refreshToken);
router.post('/forgot-password', recoveryLimit, body('email').isEmail(), validate, authController.forgotPassword);
router.post('/reset-password', recoveryLimit, authController.resetPassword);

// Protected routes
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.getMe);
router.put('/me', authenticate, atomic(authController.updateMe));
router.put('/change-password', authenticate, authController.changePassword);

module.exports = router;
