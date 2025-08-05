const User = require('../models/User');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const passport = require('passport');
const sendEmail = require('../utils/sendEmail');
const generateToken = require('../utils/generateToken');
 const { OAuth2Client } = require('google-auth-library');
 const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Send OTP
exports.sendOtp = async (req, res) => {
  const { email } = req.body;
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  let user = await User.findOne({ email });
  if (!user) user = new User({ email });
  user.otp = otp;
  await user.save();
  await sendEmail(email, otp);
  res.json({ success: true, message: 'OTP sent to email' });
};


// Verify OTP
exports.verifyOtp = async (req, res) => {
  const { email, otp } = req.body;
  const user = await User.findOne({ email });
  if (user && user.otp === otp) {
    user.isVerified = true;
    user.otp = null;
    await user.save();
    res.json({ success: true, message: 'OTP verified' });
  } else {
    res.status(400).json({ success: false, message: 'Invalid OTP' });
  }
};

exports.googleRedirect = (req, res) => {
  const user = req.user;
  const token = generateToken(user._id);
  res.redirect(`http://localhost:5173/google-success?token=${token}&email=${user.email}`);
};

// Set Password
exports.setPassword = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email, isVerified: true });
  if (!user) return res.status(400).json({ error: 'User not verified' });

  
  user.password = await bcrypt.hash(password, 10);
  await user.save();

  const token = generateToken(user._id);
  res.json({ success: true,token, user: {  email: user.email } });
};

// Google Login
// exports.googleLogin = async (req, res) => {
//   const { tokenId } = req.body;
//   const ticket = await client.verifyIdToken({
//     idToken: tokenId,
//     audience: process.env.GOOGLE_CLIENT_ID,
//   });

//   const { email, name, picture, sub } = ticket.getPayload();

//   let user = await User.findOne({ email });
//   if (!user) {
//     user = new User({ email, name, picture, isVerified: true, googleId: sub });
//     await user.save();
//   }

//   const token = generateToken(user._id);
//   res.json({ token, user: { name: user.name, email: user.email, picture } });
// };
exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });
  if (!user) return res.status(400).json({ message: 'Invalid credentials' });

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

  const token = generateToken(user._id);
  res.json({ token, user: { email: user.email }, message:'user logged in' });
};
