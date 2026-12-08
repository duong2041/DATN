'use strict';
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const app = express();

// ===== SECURITY MIDDLEWARES =====
app.use(helmet());
app.use(cors({
  origin: [
    process.env.CLIENT_ADMIN_URL || 'http://localhost:3000',
    process.env.CLIENT_PUBLIC_URL || 'http://localhost:3001',
    ...Object.values(require('node:os').networkInterfaces()).flat().filter(n=>n.family==='IPv4'&&!n.internal).map(n=>'http://'+n.address+':19006'),
    'http://localhost:19006', // Expo dev
    ...(process.env.CLIENT_MOBILE_URL ? [process.env.CLIENT_MOBILE_URL] : []),
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ===== BODY PARSERS =====
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ===== LOGGING =====
if (process.env.NODE_ENV !== 'production') {
  morgan.token('safe-path', req => req.path);
  app.use(morgan(':method :safe-path :status :response-time ms'));
}

// ===== STATIC FILES =====
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ===== HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'DentCare API',
    version: '1.0.0',
    database: { dialect: require('./config/sequelize').getDialect(), name: require('./config/sequelize').getDatabaseName() },
  });
});

app.use('/api', require('./middlewares/input.middleware'));

// ===== API ROUTES =====
app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/auth', require('./routes/handoff.routes'));
app.use('/api', require('./routes/doctorProfile.routes'));
// Facilities are maintained in dentcare-web source; legacy files are retained for review.
app.use('/api', require('./routes/system.routes'));
app.use('/api', require('./routes/rbac.routes'));
app.use('/api/users', require('./routes/user.routes'));
app.use('/api/patients', require('./routes/patient.routes'));
app.use('/api/appointments', require('./routes/appointment.routes'));
app.use('/api/medical-records', require('./routes/medicalRecord.routes'));
app.use('/api/invoices', require('./routes/invoice.routes'));
app.use('/api/notifications', require('./routes/notification.routes'));
app.use('/api/reports', require('./routes/report.routes'));
app.use('/api', require('./routes/catalog.routes')); // /api/services, /api/specializations, etc.

app.use('/api/portal', require('./routes/portal.routes'));

// ===== 404 HANDLER =====
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} không tồn tại` });
});

// ===== GLOBAL ERROR HANDLER =====
app.use((err, req, res, _next) => {
  if(err.type==='entity.parse.failed')return res.status(400).json({success:false,message:'Nội dung JSON không hợp lệ'});
  if(err.name==='MulterError')return res.status(400).json({success:false,message:err.code==='LIMIT_FILE_SIZE'?'Ảnh không được vượt quá 5 MB':'Tệp tải lên không hợp lệ'});
  if(!err.status||err.status>=500)console.error('Unhandled error:', { name: err.name, code: err.code });
  res.status(err.status || 500).json({
    success: false,
    message: err.status&&err.status<500 ? err.message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.',
  });
});

module.exports = app;
