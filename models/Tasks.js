const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema({
  // Original fields
  owner: { type: String, required: true },
  subject: { type: String, required: true },
  dueDate: { type: Date, required: true },
  contact: { type: String },
  status: { 
    type: String, 
    enum: ['New', 'Processing', 'In Feedback', 'Completed', 'Rejected'],
    default: "New" 
  },
  priority: { 
    type: String, 
    enum: ['Low', 'Normal', 'High', 'Urgent'],
    default: "Normal" 
  },
  description: { type: String },

  // Enhanced fields for 365-style functionality
  assignedTo: { 
    type: String, // Manual name input
    default: ""
  },
  createdBy: { 
    type: String, // Manual name input 
    default: ""
  },
  
  // File attachments
  attachments: [{
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    path: { type: String, required: true },
    size: { type: Number },
    mimetype: { type: String },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: String } // Manual name
  }],

  // Comments system
  comments: [{
    user: { type: String, required: true }, // Manual name
    comment: { type: String, required: true },
    createdAt: { type: Date, default: Date.now }
  }],

  // Additional features
  tags: [{ type: String }],
  estimatedHours: { type: Number, min: 0 },
  actualHours: { type: Number, min: 0, default: 0 },
  
  // Progress tracking
  progress: { type: Number, min: 0, max: 100, default: 0 },
  
  // Dates
  startDate: { type: Date },
  completedDate: { type: Date },
  
  // Additional metadata
  isUrgent: { type: Boolean, default: false },
  isBlocked: { type: Boolean, default: false },
  blockedReason: { type: String },

}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for task age
taskSchema.virtual('taskAge').get(function() {
  return Math.floor((new Date() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Virtual for overdue status
taskSchema.virtual('isOverdue').get(function() {
  return new Date() > this.dueDate && this.status !== 'Completed';
});

// Index for better performance
taskSchema.index({ status: 1, priority: 1, dueDate: 1 });
taskSchema.index({ assignedTo: 1, createdBy: 1 });
taskSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Task', taskSchema);