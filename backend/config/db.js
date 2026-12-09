const mongoose = require('mongoose');

async function connectDB() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    throw new Error('MONGO_URI must be set');
  }
  if (!uri.startsWith('mongodb+srv://')) {
    throw new Error('MONGO_URI must be a MongoDB Atlas connection string');
  }

  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}

module.exports = connectDB;
