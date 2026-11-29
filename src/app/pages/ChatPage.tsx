import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Search } from 'lucide-react';
import { ImageWithFallback } from '../components/figma/ImageWithFallback';
import { useApp } from '../context/AppContext';
import { api, jsonBody } from '../lib/api';

interface Message {
  id: string;
  text: string;
  sender: 'me' | 'other';
  timestamp: string;
}

interface ChatUser {
  id: string;
  name: string;
  avatar: string;
  lastMessage: string;
  time: string;
  unread?: number;
  online?: boolean;
}

export function ChatPage() {
  const { currentUser, users } = useApp();
  const [selectedChat, setSelectedChat] = useState<ChatUser | null>(null);
  const [messageText, setMessageText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [savedConversations, setSavedConversations] = useState<ChatUser[]>([]);
  const [chatError, setChatError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const selectedChatId = useRef<string | null>(null);

  const loadConversations = useCallback(async () => {
    const { conversations } = await api<{ conversations: { user: ChatUser; lastMessage: string; time: string; unread: number }[] }>('/conversations');
    const saved = conversations.map((conversation) => ({
      ...conversation.user,
      lastMessage: conversation.lastMessage,
      time: conversation.time ? new Date(conversation.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
      unread: conversation.unread,
      online: false,
    }));
    setSavedConversations(saved);
    return saved;
  }, []);

  useEffect(() => {
    void loadConversations().catch((error) => setChatError(error instanceof Error ? error.message : 'Conversations could not be loaded.'));
  }, [loadConversations, currentUser?.id]);

  const chatUsers: ChatUser[] = [
    ...savedConversations,
    ...users.filter((user) => user.id !== currentUser?.id && !savedConversations.some((saved) => saved.id === user.id)).map((user) => ({
      id: user.id, name: user.name, avatar: user.avatar, lastMessage: '', time: '', online: false,
    })),
  ];

  const filteredUsers = chatUsers.filter(user =>
    user.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const loadMessages = useCallback(async (userId: string) => {
    const { messages: saved } = await api<{ messages: Message[] }>(`/messages/${encodeURIComponent(userId)}`);
    return saved.map((message) => ({ ...message, timestamp: new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }));
  }, []);

  useEffect(() => {
    selectedChatId.current = selectedChat?.id || null;
    if (!selectedChat) { setMessages([]); return; }
    let active = true;
    const refreshMessages = () => loadMessages(selectedChat.id)
      .then((saved) => { if (active) { setMessages(saved); setChatError(''); } })
      .catch((error) => { if (active) setChatError(error instanceof Error ? error.message : 'Messages could not be loaded.'); });
    void refreshMessages();
    const timer = window.setInterval(() => { if (active) void refreshMessages(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [loadMessages, selectedChat?.id]);

  const handleSendMessage = async () => {
    if (!selectedChat || !messageText.trim() || isSending) return;
    const text = messageText.trim();
    const recipientId = selectedChat.id;
    setMessageText('');
    setChatError('');
    setIsSending(true);
    try {
      await api('/messages', { method: 'POST', body: jsonBody({ toUserId: recipientId, text }) });
      const [messageResult, conversationResult] = await Promise.allSettled([loadMessages(recipientId), loadConversations()]);
      if (messageResult.status === 'fulfilled' && selectedChatId.current === recipientId) setMessages(messageResult.value);
      if (messageResult.status === 'rejected' || conversationResult.status === 'rejected') {
        setChatError('Message sent, but the conversation could not be refreshed.');
      }
    } catch (error) {
      setMessageText(text);
      setChatError(error instanceof Error ? error.message : 'Message could not be sent.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="mx-2 my-4 flex h-[calc(100vh-100px)] flex-col overflow-hidden rounded-lg bg-white shadow-md sm:mx-4 sm:my-6 sm:h-[calc(100vh-120px)] sm:flex-row">
      {/* Chat List Sidebar */}
      <div className="flex max-h-60 w-full shrink-0 flex-col border-b border-gray-200 sm:max-h-none sm:w-80 sm:border-b-0 sm:border-r">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-xl font-bold mb-3">Messages</h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search messages..."
              className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
          {!selectedChat && chatError && <p role="alert" className="mt-3 text-xs text-red-700">{chatError}</p>}
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredUsers.length === 0 ? <p className="p-4 text-sm text-gray-500">No conversations or farmers found.</p> : filteredUsers.map((user) => (
            <button
              key={user.id}
              onClick={() => { selectedChatId.current = user.id; setSelectedChat(user); setChatError(''); }}
              type="button"
              className={`w-full p-4 text-left transition-colors hover:bg-gray-50 ${
                selectedChat?.id === user.id ? 'bg-green-50' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <ImageWithFallback
                    src={user.avatar}
                    alt={user.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                  {user.online && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <p className="font-semibold truncate">{user.name}</p>
                    <span className="text-xs text-gray-500">{user.time}</span>
                  </div>
                  <p className="text-sm text-gray-600 truncate">{user.lastMessage}</p>
                </div>
                {Boolean(user.unread) && (
                  <span className="bg-green-600 text-white text-xs font-bold px-2 py-1 rounded-full">
                    {user.unread}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {selectedChat ? (
          <>
            {/* Chat Header */}
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <ImageWithFallback
                    src={selectedChat.avatar}
                    alt={selectedChat.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  {selectedChat.online && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></span>
                  )}
                </div>
                <div>
                  <p className="font-semibold">{selectedChat.name}</p>
                  <p className="text-xs text-gray-500">
                    {selectedChat.online ? 'Active now' : 'Offline'}
                  </p>
                </div>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
              {chatError && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{chatError}</p>}
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.sender === 'me' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-xs px-4 py-2 rounded-2xl ${
                      message.sender === 'me'
                        ? 'bg-green-600 text-white'
                        : 'bg-white text-gray-800 border border-gray-200'
                    }`}
                  >
                    <p className="text-sm">{message.text}</p>
                    <p
                      className={`text-xs mt-1 ${
                        message.sender === 'me' ? 'text-green-100' : 'text-gray-400'
                      }`}
                    >
                      {message.timestamp}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            {/* Message Input */}
            <div className="p-4 border-t border-gray-200">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void handleSendMessage(); } }}
                  disabled={isSending}
                  placeholder="Type a message..."
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500"
                />
                <button
                  onClick={handleSendMessage}
                  disabled={isSending || !messageText.trim()}
                  aria-label="Send message"
                  className="bg-green-600 text-white p-3 rounded-full hover:bg-green-700 transition-colors"
                >
                  <Send className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-400">
            <div className="text-center">
              <MessageCircle className="w-16 h-16 mx-auto mb-4" />
              <p className="text-lg">Select a conversation to start messaging</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function MessageCircle({ className }: { className?: string }) {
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
        d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
      />
    </svg>
  );
}
