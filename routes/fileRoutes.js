const express = require('express');
const router = express.Router();

// Middleware imports - folder name consistent kar diya
const { upload, handleUploadError } = require('../middlewares/uploadMiddleware');
const userMiddleware = require('../middlewares/UserCheck'); // 'middleware' se 'middlewares' kar diya
const { 
  uploadFiles, 
  deleteFile, 
  getFile, 
  downloadFile 
} = require('../controllers/fileController');

// Route 1: Multiple files upload karne ke liye
router.post('/upload', 
  userMiddleware,           // pehle user check karega
  upload.array('files', 5), // maximum 5 files upload kar sakte ho
  handleUploadError,        // agar upload me error aaye to handle karega
  uploadFiles              // finally files upload karega
);

// Route 2: File ki information lene ke liye
router.get('/info/:filename', 
  userMiddleware,  // user authorized hai ya nahi check karega
  getFile         // file info return karega
);

// Route 3: File download karne ke liye  
router.get('/download/:filename', 
  userMiddleware,   // user check
  downloadFile     // file download karega
);

// Route 4: File delete karne ke liye
router.delete('/:filename', 
  userMiddleware,  // user check
  deleteFile      // file delete karega
);

module.exports = router;