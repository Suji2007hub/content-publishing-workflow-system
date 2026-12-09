const test = require('node:test');
const assert = require('node:assert/strict');
const Content = require('../models/Content');
const AuditLog = require('../models/AuditLog');
const auditService = require('../services/auditService');
const { updateContent, reviewSubmission, listContentHistory } = require('../controllers/contentController');

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('published content cannot be updated', async () => {
  const originalFindOneAndUpdate = Content.findOneAndUpdate;
  const originalFindOne = Content.findOne;
  const originalWithAudit = auditService.withAudit;
  let updateFilter;
  Content.findOneAndUpdate = async (filter) => {
    updateFilter = filter;
    return null;
  };
  auditService.withAudit = async (operation) => operation(null);
  Content.findOne = () => ({ select: async () => ({ status: 'PUBLISHED' }) });

  try {
    const res = response();
    await updateContent(
      { params: { id: '507f1f77bcf86cd799439011' }, body: { title: 'Edited title', body: 'Edited body' }, user: { id: 'author-id' } },
      res,
      (error) => { throw error; },
    );
    assert.deepEqual(updateFilter.status, { $in: ['DRAFT', 'REJECTED'] });
    assert.equal(updateFilter['author.userId'], 'author-id');
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.message, 'Published content cannot be edited');
  } finally {
    Content.findOneAndUpdate = originalFindOneAndUpdate;
    Content.findOne = originalFindOne;
    auditService.withAudit = originalWithAudit;
  }
});

test('editor review only changes submitted content', async () => {
  const originalFindOneAndUpdate = Content.findOneAndUpdate;
  const originalFindById = Content.findById;
  const originalWithAudit = auditService.withAudit;
  let updateFilter;
  Content.findOneAndUpdate = (filter) => {
    updateFilter = filter;
    return {
      populate: async () => null,
    };
  };
  auditService.withAudit = async (operation) => operation(null);
  Content.findById = () => ({ select: async () => ({ status: 'PUBLISHED' }) });

  try {
    const res = response();
    await reviewSubmission(
      { params: { id: '507f1f77bcf86cd799439011' }, body: { outcome: 'REJECTED', reason: 'Needs revision' }, user: { id: 'editor-id', name: 'Editor' } },
      res,
      (error) => { throw error; },
    );
    assert.deepEqual(updateFilter, { _id: '507f1f77bcf86cd799439011', status: 'SUBMITTED' });
    assert.equal(res.statusCode, 409);
  } finally {
    Content.findOneAndUpdate = originalFindOneAndUpdate;
    Content.findById = originalFindById;
    auditService.withAudit = originalWithAudit;
  }
});

test('editor decisions append to review history and emit an audit event', async () => {
  const originalFindOneAndUpdate = Content.findOneAndUpdate;
  const originalWithAudit = auditService.withAudit;
  let update;
  let event;
  const reviewedContent = {
    _id: '507f1f77bcf86cd799439011',
    title: 'A story',
    status: 'REJECTED',
  };
  Content.findOneAndUpdate = (_filter, updateDocument) => {
    update = updateDocument;
    return { populate: async () => reviewedContent };
  };
  auditService.withAudit = async (operation, createEvent) => {
    const result = await operation(null);
    event = createEvent(result);
    return result;
  };

  try {
    const res = response();
    await reviewSubmission(
      {
        params: { id: reviewedContent._id },
        body: { outcome: 'REJECTED', reason: 'Needs a clearer ending' },
        user: { id: 'editor-id', name: 'Editor', email: 'editor@example.com', role: 'EDITOR' },
      },
      res,
      (error) => { throw error; },
    );
    assert.equal(update.$push.reviewHistory.outcome, 'REJECTED');
    assert.equal(update.$set.review.outcome, 'REJECTED');
    assert.equal(event.action, 'CONTENT_REJECTED');
    assert.equal(event.entityId, reviewedContent._id);
  } finally {
    Content.findOneAndUpdate = originalFindOneAndUpdate;
    auditService.withAudit = originalWithAudit;
  }
});

test('authors cannot read another author’s content history', async () => {
  const originalFindOne = Content.findOne;
  const originalAuditFind = AuditLog.find;
  Content.findOne = () => ({ select: async () => null });
  AuditLog.find = () => {
    throw new Error('Audit history must not be queried for content the author cannot access');
  };

  try {
    const res = response();
    await listContentHistory(
      {
        params: { id: '507f1f77bcf86cd799439011' },
        user: { id: 'author-id', role: 'AUTHOR' },
      },
      res,
      (error) => { throw error; },
    );
    assert.equal(res.statusCode, 404);
  } finally {
    Content.findOne = originalFindOne;
    AuditLog.find = originalAuditFind;
  }
});
