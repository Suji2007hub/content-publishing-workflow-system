const mongoose = require('mongoose');
const Content = require('../models/Content');

function validateContent(title, body) {
  return typeof title === 'string' && title.trim().length > 0 && title.trim().length <= 200 &&
    typeof body === 'string' && body.trim().length > 0 && body.trim().length <= 50000;
}

async function createDraft(req, res, next) {
  try {
    const { title, body } = req.body || {};
    if (!validateContent(title, body)) {
      return res.status(400).json({ message: 'Title (1-200 characters) and body (1-50000 characters) are required' });
    }
    const content = await Content.create({ title: title.trim(), body: body.trim(), author: req.user.id });
    return res.status(201).json({ content });
  } catch (error) {
    return next(error);
  }
}

async function listMine(req, res, next) {
  try {
    const contents = await Content.find({ author: req.user.id }).sort({ updatedAt: -1 });
    return res.json({ contents });
  } catch (error) {
    return next(error);
  }
}

async function listSubmissions(req, res, next) {
  try {
    const contents = await Content.find({ status: 'SUBMITTED' })
      .populate('author', 'name email')
      .sort({ submittedAt: 1 });
    return res.json({ contents });
  } catch (error) {
    return next(error);
  }
}

async function updateContent(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Content not found' });
    }
    const { title, body } = req.body || {};
    if (!validateContent(title, body)) {
      return res.status(400).json({ message: 'Title (1-200 characters) and body (1-50000 characters) are required' });
    }

    // Keep the status check in the database update so a concurrent publish cannot race an edit.
    const content = await Content.findOneAndUpdate(
      { _id: req.params.id, author: req.user.id, status: { $in: ['DRAFT', 'REJECTED'] } },
      { $set: { title: title.trim(), body: body.trim() }, $unset: { review: 1 } },
      { new: true, runValidators: true },
    );
    if (content) {
      return res.json({ content });
    }

    const existing = await Content.findOne({ _id: req.params.id, author: req.user.id }).select('status');
    if (!existing) {
      return res.status(404).json({ message: 'Content not found' });
    }
    if (existing.status === 'PUBLISHED') {
      return res.status(409).json({ message: 'Published content cannot be edited' });
    }
    return res.status(409).json({ message: 'Only draft or rejected content can be edited' });
  } catch (error) {
    return next(error);
  }
}

async function submitContent(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Content not found' });
    }
    const content = await Content.findOneAndUpdate(
      { _id: req.params.id, author: req.user.id, status: { $in: ['DRAFT', 'REJECTED'] } },
      { $set: { status: 'SUBMITTED', submittedAt: new Date(), review: null }, $unset: { publishedAt: 1 } },
      { new: true, runValidators: true },
    );
    if (content) {
      return res.json({ content });
    }

    const existing = await Content.findOne({ _id: req.params.id, author: req.user.id }).select('status');
    if (!existing) {
      return res.status(404).json({ message: 'Content not found' });
    }
    return res.status(409).json({ message: `Content cannot be submitted from ${existing.status} status` });
  } catch (error) {
    return next(error);
  }
}

async function reviewSubmission(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Content not found' });
    }
    const { outcome, reason = '' } = req.body || {};
    if (!['PUBLISHED', 'REJECTED'].includes(outcome) ||
      typeof reason !== 'string' || reason.length > 1000 ||
      (outcome === 'REJECTED' && !reason.trim())) {
      return res.status(400).json({
        message: 'Choose PUBLISHED or REJECTED; a rejection requires a reason of at most 1000 characters',
      });
    }

    const now = new Date();
    const content = await Content.findOneAndUpdate(
      { _id: req.params.id, status: 'SUBMITTED' },
      {
        $set: {
          status: outcome,
          review: {
            outcome,
            reviewedBy: { userId: req.user.id, name: req.user.name, role: 'EDITOR' },
            reason: reason.trim(),
            reviewedAt: now,
          },
          publishedAt: outcome === 'PUBLISHED' ? now : null,
        },
      },
      { new: true, runValidators: true },
    ).populate('author', 'name email');
    if (content) {
      return res.json({ content });
    }

    const existing = await Content.findById(req.params.id).select('status');
    if (!existing) {
      return res.status(404).json({ message: 'Content not found' });
    }
    return res.status(409).json({ message: `Only submitted content can be reviewed; current status is ${existing.status}` });
  } catch (error) {
    return next(error);
  }
}

module.exports = { createDraft, listMine, listSubmissions, updateContent, submitContent, reviewSubmission };
