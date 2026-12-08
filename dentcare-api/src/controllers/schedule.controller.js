const access=require('../services/rbac.service');
'use strict';
const { Op } = require('sequelize');
const { Schedule, Appointment, User } = require('../models');
const { minutes, validDate, inactiveStatuses } = require('../services/scheduling.service');
const { successResponse, errorResponse } = require('../utils/helpers');
const fields = ['dentist_id', 'work_date', 'start_time', 'end_time', 'slot_duration_minutes', 'max_patients', 'is_available', 'notes'];
const fail = (message, status = 400) => { const error = new Error(message); error.status = status; throw error; };
const handleError = (res, error) => { if (error.status) return errorResponse(res, error.message, error.status); console.error('Schedule error:', error.name); return errorResponse(res, 'Không thể lưu lịch làm việc. Vui lòng thử lại.', 500); };
async function lockDoctors(ids, transaction) {
 for (const id of [...new Set(ids.map(Number))].sort((a, b) => a - b)) await User.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
}
const doctorSelf = req => req.userRoles.includes('dentist') && !req.userRoles.includes('admin');
const ownScope = req => doctorSelf(req) || access.assigned(req, 'schedules');
function assertOwner(req, schedule) {
 if (schedule && ownScope(req) && Number(schedule.dentist_id) !== req.user.id) fail('Bạn chỉ được quản lý lịch làm việc của chính mình', 403);
}
function doctorInput(req, input) {
 if (!doctorSelf(req)) return input;
 if (input.dentist_id !== undefined && Number(input.dentist_id) !== req.user.id) fail('Không được đăng ký lịch cho bác sĩ khác', 403);
 return { ...input, dentist_id: req.user.id };
}
async function linkedAppointments(schedule, transaction) {
 const rows = await Appointment.findAll({ where: { [Op.or]: [{ schedule_id: schedule.id }, { dentist_id: schedule.dentist_id, appointment_date: schedule.work_date }] }, transaction });
 return rows.filter(a => Number(a.schedule_id) === schedule.id || (minutes(a.start_time) < minutes(schedule.end_time) && (a.end_time ? minutes(a.end_time) : minutes(a.start_time) + Number(schedule.slot_duration_minutes)) > minutes(schedule.start_time)));
}
async function list(req, res) {
 try {
  const { dentist_id, month, year, date, date_from, date_to } = req.query, where = {};
  if (dentist_id) where.dentist_id = Number(dentist_id);
  if ((month && !year) || (year && !month)) fail('Vui lòng chọn đủ tháng và năm');
  if (month && year) {
   const first = `${year}-${String(month).padStart(2, '0')}-01`;
   if (!validDate(first)) fail('Tháng/năm không hợp lệ');
   where.work_date = { [Op.between]: [first, `${year}-${String(month).padStart(2, '0')}-${new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()}`] };
  }
  if (date_from || date_to) {
   if (!validDate(date_from) || !validDate(date_to) || date_from > date_to || (Date.parse(date_to) - Date.parse(date_from)) / 86400000 > 365) fail('Khoảng ngày phải hợp lệ và không quá 366 ngày');
   where.work_date = { [Op.between]: [date_from, date_to] };
  }
  if (date) { if (!validDate(date)) fail('Ngày không hợp lệ'); where.work_date = date; }
  if (ownScope(req)) where.dentist_id = req.user.id;
  const schedules = await Schedule.findAll({ where, include: [{ association: 'dentist', attributes: ['id', 'full_name', 'avatar_url'] }], order: [['work_date', 'ASC'], ['start_time', 'ASC'], ['id', 'ASC']] });
  return successResponse(res, schedules);
 } catch (error) { return handleError(res, error); }
}
async function persist(input, id, transaction, req) {
  if (id && (!/^\d+$/.test(String(id)) || !Number.isSafeInteger(Number(id)) || Number(id) < 1)) fail('ID lịch không hợp lệ');
  input = doctorInput(req, input);
  let current = id ? await Schedule.findByPk(id, { transaction }) : null;
  if (id && !current) fail('Không tìm thấy lịch làm việc', 404);
  assertOwner(req, current);
  const body = Object.fromEntries(fields.filter(k => input[k] !== undefined).map(k => [k, input[k]]));
  const doctorId = body.dentist_id ?? current?.dentist_id;
  if (!Number.isInteger(Number(doctorId)) || Number(doctorId) < 1) fail('Vui lòng chọn bác sĩ');
  await lockDoctors([doctorId, ...(current ? [current.dentist_id] : [])], transaction);
  if (current) { const originalDoctor = current.dentist_id; current = await Schedule.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE }); if (!current) fail('Không tìm thấy lịch làm việc', 404); assertOwner(req, current); if (current.dentist_id !== originalDoctor) fail('Lịch vừa được thay đổi. Vui lòng tải lại.', 409); }
  const value = { slot_duration_minutes: 30, max_patients: 10, is_available: true, ...current?.toJSON(), ...body };
  const time = /^([01]\d|2[0-3]):[0-5]\d(:00)?$/;
  if (!validDate(value.work_date) || !time.test(value.start_time) || !time.test(value.end_time) || minutes(value.start_time) >= minutes(value.end_time)) fail('Ngày và giờ làm việc không hợp lệ');
  if (!Number.isInteger(Number(value.slot_duration_minutes)) || Number(value.slot_duration_minutes) < 1 || Number(value.slot_duration_minutes) > minutes(value.end_time) - minutes(value.start_time)) fail('Thời lượng lượt khám phải là số phút nguyên và vừa trong ca làm việc');
  if (!Number.isInteger(Number(value.max_patients)) || Number(value.max_patients) < 1) fail('Số bệnh nhân tối đa phải là số nguyên dương');
  if (typeof value.is_available !== 'boolean') fail('Trạng thái làm việc không hợp lệ');
  if (value.notes != null && (typeof value.notes !== 'string' || value.notes.length > 2000)) fail('Ghi chú tối đa 2000 ký tự');
  const doctor = await User.findByPk(doctorId, { transaction });
  if (!doctor?.is_active || !(await doctor.getRoles({ transaction })).some(r => r.name === 'dentist')) fail('Lịch làm việc phải thuộc bác sĩ đang hoạt động');
  const changed = !current || ['dentist_id', 'work_date', 'slot_duration_minutes'].some(k => String(value[k]) !== String(current[k])) || ['start_time', 'end_time'].some(k => minutes(value[k]) !== minutes(current[k]));
  if (current) {
   const linked = await linkedAppointments(current, transaction);
   const geometryChanged = ['dentist_id', 'work_date', 'slot_duration_minutes'].some(k => String(value[k]) !== String(current[k])) || ['start_time', 'end_time'].some(k => minutes(value[k]) !== minutes(current[k]));
   if (linked.length && geometryChanged) fail('Ca đã có lịch hẹn: không thể đổi bác sĩ, ngày hoặc khung giờ. Hãy tạo ca khác.', 409);
   if (!value.is_available && linked.some(a => ['pending','confirmed','checked_in','in_progress'].includes(a.status))) fail('Ca có bệnh nhân đang đặt lịch, không thể tắt nhận lịch', 409);
   if (linked.filter(a => !inactiveStatuses.includes(a.status)).length > Number(value.max_patients)) fail('Giới hạn bệnh nhân không được thấp hơn số lịch hẹn hiện có', 409);
  }
  if (changed || (!current.is_available && value.is_available)) {
   const overlap = await Schedule.findOne({ where: { dentist_id: doctorId, work_date: value.work_date, start_time: { [Op.lt]: value.end_time }, end_time: { [Op.gt]: value.start_time }, ...(current ? { id: { [Op.ne]: current.id } } : {}) }, transaction });
   if (overlap) fail('Bác sĩ đã có ca làm việc trùng giờ trong ngày này', 409);
  }
  if(ownScope(req) && (Number(doctorId)!==req.user.id || (current&&Number(current.dentist_id)!==req.user.id))) fail('Schedule outside assigned scope',403);
  const saved = current ? await current.update(body, { transaction }) : await Schedule.create({ ...body, dentist_id: Number(doctorId) }, { transaction });
  return saved;
}
async function save(req, res) {
 try {
  const saved = await persist(req.body, req.params.id, req.transaction, req);
  return successResponse(res, saved, req.params.id ? 'Đã cập nhật lịch làm việc' : 'Đã tạo lịch làm việc', req.params.id ? 200 : 201);
 } catch (error) { return handleError(res, error); }
}
function expand(input) {
 const from = input.date_from || input.work_date, to = input.date_to || input.work_date;
 if (!validDate(from) || !validDate(to) || from > to) fail('Khoảng ngày không hợp lệ');
 const length = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
 if (length > 366) fail('Mỗi lần phân lịch tối đa 366 ngày');
 const days = input.weekdays ?? (input.work_date ? [0,1,2,3,4,5,6] : []);
 if (!Array.isArray(days) || !days.length || days.some(d => !Number.isInteger(d) || d < 0 || d > 6)) fail('Vui lòng chọn các thứ trong tuần (0 là Chủ nhật)');
 const intervals = [[input.start_time, input.end_time]];
 if (input.break_start || input.break_end) {
  const time = /^([01]\d|2[0-3]):[0-5]\d(:00)?$/;
  if (![input.start_time,input.end_time,input.break_start,input.break_end].every(t => time.test(t)) || !(minutes(input.start_time) < minutes(input.break_start) && minutes(input.break_start) < minutes(input.break_end) && minutes(input.break_end) < minutes(input.end_time))) fail('Giờ nghỉ phải nằm hoàn toàn bên trong giờ làm việc');
  intervals.splice(0,1,[input.start_time,input.break_start],[input.break_end,input.end_time]);
 }
 const rows = [];
 for (let n = 0; n < length; n++) {
  const date = new Date(Date.parse(from) + n * 86400000);
  if (days.includes(date.getUTCDay())) for (const [start_time,end_time] of intervals) rows.push({ ...input, work_date: date.toISOString().slice(0,10), start_time, end_time });
 }
 if (!rows.length) fail('Khoảng ngày không có thứ đã chọn');
 return rows;
}
async function bulk(req, res) {
 try {
  const rows = expand(doctorInput(req, req.body)), saved = [];
  for (const row of rows) {
   try { saved.push(await persist(row, null, req.transaction, req)); }
   catch (error) { if (error.status) error.message = row.work_date + ' ' + row.start_time + ': ' + error.message; throw error; }
  }
  return successResponse(res, saved, 'Đã tạo ' + saved.length + ' ca làm việc', 201, { created: saved.length, days: new Set(saved.map(s => s.work_date)).size });
 } catch (error) { return handleError(res, error); }
}
async function remove(req, res) {
 try {
  if (!/^\d+$/.test(String(req.params.id)) || !Number.isSafeInteger(Number(req.params.id)) || Number(req.params.id) < 1) fail('ID lịch không hợp lệ');
  const transaction = req.transaction;
  let schedule = await Schedule.findByPk(req.params.id, { transaction });
  if (!schedule) return errorResponse(res, 'Không tìm thấy lịch làm việc', 404);
  assertOwner(req, schedule);
  const doctorId = schedule.dentist_id;
  await lockDoctors([doctorId], transaction);
  schedule = await Schedule.findByPk(req.params.id, { transaction, lock: transaction.LOCK.UPDATE });
  if (!schedule) return errorResponse(res, 'Không tìm thấy lịch làm việc', 404);
  if (schedule.dentist_id !== doctorId) fail('Lịch vừa được thay đổi. Vui lòng tải lại.', 409);
  if(ownScope(req)&&Number(schedule.dentist_id)!==req.user.id)fail('Schedule outside assigned scope',403);
  const used = (await linkedAppointments(schedule, transaction)).length;
  if (used) fail('Ca đã có lịch hẹn, không thể xóa để bảo toàn lịch hẹn và lịch sử khám.', 409);
  await schedule.destroy({ transaction });
  return successResponse(res, null, 'Đã xóa ca làm việc chưa có lịch hẹn');
 } catch (error) { return handleError(res, error); }
}
module.exports = { list, save, remove, bulk, expand };
