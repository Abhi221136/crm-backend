const nodemailer = require('nodemailer');
const dotenv =  require("dotenv");

dotenv.config();

const sendEmail = async (to, otp) => {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_ID,
      pass: process.env.EMAIL_PASS,
    },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_ID,
    to,
    subject: 'Your OTP Code',
    html: `<h3>Your OTP is: ${otp}</h3>`,
  });
};

module.exports = sendEmail;
