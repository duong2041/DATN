'use strict';
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport((process.env.NOTIFICATION_TRANSPORT === 'mock' || process.env.NODE_ENV === 'test') ? { jsonTransport: true } : {
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.EMAIL_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

/**
 * Gửi email xác nhận lịch hẹn
 */
const sendAppointmentConfirmation = async ({ to, patientName, doctorName, appointmentDate, appointmentTime, status = 'confirmed', clinicName = 'DentCare' }) => {
  const mailOptions = {
    from: `"${clinicName}" <${process.env.EMAIL_USER}>`,
    to,
    subject: `${status === 'pending' ? 'Đã nhận yêu cầu đặt lịch' : 'Xác nhận lịch hẹn'} - ${clinicName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f9f9f9; padding: 20px; border-radius: 10px;">
        <div style="background: linear-gradient(135deg, #1a73e8, #0d5fc4); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">🦷 ${clinicName}</h1>
          <p style="color: rgba(255,255,255,0.85); margin: 5px 0 0;">Phòng Khám Răng - Hàm - Mặt</p>
        </div>
        <div style="background: white; padding: 30px; border-radius: 0 0 10px 10px;">
          <h2 style="color: #1a73e8;">${status === 'pending' ? 'Đã nhận yêu cầu đặt lịch' : 'Lịch hẹn đã được xác nhận!'}</h2>
          <p>Xin chào <strong>${patientName}</strong>,</p>
          <p>${status === 'pending' ? 'Yêu cầu đang chờ phòng khám xác nhận. Vui lòng theo dõi trạng thái trong tài khoản.' : 'Lịch hẹn của bạn đã được xác nhận. Dưới đây là thông tin chi tiết:'}</p>
          <div style="background: #f0f7ff; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #1a73e8;">
            <p style="margin: 5px 0;"><strong>👨‍⚕️ Bác sĩ:</strong> ${doctorName}</p>
            <p style="margin: 5px 0;"><strong>📅 Ngày khám:</strong> ${appointmentDate}</p>
            <p style="margin: 5px 0;"><strong>⏰ Giờ khám:</strong> ${appointmentTime}</p>
          </div>
          <p>Vui lòng đến trước giờ hẹn <strong>15 phút</strong> để làm thủ tục.</p>
          <p>Bạn có thể hủy lịch chưa đến giờ khám trong tài khoản khi lịch đang chờ hoặc đã xác nhận.</p>
          <div style="text-align: center; margin-top: 30px;">
            <p style="color: #888; font-size: 13px;">Theo dõi lịch hẹn trong tài khoản DentCare.</p>
          </div>
        </div>
      </div>
    `,
  };
  return transporter.sendMail(mailOptions);
};

/**
 * Gửi OTP quên mật khẩu
 */
const sendResetPasswordOTP = async ({ to, name, otp, clinicName = 'DentCare' }) => {
  const mailOptions = {
    from: `"${clinicName}" <${process.env.EMAIL_USER}>`,
    to,
    subject: `🔑 Mã xác nhận đặt lại mật khẩu - ${clinicName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2>Xin chào ${name},</h2>
        <p>Bạn đã yêu cầu đặt lại mật khẩu. Mã OTP của bạn là:</p>
        <div style="text-align: center; margin: 30px 0;">
          <span style="font-size: 36px; font-weight: bold; letter-spacing: 10px; color: #1a73e8; background: #f0f7ff; padding: 20px 30px; border-radius: 8px;">${otp}</span>
        </div>
        <p>Mã này có hiệu lực trong <strong>10 phút</strong>. Không chia sẻ mã với ai.</p>
        <p>Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>
      </div>
    `,
  };
  return transporter.sendMail(mailOptions);
};

module.exports = { sendAppointmentConfirmation, sendResetPasswordOTP };
