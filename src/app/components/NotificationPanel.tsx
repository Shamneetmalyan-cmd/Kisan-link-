import { useEffect, useState } from 'react';
import { X, Heart, UserPlus, MessageCircle } from 'lucide-react';
import { useApp, type Notification } from '../context/AppContext';
import { ImageWithFallback } from './figma/ImageWithFallback';
import { useNavigate } from 'react-router';

interface NotificationPanelProps {
  onClose: () => void;
}

export function NotificationPanel({ onClose }: NotificationPanelProps) {
  const navigate = useNavigate();
  const { notifications, markNotificationAsRead, refresh } = useApp();
  const [error, setError] = useState('');

  useEffect(() => {
    void refresh().catch((cause) => setError(cause instanceof Error ? cause.message : 'Notifications could not be updated.'));
  }, [refresh]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleNotificationClick = (notif: Notification) => {
    markNotificationAsRead(notif.id);
    if (notif.from.userId) navigate(`/profile/${encodeURIComponent(notif.from.userId)}`);
    onClose();
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'like':
        return <Heart className="w-5 h-5 text-red-500" />;
      case 'follow':
      case 'follow_request':
        return <UserPlus className="w-5 h-5 text-blue-500" />;
      case 'comment':
        return <MessageCircle className="w-5 h-5 text-green-500" />;
      default:
        return null;
    }
  };

  const getMessage = (notification: Notification) => {
    const standardMessages: Partial<Record<Notification['type'], string>> = {
      like: 'liked your post',
      follow: 'started following you',
      comment: 'replied to your post',
      follow_request: 'sent you a follow request',
    };
    if (standardMessages[notification.type]) return standardMessages[notification.type];
    return notification.message.startsWith(`${notification.from.name} `)
      ? notification.message.slice(notification.from.name.length).trimStart()
      : notification.message;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Notifications" className="flex max-h-[600px] w-full max-w-md flex-col rounded-lg bg-white shadow-2xl">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-bold">Notifications</h2>
          <button
            onClick={onClose}
            type="button"
            aria-label="Close notifications"
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {error && <p role="alert" className="border-b border-red-100 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <Bell className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No notifications yet</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {notifications.map((notif) => (
                <button
                  key={notif.id}
                  onClick={() => handleNotificationClick(notif)}
                  type="button"
                  className={`w-full p-4 text-left hover:bg-gray-50 transition-colors ${
                    !notif.read ? 'bg-green-50' : ''
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative">
                      <ImageWithFallback
                        src={notif.from.avatar}
                        alt={notif.from.name}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                      <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-1">
                        {getIcon(notif.type)}
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800">
                        <span className="font-semibold">{notif.from.name}</span>{' '}
                        {getMessage(notif)}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">{notif.timestamp}</p>
                    </div>
                    {!notif.read && (
                      <div className="w-2 h-2 bg-green-600 rounded-full"></div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Bell({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
      />
    </svg>
  );
}
