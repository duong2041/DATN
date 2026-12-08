'use strict';

async function migrate(db,{rollback=false,allowMain=false}={}){
 const [[{name}]]=await db.query('SELECT DATABASE() AS name');
 if(!/^dentcare_(?:test_ui|restore_phase0)_[0-9_]+$/.test(name)&&!(allowMain&&name==='dentcare_db'))throw Error('Unapproved migration target');
 if(rollback){
  const [[{count}]]=await db.query("SELECT COUNT(*) AS count FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='invoice_transactions'");
  if(!count)return;
  const [[{total}]]=await db.query('SELECT COUNT(*) AS total FROM invoice_transactions');
  if(total)throw Error('Transaction history exists. Keep the table and roll back the application only.');
  await db.query('DROP TABLE invoice_transactions');
  return;
 }
 await db.query(`CREATE TABLE IF NOT EXISTS invoice_transactions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  invoice_id INT NOT NULL,
  code CHAR(36) NOT NULL,
  method ENUM('cash','bank_transfer','card','qr_code','zero') NOT NULL,
  status ENUM('pending','success','failed','expired') NOT NULL,
  simulated BOOLEAN NOT NULL DEFAULT FALSE,
  amount DECIMAL(12,2) NOT NULL,
  received_amount DECIMAL(12,2) NULL,
  change_amount DECIMAL(12,2) NULL,
  cashier_id INT NULL,
  expires_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processed_at DATETIME(3) NULL,
  PRIMARY KEY(id),
  UNIQUE KEY invoice_transactions_code(code),
  KEY invoice_transactions_invoice_status(invoice_id,status,id),
  KEY invoice_transactions_processed(processed_at,simulated,status),
  CONSTRAINT invoice_transactions_invoice_fk FOREIGN KEY(invoice_id) REFERENCES invoices(id),
  CONSTRAINT invoice_transactions_cashier_fk FOREIGN KEY(cashier_id) REFERENCES users(id)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
}
module.exports=migrate;
