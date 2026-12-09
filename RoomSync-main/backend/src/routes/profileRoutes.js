const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');

router.use(verifyToken);

router.get('/', auth.me);
router.put('/', auth.updateProfile);

module.exports = router;
