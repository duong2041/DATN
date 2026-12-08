-- DentCare: complete MySQL 8.0 schema, generated from the existing Sequelize models.
-- Open this file in MySQL Workbench 8.0 CE and execute on MySQL Server 8.0.
-- Schema only: no patient data, credentials or demo accounts are embedded.
-- Existing tables/data are NOT modified. IF NOT EXISTS does not repair an incompatible table.
-- For an existing schema, inspect it before running; do not use sync alter/force.
-- Foreign keys remain enabled. Tables are ordered parent before child.
-- DATEONLY => DATE; DATE => DATETIME (UTC); TIME => TIME; BOOLEAN => TINYINT(1); JSON => native JSON.
-- Case/accent-sensitive collation preserves PostgreSQL name/email comparison semantics.
SET NAMES utf8mb4 COLLATE utf8mb4_0900_as_cs;
SET time_zone = '+00:00';
CREATE DATABASE IF NOT EXISTS `dentcare_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
USE `dentcare_db`;

-- roles
CREATE TABLE IF NOT EXISTS `roles` (
  `id` INTEGER auto_increment ,
  `name` ENUM('admin', 'owner', 'hr_manager', 'dentist', 'nurse', 'receptionist', 'cashier', 'customer', 'patient') NOT NULL UNIQUE,
  `display_name` VARCHAR(100) NOT NULL,
  `description` TEXT,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- users
CREATE TABLE IF NOT EXISTS `users` (
  `id` INTEGER auto_increment ,
  `full_name` VARCHAR(150) NOT NULL,
  `email` VARCHAR(191) NOT NULL UNIQUE,
  `phone` VARCHAR(20),
  `password_hash` VARCHAR(255) NOT NULL,
  `avatar_url` VARCHAR(500),
  `gender` ENUM('male', 'female', 'other'),
  `date_of_birth` DATE,
  `address` TEXT,
  `is_active` TINYINT(1) DEFAULT true,
  `refresh_token` TEXT,
  `reset_password_token` VARCHAR(255),
  `reset_password_expires` DATETIME,
  `email_verified` TINYINT(1) DEFAULT false,
  `last_login` DATETIME,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- user_roles
CREATE TABLE IF NOT EXISTS `user_roles` (
  `id` INTEGER auto_increment ,
  `user_id` INTEGER NOT NULL,
  `role_id` INTEGER NOT NULL,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  UNIQUE `user_roles_role_id_user_id_unique` (`user_id`,
  `role_id`),
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- specializations
CREATE TABLE IF NOT EXISTS `specializations` (
  `id` INTEGER auto_increment ,
  `name` VARCHAR(150) NOT NULL UNIQUE,
  `description` TEXT,
  `icon_url` VARCHAR(500),
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- staff_profiles
CREATE TABLE IF NOT EXISTS `staff_profiles` (
  `id` INTEGER auto_increment ,
  `user_id` INTEGER NOT NULL UNIQUE,
  `specialization_id` INTEGER,
  `employee_code` VARCHAR(50) NOT NULL UNIQUE,
  `qualification` VARCHAR(255) COMMENT 'Bằng cấp / chứng chỉ chuyên môn',
  `experience_years` INTEGER DEFAULT 0,
  `bio` TEXT COMMENT 'Giới thiệu ngắn (hiển thị trên web)',
  `consultation_fee` DECIMAL(10,2) COMMENT 'Phí khám cơ bản',
  `hire_date` DATE,
  `contract_end_date` DATE,
  `is_available_online` TINYINT(1) DEFAULT true COMMENT 'Cho phép bệnh nhân đặt lịch online',
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`specialization_id`) REFERENCES `specializations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- schedules
CREATE TABLE IF NOT EXISTS `schedules` (
  `id` INTEGER auto_increment ,
  `dentist_id` INTEGER NOT NULL COMMENT 'ID của bác sĩ (user_id)',
  `work_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `slot_duration_minutes` INTEGER DEFAULT 30 COMMENT 'Thời gian mỗi slot khám (phút)',
  `max_patients` INTEGER DEFAULT 10,
  `is_available` TINYINT(1) DEFAULT true,
  `notes` TEXT,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`dentist_id`) REFERENCES `users` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  INDEX `schedules_dentist_id_work_date` (`dentist_id`,
  `work_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- patients
CREATE TABLE IF NOT EXISTS `patients` (
  `id` INTEGER auto_increment ,
  `user_id` INTEGER COMMENT 'Liên kết tài khoản nếu có',
  `patient_code` VARCHAR(20) NOT NULL UNIQUE,
  `full_name` VARCHAR(150) NOT NULL,
  `phone` VARCHAR(20) NOT NULL,
  `email` VARCHAR(191),
  `date_of_birth` DATE,
  `gender` ENUM('male', 'female', 'other'),
  `address` TEXT,
  `blood_type` ENUM('A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'),
  `allergies` TEXT COMMENT 'Dị ứng thuốc hoặc vật liệu',
  `medical_notes` TEXT COMMENT 'Tiền sử bệnh lý quan trọng',
  `emergency_contact_name` VARCHAR(150),
  `emergency_contact_phone` VARCHAR(20),
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- appointments
CREATE TABLE IF NOT EXISTS `appointments` (
  `id` INTEGER auto_increment ,
  `appointment_code` VARCHAR(20) NOT NULL UNIQUE,
  `patient_id` INTEGER NOT NULL,
  `dentist_id` INTEGER NOT NULL COMMENT 'user_id của bác sĩ',
  `schedule_id` INTEGER,
  `specialization_id` INTEGER,
  `appointment_date` DATE NOT NULL,
  `start_time` TIME NOT NULL,
  `end_time` TIME,
  `status` ENUM('pending', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show') DEFAULT 'pending',
  `type` ENUM('walk_in', 'online', 'phone') DEFAULT 'online' COMMENT 'Nguồn đặt lịch',
  `reason` TEXT COMMENT 'Lý do khám / triệu chứng',
  `notes` TEXT COMMENT 'Ghi chú của lễ tân',
  `cancel_reason` TEXT,
  `cancelled_by` INTEGER COMMENT 'user_id người hủy',
  `reminder_sent` TINYINT(1) DEFAULT false,
  `created_by` INTEGER COMMENT 'user_id người tạo lịch (lễ tân hoặc KH)',
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`dentist_id`) REFERENCES `users` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`schedule_id`) REFERENCES `schedules` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (`specialization_id`) REFERENCES `specializations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX `appointments_patient_id` (`patient_id`),
  INDEX `appointments_dentist_id_appointment_date` (`dentist_id`,
  `appointment_date`),
  INDEX `appointments_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- medical_records
CREATE TABLE IF NOT EXISTS `medical_records` (
  `id` INTEGER auto_increment ,
  `record_code` VARCHAR(20) NOT NULL UNIQUE,
  `patient_id` INTEGER NOT NULL,
  `appointment_id` INTEGER,
  `dentist_id` INTEGER NOT NULL,
  `nurse_id` INTEGER,
  `visit_date` DATE NOT NULL,
  `chief_complaint` TEXT COMMENT 'Lý do chính đến khám',
  `examination_notes` TEXT COMMENT 'Kết quả khám lâm sàng',
  `diagnosis` TEXT COMMENT 'Chẩn đoán',
  `treatment_plan` TEXT COMMENT 'Kế hoạch điều trị',
  `dental_chart` JSON COMMENT 'Dữ liệu sơ đồ răng (FDI notation JSON)',
  `blood_pressure` VARCHAR(20),
  `notes` TEXT,
  `follow_up_date` DATE COMMENT 'Ngày tái khám',
  `status` ENUM('draft', 'completed') DEFAULT 'draft',
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (`dentist_id`) REFERENCES `users` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`nurse_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX `medical_records_patient_id` (`patient_id`),
  INDEX `medical_records_dentist_id` (`dentist_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- services
CREATE TABLE IF NOT EXISTS `services` (
  `id` INTEGER auto_increment ,
  `specialization_id` INTEGER,
  `name` VARCHAR(255) NOT NULL,
  `description` TEXT,
  `price` DECIMAL(12,2) NOT NULL,
  `duration_minutes` INTEGER DEFAULT 30 COMMENT 'Thời gian thực hiện dịch vụ',
  `warranty_months` INTEGER DEFAULT 0 COMMENT 'Thời gian bảo hành (tháng)',
  `is_active` TINYINT(1) DEFAULT true,
  `image_url` VARCHAR(500),
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`specialization_id`) REFERENCES `specializations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- treatment_details
CREATE TABLE IF NOT EXISTS `treatment_details` (
  `id` INTEGER auto_increment ,
  `medical_record_id` INTEGER NOT NULL,
  `service_id` INTEGER NOT NULL,
  `tooth_number` VARCHAR(10) COMMENT 'Số răng (FDI notation, ví dụ: 11, 21)',
  `quantity` INTEGER DEFAULT 1,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `discount_percent` DECIMAL(5,2) DEFAULT 0,
  `total_price` DECIMAL(12,2) NOT NULL,
  `status` ENUM('planned', 'in_progress', 'completed') DEFAULT 'planned',
  `notes` TEXT,
  `completed_date` DATE,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- medicines
CREATE TABLE IF NOT EXISTS `medicines` (
  `id` INTEGER auto_increment ,
  `name` VARCHAR(255) NOT NULL,
  `generic_name` VARCHAR(255) COMMENT 'Tên hoạt chất',
  `unit` VARCHAR(50) NOT NULL COMMENT 'Đơn vị: viên, ống, lọ...',
  `category` VARCHAR(100) COMMENT 'Loại: kháng sinh, giảm đau, kháng viêm...',
  `description` TEXT,
  `price_per_unit` DECIMAL(10,2) NOT NULL,
  `stock_quantity` INTEGER DEFAULT 0,
  `min_stock_level` INTEGER DEFAULT 10 COMMENT 'Mức tồn kho cảnh báo',
  `expiry_date` DATE,
  `is_active` TINYINT(1) DEFAULT true,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- prescriptions
CREATE TABLE IF NOT EXISTS `prescriptions` (
  `id` INTEGER auto_increment ,
  `medical_record_id` INTEGER NOT NULL,
  `medicine_id` INTEGER NOT NULL,
  `dosage` VARCHAR(100) NOT NULL COMMENT 'Liều dùng: 1 viên x 3 lần/ngày',
  `duration_days` INTEGER NOT NULL COMMENT 'Số ngày dùng',
  `quantity` INTEGER NOT NULL COMMENT 'Tổng số lượng cấp phát',
  `instructions` TEXT COMMENT 'Hướng dẫn: uống sau ăn, sáng/tối...',
  `notes` TEXT,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`medicine_id`) REFERENCES `medicines` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- invoices
CREATE TABLE IF NOT EXISTS `invoices` (
  `id` INTEGER auto_increment ,
  `invoice_code` VARCHAR(20) NOT NULL UNIQUE,
  `patient_id` INTEGER NOT NULL,
  `medical_record_id` INTEGER,
  `appointment_id` INTEGER,
  `cashier_id` INTEGER COMMENT 'user_id của thu ngân',
  `subtotal` DECIMAL(12,2) NOT NULL DEFAULT 0,
  `discount_amount` DECIMAL(12,2) DEFAULT 0,
  `tax_amount` DECIMAL(12,2) DEFAULT 0,
  `total_amount` DECIMAL(12,2) NOT NULL,
  `paid_amount` DECIMAL(12,2) DEFAULT 0,
  `payment_method` ENUM('cash', 'bank_transfer', 'qr_code', 'card'),
  `payment_status` ENUM('unpaid', 'partial', 'paid', 'refunded') DEFAULT 'unpaid',
  `payment_date` DATETIME,
  `notes` TEXT,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`medical_record_id`) REFERENCES `medical_records` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (`cashier_id`) REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX `invoices_patient_id` (`patient_id`),
  INDEX `invoices_payment_status` (`payment_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- invoice_items
CREATE TABLE IF NOT EXISTS `invoice_items` (
  `id` INTEGER auto_increment ,
  `invoice_id` INTEGER NOT NULL,
  `service_id` INTEGER,
  `medicine_id` INTEGER,
  `description` VARCHAR(255) NOT NULL,
  `quantity` INTEGER DEFAULT 1,
  `unit_price` DECIMAL(12,2) NOT NULL,
  `discount_percent` DECIMAL(5,2) DEFAULT 0,
  `total_price` DECIMAL(12,2) NOT NULL,
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`invoice_id`) REFERENCES `invoices` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  FOREIGN KEY (`service_id`) REFERENCES `services` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (`medicine_id`) REFERENCES `medicines` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- notifications
CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INTEGER auto_increment ,
  `user_id` INTEGER NOT NULL,
  `type` ENUM('appointment_confirmed', 'appointment_cancelled', 'appointment_reminder', 'invoice_created', 'system') NOT NULL,
  `title` VARCHAR(255) NOT NULL,
  `message` TEXT NOT NULL,
  `is_read` TINYINT(1) DEFAULT false,
  `reference_id` INTEGER COMMENT 'ID của appointment/invoice tham chiếu',
  `reference_type` VARCHAR(50) COMMENT 'appointment | invoice | medical_record',
  `created_at` DATETIME NOT NULL,
  `updated_at` DATETIME NOT NULL,
  PRIMARY KEY (`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  INDEX `notifications_user_id_is_read` (`user_id`,
  `is_read`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE utf8mb4_0900_as_cs;

-- No INSERT/UPDATE/DELETE or schema-altering statements are executed by this file.
-- Seed or copy data only after choosing the source and checking the target is empty.
