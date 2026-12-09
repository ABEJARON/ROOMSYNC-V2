-- =====================================================
-- RoomSync - Database Schema (MySQL 8+)
-- Finalized schema structure for RoomSync
-- 9 tables:
-- role, department, section, user, room,
-- schedule_import, class_schedule, room_request, notification
--
-- Database: roomsync_db
-- Designed to accommodate 800+ student records.
-- Coordinate schema changes with the backend team.
-- =====================================================

CREATE DATABASE IF NOT EXISTS roomsync_db;
USE roomsync_db;

-- -----------------------------------------------------
-- ROLE
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS role (
  role_id    INT AUTO_INCREMENT PRIMARY KEY,
  role_name  VARCHAR(20) NOT NULL UNIQUE          -- student, faculty, registrar
);

INSERT IGNORE INTO role (role_id, role_name) VALUES
  (1, 'student'),
  (2, 'faculty'),
  (3, 'registrar');

-- -----------------------------------------------------

-- -----------------------------------------------------
-- DEPARTMENT
-- -----------------------------------------------------

CREATE TABLE IF NOT EXISTS department (
    department_id INT AUTO_INCREMENT PRIMARY KEY,
    department_code VARCHAR(20) NOT NULL UNIQUE,
    department_name VARCHAR(100) NOT NULL
);

INSERT IGNORE INTO department (department_code, department_name)
VALUES ('CISC', 'CISC');


-- -----------------------------------------------------
-- SECTION
-- -----------------------------------------------------

CREATE TABLE IF NOT EXISTS section (
    section_id INT AUTO_INCREMENT PRIMARY KEY,
    department_id INT NOT NULL,
    program_name VARCHAR(50) NOT NULL,
    year_level TINYINT UNSIGNED NOT NULL,
    section_name VARCHAR(10) NOT NULL,

    FOREIGN KEY (department_id)
        REFERENCES department(department_id),

    UNIQUE (department_id, program_name, year_level, section_name),

    CONSTRAINT chk_section_year
        CHECK (year_level BETWEEN 1 AND 4)
);

INSERT IGNORE INTO section
    (department_id, program_name, year_level, section_name)
SELECT department_id, 'BSIT', 1, 'A' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 1, 'B' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 1, 'C' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 2, 'A' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 2, 'B' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 2, 'C' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 2, 'D' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 3, 'A' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 3, 'B' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 3, 'C' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 4, 'A' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 4, 'B' FROM department WHERE department_code = 'CISC'
UNION ALL
SELECT department_id, 'BSIT', 4, 'C' FROM department WHERE department_code = 'CISC';

-- USER  ("user" is a reserved word in some tools, so we use `user` with backticks)
-- -----------------------------------------------------

CREATE TABLE IF NOT EXISTS `user` (
  user_id              INT AUTO_INCREMENT PRIMARY KEY,
  role_id              INT NOT NULL DEFAULT 1,
  department_id        INT NULL,
  section_id           INT NULL,
  full_name            VARCHAR(100) NOT NULL,
  institutional_email  VARCHAR(100) NOT NULL UNIQUE,
  pass_hash             VARCHAR(255) NOT NULL,
  student_id           VARCHAR(20) NULL UNIQUE,
  dept_program         VARCHAR(100) NULL,
  year_level           VARCHAR(20) NULL,

  FOREIGN KEY (role_id)
    REFERENCES role(role_id),

  FOREIGN KEY (department_id)
    REFERENCES department(department_id),

  FOREIGN KEY (section_id)
    REFERENCES section(section_id),

  INDEX idx_user_department (department_id),
  INDEX idx_user_section (section_id)
);

-- =====================================================
-- ROOMSYNC SAMPLE USER RECORDS
-- 20 STUDENTS + 6 FACULTY
-- =====================================================

SET @sample_pass_hash = '$2b$10$ACzhZ/hzzjwMxiptC.v0zubrnvbmw1OmLJu2t1M8MJqM46ARBxOsu';

-- -----------------------------------------------------
-- STUDENT RECORDS
-- -----------------------------------------------------

INSERT IGNORE INTO `user`
(role_id, department_id, section_id, full_name,
 institutional_email, pass_hash, student_id,
 dept_program, year_level)

SELECT
    1,
    d.department_id,
    s.section_id,
    x.full_name,
    x.institutional_email,
    @sample_pass_hash,
    x.student_id,
    'BSIT',
    x.year_level
FROM (
    SELECT 'Angel Rosin Daplas' AS full_name,
    's.daplas.angelrosin@cmu.edu.ph' AS institutional_email,
    '2023302481' AS student_id, '4th' AS year_level, 4 AS section_year, 'A' AS section_name

    UNION ALL SELECT 'Joy Lyn Ludivise',
    's.ludivise.joylyn@cmu.edu.ph',
    '2023304168', '4th', 4, 'A'

    UNION ALL SELECT 'Charles Derek Abejaron',
    's.abejaron.charlesderek@cmu.edu.ph',
    '2023304390', '4th', 4, 'A'

    UNION ALL SELECT 'Kresha Heart Dela Cerna',
    's.delacerna.kreshaheart@cmu.edu.ph',
    '2023303880', '4th', 4, 'A'

    UNION ALL SELECT 'Gryzza Faith Langomes',
    's.langomes.gryzzafaith@cmu.edu.ph',
    '2023302512', '4th', 4, 'A'

    UNION ALL SELECT 'Jirec Bancale',
    's.bancale.jirec@cmu.edu.ph',
    '2023303067', '4th', 4, 'A'

    UNION ALL SELECT 'Imee Diana Fabre',
    's.fabre.imeediana@cmu.edu.ph',
    '2023300865', '4th', 4, 'A'

    UNION ALL SELECT 'JV Mart Palasol',
    's.palasol.jvmart@cmu.edu.ph',
    '2023301659', '4th', 4, 'A'

    UNION ALL SELECT 'Christian James Pellerin',
    's.pellerin.christianjames@cmu.edu.ph',
    '2023301184', '4th', 4, 'A'

    UNION ALL SELECT 'Ronald Mark Dalajota',
    's.dalajota.ronaldmark@cmu.edu.ph',
    '2023302409', '4th', 4, 'A'

    UNION ALL SELECT 'Empyrea Shivani Fajardo',
    's.fajardo.empyreashivani@cmu.edu.ph',
    '2023300013', '4th', 4, 'B'

    UNION ALL SELECT 'Rica Jean Lagamao',
    's.lagamao.ricajean@cmu.edu.ph',
    '2023302214', '4th', 4, 'B'

    UNION ALL SELECT 'Roshan Danelle Jacobe',
    's.jacobe.roshandanelle@cmu.edu.ph',
    '2023302672', '4th', 4, 'C'

    UNION ALL SELECT 'Moira Francheska Cadiz',
    's.cadiz.moirafrancheska@cmu.edu.ph',
    '2023300452', '4th', 4, 'A'

    UNION ALL SELECT 'Salman Balindong',
    's.balindong.salman@cmu.edu.ph',
    '2023303109', '3rd', 3, 'C'

    UNION ALL SELECT 'Christian Endrina',
    's.endrina.christian@cmu.edu.ph',
    '2023301360', '4th', 4, 'B'

    UNION ALL SELECT 'Hyacinth Rhym Sarmiento',
    's.sarmiento.hyacinthrhym@cmu.edu.ph',
    '2023302673', '4th', 4, 'A'

    UNION ALL SELECT 'Alexis Serana',
    's.serana.alexis@cmu.edu.ph',
    '2023304445', '4th', 4, 'A'

    UNION ALL SELECT 'Ferritti Monique Sanugan',
    's.sanugan.ferrittimonique@cmu.edu.ph',
    '2021303807', '3rd', 3, 'B'

    UNION ALL SELECT 'Von Jake Bartolaba',
    's.bartolaba.vonjake@cmu.edu.ph',
    '2023303995', '4th', 4, 'A'

) AS x
JOIN department d
    ON d.department_code = 'CISC'
JOIN section s
    ON s.department_id = d.department_id
    AND s.program_name = 'BSIT'
    AND s.year_level = x.section_year
    AND s.section_name = x.section_name;

-- -----------------------------------------------------
-- FACULTY RECORDS
-- -----------------------------------------------------

INSERT IGNORE INTO `user`
(role_id, department_id, section_id, full_name,
 institutional_email, pass_hash, student_id,
 dept_program, year_level)

SELECT
    2,
    d.department_id,
    NULL,
    f.full_name,
    f.institutional_email,
    @sample_pass_hash,
    NULL,
    NULL,
    NULL
FROM (
    SELECT 'Dustin Kyle Labrador' AS full_name,
    'f.dustinkyle.labrador@cmu.edu.ph' AS institutional_email

    UNION ALL SELECT 'Vicielogems Verula',
    'verula.vicielogems@cmu.edu.ph'

    UNION ALL SELECT 'Minco Sinet',
    'f.minco.sinet@cmu.edu.ph'

    UNION ALL SELECT 'Mindell Rey Aguirre',
    'aguiremindell@cmu.edu.ph'

    UNION ALL SELECT 'Rizza Mae Dagoc',
    'f.rizzamae.dagoc@cmu.edu.ph'

    UNION ALL SELECT 'Kervy Clyde Demegillo',
    'f.demegillo.kervyclyde@cmu.edu.ph'

) AS f
JOIN department d
    ON d.department_code = 'CISC';

-- =====================================================
-- END OF SAMPLE USER RECORDS
-- =====================================================
INSERT INTO `user` (
    role_id,
    department_id,
    section_id,
    full_name,
    institutional_email,
    pass_hash,
    student_id,
    dept_program,
    year_level
)
SELECT
    3,
    d.department_id,
    NULL,
    'Sample Registrar',
    'registrar.sample@cmu.edu.ph',
    '$2b$10$i/ytRY264/4kj/peKt/2huWfTyXJk16JWHYVCmfkVXyvoX1NLXMaq',
    NULL,
    'CISC',
    NULL
FROM department d
WHERE d.department_code = 'CISC'
AND NOT EXISTS (
    SELECT 1
    FROM `user`
    WHERE institutional_email = 'registrar.sample@cmu.edu.ph'
);
-- -----------------------------------------------------
-- ROOM
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS room (
  room_id      INT AUTO_INCREMENT PRIMARY KEY,
  room_name    VARCHAR(50) NOT NULL UNIQUE,        -- room number or name, must be unique
  location     VARCHAR(100) NULL,
  room_type    VARCHAR(50) NULL,
  description  VARCHAR(255) NULL,
  status       ENUM('active', 'inactive') NOT NULL DEFAULT 'active'
);
-- -----------------------------------------------------
-- CISC ROOM RECORDS
-- -----------------------------------------------------
INSERT IGNORE INTO room (room_name, room_type, status)
VALUES
('Room 1', 'Classroom', 'active'),
('Room 2', 'Classroom', 'active'),
('Room 3', 'Classroom', 'active'),
('Lab 11', 'Laboratory', 'active'),
('Lab 21', 'Laboratory', 'active'),
('Lab 22', 'Laboratory', 'active'),
('Lab 23', 'Laboratory', 'active'),
('Lab 24', 'Laboratory', 'active'),
('Lab 25', 'Laboratory', 'active'),
('Lab 26', 'Laboratory', 'active'),
('Training Room', 'Training Room', 'active'),
('Conference Room', 'Conference Room', 'active');  


-- -----------------------------------------------------
-- SCHEDULE_IMPORT (history of uploaded Excel/CSV files)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS schedule_import (
  import_id      INT AUTO_INCREMENT PRIMARY KEY,
  imported_by    INT NULL,
  file_name      VARCHAR(255) NOT NULL,
  file_type      VARCHAR(10) NOT NULL,             -- xlsx or csv
  import_date    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  import_status  ENUM('completed', 'failed') NOT NULL,
  FOREIGN KEY (imported_by) REFERENCES `user`(user_id) ON DELETE SET NULL
);

-- -----------------------------------------------------
-- CLASS_SCHEDULE (rows that came from an import)
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS class_schedule (
  schedule_id  INT AUTO_INCREMENT PRIMARY KEY,
  import_id    INT NOT NULL,
  room_id      INT NOT NULL,
  sched_date   DATE NOT NULL,
  start_time   TIME NOT NULL,
  end_time     TIME NOT NULL,
  sub_or_act   VARCHAR(150) NOT NULL,              -- subject or activity
  FOREIGN KEY (import_id) REFERENCES schedule_import(import_id) ON DELETE CASCADE,
  FOREIGN KEY (room_id) REFERENCES room(room_id),
  INDEX idx_sched_room_date (room_id, sched_date),
  CONSTRAINT chk_schedule_time CHECK (end_time > start_time)
);

-- -----------------------------------------------------
-- ROOM_REQUEST
-- requested_* / preferred_room = what the user asked for
-- assigned_*                   = the final room and time set by the Registrar
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS room_request (
  request_id              INT AUTO_INCREMENT PRIMARY KEY,
  requester_id            INT NOT NULL,
  reviewed_by             INT NULL,
  preferred_room_id       INT NULL,
  assigned_room_id        INT NULL,
  reference_number        VARCHAR(20) NULL UNIQUE,  -- made right after the request is saved
  activity_title          VARCHAR(150) NOT NULL,
  activity_type           ENUM('Examination', 'Thesis/Capstone Defense', 'Research Presentation', 'Meeting', 'Other') NOT NULL,
  purpose                 TEXT NOT NULL,
  requested_date          DATE NOT NULL,
  requested_start_time    TIME NOT NULL,
  requested_end_time      TIME NOT NULL,
  expected_attendees      INT NULL,
  additional_notes        TEXT NULL,
  status                  ENUM('pending', 'approved', 'rejected', 'cancelled') NOT NULL DEFAULT 'pending',
  rejection_reason        VARCHAR(255) NULL,
  submitted_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decision_at             DATETIME NULL,
  assigned_date           DATE NULL,
  assigned_start_time     TIME NULL,
  assigned_end_time       TIME NULL,
  alternative_date        DATE NULL,
  alternative_start_time  TIME NULL,
  alternative_end_time    TIME NULL,
  FOREIGN KEY (requester_id)      REFERENCES `user`(user_id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by)       REFERENCES `user`(user_id) ON DELETE SET NULL,
  FOREIGN KEY (preferred_room_id) REFERENCES room(room_id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_room_id)  REFERENCES room(room_id) ON DELETE SET NULL,
  INDEX idx_req_assigned (assigned_room_id, assigned_date, status),
  INDEX idx_req_requester (requester_id),

  CONSTRAINT chk_request_time
    CHECK (requested_end_time > requested_start_time),

  CONSTRAINT chk_assigned_time
    CHECK (
      assigned_start_time IS NULL
      OR assigned_end_time IS NULL
      OR assigned_end_time > assigned_start_time
    ),

  CONSTRAINT chk_expected_attendees
    CHECK (
      expected_attendees IS NULL
      OR expected_attendees > 0
    )
);

-- -----------------------------------------------------
-- NOTIFICATION
-- -----------------------------------------------------
CREATE TABLE IF NOT EXISTS notification (
  notification_id  INT AUTO_INCREMENT PRIMARY KEY,
  user_id          INT NOT NULL,
  title            VARCHAR(100) NOT NULL,
  message          VARCHAR(255) NOT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  is_read          BOOLEAN NOT NULL DEFAULT FALSE,
  destination      VARCHAR(255) NULL,              -- page to open when clicked
  FOREIGN KEY (user_id) REFERENCES `user`(user_id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id, is_read)
);


