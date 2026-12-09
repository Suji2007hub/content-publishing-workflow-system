const mongoose = require('mongoose');
const Content = require('../models/Content');
const AuditLog = require('../models/AuditLog');
const auditService = require('../services/auditService');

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
    const content = await auditService.withAudit(
      async (session) => {
        const [created] = await Content.create([{
          title: title.trim(),
          body: body.trim(),
          author: { userId: req.user.id, name: req.user.name },
        }], { session });
        return created;
      },
      (created) => ({
        action: 'CONTENT_CREATED',
        actor: auditService.actorFor(req.user),
        entityType: 'CONTENT',
        entityId: created._id.toString(),
        details: { title: created.title },
      }),
    );
    return res.status(201).json({ content });
  } catch (error) {
    return next(error);
  }
}

async function listMine(req, res, next) {
  try {
    const contents = await Content.find({ 'author.userId': req.user.id }).sort({ updatedAt: -1 });
    return res.json({ contents });
  } catch (error) {
    return next(error);
  }
}

async function listSubmissions(req, res, next) {
  try {
    const contents = await Content.find({ status: 'SUBMITTED' })
      .populate('author.userId', 'name email')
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
    const content = await auditService.withAudit(
      (session) => Content.findOneAndUpdate(
        { _id: req.params.id, 'author.userId': req.user.id, status: { $in: ['DRAFT', 'REJECTED'] } },
        { $set: { title: title.trim(), body: body.trim() }, $unset: { review: 1 } },
        { returnDocument: 'after', runValidators: true, session },
      ),
      (updated) => ({
        action: 'CONTENT_UPDATED',
        actor: auditService.actorFor(req.user),
        entityType: 'CONTENT',
        entityId: updated._id.toString(),
        details: { title: updated.title },
      }),
    );
    if (content) {
      return res.json({ content });
    }

    const existing = await Content.findOne({ _id: req.params.id, 'author.userId': req.user.id }).select('status');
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
    const content = await auditService.withAudit(
      (session) => Content.findOneAndUpdate(
        { _id: req.params.id, 'author.userId': req.user.id, status: { $in: ['DRAFT', 'REJECTED'] } },
        { $set: { status: 'SUBMITTED', submittedAt: new Date(), review: null }, $unset: { publishedAt: 1 } },
        { returnDocument: 'after', runValidators: true, session },
      ),
      (submitted) => ({
        action: 'CONTENT_SUBMITTED',
        actor: auditService.actorFor(req.user),
        entityType: 'CONTENT',
        entityId: submitted._id.toString(),
        details: { title: submitted.title },
      }),
    );
    if (content) {
      return res.json({ content });
    }

    const existing = await Content.findOne({ _id: req.params.id, 'author.userId': req.user.id }).select('status');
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
    const review = {
      outcome,
      reviewedBy: { userId: req.user.id, name: req.user.name, role: 'EDITOR' },
      reason: reason.trim(),
      reviewedAt: now,
    };
    const content = await auditService.withAudit(
      (session) => Content.findOneAndUpdate(
        { _id: req.params.id, status: 'SUBMITTED' },
        {
          $set: {
            status: outcome,
            review,
            publishedAt: outcome === 'PUBLISHED' ? now : null,
          },
          $push: { reviewHistory: review },
        },
        { returnDocument: 'after', runValidators: true, session },
      ).populate('author.userId', 'name email'),
      (reviewed) => ({
        action: outcome === 'PUBLISHED' ? 'CONTENT_PUBLISHED' : 'CONTENT_REJECTED',
        actor: auditService.actorFor(req.user),
        entityType: 'CONTENT',
        entityId: reviewed._id.toString(),
        details: { title: reviewed.title, outcome, reason: review.reason },
      }),
    );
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

async function listContentHistory(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ message: 'Content not found' });
    }

    const contentFilter = { _id: req.params.id };
    if (req.user.role === 'AUTHOR') {
      contentFilter['author.userId'] = req.user.id;
    }
    const content = await Content.findOne(contentFilter).select('_id');
    if (!content) {
      return res.status(404).json({ message: 'Content not found' });
    }

    const history = await AuditLog.find({ entityType: 'CONTENT', entityId: req.params.id })
      .sort({ at: 1, _id: 1 })
      .lean();
    return res.json({ history });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  createDraft,
  listMine,
  listSubmissions,
  updateContent,
  submitContent,
  reviewSubmission,
  listContentHistory,
};
