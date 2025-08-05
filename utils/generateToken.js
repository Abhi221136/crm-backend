const jwt = require('jsonwebtoken');
const dotenv =  require("dotenv");

dotenv.config();

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: '12h' });
};

module.exports = generateToken;
