const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User');
const dotenv =  require("dotenv");

dotenv.config();

// Debug logs add karo
console.log('Google Client ID:', process.env.GOOGLE_CLIENT_ID);
console.log('Google Client Secret:', process.env.GOOGLE_CLIENT_SECRET);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  const user = await User.findById(id);
  done(null, user);
});

passport.use(
  new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: "http://localhost:8080/auth/google/calendar/callback", // Fixed port
    scope: ['profile', 'email', 'https://www.googleapis.com/auth/calendar'],
    passReqToCallback: true,
  },
 async (req, accessToken, refreshToken, profile, done) => {
    const { email, name, picture } = profile._json;
    let user = await User.findOne({ email });
    if (!user) {
      user = new User({ email, name, isVerified: true, googleId: profile.id });
      await user.save();
    }
    done(null, user);
  })
);