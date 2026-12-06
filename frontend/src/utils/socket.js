import { io } from 'socket.io-client';
import { API_BASE_URL } from './api';

let socketInstance = null;

export const connectSocket = (token) => {
  if (!token) return null;

  if (socketInstance) {
    socketInstance.disconnect();
  }

  // Strictly polling transport for Vercel serverless reliability
  socketInstance = io(API_BASE_URL, {
    transports: ['polling'],
    upgrade: false,
    auth: { token },
    reconnectionAttempts: 10,
    reconnectionDelay: 2000,
  });

  return socketInstance;
};

export const getSocket = () => socketInstance;

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};