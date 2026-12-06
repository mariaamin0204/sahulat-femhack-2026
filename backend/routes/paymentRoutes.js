const express = require('express');
const router = express.Router();
const { payWithWallet, getReceipt } = require('../controllers/paymentController');
const { protect, authorize } = require('../middlewares/authMiddleware');

router.post('/pay', protect, authorize('customer'), payWithWallet);
router.get('/receipt/:bookingId', protect, getReceipt);

module.exports = router;
