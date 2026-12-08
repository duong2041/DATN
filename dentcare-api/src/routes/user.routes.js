'use strict';
const express = require('express');
const router = express.Router();
const atomic = require('../middlewares/atomic.middleware');
const userController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const upload = require('../middlewares/upload.middleware');

// Public routes (danh sách bác sĩ)
router.get('/doctors', userController.getDoctors);

// Protected routes
router.use(authenticate);

router.post('/avatar', (req,res,next)=>req.userRoles.includes('dentist')?res.status(403).json({success:false,message:'Vui lòng quản lý ảnh bác sĩ trong Hồ sơ website'}):next(), upload.single('avatar'), userController.uploadAvatar);
router.get('/', authorize('admin', 'hr_manager', 'owner'), userController.getUsers);
router.get('/:id', authorize('admin', 'hr_manager', 'owner', 'dentist'), userController.getUserById);
router.post('/', authorize('admin', 'hr_manager'), atomic(userController.createUser));
router.put('/:id', authorize('admin', 'hr_manager'), atomic(userController.updateUser));
router.delete('/:id', authorize('admin'), atomic(userController.deleteUser));

module.exports = router;
