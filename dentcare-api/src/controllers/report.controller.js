'use strict';
const { Invoice, Appointment, Patient } = require('../models');
const { clinicDate, successResponse, errorResponse } = require('../utils/helpers');
const { Op, fn, col, literal } = require('sequelize');
const sequelize = require('../config/sequelize');
const { realPaymentWhere } = require('../utils/invoice-payment');
const monthStart = (year, month) => new Date(String(year).padStart(4,'0')+'-'+String(month).padStart(2,'0')+'-01T00:00:00+07:00');

/**
 * GET /api/reports/revenue
 * Báo cáo doanh thu theo ngày/tháng/năm
 */
const getRevenueReport = async (req, res) => {
  try {
    const { period = 'monthly', year = Number(clinicDate().slice(0,4)), month } = req.query;
    const y=Number(year),m=Number(month);
    if (!['daily','monthly','yearly'].includes(period) || !Number.isInteger(y) || y<1 || y>9999 || (period==='daily' && (!Number.isInteger(m)||m<1||m>12))) return errorResponse(res,'Kỳ báo cáo không hợp lệ',400);
    const localDate = sequelize.getDialect()==='postgres' ? fn('timezone','Asia/Ho_Chi_Minh',col('payment_date')) : fn('CONVERT_TZ',col('payment_date'),'+00:00','+07:00');
    const whereClause = { payment_status:'paid', ...realPaymentWhere() };
    let groupFormat;
    if(period==='daily') {
      whereClause.payment_date = { [Op.gte]:monthStart(y,m),[Op.lt]:m===12?monthStart(y+1,1):monthStart(y,m+1) };
      groupFormat=fn('DATE',localDate);
    } else if(period==='monthly') {
      whereClause.payment_date = { [Op.gte]:monthStart(y,1),[Op.lt]:monthStart(y+1,1) };
      groupFormat=sequelize.getDialect()==='postgres'?fn('date_part','month',localDate):fn('MONTH',localDate);
    } else groupFormat=sequelize.getDialect()==='postgres'?fn('date_part','year',localDate):fn('YEAR',localDate);

    const revenueData = await Invoice.findAll({
      where: whereClause,
      attributes: [
        [groupFormat, 'period'],
        [fn('SUM', col('total_amount')), 'total_revenue'],
        [fn('COUNT', col('id')), 'invoice_count'],
      ],
      group: ['period'],
      order: [['period', 'ASC']],
      raw: true,
    });

    return successResponse(res, revenueData);
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

/**
 * GET /api/reports/appointments
 * Thống kê lịch hẹn
 */
const getAppointmentStats = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    const where = {};
    if (start_date && end_date) {
      where.appointment_date = { [Op.between]: [start_date, end_date] };
    }

    const stats = await Appointment.findAll({
      where,
      attributes: [
        'status',
        [fn('COUNT', col('id')), 'count'],
      ],
      group: ['status'],
      raw: true,
    });

    const total = stats.reduce((sum, s) => sum + parseInt(s.count), 0);

    return successResponse(res, { stats, total });
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

/**
 * GET /api/reports/dashboard
 * Dữ liệu tổng quan Dashboard
 */
const getDashboardStats = async (req, res) => {
  try {
    const today = clinicDate();
    const thisMonth = Number(today.slice(5,7));
    const thisYear = Number(today.slice(0,4));

    const [
      totalPatients,
      todayAppointments,
      monthlyRevenue,
      pendingAppointments,
      completedToday,
    ] = await Promise.all([
      Patient.count(),
      Appointment.count({ where: { appointment_date: today } }),
      Invoice.sum('total_amount', {
        where: {
          payment_status: 'paid',
          ...realPaymentWhere(),
          payment_date: {
            [Op.between]: [
              monthStart(thisYear, thisMonth),
              new Date((thisMonth===12?monthStart(thisYear+1,1):monthStart(thisYear,thisMonth+1)).getTime()-1),
            ],
          },
        },
      }),
      Appointment.count({ where: { status: 'pending' } }),
      Appointment.count({ where: { appointment_date: today, status: 'completed' } }),
    ]);

    return successResponse(res, {
      total_patients: totalPatients,
      today_appointments: todayAppointments,
      monthly_revenue: monthlyRevenue || 0,
      pending_appointments: pendingAppointments,
      completed_today: completedToday,
    });
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

/**
 * GET /api/reports/top-doctors
 * Bác sĩ có nhiều lịch hẹn nhất
 */
const getTopDoctors = async (req, res) => {
  try {
    const { limit = 5, start_date, end_date } = req.query;
    const where = { status: 'completed' };
    if (start_date && end_date) {
      where.appointment_date = { [Op.between]: [start_date, end_date] };
    }

    const topDoctors = await Appointment.findAll({
      where,
      attributes: [
        'dentist_id',
        [fn('COUNT', col('Appointment.id')), 'appointment_count'],
      ],
      include: [{
        association: 'dentist',
        attributes: ['id', 'full_name', 'avatar_url'],
      }],
      group: ['dentist_id', 'dentist.id', 'dentist.full_name', 'dentist.avatar_url'],
      order: [[literal('appointment_count'), 'DESC']],
      limit: parseInt(limit),
    });

    return successResponse(res, topDoctors);
  } catch (error) {
    return errorResponse(res, error.message);
  }
};

module.exports = { getRevenueReport, getAppointmentStats, getDashboardStats, getTopDoctors };
