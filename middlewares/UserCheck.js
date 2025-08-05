const jwt = require("jsonwebtoken");
const dotenv = require("dotenv");

dotenv.config();
const jwtSecret = process.env.JWT_SECRET;

function userMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ errors: "No token provided" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, jwtSecret);
    
    // Extract user ID
    req.userId = decoded.userId || decoded.id || decoded._id || decoded.user?.id;
    
    if (!req.userId) {
      return res.status(401).json({ errors: "Invalid token structure" });
    }
    
    next();
  } catch (error) {
    return res.status(401).json({ errors: "Invalid token or expired" });
  }
}

module.exports = userMiddleware;