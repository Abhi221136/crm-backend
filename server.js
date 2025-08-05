const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const connectDB = require("./conifg/db");
const passport = require('passport');
const session = require('express-session');
require('./conifg/passport.js');

dotenv.config();
connectDB();

const app = express();

// CORS configuration
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Session and Passport configuration
app.use(session({ secret: 'secret', resave: false, saveUninitialized: false }));
app.use(passport.initialize());
app.use(passport.session());

// =============================================================================
// EXISTING ROUTES (ALL WORKING)
// =============================================================================

// Lead routes
const leadRoutes = require('./routes/leadRoutes');
app.use('/api/leads', leadRoutes);

// Auth routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/auth', require('./routes/authRoutes'));

// Deal routes
const dealRoutes = require('./routes/dealRoutes');
app.use('/api/deals', dealRoutes);

// Meeting routes
const meetingRoutes = require('./routes/meetingRoutes.js');
app.use('/api/meetings', meetingRoutes);

// Task routes
const taskRoutes = require('./routes/taskRoutes');
app.use('/api/tasks', taskRoutes);

// File routes
const fileRoutes = require('./routes/fileRoutes');
app.use('/api/files', fileRoutes);

// Email template routes
const emailTemplateRoutes = require('./routes/emailTemplateRoutes');
app.use('/api/email-templates', emailTemplateRoutes);

// =============================================================================
// DIGITAL MARKETING ROUTES
// =============================================================================

const digitalMarketingRoutes = require('./routes/digitalMarketingRoutes');
app.use('/api/digital-marketing', digitalMarketingRoutes);

// =============================================================================
// BASIC HEALTH CHECK ENDPOINTS
// =============================================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    message: 'CRM Server is running',
    version: '1.0.0'
  });
});

app.get('/api/digital-marketing/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    integrations: {
      matomo: !!process.env.MATOMO_URL,
      facebook: !!process.env.FACEBOOK_APP_ID,
      instagram: !!process.env.INSTAGRAM_ACCESS_TOKEN,
      linkedin: !!process.env.LINKEDIN_CLIENT_ID,
      n8n: !!process.env.N8N_WEBHOOK_URL
    },
    environment: process.env.NODE_ENV || 'development',
    webhooks: {
      matomo: `${req.protocol}://${req.get('host')}/api/digital-marketing/webhook/matomo`,
      facebook: `${req.protocol}://${req.get('host')}/api/digital-marketing/webhook/facebook`,
      instagram: `${req.protocol}://${req.get('host')}/api/digital-marketing/webhook/instagram`,
      linkedin: `${req.protocol}://${req.get('host')}/api/digital-marketing/webhook/linkedin`,
      n8n: `${req.protocol}://${req.get('host')}/api/digital-marketing/webhook/n8n`,
      test: `${req.protocol}://${req.get('host')}/api/digital-marketing/webhook/test`
    }
  });
});

// =============================================================================
// ERROR HANDLING MIDDLEWARE
// =============================================================================

app.use((error, req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    res.status(500).json({ error: 'Internal server error' });
  } else {
    res.status(500).json({ 
      error: error.message,
      stack: error.stack 
    });
  }
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    availableRoutes: [
      '/api/health',
      '/api/leads',
      '/api/deals', 
      '/api/meetings',
      '/api/tasks',
      '/api/files',
      '/api/email-templates',
      '/api/digital-marketing'
    ]
  });
});

// =============================================================================
// SERVER START
// =============================================================================

const PORT = process.env.PORT || 8080;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 CRM Backend ready!`);
  console.log(`🔗 Test URLs:`);
  console.log(`   - Health: http://localhost:${PORT}/api/health`);
  console.log(`   - SEO: http://localhost:${PORT}/api/digital-marketing/seo-analytics`);
  console.log(`   - Leads: http://localhost:${PORT}/api/digital-marketing/lead-generation-data`);
  console.log(`   - Matomo Test: http://localhost:${PORT}/api/digital-marketing/matomo/test-connection`);
});