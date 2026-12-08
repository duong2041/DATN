'use strict';
async function migrate(db,{allowMain=false}={}){
 const [[{name}]]=await db.query('SELECT DATABASE() AS name');
 if(!/^dentcare_(?:test_ui|restore_[a-z0-9]+)_[0-9_]+$/.test(name)&&!(allowMain&&name==='dentcare_db'))throw Error('Unapproved migration target');
 await db.query(`CREATE TABLE IF NOT EXISTS payos_invoice_links (
  id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  invoice_id INT NOT NULL, order_code BIGINT NOT NULL UNIQUE, link_id VARCHAR(64) NOT NULL UNIQUE,
  amount DECIMAL(12,2) NOT NULL, cashier_id INT NOT NULL, qr_payload VARCHAR(2000) NOT NULL,
  status ENUM('pending','paid','expired','cancelled','review') NOT NULL DEFAULT 'pending',
  expires_at DATETIME NOT NULL, checked_at DATETIME(3) NULL, created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY payos_invoice_links_invoice (invoice_id,id),
  CONSTRAINT payos_link_invoice_fk FOREIGN KEY(invoice_id) REFERENCES invoices(id),
  CONSTRAINT payos_link_cashier_fk FOREIGN KEY(cashier_id) REFERENCES users(id)
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_as_cs`);
}
module.exports=migrate;
