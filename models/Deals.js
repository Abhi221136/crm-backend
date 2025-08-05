const mongoose = require('mongoose');

const dealSchema = new mongoose.Schema({
  // Basic deal information
  name: { type: String, required: true },
  dealOwner: { type: String, required: true },
  contact: { type: String },
  company: { type: String },
  
  // Deal specifics
  type: { 
    type: String, 
    enum: ['New Deal', 'Existing Deal', 'Renewal', 'Upsell'],
    default: 'New Deal'
  },
  stage: { 
    type: String, 
    enum: ['Prospect', 'Qualified', 'Proposal', 'Review', 'Closed Won', 'Closed Lost'],
    default: 'Prospect'
  },
  
  // Financial details
  value: { type: Number, min: 0, default: 0 },
  probability: { type: Number, min: 0, max: 100, default: 0 },
  
  // Dates
  closingDate: { type: Date, required: true },
  startDate: { type: Date },
  actualCloseDate: { type: Date },
  
  // Lead source and details
  source: { 
    type: String, 
    enum: ['Cold Call', 'Employee Referral', 'Advertisement', 'External Referral', 'Online Source', 'Web Research', 'Other'],
    default: 'Cold Call'
  },
  description: { type: String },
  
  // Contact details
  email: { type: String },
  phone: { type: String },
  
  // File attachments
  attachments: [{
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    path: { type: String, required: true },
    size: { type: Number },
    mimetype: { type: String },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: String }
  }],

  // Notes/Comments system
  notes: [{
    user: { type: String, required: true },
    note: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }],

  // Additional tracking
  tags: [{ type: String }],
  priority: { 
    type: String, 
    enum: ['Low', 'Normal', 'High', 'Critical'],
    default: 'Normal'
  },
  
  // Deal metadata
  isHot: { type: Boolean, default: false },
  isLost: { type: Boolean, default: false },
  lostReason: { type: String },
  
  // Activity tracking
  lastContactDate: { type: Date },
  nextFollowUp: { type: Date },
  
  // Revenue tracking
  forecastValue: { type: Number, default: 0 },
  actualValue: { type: Number, default: 0 },

}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for deal age
dealSchema.virtual('dealAge').get(function() {
  return Math.floor((new Date() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Virtual for overdue status
dealSchema.virtual('isOverdue').get(function() {
  return new Date() > this.closingDate && !['Closed Won', 'Closed Lost'].includes(this.stage);
});

// Virtual for weighted value (value * probability)
dealSchema.virtual('weightedValue').get(function() {
  return (this.value * this.probability) / 100;
});

// Index for better performance
dealSchema.index({ stage: 1, priority: 1, closingDate: 1 });
dealSchema.index({ dealOwner: 1, company: 1 });
dealSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Deal', dealSchema);