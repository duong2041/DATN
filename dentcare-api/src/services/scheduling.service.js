'use strict';
const { Op } = require('sequelize');
const { Schedule, Appointment } = require('../models');
const inactiveStatuses = ['cancelled', 'no_show'];
const minutes = time => { const [h, m] = String(time).split(':').map(Number); return h * 60 + m; };
const clock = value => String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0') + ':00';
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const overlaps = (start, end, appointment, duration) => start < (appointment.end_time ? minutes(appointment.end_time) : minutes(appointment.start_time) + duration) && end > minutes(appointment.start_time);
// max_patients limits the whole shift; each doctor can treat one patient per slot.
function buildSlots(schedules, appointments, date, now = Date.now()) {
 const byTime = new Map();
 for (const schedule of schedules) {
  const duration = Number(schedule.slot_duration_minutes), from = minutes(schedule.start_time), until = minutes(schedule.end_time);
  if (!Number.isInteger(duration) || duration < 1) continue;
  const used = appointments.filter(a => Number(a.schedule_id) === Number(schedule.id) || overlaps(from, until, a, duration)).length;
  for (let start = from; start + duration <= until; start += duration) {
   const time = clock(start), end = clock(start + duration);
   const reason = new Date(date + 'T' + time + '+07:00').getTime() <= now ? 'past' : appointments.some(a => overlaps(start, start + duration, a, duration)) ? 'booked' : used >= Number(schedule.max_patients) ? 'capacity' : null;
   const slot = { time: time.slice(0, 5), time_full: time, end_time: end, schedule_id: schedule.id, is_available: !reason, unavailable_reason: reason };
   // Legacy overlapping shifts must not hide a genuinely available slot.
   if (!byTime.has(time) || slot.is_available) byTime.set(time, slot);
  }
 }
 return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
}
async function availability(dentistId, date, transaction, excludeId, now) {
 const schedules = await Schedule.findAll({ where: { dentist_id: dentistId, work_date: date, is_available: true }, order: [['start_time', 'ASC'], ['id', 'ASC']], transaction });
 const appointments = await Appointment.findAll({ where: { dentist_id: dentistId, appointment_date: date, status: { [Op.notIn]: inactiveStatuses }, ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}) }, transaction });
 return { schedules, slots: buildSlots(schedules, appointments, date, now) };
}
module.exports = { minutes, validDate, inactiveStatuses, buildSlots, availability };
