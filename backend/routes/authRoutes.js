const express = require('express');
const { getMe, login, register, updateMe } = require('../controllers/authController');
const authGuard = require('../middleware/authGuard');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.get('/me', authGuard, getMe);
router.patch('/me', authGuard, updateMe);

module.exports = router;
