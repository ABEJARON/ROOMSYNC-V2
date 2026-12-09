const express = require('express');
const router = express.Router();
const requests = require('../controllers/requestController');
const schedules = require('../controllers/scheduleController');
const users = require('../controllers/userController');
const activity = require('../controllers/activityController');
const { verifyToken, allowRoles } = require('../middleware/auth');

// Everything here is Registrar only
router.use(verifyToken, allowRoles('registrar'));

router.get('/dashboard', requests.getDashboard);
router.get('/requests', requests.getAllRequests);
router.post('/check-conflict', requests.checkConflict);
router.get('/schedules', schedules.getScheduleRegister);
router.get('/users', users.getAllUsers);
router.patch('/users/:id/role', users.changeRole);
router.get('/activity', activity.getActivity);

module.exports = router;
