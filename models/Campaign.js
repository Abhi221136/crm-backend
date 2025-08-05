
const mongoose = require('mongoose');

const campaignSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  platform: {
    type: String,
    required: true,
    enum: ['Google Ads', 'Facebook Ads', 'Instagram Ads', 'LinkedIn Ads', 'Email Marketing', 'SEO', 'Organic']
  },
  status: {
    type: String,
    enum: ['Active', 'Paused', 'Completed', 'Draft'],
    default: 'Draft'
  },
  description: {
    type: String,
    default: ''
  },
  targetAudience: {
    type: String,
    default: ''
  },
  keywords: [{
    type: String,
    trim: true
  }],
  budget: {
    allocated: {
      type: Number,
      default: 0
    },
    spent: {
      type: Number,
      default: 0
    }
  },
  startDate: {
    type: Date,
    default: Date.now
  },
  endDate: {
    type: Date
  },
  metrics: {
    leads: {
      type: Number,
      default: 0
    },
    conversions: {
      type: Number,
      default: 0
    }
  },
  createdBy: {
    type: String,
    required: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Campaign', campaignSchema);