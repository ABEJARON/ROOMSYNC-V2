const express = require('express');
const router = express.Router();
const schedules = require('../controllers/scheduleController');
const upload = require('../middleware/upload');
const { verifyToken, allowRoles } = require('../middleware/auth');

// Registrar only
router.use(verifyToken, allowRoles('registrar'));

router.get('/', schedules.getImportHistory);
router.post('/preview', upload.single('file'), schedules.previewImport);
router.post('/confirm', upload.single('file'), schedules.confirmImport);

module.exports = router;
