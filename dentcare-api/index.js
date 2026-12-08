'use strict';
require('dotenv').config();
require('./src/config/system-runtime-guard.cjs').assertSafe();
require('./src/utils/safe-logger.cjs').install();
const app = require('./src/app');
const { sequelize } = require('./src/models');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Test database connection
    await sequelize.authenticate();
    console.log('✅ Kết nối database thành công');

    // Sync models (chỉ dùng trong development)
    if (process.env.NODE_ENV === 'development' && process.env.DB_SYNC === 'true') {
      await sequelize.sync();
      console.log('✅ Đồng bộ database schema thành công');
    }

    app.listen(PORT, () => {
      console.log(`
╔════════════════════════════════════════════╗
║   🦷 DentCare API Server đang chạy        ║
║   📡 Port: ${PORT}                          ║
║   🌍 Mode: ${process.env.NODE_ENV || 'development'}              ║
║   📖 Health: http://localhost:${PORT}/api/health ║
╚════════════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('❌ Không thể khởi động server:', error);
    process.exit(1);
  }
};

startServer();
