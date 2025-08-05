// models/Analytics.js
const mongoose = require('mongoose');

const analyticsSchema = new mongoose.Schema({
  source: {
    type: String,
    required: true,
    enum: ['matomo', 'google_analytics', 'facebook', 'manual']
  },
  dataType: {
    type: String,
    required: true,
    enum: ['seo', 'social', 'traffic', 'conversion']
  },
  date: {
    type: Date,
    required: true
  },
  period: {
    type: String,
    enum: ['day', 'week', 'month', 'year'],
    default: 'day'
  },
  metrics: {
    visitors: {
      type: Number,
      default: 0
    },
    uniqueVisitors: {
      type: Number,
      default: 0
    },
    pageViews: {
      type: Number,
      default: 0
    },
    organicTraffic: {
      type: Number,
      default: 0
    },
    conversions: {
      type: Number,
      default: 0
    },
    bounceRate: {
      type: Number,
      default: 0
    }
  },
  rawData: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Analytics', analyticsSchema);