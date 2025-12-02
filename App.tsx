import React, { useState, useEffect, useRef, useCallback } from 'react';
import FileSidebar from './components/FileSidebar';
import MessageBubble from './components/MessageBubble';
import AdminLogin from './components/AdminLogin';
import AdminPanel from './components/AdminPanel';
import { SendIcon, RefreshIcon, BotIcon } from './components/Icons';
import { UploadedFile, Message } from './types';
import { initializeChat, sendMessageStream } from './services/geminiService';
import { loadFilesFromStorage, saveFilesToStorage } from './services/storageService';
import { isAdminAuthenticated } from './services/authService';

type ViewMode = 'chat' | 'admin-login' | 'admin-panel';

const App: React.FC = () => {
  // View routing
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    // Check if admin is already authenticated
    if (isAdminAuthenticated()) {
      // Check URL hash for admin panel
      return window.location.hash === '#admin' ? 'admin-panel' : 'chat';
    }
    return window.location.hash === '#admin' ? 'admin-login' : 'chat';
  });

  // Load files from server on initial mount
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(true);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false); // Mobile toggle
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load files from server on mount
  useEffect(() => {
    const loadFiles = async () => {
      try {
        setIsLoadingFiles(true);
        const loadedFiles = await loadFilesFromStorage();
        console.log('Loaded files from server:', loadedFiles.length);
        setFiles(loadedFiles);
      } catch (error) {
        console.error('Failed to load files:', error);
      } finally {
        setIsLoadingFiles(false);
      }
    };
    loadFiles();
  }, []);

  // Initialize chat with current files whenever files change or app starts
  const initChatSession = useCallback(() => {
    try {
      console.log('Initializing chat with files:', files.length);
      initializeChat(files);
      if (messages.length === 0) {
        const getWelcomeMessage = () => {
          if (files.length === 1) {
            const fileName = files[0].name;
            const nameWithoutExt = fileName.lastIndexOf('.') > 0 
              ? fileName.substring(0, fileName.lastIndexOf('.'))
              : fileName;
            return `Ask me questions about the '${nameWithoutExt}'`;
          } else if (files.length > 1) {
            return `Hello! I'm ready to help. I have access to ${files.length} documents. Ask me questions about them!`;
          } else {
            return "Hello! I'm ready to help. Ask me questions about the documents available.";
          }
        };
        
        setMessages([
          {
            id: 'welcome',
            role: 'model',
            text: getWelcomeMessage(),
            timestamp: Date.now()
          }
        ]);
      } else {
        // If we are resetting context but keeping history, we might want to inform the user
        // But for this simple app, let's just re-init the service silently so next message uses new context.
        // Or we can add a system message.
      }
    } catch (e) {
      console.error("Failed to initialize chat", e);
    }
  }, [files, messages.length]);

  useEffect(() => {
    // Only initialize chat after files have finished loading
    if (!isLoadingFiles) {
      initChatSession();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, isLoadingFiles]); // Re-init when files change or loading completes

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isLoading]);

  const handleAddFile = async (file: UploadedFile) => {
    // Check for duplicates
    if (!files.some(f => f.name === file.name && f.size === file.size)) {
      const newFiles = [...files, file];
      setFiles(newFiles);
      // Save to server
      try {
        await saveFilesToStorage(newFiles);
        // When files are added, we want to reset the conversation visually or just inform?
        // Re-initializing the chat happens in useEffect.
        // Let's add a small system note to UI to indicate context update
        const systemNote: Message = {
          id: crypto.randomUUID(),
          role: 'model',
          text: `I've processed "${file.name}". You can now ask questions about it.`,
          timestamp: Date.now()
        };
        setMessages(prev => [...prev, systemNote]);
      } catch (error) {
        console.error('Failed to save file to server:', error);
        // Revert the file addition on error
        setFiles(files);
        const errorNote: Message = {
          id: crypto.randomUUID(),
          role: 'model',
          text: `Failed to save "${file.name}" to server. Please try again.`,
          timestamp: Date.now()
        };
        setMessages(prev => [...prev, errorNote]);
      }
    }
  };

  const handleRemoveFile = async (id: string) => {
    const newFiles = files.filter(f => f.id !== id);
    setFiles(newFiles);
    // Save to server
    try {
      await saveFilesToStorage(newFiles);
    } catch (error) {
      console.error('Failed to remove file from server:', error);
      // Revert on error
      setFiles(files);
    }
  };

  const handleResetChat = () => {
    setMessages([]);
    initChatSession();
  };

  const handleAdminLoginSuccess = () => {
    setViewMode('admin-panel');
    window.location.hash = '#admin';
  };

  const handleAdminLogout = () => {
    setViewMode('chat');
    window.location.hash = '';
  };

  const handleFilesChange = (newFiles: UploadedFile[]) => {
    setFiles(newFiles);
  };

  // Handle hash changes for routing
  useEffect(() => {
    const handleHashChange = () => {
      if (window.location.hash === '#admin') {
        if (isAdminAuthenticated()) {
          setViewMode('admin-panel');
        } else {
          setViewMode('admin-login');
        }
      } else {
        setViewMode('chat');
      }
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Render admin views
  if (viewMode === 'admin-login') {
    return <AdminLogin onLoginSuccess={handleAdminLoginSuccess} />;
  }

  if (viewMode === 'admin-panel') {
    return (
      <AdminPanel
        files={files}
        onFilesChange={handleFilesChange}
        onLogout={handleAdminLogout}
      />
    );
  }

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim() || isLoading) return;

    const userText = inputValue.trim();
    setInputValue('');
    
    // Add User Message
    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      text: userText,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    // Don't create empty message - wait for first chunk
    const aiMsgId = crypto.randomUUID();
    let aiMsgCreated = false;

    try {

      // Stream response with optimized updates
      const stream = sendMessageStream(userText);
      let fullText = '';
      let lastUpdateTime = Date.now();
      const UPDATE_INTERVAL = 50; // Update UI every 50ms for smoother experience
      
      for await (const chunk of stream) {
        fullText += chunk;
        
        // Create message on first chunk (when we have actual content)
        if (!aiMsgCreated && fullText.trim().length > 0) {
          const aiMsg: Message = {
            id: aiMsgId,
            role: 'model',
            text: fullText,
            timestamp: Date.now()
          };
          setMessages(prev => [...prev, aiMsg]);
          aiMsgCreated = true;
        }
        
        const now = Date.now();
        
        // Throttle UI updates for better performance
        if (aiMsgCreated && (now - lastUpdateTime >= UPDATE_INTERVAL || chunk.length > 100)) {
          setMessages(prev => prev.map(msg => 
            msg.id === aiMsgId ? { ...msg, text: fullText } : msg
          ));
          lastUpdateTime = now;
        }
      }
      
      // Final update to ensure all text is displayed
      if (aiMsgCreated) {
        setMessages(prev => prev.map(msg => 
          msg.id === aiMsgId ? { ...msg, text: fullText } : msg
        ));
      } else if (fullText.trim().length > 0) {
        // If we have content but message wasn't created (edge case)
        const aiMsg: Message = {
          id: aiMsgId,
          role: 'model',
          text: fullText,
          timestamp: Date.now()
        };
        setMessages(prev => [...prev, aiMsg]);
      }
    } catch (error) {
       console.error("Error in handleSendMessage:", error);
       const errorMessage = error instanceof Error ? error.message : String(error);
       
       // Add error message (no need to remove anything since we don't create empty messages)
       setMessages(prev => [...prev, {
         id: crypto.randomUUID(),
         role: 'model',
         text: `⚠️ ${errorMessage}`,
         timestamp: Date.now()
       }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-gray-50">
      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-20 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar - Hidden on mobile unless toggled */}
      <div className={`fixed inset-y-0 left-0 z-30 w-72 transform transition-transform duration-300 ease-in-out md:relative md:translate-x-0 ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <FileSidebar 
          files={files} 
          onAddFile={handleAddFile} 
          className="w-full h-full shadow-xl md:shadow-none"
          allowUpload={false}
        />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full relative">
        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 sm:px-6 shadow-sm z-10">
          <div className="flex items-center gap-3">
             <button 
               className="md:hidden p-2 -ml-2 text-gray-600 hover:bg-gray-100 rounded-md"
               onClick={() => setIsSidebarOpen(!isSidebarOpen)}
             >
               <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
             </button>
             <div className="flex items-center gap-2">
                <BotIcon className="w-6 h-6 text-emerald-600" />
                <h1 className="font-semibold text-gray-800">SCP ChatBot</h1>
             </div>
          </div>
          <div className="flex items-center gap-2">
            {/* {isAdminAuthenticated() && (
              <a
                href="#admin"
                className="text-xs text-gray-500 hover:text-indigo-600 px-3 py-1 rounded-md hover:bg-indigo-50 transition-colors"
                title="Admin Panel"
              >
                Admin
              </a>
            )} */}
            <button 
              onClick={handleResetChat}
              className="text-gray-500 hover:text-indigo-600 p-2 rounded-full hover:bg-indigo-50 transition-colors"
              title="Clear Chat"
            >
              <RefreshIcon className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Messages List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 scrollbar-hide">
          <div className="max-w-3xl mx-auto">
             {messages.map(msg => (
               <MessageBubble key={msg.id} message={msg} />
             ))}
             {isLoading && (
               <div className="flex items-center gap-2 text-gray-400 text-sm ml-4 mb-4 animate-pulse">
                 <BotIcon className="w-4 h-4" />
                 <span>thinking...</span>
               </div>
             )}
             <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input Area */}
        <div className="bg-white p-4 border-t border-gray-200">
           <div className="max-w-3xl mx-auto relative">
             <form onSubmit={handleSendMessage} className="relative flex items-center gap-2">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={files.length > 0 ? "Ask a question about your documents..." : "Ask a question..."}
                  className="w-full bg-gray-100 text-gray-900 placeholder-gray-500 border-0 rounded-xl py-3 pl-4 pr-12 focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all shadow-inner"
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim() || isLoading}
                  className={`absolute right-2 p-2 rounded-lg transition-all ${
                    !inputValue.trim() || isLoading 
                      ? 'text-gray-400 bg-transparent' 
                      : 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md'
                  }`}
                >
                  <SendIcon className="w-5 h-5" />
                </button>
             </form>
             <p className="text-center text-[10px] text-gray-400 mt-2">
               AI can make mistakes. Verify important information from documents.
             </p>
           </div>
        </div>
      </div>
    </div>
  );
};

export default App;