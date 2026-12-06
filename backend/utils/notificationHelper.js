const Notification = require('../models/Notification');

const createAndEmitNotification = async (io, payload) => {
  const notification = await Notification.create({
    recipient: payload.recipient,
    title: payload.title,
    message: payload.message,
    type: payload.type || 'system',
    relatedBooking: payload.relatedBooking || null,
    trackingNumber: payload.trackingNumber || '',
  });

  if (io) {
    io.to(`user:${payload.recipient.toString()}`).emit('notification:new', {
      notification,
    });
  }

  return notification;
};

module.exports = { createAndEmitNotification };