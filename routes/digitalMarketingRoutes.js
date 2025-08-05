// routes/digitalMarketingRoutes.js
const express = require('express');
const router = express.Router();
const digitalMarketingController = require('../controllers/digitalMarketingController');

// =============================================================================
// WEBHOOK ENDPOINTS (No authentication for external webhooks)
// =============================================================================

// Matomo SEO Webhooks
router.post('/webhook/matomo', digitalMarketingController.matomoWebhook);

// Social Media Webhooks
router.get('/webhook/facebook/verify', digitalMarketingController.verifyFacebookWebhook);
router.post('/webhook/facebook', digitalMarketingController.facebookLeadWebhook);

router.post('/webhook/instagram', digitalMarketingController.instagramLeadWebhook);

router.post('/webhook/linkedin/verify', digitalMarketingController.verifyLinkedInWebhook);
router.post('/webhook/linkedin', digitalMarketingController.linkedinLeadWebhook);

// n8n Integration Webhooks (FIXED)
router.post('/webhook/n8n', digitalMarketingController.n8nWebhook);

// Test webhook for development
router.post('/webhook/test', digitalMarketingController.testWebhook);

// =============================================================================
// AUTHENTICATED ENDPOINTS
// =============================================================================

const userMiddleware = require('../middlewares/UserCheck');

// Analytics and Reporting
router.get('/analytics/stats', digitalMarketingController.getDigitalMarketingStats);
router.get('/analytics/attribution', userMiddleware, digitalMarketingController.getAttributionReport);

// Lead Scoring Management
router.put('/scoring/update/:leadId', userMiddleware, digitalMarketingController.updateLeadScore);
router.post('/scoring/recalculate', userMiddleware, digitalMarketingController.recalculateLeadScores);

// Digital Sources Management
router.get('/sources/list', userMiddleware, digitalMarketingController.getDigitalSources);

// =============================================================================
// NEW API ENDPOINTS (Added for SEO Analytics & Lead Generation)
// =============================================================================

// SEO Analytics Routes
router.get('/seo-analytics', digitalMarketingController.getSEOAnalytics);
router.get('/matomo/test-connection', digitalMarketingController.testMatomoConnection);

// Lead Generation Routes (we'll add more later)
router.get('/lead-generation-data', digitalMarketingController.getLeadGenerationData);

module.exports = router;