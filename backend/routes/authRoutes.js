const express = require('express');
const router = express.Router();
const { signup, login, getMe, topUpWallet } = require('../controllers/authController');
const { protect, authorize } = require('../middlewares/authMiddleware');

router.post('/signup', signup);
router.post('/login', login);
router.get('/me', protect, getMe);
router.post('/wallet/topup', protect, authorize('customer'), topUpWallet);

module.exports = router;