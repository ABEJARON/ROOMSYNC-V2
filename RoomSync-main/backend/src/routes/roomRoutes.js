const express = require('express');
const router = express.Router();
const rooms = require('../controllers/roomController');
const { verifyToken, allowRoles } = require('../middleware/auth');

router.use(verifyToken); // must be logged in

// Everyone (student, faculty, registrar)
router.get('/', rooms.getRooms);
router.get('/availability', rooms.getAvailability);   // must be above /:id routes
router.get('/:id/schedule', rooms.getRoomSchedule);

// Registrar only
router.post('/', allowRoles('registrar'), rooms.createRoom);
router.put('/:id', allowRoles('registrar'), rooms.updateRoom);

module.exports = router;
