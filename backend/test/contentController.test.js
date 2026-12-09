const test = require('node:test');
const assert = require('node:assert/strict');
const Content = require('../models/Content');
const { updateContent, reviewSubmission } = require('../controllers/contentController');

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
  let updateFilter;
  Content.findOneAndUpdate = async (filter) => {
    updateFilter = filter;
    return null;
  };
  Content.findOne = () => ({ select: async () => ({ status: 'PUBLISHED' }) });

  try {
    const res = response();
    await updateContent(
      { params: { id: '507f1f77bcf86cd799439011' }, body: { title: 'Edited title', body: 'Edited body' }, user: { id: 'author-id' } },
      res,
      (error) => { throw error; },
    );
    assert.deepEqual(updateFilter.status, { $in: ['DRAFT', 'REJECTED'] });
    assert.equal(res.statusCode, 409);
    assert.equal(res.body.message, 'Published content cannot be edited');
  } finally {
    Content.findOneAndUpdate = originalFindOneAndUpdate;
    Content.findOne = originalFindOne;
  }
});

test('editor review only changes submitted content', async () => {
  const originalFindOneAndUpdate = Content.findOneAndUpdate;
  const originalFindById = Content.findById;
  let updateFilter;
  Content.findOneAndUpdate = (filter) => {
    updateFilter = filter;
    return { populate: async () => null };
  };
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
  }
});
