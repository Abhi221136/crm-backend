const Meeting = require('../models/Meeting');
const User = require('../models/User');
const axios = require('axios'); // ADD THIS IMPORT

// Create Meeting with Google Calendar Integration
exports.createMeeting = async (req, res) => {
  try {
    const { title, type, from, to, contact, host, status, meetLink } = req.body;
    
    // Get logged-in user to get their accessToken
    const user = await User.findById(req.userId);
    console.log("User fetched from DB:", user);

    if (!user) {
      return res.status(404).json({ error: "User not found." });
    }

    // Check if user has Google access token
    if (!user.accessToken) {
      return res.status(403).json({ 
        error: "Google Calendar not connected. Please connect your Google account first.",
        action: "GOOGLE_AUTH_REQUIRED"
      });
    }

    // Check if access token is expired and refresh if needed
    let currentAccessToken = user.accessToken;
    
    try {
      // Try to refresh token if expired
      if (user.refreshToken && user.tokenExpiry && new Date() > new Date(user.tokenExpiry)) {
        console.log("Access token expired, refreshing...");
        currentAccessToken = await refreshGoogleToken(user);
      }

      // Create Google Calendar event with Meet link
      const event = {
        summary: title,
        description: `Meeting Type: ${type}\nHost: ${host}\nContact: ${contact}`,
        start: {
          dateTime: new Date(from).toISOString(),
          timeZone: "Asia/Kolkata",
        },
        end: {
          dateTime: new Date(to).toISOString(),
          timeZone: "Asia/Kolkata",
        },
        attendees: [
          { email: contact },
          // Add host email if available
          ...(user.email ? [{ email: user.email }] : [])
        ],
        conferenceData: {
          createRequest: {
            requestId: "meet-" + Date.now(),
            conferenceSolutionKey: {
              type: "hangoutsMeet",
            },
          },
        },
      };

      console.log("Creating Google Calendar event...");
      const response = await axios.post(
        "https://www.googleapis.com/calendar/v3/calendars/primary/events",
        event,
        {
          headers: {
            Authorization: `Bearer ${currentAccessToken}`,
            "Content-Type": "application/json",
          },
          params: {
            conferenceDataVersion: 1,
          },
        }
      );

      const googleMeetLink = response.data.hangoutLink || response.data.conferenceData?.entryPoints?.[0]?.uri;
      console.log("Google Calendar event created successfully:", response.data.id);

      // Save to MongoDB with Google Meet link
      const meeting = await Meeting.create({
        title,
        type,
        from: new Date(from),
        to: new Date(to),
        contact,
        host,
        status: status || 'Scheduled',
        meetLink: googleMeetLink || meetLink || '',
      });

      res.status(201).json({
        ...meeting.toObject(),
        googleEventId: response.data.id,
        message: "Meeting created successfully with Google Calendar integration"
      });

    } catch (googleError) {
      console.error("Google Calendar API error:", {
        message: googleError.message,
        status: googleError.response?.status,
        data: googleError.response?.data,
      });

      // Handle different Google API errors
      if (googleError.response?.status === 401) {
        return res.status(401).json({ 
          error: "Google Calendar authorization expired. Please reconnect your Google account.",
          action: "GOOGLE_REAUTH_REQUIRED"
        });
      }

      if (googleError.response?.status === 403) {
        return res.status(403).json({ 
          error: "Google Calendar API access denied. Please check permissions or connect Google Calendar first.",
          action: "GOOGLE_PERMISSIONS_REQUIRED"
        });
      }

      // For other Google API errors, return error
      return res.status(500).json({ 
        error: "Google Calendar integration failed",
        details: googleError.response?.data?.error?.message || googleError.message,
        action: "GOOGLE_ERROR"
      });
    }

  } catch (error) {
    console.error("Meeting creation error:", error);
    res.status(500).json({ 
      error: "Failed to create meeting", 
      details: error.message 
    });
  }
};

// Function to refresh Google access token
async function refreshGoogleToken(user) {
  try {
    const refreshResponse = await axios.post('https://oauth2.googleapis.com/token', {
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: user.refreshToken,
      grant_type: 'refresh_token'
    });

    const { access_token, expires_in } = refreshResponse.data;
    
    // Update user with new access token
    const expiryDate = new Date(Date.now() + expires_in * 1000);
    await User.findByIdAndUpdate(user._id, {
      accessToken: access_token,
      tokenExpiry: expiryDate
    });

    console.log("Google access token refreshed successfully");
    return access_token;
  } catch (error) {
    console.error("Failed to refresh Google token:", error);
    throw new Error("Failed to refresh Google access token");
  }
}

// Get All Meetings
exports.getAllMeetings = async (req, res) => {
  try {
    const meetings = await Meeting.find()
      .sort({ createdAt: -1 });
    
    res.json(meetings);
  } catch (error) {
    console.error("Error fetching meetings:", error);
    res.status(500).json({ error: error.message });
  }
};

// Get Single Meeting
exports.getMeetingById = async (req, res) => {
  try {
    const meeting = await Meeting.findById(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    res.json(meeting);
  } catch (error) {
    console.error("Error fetching meeting:", error);
    res.status(500).json({ error: error.message });
  }
};

// Update Meeting
exports.updateMeeting = async (req, res) => {
  try {
    const updated = await Meeting.findByIdAndUpdate(
      req.params.id, 
      req.body, 
      { new: true, runValidators: true }
    );
    
    if (!updated) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    
    res.json(updated);
  } catch (error) {
    console.error("Error updating meeting:", error);
    res.status(400).json({ error: error.message });
  }
};

// Delete Meeting
exports.deleteMeeting = async (req, res) => {
  try {
    const deleted = await Meeting.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    res.json({ message: 'Meeting deleted successfully' });
  } catch (error) {
    console.error("Error deleting meeting:", error);
    res.status(500).json({ error: error.message });
  }
};