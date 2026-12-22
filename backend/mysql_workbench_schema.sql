-- ============================================================================
-- CalmICU Medical Burnout Study — MySQL Workbench 8.0 Schema & Seed Script
-- ============================================================================
-- How to use in MySQL Workbench:
--   1. Open this file in MySQL Workbench (File -> Open SQL Script).
--   2. Execute the script (Lightning Bolt icon) to create `calmicu_db` and tables.
--   3. Configure your MySQL username/password in `backend/.env`.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `calmicu_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `calmicu_db`;

-- ----------------------------------------------------------------------------
-- 1. Participants (Enrolled ICU Nurses — Intervention & Control Groups)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `participants` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `study_id` VARCHAR(24) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `age` INT NOT NULL CHECK (`age` BETWEEN 21 AND 60),
  `gender` VARCHAR(32) NOT NULL DEFAULT 'Prefer not to say',
  `shift` ENUM('Morning', 'Evening', 'Night') NOT NULL DEFAULT 'Morning',
  `icu_unit` VARCHAR(80) NOT NULL DEFAULT 'Medical ICU',
  `pin_code` VARCHAR(16) NOT NULL,
  `study_group` ENUM('intervention', 'control') NOT NULL DEFAULT 'intervention',
  `inclusion_verified` TINYINT(1) NOT NULL DEFAULT 1,
  `exclusion_cleared` TINYINT(1) NOT NULL DEFAULT 1,
  `consent_signed` TINYINT(1) NOT NULL DEFAULT 1,
  `safety_agreed` TINYINT(1) NOT NULL DEFAULT 1,
  `preferred_pet` VARCHAR(32) NOT NULL DEFAULT 'sushi_cat',
  `sushi_cat_points` INT NOT NULL DEFAULT 0,
  `sushi_cat_level` INT NOT NULL DEFAULT 1,
  `onboarding_completed` TINYINT(1) NOT NULL DEFAULT 0,
  `study_week` INT NOT NULL DEFAULT 1,
  `streak_days` INT NOT NULL DEFAULT 1,
  `enrolled_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_participants_study_id` (`study_id`),
  INDEX `idx_participants_group` (`study_group`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. Investigators (Doctors / Clinical Study Coordinators)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `investigators` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `title` VARCHAR(120) NOT NULL DEFAULT 'Principal Investigator',
  `password_hash` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. Copenhagen Burnout Inventory (CBI) Assessments (Baseline & Week 8)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `cbi_assessments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `participant_id` INT NOT NULL,
  `phase` ENUM('baseline', 'week8') NOT NULL,
  `answers_json` JSON NOT NULL,
  `personal_score` DECIMAL(5,2) NOT NULL,
  `work_score` DECIMAL(5,2) NOT NULL,
  `client_score` DECIMAL(5,2) NOT NULL,
  `overall_score` DECIMAL(5,2) NOT NULL,
  `severity` ENUM('Low', 'Moderate', 'High') NOT NULL,
  `completed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_cbi_participant`
    FOREIGN KEY (`participant_id`) REFERENCES `participants` (`id`)
    ON DELETE CASCADE,
  UNIQUE KEY `uq_participant_phase` (`participant_id`, `phase`),
  INDEX `idx_cbi_overall` (`overall_score`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. Activity & Engagement Sessions (Games, Box Breathing, Zen, Grounding, JPMR)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `activity_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `participant_id` INT NOT NULL,
  `activity_type` ENUM('game', 'breathing', 'zen', 'grounding', 'jpmr') NOT NULL,
  `activity_name` VARCHAR(100) NOT NULL,
  `level` INT NOT NULL DEFAULT 1,
  `duration_seconds` INT NOT NULL DEFAULT 0,
  `completed` TINYINT(1) NOT NULL DEFAULT 1,
  `exited_early` TINYINT(1) NOT NULL DEFAULT 0,
  `score` INT NOT NULL DEFAULT 0,
  `metadata_json` JSON NULL,
  `started_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `ended_at` DATETIME NULL,
  CONSTRAINT `fk_session_participant`
    FOREIGN KEY (`participant_id`) REFERENCES `participants` (`id`)
    ON DELETE CASCADE,
  INDEX `idx_session_participant` (`participant_id`, `started_at`),
  INDEX `idx_session_type` (`activity_type`, `activity_name`)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. Doctor Clinical Reports & Notes (Published to Nurse Week 8 View)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `clinical_reports` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `participant_id` INT NOT NULL UNIQUE,
  `doctor_name` VARCHAR(120) NOT NULL DEFAULT 'Dr. Morgan',
  `doctor_note` TEXT NOT NULL,
  `follow_up_recommended` TINYINT(1) NOT NULL DEFAULT 0,
  `published` TINYINT(1) NOT NULL DEFAULT 0,
  `published_at` DATETIME NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_report_participant`
    FOREIGN KEY (`participant_id`) REFERENCES `participants` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. Break Reminder Preferences (Non-Disruptive Workday Notifications)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `reminder_preferences` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `participant_id` INT NOT NULL UNIQUE,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `window_1` VARCHAR(16) NOT NULL DEFAULT '11:30',
  `window_2` VARCHAR(16) NOT NULL DEFAULT '15:30',
  `window_3` VARCHAR(16) NOT NULL DEFAULT '20:30',
  `quiet_during_duty` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_reminder_participant`
    FOREIGN KEY (`participant_id`) REFERENCES `participants` (`id`)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. CMS Tables (CBI Questions, Wellness Modules, Games, Positive Reaffirmations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `cms_questions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `question_order` INT NOT NULL,
  `domain` ENUM('Personal Burnout', 'Work-Related Burnout', 'Client-Related Burnout') NOT NULL,
  `scale_type` ENUM('frequency', 'degree') NOT NULL DEFAULT 'frequency',
  `question_text` VARCHAR(500) NOT NULL,
  `is_reverse_scored` TINYINT(1) NOT NULL DEFAULT 0,
  `active` TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `cms_activities` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(160) NOT NULL,
  `category` ENUM('Relaxation Exercise', 'Zen Video') NOT NULL,
  `duration_label` VARCHAR(40) NOT NULL,
  `instructions` TEXT NULL,
  `media_name` VARCHAR(255) NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `cms_games` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(48) NOT NULL UNIQUE,
  `title` VARCHAR(100) NOT NULL,
  `subtitle` VARCHAR(120) NOT NULL,
  `max_levels` INT NOT NULL DEFAULT 6,
  `pack_name` VARCHAR(160) NULL,
  `enabled` TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS `cms_reaffirmations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `quote_text` VARCHAR(280) NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- Analytical View for MySQL Workbench Reporting (Baseline vs Week 8 Cohort)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW `v_cohort_outcomes` AS
SELECT
  p.study_id,
  p.full_name,
  p.age,
  p.shift,
  p.icu_unit,
  p.study_group,
  b.overall_score AS baseline_cbi,
  b.severity AS baseline_severity,
  w.overall_score AS week8_cbi,
  w.severity AS week8_severity,
  ROUND(COALESCE(w.overall_score - b.overall_score, 0), 2) AS score_change,
  COALESCE(SUM(s.duration_seconds), 0) AS total_engagement_seconds,
  COUNT(s.id) AS total_sessions,
  COALESCE(SUM(s.completed), 0) AS completed_sessions,
  COALESCE(SUM(s.exited_early), 0) AS early_exits,
  COALESCE(r.published, 0) AS report_published
FROM participants p
LEFT JOIN cbi_assessments b ON b.participant_id = p.id AND b.phase = 'baseline'
LEFT JOIN cbi_assessments w ON w.participant_id = p.id AND w.phase = 'week8'
LEFT JOIN activity_sessions s ON s.participant_id = p.id
LEFT JOIN clinical_reports r ON r.participant_id = p.id
GROUP BY p.id, b.overall_score, b.severity, w.overall_score, w.severity, r.published;
