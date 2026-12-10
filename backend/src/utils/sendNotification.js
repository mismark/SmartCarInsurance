const Notification = require('../models/Notification');
const sendEmail = require('./sendEmail');

const sendNotification = async ({ userId, title, message, type, relatedResource, relatedResourceId, emailData }) => {
  // Always create in-app notification
  await Notification.create({
    recipient: userId,
    title,
    message,
    type,
    relatedResource,
    relatedResourceId,
    channels: emailData ? ['in_app', 'email'] : ['in_app'],
  });

  // Send email if provided
  if (emailData) {
    try {
      await sendEmail({ to: emailData.email, subject: title, html: `<p>${message}</p>` });
    } catch (err) {
      console.error('Email notification failed:', err.message);
    }
  }
};

module.exports = sendNotification;
