const express = require('express');
const authenticate = require('../middleware/authMiddleware');
const { register, login, logout, currentUser } = require('../controllers/authController');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/session', authenticate.optional, currentUser);
router.get('/me', authenticate, currentUser);

module.exports = router;
