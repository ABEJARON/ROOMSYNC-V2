const express = require('express');
const router = express.Router();
const n = require('../controllers/notificationController');
const { verifyToken } = require('../middleware/auth');

router.use(verifyToken);

router.get('/', n.getMyNotifications);
router.patch('/read-all', n.markAllAsRead);   // must be above /:id
router.patch('/:id/read', n.markAsRead);

module.exports = router;
