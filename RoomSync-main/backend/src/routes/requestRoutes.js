const express = require('express');
const router = express.Router();
const r = require('../controllers/requestController');
const { verifyToken, allowRoles } = require('../middleware/auth');

router.use(verifyToken);

// Student and Faculty
router.post('/', allowRoles('student', 'faculty'), r.createRequest);
router.get('/my-requests', r.getMyRequests);          // must be above /:id
router.post('/:id/cancel', r.cancelRequest);

// Owner or Registrar (the controller checks who owns it)
router.get('/:id', r.getRequest);

// Registrar only
router.post('/:id/approve', allowRoles('registrar'), r.approveRequest);
router.post('/:id/reject', allowRoles('registrar'), r.rejectRequest);

module.exports = router;
