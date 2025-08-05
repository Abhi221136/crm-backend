const express = require('express');
const router = express.Router();
const passport = require('passport');
const axios = require('axios');
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const userMiddleware = require('../middlewares/UserCheck');

const {
  sendOtp,
  verifyOtp,
  setPassword,
  login,
  googleRedirect,
  //googleLogin
} = require('../controllers/authController');

// Existing Google OAuth (for login)
router.get(
  '/google',
  passport.authenticate('google', {
    scope: ['profile', 'email'],
    prompt: 'select_account consent', // this forces Google to show the consent screen
  })
);
router.get('/google/callback', passport.authenticate('google', { session: false }), googleRedirect);

// NEW - Google Calendar OAuth (separate for calendar access)
router.get('/google/calendar', (req, res) => {
  const googleCalendarAuthURL = `https://accounts.google.com/o/oauth2/v2/auth?` +
    `client_id=${process.env.GOOGLE_CLIENT_ID}&` +
    `redirect_uri=${process.env.GOOGLE_REDIRECT_URI}&` +
    `response_type=code&` +
    `scope=openid email profile https://www.googleapis.com/auth/calendar&` +
    `access_type=offline&` +
    `prompt=consent`;
  
  console.log("Redirecting to Google Calendar OAuth:", googleCalendarAuthURL);
  res.redirect(googleCalendarAuthURL);
});

// NEW - Google Calendar OAuth Callback
router.get('/google/calendar/callback', async (req, res) => {
  try {
    const { code, state } = req.query;
    console.log("Google Calendar callback received with code:", code ? "Yes" : "No");

    if (!code) {
      return res.redirect(`${process.env.CLIENT_URL}/meetings?error=no_code`);
    }

    // Exchange code for tokens
    console.log("Exchanging code for calendar tokens...");
    const tokenResponse = await axios.post('https://oauth2.googleapis.com/token', {
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    });

    const { access_token, refresh_token, expires_in } = tokenResponse.data;
    console.log("Calendar tokens received successfully");

    // Get user info from Google
    const userResponse = await axios.get('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${access_token}`,
      },
    });

    const { id: googleId, email, name } = userResponse.data;
    console.log("Google user info:", { email, name });

    // Find or create user
    let user = await User.findOne({ email });
    
    if (!user) {
      console.log("Creating new user for calendar...");
      user = new User({
        name,
        email,
        googleId,
        accessToken: access_token,
        refreshToken: refresh_token,
        tokenExpiry: new Date(Date.now() + expires_in * 1000),
        isVerified: true, // Google users are auto-verified
      });
    } else {
      console.log("Updating existing user with calendar tokens...");
      // Update existing user with Google Calendar tokens
      user.googleId = googleId;
      user.accessToken = access_token;
      user.refreshToken = refresh_token;
      user.tokenExpiry = new Date(Date.now() + expires_in * 1000);
    }

    await user.save();
    console.log("User saved successfully with calendar access");

    // Generate JWT token for your app
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    // Redirect to frontend with success
    res.redirect(`${process.env.CLIENT_URL}/meetings?token=${token}&google_connected=true`);

  } catch (error) {
    console.error('Google Calendar OAuth error:', error.response?.data || error.message);
    res.redirect(`${process.env.CLIENT_URL}/meetings?error=oauth_failed`);
  }
});

// NEW - Check Google Calendar Connection Status
router.get('/google/calendar/status', userMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isConnected = !!(user.accessToken && user.refreshToken);
    const isExpired = user.tokenExpiry ? new Date() > new Date(user.tokenExpiry) : true;

    res.json({
      googleConnected: isConnected,
      tokenExpired: isExpired,
      email: user.email,
      name: user.name,
      canRefresh: !!user.refreshToken
    });

  } catch (error) {
    console.error('Error checking Google calendar status:', error);
    res.status(500).json({ error: error.message });
  }
});

// NEW - Disconnect Google Calendar
router.post('/google/calendar/disconnect', userMiddleware, async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.userId, {
      $unset: {
        accessToken: 1,
        refreshToken: 1,
        tokenExpiry: 1,
        // Keep googleId for login purposes
      }
    });

    res.json({ message: 'Google Calendar disconnected successfully' });
  } catch (error) {
    console.error('Error disconnecting Google calendar:', error);
    res.status(500).json({ error: error.message });
  }
});

// Existing routes
router.post('/send-otp', sendOtp);
router.post('/verify-otp', verifyOtp);
router.post('/set-password', setPassword);

//login
router.post('/login', login);
//router.post('/google-login', googleLogin);

module.exports = router;