import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { connectSocket, disconnectSocket } from '../utils/socket';

const AuthContext = createContext(null);

const TOKEN_KEY = 'sahulat_token';
const USER_KEY = 'sahulat_user';

const readStoredUser = () => {
  try {
    const saved = localStorage.getItem(USER_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved);
    return parsed ? { ...parsed, role: parsed.role?.toLowerCase() } : null;
  } catch {
    return null;
  }
};

const clearStoredSession = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
};

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY) || null);
  const [user, setUser] = useState(() => readStoredUser());
  const [isAuthLoading, setIsAuthLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_KEY))
  );
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [socket, setSocket] = useState(null);
  const [realtimePulse, setRealtimePulse] = useState(0);

  const fetchNotifications = useCallback(async () => {
    if (!localStorage.getItem(TOKEN_KEY)) return;
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore silent polling errors
    }
  }, []);

  const restoreSession = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_KEY);
    if (!storedToken) {
      clearStoredSession();
      setToken(null);
      setUser(null);
      setIsAuthLoading(false);
      return;
    }

    try {
      const { data } = await api.get('/auth/me');
      const enrichedUser = {
        ...data.user,
        role: data.user?.role?.toLowerCase(),
        providerProfile: data.providerProfile || null,
      };
      setToken(storedToken);
      setUser(enrichedUser);
      localStorage.setItem(USER_KEY, JSON.stringify(enrichedUser));
    } catch (err) {
      if (err.response?.status === 401) {
        clearStoredSession();
        setToken(null);
        setUser(null);
      } else {
        const cachedUser = readStoredUser();
        if (cachedUser) {
          setToken(storedToken);
          setUser(cachedUser);
        }
      }
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearStoredSession();
      disconnectSocket();
      setToken(null);
      setUser(null);
      setNotifications([]);
      setUnreadCount(0);
    };
    window.addEventListener('sahulat:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('sahulat:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    if (isAuthLoading || !token || !user?._id) {
      if (!token) {
        disconnectSocket();
        setSocket(null);
        setNotifications([]);
        setUnreadCount(0);
      }
      return;
    }

    fetchNotifications();
    const sock = connectSocket(token);
    setSocket(sock);

    if (sock) {
      sock.on('notification:new', ({ notification }) => {
        setNotifications((prev) => [notification, ...prev]);
        setUnreadCount((prev) => prev + 1);
        setRealtimePulse((p) => p + 1);
        toast(notification.title, {
          icon: undefined,
          style: {
            borderLeft: '4px solid #059669',
            background: '#ffffff',
            color: '#0f172a',
            fontWeight: 600,
          },
        });
      });

      sock.on('booking:created', () => setRealtimePulse((p) => p + 1));
      sock.on('booking:statusUpdated', () => setRealtimePulse((p) => p + 1));
      sock.on('booking:paid', () => {
        setRealtimePulse((p) => p + 1);
        restoreSession();
      });
    }

    // Light 10s fallback polling (Socket.IO handles instant events without saturating connections)
    const interval = setInterval(() => {
      if (!document.hidden) {
        fetchNotifications();
        setRealtimePulse((p) => p + 1);
      }
    }, 10000);

    return () => {
      clearInterval(interval);
      if (sock) sock.disconnect();
    };
  }, [isAuthLoading, token, user?._id, fetchNotifications, restoreSession]);

  const loginSuccess = (newToken, newUser) => {
    const normalizedUser = {
      ...newUser,
      role: newUser?.role?.toLowerCase(),
    };
    localStorage.setItem(TOKEN_KEY, newToken);
    localStorage.setItem(USER_KEY, JSON.stringify(normalizedUser));
    setToken(newToken);
    setUser(normalizedUser);
    setIsAuthLoading(false);
  };

  const logout = () => {
    clearStoredSession();
    disconnectSocket();
    setToken(null);
    setUser(null);
    setNotifications([]);
    setUnreadCount(0);
    setIsAuthLoading(false);
    toast.success('Signed out safely');
  };

  const markNotificationRead = async (id) => {
    try {
      const { data } = await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount(data.unreadCount);
    } catch {
      toast.error('Could not update notification');
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      toast.error('Could not mark notifications as read');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthLoading,
        loading: isAuthLoading,
        socket,
        notifications,
        unreadCount,
        realtimePulse,
        loginSuccess,
        logout,
        refreshProfile: restoreSession,
        fetchNotifications,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);