const express = require('express');
const router = express.Router();
const meetingController = require('../controllers/meetingController');
const userMiddleware = require('../middlewares/UserCheck');

router.use(userMiddleware);

router.post('/createMeeting', meetingController.createMeeting);
router.get('/getAllMeetings', meetingController.getAllMeetings);
router.get('/getMeeting/:id', meetingController.getMeetingById);
router.put('/updateMeeting/:id', meetingController.updateMeeting);
router.delete('/deleteMeeting/:id', meetingController.deleteMeeting);

module.exports = router;
