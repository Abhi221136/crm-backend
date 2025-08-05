const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
  },
  phone: {
    type: String,
    default: ''
  },
  owner: {
    type: String,
    default: ''
  },
  source: {
    type: String,
    default: 'Online',
    enum: ['Online', 'Facebook', 'Instagram', 'LinkedIn', 'Google Ads', 'SEO', 'Matomo', 'n8n Webhook', 'Manual', 'Import', 'WhatsApp', 'Email Campaign']
  },
  status: {
    type: String,
    enum: ['New', 'Processing', 'Close-by', 'Confirm', 'Cancel'],
    default: 'New'
  },
  company: {
    type: String,
    default: ''
  },
  label: {
    type: String,
    default: ''
  },
  reference: {
    type: String,
    default: ''
  },
  address: {
    type: String,
    default: ''
  },
  notes: {
    type: String,
    default: ''
  },
  
  // User tracking fields
  createdBy: {
    type: String,
    default: ''
  },
  assignedTo: {
    type: String,
    default: ''
  },
  
  // Activity tracking
  lastContactDate: {
    type: Date,
    default: Date.now
  },
  priority: {
    type: String,
    enum: ['Low', 'Medium', 'High', 'Urgent'],
    default: 'Medium'
  },

  // DIGITAL MARKETING INTEGRATION FIELDS
  // Source tracking for digital marketing
  digitalSource: {
    platform: {
      type: String,
      enum: ['facebook', 'instagram', 'linkedin', 'google', 'matomo', 'n8n', 'organic', 'direct'],
      default: 'direct'
    },
    campaign: {
      type: String,
      default: ''
    },
    adSet: {
      type: String,
      default: ''
    },
    formId: {
      type: String,
      default: ''
    },
    utm_source: String,
    utm_medium: String,
    utm_campaign: String,
    utm_term: String,
    utm_content: String,
    
    // Social media specific
    social_media_id: String, // Facebook/Instagram lead ID
    social_form_name: String,
    
    // Matomo specific
    matomo_visitor_id: String,
    matomo_page_url: String,
    matomo_referrer: String,
    
    // n8n workflow specific
    workflow_id: String,
    workflow_name: String,
    trigger_source: String
  },

  // Lead scoring and qualification
  leadScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  qualification: {
    budget: String,
    timeline: String,
    authority: String,
    need: String,
    pain_points: [String]
  },

  // Consent and GDPR compliance
  consent: {
    marketing_emails: { type: Boolean, default: false },
    sms_marketing: { type: Boolean, default: false },
    data_processing: { type: Boolean, default: true },
    consent_date: { type: Date, default: Date.now },
    ip_address: String,
    user_agent: String
  },

  // Geolocation data
  location: {
    city: String,
    state: String,
    country: String,
    timezone: String,
    ip_address: String
  },
  
  // Communication history (existing)
  communications: [{
    type: {
      type: String,
      enum: ['call', 'email', 'whatsapp', 'sms', 'meeting', 'note', 'followup', 'automated_email', 'social_message']
    },
    content: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    createdBy: String,
    followUpDate: Date,
    isFollowUp: { type: Boolean, default: false },
    // Digital marketing specific
    automation_triggered: { type: Boolean, default: false },
    workflow_id: String
  }],
  
  // Stage history for tracking status changes (existing)
  stageHistory: [{
    stage: String,
    changedAt: {
      type: Date,
      default: Date.now
    },
    changedBy: String,
    action: String,
    // Digital marketing context
    triggered_by_automation: { type: Boolean, default: false },
    workflow_context: String
  }],

  // Integration metadata
  integrationData: {
    last_sync_date: { type: Date, default: Date.now },
    sync_status: {
      type: String,
      enum: ['synced', 'pending', 'failed'],
      default: 'synced'
    },
    external_ids: {
      facebook_lead_id: String,
      instagram_lead_id: String,
      linkedin_lead_id: String,
      google_ads_conversion_id: String,
      matomo_visitor_id: String,
      n8n_execution_id: String
    },
    webhook_received_at: Date,
    processing_status: {
      type: String,
      enum: ['new', 'processing', 'processed', 'failed'],
      default: 'new'
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual field for followUps (existing)
leadSchema.virtual('followUps').get(function() {
  return this.communications
    .filter(comm => comm.isFollowUp === true)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .map(comm => ({
      date: comm.followUpDate || comm.timestamp,
      note: comm.content,
      createdBy: comm.createdBy,
      createdAt: comm.timestamp
    }));
});

// Virtual field for history (existing)
leadSchema.virtual('history').get(function() {
  return this.stageHistory
    .sort((a, b) => new Date(b.changedAt) - new Date(a.changedAt))
    .map(stage => ({
      date: stage.changedAt,
      action: stage.action || `Status changed to ${stage.stage}`,
      user: stage.changedBy
    }));
});

// NEW: Virtual for digital marketing attribution
leadSchema.virtual('attribution').get(function() {
  const digital = this.digitalSource;
  if (!digital || !digital.platform) return 'Direct';
  
  let attribution = digital.platform.charAt(0).toUpperCase() + digital.platform.slice(1);
  if (digital.campaign) attribution += ` - ${digital.campaign}`;
  if (digital.utm_source) attribution += ` (${digital.utm_source})`;
  
  return attribution;
});

// Pre-save middleware - Enhanced for digital marketing
leadSchema.pre('save', function(next) {
  // Sync assignedTo with owner (existing)
  if (!this.assignedTo && this.owner) {
    this.assignedTo = this.owner;
  }
  
  // Update lastContactDate when status changes (existing)
  if (this.isModified('status')) {
    this.lastContactDate = new Date();
  }
  
  // Set source based on digital platform
  if (this.digitalSource && this.digitalSource.platform && !this.source) {
    const platformMap = {
      'facebook': 'Facebook',
      'instagram': 'Instagram', 
      'linkedin': 'LinkedIn',
      'google': 'Google Ads',
      'matomo': 'SEO',
      'n8n': 'n8n Webhook'
    };
    this.source = platformMap[this.digitalSource.platform] || 'Online';
  }
  
  // Auto-calculate lead score based on digital engagement
  if (this.isNew || this.isModified('digitalSource') || this.isModified('communications')) {
    this.leadScore = this.calculateLeadScore();
  }
  
  // CRITICAL: Add initial history entry for new leads (existing)
  if (this.isNew && (!this.stageHistory || this.stageHistory.length === 0)) {
    this.stageHistory = [{
      stage: this.status || 'New',
      changedBy: this.createdBy || 'System',
      changedAt: new Date(),
      action: this.digitalSource && this.digitalSource.platform 
        ? `Lead Created from ${this.digitalSource.platform}` 
        : 'Lead Created'
    }];
  }
  
  // Update integration sync status
  this.integrationData.last_sync_date = new Date();
  
  next();
});

// NEW: Calculate lead score method
leadSchema.methods.calculateLeadScore = function() {
  let score = 0;
  
  // Base score for complete profile
  if (this.name) score += 10;
  if (this.email) score += 15;
  if (this.phone) score += 10;
  if (this.company) score += 10;
  
  // Digital source scoring
  if (this.digitalSource) {
    const platformScores = {
      'linkedin': 15, // Higher quality leads
      'google': 12,   // Intent-based
      'facebook': 8,  // Social engagement
      'instagram': 6, // Visual engagement
      'matomo': 10,   // Organic interest
      'n8n': 5       // Automated
    };
    score += platformScores[this.digitalSource.platform] || 0;
    
    // Campaign engagement bonus
    if (this.digitalSource.campaign) score += 5;
    if (this.digitalSource.utm_source) score += 3;
  }
  
  // Communication activity bonus
  const recentCommunications = this.communications.filter(
    comm => new Date() - new Date(comm.timestamp) < 7 * 24 * 60 * 60 * 1000
  );
  score += Math.min(recentCommunications.length * 3, 15);
  
  // Consent compliance bonus
  if (this.consent && this.consent.marketing_emails) score += 5;
  
  return Math.min(score, 100); // Cap at 100
};

// Enhanced communication method for digital marketing
leadSchema.methods.addDigitalCommunication = function(type, content, createdBy, automationData = {}) {
  this.communications.push({
    type,
    content,
    createdBy: createdBy || 'System',
    timestamp: new Date(),
    isFollowUp: false,
    automation_triggered: automationData.isAutomated || false,
    workflow_id: automationData.workflowId || ''
  });
  
  // Add to history
  this.stageHistory.push({
    stage: this.status,
    changedBy: createdBy || 'System',
    changedAt: new Date(),
    action: `${type} communication added${automationData.isAutomated ? ' (automated)' : ''}`,
    triggered_by_automation: automationData.isAutomated || false,
    workflow_context: automationData.workflowId || ''
  });
  
  this.lastContactDate = new Date();
  return this.save();
};

// Enhanced indexes for digital marketing queries
leadSchema.index({ createdAt: -1 });
leadSchema.index({ status: 1 });
leadSchema.index({ owner: 1 });
leadSchema.index({ assignedTo: 1 });
leadSchema.index({ 'digitalSource.platform': 1 });
leadSchema.index({ 'digitalSource.campaign': 1 });
leadSchema.index({ leadScore: -1 });
leadSchema.index({ 'integrationData.external_ids.facebook_lead_id': 1 });
leadSchema.index({ 'integrationData.external_ids.instagram_lead_id': 1 });
leadSchema.index({ 'integrationData.external_ids.linkedin_lead_id': 1 });
leadSchema.index({ 'integrationData.sync_status': 1 });

// Static methods for digital marketing analytics
leadSchema.statics.getDigitalMarketingStats = async function() {
  const stats = await this.aggregate([
    {
      $group: {
        _id: '$digitalSource.platform',
        count: { $sum: 1 },
        avgScore: { $avg: '$leadScore' },
        conversions: {
          $sum: {
            $cond: [{ $in: ['$status', ['Confirm', 'Close-by']] }, 1, 0]
          }
        }
      }
    },
    {
      $project: {
        platform: '$_id',
        count: 1,
        avgScore: { $round: ['$avgScore', 2] },
        conversions: 1,
        conversionRate: {
          $round: [{ $multiply: [{ $divide: ['$conversions', '$count'] }, 100] }, 2]
        }
      }
    }
  ]);
  
  return stats;
};

// Existing methods (keep all existing methods)
leadSchema.methods.addCommunication = function(type, content, createdBy) {
  this.communications.push({
    type,
    content,
    createdBy: createdBy || 'System',
    timestamp: new Date(),
    isFollowUp: false
  });
  
  this.stageHistory.push({
    stage: this.status,
    changedBy: createdBy || 'System',
    changedAt: new Date(),
    action: `${type} communication added`
  });
  
  this.lastContactDate = new Date();
  return this.save();
};

leadSchema.methods.addFollowUp = function(note, followUpDate, createdBy) {
  this.communications.push({
    type: 'followup',
    content: note,
    createdBy: createdBy || 'System',
    timestamp: new Date(),
    followUpDate: new Date(followUpDate),
    isFollowUp: true
  });
  
  this.stageHistory.push({
    stage: this.status,
    changedBy: createdBy || 'System',
    changedAt: new Date(),
    action: `Follow-up added: ${note}`
  });
  
  this.lastContactDate = new Date();
  return this.save();
};

leadSchema.methods.changeStatus = function(newStatus, userId) {
  const oldStatus = this.status;
  
  this.stageHistory.push({
    stage: oldStatus,
    changedBy: userId || 'System',
    changedAt: new Date(),
    action: `Status changed from ${oldStatus} to ${newStatus}`
  });
  
  this.status = newStatus;
  this.lastContactDate = new Date();
  
  return this.save();
};

module.exports = mongoose.model('Lead', leadSchema);