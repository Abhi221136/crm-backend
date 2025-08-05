const mongoose = require('mongoose');

const taskEnhancedSchema = new mongoose.Schema({
  // Original fields (same as before)
  owner: { type: String, required: true },
  subject: { type: String, required: true },
  dueDate: { type: Date, required: true },
  contact: { type: String },
  status: { type: String, default: "Not Started" },
  priority: { type: String, default: "Normal" },
  description: { type: String },
  
  // NEW Enhanced fields
  assignee: { type: String },
  startDate: { type: Date },
  estimatedHours: { type: Number },
  progress: { type: Number, default: 0, min: 0, max: 100 },
  
  // Tags and labels
  tags: [{ type: String }],
  
  // File attachments
  attachments: [{
    id: { type: String, required: true },
    name: { type: String, required: true },
    originalName: { type: String, required: true },
    url: { type: String, required: true },
    size: { type: Number, required: true },
    type: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now }
  }],
  
  // Subtasks
  subtasks: [{
    id: { type: String, required: true },
    title: { type: String, required: true },
    completed: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now }
  }],
  
  // Comments
  comments: [{
    id: { type: String, required: true },
    text: { type: String, required: true },
    author: { type: String, required: true },
    timestamp: { type: Date, default: Date.now }
  }]
}, { 
  timestamps: true 
});

// Index for better performance
taskEnhancedSchema.index({ owner: 1, status: 1 });
taskEnhancedSchema.index({ dueDate: 1 });
taskEnhancedSchema.index({ tags: 1 });

module.exports = mongoose.model('TaskEnhanced', taskEnhancedSchema);