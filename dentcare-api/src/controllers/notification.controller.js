'use strict';
const { Notification } = require('../models');
const { successResponse, errorResponse } = require('../utils/helpers');

/**
 * GET /api/notifications
 * Lấy thông báo của user hiện tại
 */
const getMyNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, unread_only } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = { user_id: req.user.id };
    if (unread_only === 'true') {
      where.is_read = false;
    }

    const { rows: notifications, count: total } = await Notification.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset,
      order: [['created_at', 'DESC']],
    });

    const unreadCount = await Notification.count({
      where: { user_id: req.user.id, is_read: false },
    });

    return successResponse(res, {
      notifications,
      unreadCount,
    }, 'Lấy thông báo thành công', 200, {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / parseInt(limit)),
    });
  } catch (error) {
    console.error('getMyNotifications error:', error);
    return errorResponse(res, error.message);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Đánh dấu 1 thông báo đã đọc
 */
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      where: { id: req.params.id, user_id: req.user.id },
    });

    if (!notification) {
      return errorResponse(res, 'Không tìm thấy thông báo', 404);
    }

    await notification.update({ is_read: true });
    return successResponse(res, notification, 'Đã đánh dấu đã đọc');
  } catch (error) {
    console.error('markAsRead error:', error);
    return errorResponse(res, error.message);
  }
};

/**
 * PATCH /api/notifications/read-all
 * Đánh dấu tất cả thông báo đã đọc
 */
const markAllAsRead = async (req, res) => {
  try {
    await Notification.update(
      { is_read: true },
      { where: { user_id: req.user.id, is_read: false } }
    );

    return successResponse(res, null, 'Đã đánh dấu tất cả thông báo là đã đọc');
  } catch (error) {
    console.error('markAllAsRead error:', error);
    return errorResponse(res, error.message);
  }
};

/**
 * DELETE /api/notifications/:id
 * Xóa thông báo
 */
const deleteNotification = async (req, res) => {
  try {
    const deleted = await Notification.destroy({
      where: { id: req.params.id, user_id: req.user.id },
    });

    if (!deleted) {
      return errorResponse(res, 'Không tìm thấy thông báo', 404);
    }

    return successResponse(res, null, 'Xóa thông báo thành công');
  } catch (error) {
    console.error('deleteNotification error:', error);
    return errorResponse(res, error.message);
  }
};

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
