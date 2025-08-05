const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, required: true, unique: true },
  password: String,
  isVerified: { type: Boolean, default: false },
  otp: String,
  googleId: String,
  picture: String,
  
  // Google OAuth fields for Calendar integration
  accessToken: String,
  refreshToken: String,        // NEW - refresh token for renewing access
  tokenExpiry: Date,          // NEW - when access token expires
}, { timestamps: true });      // NEW - adds createdAt and updatedAt automatically

module.exports = mongoose.model('User', userSchema);