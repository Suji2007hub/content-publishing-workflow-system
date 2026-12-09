const express = require('express');
const authenticate = require('../middleware/authMiddleware');
const requireRole = require('../middleware/roleMiddleware');
const {
  createDraft,
  listMine,
  listSubmissions,
  updateContent,
  submitContent,
  reviewSubmission,
  listContentHistory,
} = require('../controllers/contentController');

const router = express.Router();
router.use(authenticate);
router.post('/', requireRole('AUTHOR'), createDraft);
router.get('/mine', requireRole('AUTHOR'), listMine);
router.get('/submissions', requireRole('EDITOR'), listSubmissions);
router.get('/:id/history', requireRole('AUTHOR', 'EDITOR'), listContentHistory);
router.patch('/:id', requireRole('AUTHOR'), updateContent);
router.post('/:id/submit', requireRole('AUTHOR'), submitContent);
router.post('/:id/review', requireRole('EDITOR'), reviewSubmission);

module.exports = router;
