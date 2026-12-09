require('dotenv').config();

const mongoose = require('mongoose');

const targetDatabase = 'content_publishing_workflow';

function getAuthorId(author) {
  if (author && author.userId) {
    return author.userId;
  }
  if (author && author._id) {
    return author._id;
  }
  return author;
}

function mapUsers(users) {
  return new Map(users.map((user) => [user._id.toString(), user]));
}

function migrateContentAuthor(content, usersById) {
  const userId = getAuthorId(content.author);
  const user = userId && usersById.get(userId.toString());
  if (!user) {
    throw new Error(`Content ${content._id} has no matching author account`);
  }

  const copiedName = content.author && content.author.name;
  return {
    ...content,
    author: {
      userId,
      name: typeof copiedName === 'string' && copiedName ? copiedName : user.name,
    },
    reviewHistory: Array.isArray(content.reviewHistory)
      ? content.reviewHistory
      : content.review ? [content.review] : [],
  };
}

async function migrateInPlace(connection, users, contents, usersById) {
  const userCollection = connection.collection('users');
  const contentCollection = connection.collection('contents');
  const auditLogCollection = connection.collection('audit_logs');

  for (const user of users) {
    if (typeof user.active !== 'boolean') {
      await userCollection.updateOne({ _id: user._id }, { $set: { active: true } });
    }
  }

  await userCollection.createIndex({ email: 1 }, { unique: true });
  await contentCollection.createIndex({ 'author.userId': 1, updatedAt: -1 });
  await contentCollection.createIndex({ status: 1, submittedAt: 1 });
  await auditLogCollection.createIndex({ entityType: 1, entityId: 1, at: 1 });
  await auditLogCollection.createIndex({ 'actor.userId': 1, at: -1 });

  for (const content of contents) {
    const migrated = migrateContentAuthor(content, usersById);
    const updates = {};
    if (!content.author || !content.author.userId || !content.author.name) {
      updates.author = migrated.author;
    }
    if (!Array.isArray(content.reviewHistory)) {
      updates.reviewHistory = migrated.reviewHistory;
    }
    if (Object.keys(updates).length) {
      await contentCollection.updateOne({ _id: content._id }, { $set: updates });
    }
  }
}

async function copyToTarget(target, users, contents, auditLogs, usersById) {
  const targetUsers = target.collection('users');
  const targetContents = target.collection('contents');
  const targetAuditLogs = target.collection('audit_logs');
  const [userCount, contentCount, auditLogCount] = await Promise.all([
    targetUsers.countDocuments(),
    targetContents.countDocuments(),
    targetAuditLogs.countDocuments(),
  ]);
  if (userCount || contentCount || auditLogCount) {
    throw new Error(`Target database ${targetDatabase} is not empty; refusing to overwrite it`);
  }

  const migratedUsers = users.map((user) => ({
    ...user,
    active: typeof user.active === 'boolean' ? user.active : true,
  }));
  const migratedContents = contents.map((content) => migrateContentAuthor(content, usersById));

  await targetUsers.createIndex({ email: 1 }, { unique: true });
  await targetContents.createIndex({ 'author.userId': 1, updatedAt: -1 });
  await targetContents.createIndex({ status: 1, submittedAt: 1 });
  await targetAuditLogs.createIndex({ entityType: 1, entityId: 1, at: 1 });
  await targetAuditLogs.createIndex({ 'actor.userId': 1, at: -1 });

  try {
    if (migratedUsers.length) {
      await targetUsers.insertMany(migratedUsers);
    }
    if (migratedContents.length) {
      await targetContents.insertMany(migratedContents);
    }
    if (auditLogs.length) {
      await targetAuditLogs.insertMany(auditLogs);
    }
  } catch (error) {
    await Promise.all([
      targetUsers.deleteMany({ _id: { $in: migratedUsers.map((user) => user._id) } }),
      targetContents.deleteMany({ _id: { $in: migratedContents.map((content) => content._id) } }),
      targetAuditLogs.deleteMany({ _id: { $in: auditLogs.map((entry) => entry._id) } }),
    ]);
    throw error;
  }

  const [copiedUsers, copiedContents, copiedAuditLogs] = await Promise.all([
    targetUsers.countDocuments(),
    targetContents.countDocuments(),
    targetAuditLogs.countDocuments(),
  ]);
  console.log(`Copied ${copiedUsers} users, ${copiedContents} contents, and ${copiedAuditLogs} audit logs to ${targetDatabase}.`);
  console.log('The source database was left unchanged as a backup.');
}

async function migrate() {
  if (!process.env.MONGO_URI || !process.env.MONGO_URI.startsWith('mongodb+srv://')) {
    throw new Error('MONGO_URI must be a MongoDB Atlas connection string');
  }

  const sourceUrl = new URL(process.env.MONGO_URI);
  const sourceDatabase = decodeURIComponent(sourceUrl.pathname.slice(1));
  const source = await mongoose.createConnection(process.env.MONGO_URI).asPromise();
  let target = source;

  try {
    const users = await source.collection('users').find({}).toArray();
    const contents = await source.collection('contents').find({}).toArray();
    const auditLogs = await source.collection('audit_logs').find({}).toArray();
    const usersById = mapUsers(users);

    if (sourceDatabase === targetDatabase) {
      for (const content of contents) {
        migrateContentAuthor(content, usersById);
      }
      await migrateInPlace(source, users, contents, usersById);
      console.log(`Migrated ${users.length} users and ${contents.length} contents in ${targetDatabase}.`);
      return;
    }

    const targetUrl = new URL(process.env.MONGO_URI);
    targetUrl.pathname = `/${targetDatabase}`;
    target = await mongoose.createConnection(targetUrl.toString()).asPromise();
    await copyToTarget(target, users, contents, auditLogs, usersById);
    console.log(`Update MONGO_URI to use the ${targetDatabase} database before starting the API.`);
  } finally {
    if (target !== source) {
      await target.close();
    }
    await source.close();
  }
}

migrate().catch((error) => {
  console.error('Schema migration failed:', error.message);
  process.exitCode = 1;
});
