 'use strict';
const RESTORE='dentcare_system_restore_20261014';
function assertSafe(env=process.env){
 const target=env.NODE_ENV==='test'?env.DB_TEST_NAME:env.DB_NAME;
 if(env.DB_DIALECT!=='mysql'||env.DB_SYNC!=='false'||env.RBAC_ENABLED!=='true'||env.NOTIFICATION_TRANSPORT!=='mock'||env.EXTERNAL_NOTIFICATIONS_ENABLED!=='false')throw Error('SAFETY: mysql/RBAC, DB_SYNC=false and all external notification channels OFF are required');
 if(env.DENTCARE_SYSTEM_PROFILE==='isolated_test'){if(env.NODE_ENV!=='test'||env.DB_NAME!==target||!/^dentcare_test_ui_[0-9_]+$/.test(target||''))throw Error('SAFETY: isolated test database required');return;}
 if(env.DENTCARE_SYSTEM_PROFILE==='main'){if(env.DB_NAME!=='dentcare_db'||target!=='dentcare_db'||env.NODE_ENV==='test')throw Error('SAFETY: invalid main profile');}
 else if(env.DENTCARE_SYSTEM_PROFILE==='rehearsal'){if(env.DB_NAME!==RESTORE||target!==RESTORE)throw Error('SAFETY: rehearsal cannot connect to main or another database');}
 else throw Error('SAFETY: explicit main/rehearsal profile required');
}
module.exports={assertSafe};
