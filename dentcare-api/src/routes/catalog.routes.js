const access=require('../services/rbac.service');
'use strict';
const express = require('express');
const router = express.Router();
const { Service, Specialization, Schedule, Medicine } = require('../models');
const { successResponse, errorResponse } = require('../utils/helpers');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const fields={service:['name','description','price','duration_minutes','specialization_id','warranty_months','is_active','image_url'],medicine:['name','generic_name','unit','category','description','price_per_unit','stock_quantity','min_stock_level','expiry_date','is_active'],schedule:['dentist_id','work_date','start_time','end_time','slot_duration_minutes','max_patients','is_available','notes'],specialization:['name','description','icon_url']};
const pick=(body,type)=>Object.fromEntries(fields[type].filter(k=>body[k]!==undefined).map(k=>[k,body[k]]));
const catalogError=(res,e)=>{if(e.name==='SequelizeUniqueConstraintError')return errorResponse(res,'Thông tin đã tồn tại',409);if(e.name==='SequelizeForeignKeyConstraintError')return errorResponse(res,'Thông tin liên kết không tồn tại',400);if(e.name==='SequelizeValidationError'||e.status===400)return errorResponse(res,e.message,400);console.error('Catalog error:',e.name);return errorResponse(res,'Không thể xử lý danh mục');};
const scheduleController = require('../controllers/schedule.controller');
const atomic = require('../middlewares/atomic.middleware');


// ==================== SERVICES ====================
// Public
const managementCatalog = (req,res,next) => req.query.include_inactive === 'true'
  ? authenticate(req,res,() => authorize('admin','owner')(req,res,next)) : next();
router.get('/services', managementCatalog, async (req, res) => {
  try {
    const services = await Service.findAll({
      where: req.query.include_inactive === 'true' ? {} : { is_active: true },
      include: [{ association: 'specialization', attributes: ['id', 'name'] }],
      order: [['name', 'ASC']],
    });
    return successResponse(res, services);
  } catch (e) { return catalogError(res,e); }
});

// Protected: Create/Update service (admin, owner)
router.post('/services', authenticate, authorize('admin', 'owner'), async (req, res) => {
  try {
    const service = await Service.create(pick(req.body,'service'));
    return successResponse(res, service, 'Tạo dịch vụ thành công', 201);
  } catch (e) { return catalogError(res,e); }
});

router.put('/services/:id', authenticate, authorize('admin', 'owner'), async (req, res) => {
  try {
    const service = await Service.findByPk(req.params.id);
    if (!service) return errorResponse(res, 'Không tìm thấy dịch vụ', 404);
    await service.update(pick(req.body,'service'));
    return successResponse(res, service);
  } catch (e) { return catalogError(res,e); }
});

router.delete('/services/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const service = await Service.findByPk(req.params.id);
    if (!service) return errorResponse(res, 'Không tìm thấy dịch vụ', 404);
    await service.update({ is_active: false });
    return successResponse(res, null, 'Đã ẩn dịch vụ');
  } catch (e) { return catalogError(res,e); }
});

// ==================== SPECIALIZATIONS ====================
router.get('/specializations', async (req, res) => {
  try {
    const specs = await Specialization.findAll({ order: [['name', 'ASC']] });
    return successResponse(res, specs);
  } catch (e) { return catalogError(res,e); }
});

router.post('/specializations', authenticate, authorize('admin'), async (req, res) => {
  try {
    const spec = await Specialization.create(pick(req.body,'specialization'));
    return successResponse(res, spec, 'Tạo chuyên khoa thành công', 201);
  } catch (e) { return catalogError(res,e); }
});

// ==================== SCHEDULES ====================
router.get('/schedules', authenticate, authorize('admin','owner','dentist','nurse','receptionist','cashier','hr_manager'), scheduleController.list);

router.post('/schedules/bulk', authenticate, authorize('admin', 'hr_manager', 'dentist'), atomic(scheduleController.bulk));
router.post('/schedules', authenticate, authorize('admin', 'hr_manager', 'dentist'), atomic(scheduleController.save));
router.put('/schedules/:id', authenticate, authorize('admin', 'hr_manager', 'dentist'), atomic(scheduleController.save));
router.delete('/schedules/:id', authenticate, authorize('admin', 'hr_manager', 'dentist'), atomic(scheduleController.remove));

// ==================== MEDICINES ====================
router.get('/medicines', authenticate, authorize('admin','owner','dentist','nurse','cashier'), async (req, res) => {
  try {
    const { search } = req.query;
    if(req.query.include_inactive==='true'&&!req.userRoles.some(r=>['admin','owner'].includes(r)))return errorResponse(res,'Không có quyền xem thuốc đã ngừng sử dụng',403);
    const where = req.query.include_inactive==='true' ? {} : { is_active: true };
    if (search) {
      const { Op } = require('sequelize');
      where.name = { [Op.like]: `%${search}%` };
    }
    const medicines = await Medicine.findAll({ where, order: [['name', 'ASC']] });
    return successResponse(res, medicines);
  } catch (e) { return catalogError(res,e); }
});

router.post('/medicines', authenticate, authorize('admin', 'dentist'), async (req, res) => {
  try {
    const med = await Medicine.create(pick(req.body,'medicine'));
    return successResponse(res, med, 'Thêm thuốc thành công', 201);
  } catch (e) { return catalogError(res,e); }
});

router.put('/medicines/:id', authenticate, authorize('admin', 'dentist'), async (req, res) => {
  try {
    const med = await Medicine.findByPk(req.params.id);
    if (!med) return errorResponse(res, 'Không tìm thấy thuốc', 404);
    await med.update(pick(req.body,'medicine'));
    return successResponse(res, med);
  } catch (e) { return catalogError(res,e); }
});

router.put('/specializations/:id',authenticate,authorize('admin'),async(req,res)=>{try{const spec=await Specialization.findByPk(req.params.id);if(!spec)return errorResponse(res,'Không tìm thấy chuyên khoa',404);await spec.update(pick(req.body,'specialization'));return successResponse(res,spec);}catch(e){return catalogError(res,e);}});
module.exports = router;
