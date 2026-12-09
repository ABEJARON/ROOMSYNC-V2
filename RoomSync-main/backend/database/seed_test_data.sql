-- =====================================================
-- RoomSync - TEST DATA (for testing only, do NOT use in the real system)
-- Run this AFTER schema.sql
--
-- Test accounts:
--   registrar@cmu.edu.ph          Admin12345   (registrar)
--   s.masculino.shem@cmu.edu.ph   Student123   (student)
--   s.other.kid@cmu.edu.ph        Student123   (student)
--   prof.santos@cmu.edu.ph        Faculty123   (faculty)
-- Passwords are stored as bcrypt hashes, not plain text.
-- =====================================================

USE roomsync_db;

INSERT IGNORE INTO `user` (role_id, full_name, institutional_email, pass_hash, student_id, dept_program, year_level) VALUES
  (3, 'Maria Registrar', 'registrar@cmu.edu.ph',        '$2b$10$AdQzl79XZIWabU59c56izuhnD/8vm3Ne5WlEABQtnk8lYizAoJ7W6', NULL, 'CISC Department', NULL),
  (1, 'Shem Masculino',  's.masculino.shem@cmu.edu.ph', '$2b$10$HAkA/G5wlKtjoQtDS4VvPedW2Rx1G5V3f5xBCmTw/TRHv1SFrD/RS', '2023302010', 'BSIT', '4th Year'),
  (1, 'Other Student',   's.other.kid@cmu.edu.ph',      '$2b$10$HAkA/G5wlKtjoQtDS4VvPedW2Rx1G5V3f5xBCmTw/TRHv1SFrD/RS', NULL, NULL, NULL),
  (2, 'Prof Santos',     'prof.santos@cmu.edu.ph',      '$2b$10$TAh/69euuqGe1wrD6doB7ucrLWhWuzYpIrOF5Gij/RBxhDQNSw4zS', NULL, 'CISC Department', NULL);

-- Rooms (names match database/sample_schedule.csv so the import works)
INSERT IGNORE INTO room (room_name, location, room_type) VALUES
  ('Room 101', 'CISC Building', 'Lecture'),
  ('Room 102', 'CISC Building', 'Lecture'),
  ('Lab 1',    'CISC Building', 'Laboratory'),
  ('Lab 2',    'CISC Annex',    'Laboratory');
