import React, { useRef, useState } from 'react';
import { UploadedFile } from '../types';
import { UploadIcon, FileTextIcon, TrashIcon, BotIcon, UsersIcon } from './Icons';
import { MAX_FILE_SIZE } from '../constants';
import { logoutAdmin } from '../services/authService';
import { saveFilesToStorage } from '../services/storageService';
import UserManagement from './UserManagement';

interface AdminPanelProps {
  files: UploadedFile[];
  onFilesChange: (files: UploadedFile[]) => void;
  onLogout: () => void;
}

interface PendingFile {
  file: File;
  customName: string;
  id: string;
  category: string;
}

type AdminView = 'upload' | 'users';

const AdminPanel: React.FC<AdminPanelProps> = ({ files, onFilesChange, onLogout }) => {
  const [activeView, setActiveView] = useState<AdminView>('upload');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<PendingFile[]>([]);
  const [showNameModal, setShowNameModal] = useState(false);
  const [sharedCategory, setSharedCategory] = useState<string>('');
  const [availableCategories, setAvailableCategories] = useState<string[]>([]);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFiles = (fileList: File[]) => {
    setError(null);
    const validFiles: PendingFile[] = [];
    
    for (const file of fileList) {
      if (file.size > MAX_FILE_SIZE) {
        setError(`File ${file.name} exceeds 50MB limit.`);
        continue;
      }
      
      if (file.type.startsWith('image/')) {
        setError("For this demo, please upload text-based files or PDFs.");
        continue;
      }

      // Extract file extension and base name
      const lastDotIndex = file.name.lastIndexOf('.');
      const hasExtension = lastDotIndex > 0 && lastDotIndex < file.name.length - 1;
      const extension = hasExtension ? file.name.substring(lastDotIndex) : '';
      const baseName = hasExtension ? file.name.substring(0, lastDotIndex) : file.name;
      
      validFiles.push({
        file,
        customName: hasExtension ? `${baseName}${extension}` : baseName,
        id: crypto.randomUUID(),
        category: ''
      });
    }

    if (validFiles.length > 0) {
      setPendingFiles(validFiles);
      setShowNameModal(true);
    }
  };

  const handleNameChange = (id: string, newName: string) => {
    setPendingFiles(prev => prev.map(pf => 
      pf.id === id ? { ...pf, customName: newName } : pf
    ));
  };

  const handleCategoryChange = (id: string, category: string) => {
    setPendingFiles(prev => prev.map(pf => 
      pf.id === id ? { ...pf, category } : pf
    ));
  };

  // Extract unique categories from existing files
  React.useEffect(() => {
    const categories = Array.from(new Set(
      files
        .map(f => f.category)
        .filter((cat): cat is string => !!cat)
    )).sort();
    setAvailableCategories(categories);
  }, [files]);

  const handleConfirmUpload = async () => {
    if (pendingFiles.length === 0) return;

    setIsUploading(true);
    setShowNameModal(false);
    setError(null);

    try {
      const uploadedFiles: UploadedFile[] = [];

      for (const pendingFile of pendingFiles) {
        const file = pendingFile.file;
        
        await new Promise<void>((resolve, reject) => {
          const reader = new FileReader();
          
          reader.onload = async (e) => {
            try {
              let content = e.target?.result as string;
              
              // If it's a PDF, we need the raw base64 string without the data URL prefix
              if (file.type === 'application/pdf') {
                content = content.split(',')[1];
              }

              const newFile: UploadedFile = {
                id: crypto.randomUUID(),
                name: pendingFile.customName.trim() || file.name,
                content: content,
                type: file.type,
                size: file.size,
                category: pendingFile.category.trim() || undefined
              };

              uploadedFiles.push(newFile);
              resolve();
            } catch (err) {
              reject(err);
            }
          };
          
          reader.onerror = () => {
            reject(new Error(`Failed to read ${file.name}`));
          };

          // Read PDF as DataURL (base64), others as Text
          if (file.type === 'application/pdf') {
            reader.readAsDataURL(file);
          } else {
            reader.readAsText(file);
          }
        });
      }

      // Add all files to the list
      const updatedFiles = [...files, ...uploadedFiles];
      onFilesChange(updatedFiles);
      
      // Save to server
      await saveFilesToStorage(updatedFiles);
      setPendingFiles([]);
      setSharedCategory('');
      setIsUploading(false);
    } catch (err) {
      console.error('Error uploading files:', err);
      setError(`Failed to upload files. Please try again.`);
      setIsUploading(false);
    }
  };

  const handleCancelUpload = () => {
    setPendingFiles([]);
    setShowNameModal(false);
    setSharedCategory('');
    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSharedCategoryChange = (category: string) => {
    setSharedCategory(category);
    // Apply to all pending files
    setPendingFiles(prev => prev.map(pf => ({ ...pf, category })));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      processFiles(Array.from(e.target.files));
    }
  };

  const handleRemoveFile = async (id: string) => {
    const updatedFiles = files.filter(f => f.id !== id);
    onFilesChange(updatedFiles);
    try {
      await saveFilesToStorage(updatedFiles);
    } catch (error) {
      console.error('Failed to remove file:', error);
      setError('Failed to remove file. Please try again.');
    }
  };

  const handleLogout = () => {
    logoutAdmin();
    onLogout();
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Name Specification Modal */}
      {showNameModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800">Specify File Details</h2>
              <p className="text-sm text-gray-500 mt-1">Edit the names and categories for your files before uploading</p>
            </div>
            
            <div className="flex-1 overflow-y-auto p-6">
              {/* Shared Category Selector */}
              {pendingFiles.length > 1 && (
                <div className="mb-6 p-4 bg-indigo-50 border border-indigo-200 rounded-lg">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Apply Category to All Files
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sharedCategory}
                      onChange={(e) => handleSharedCategoryChange(e.target.value)}
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="e.g., Seasonal Climate Prediction"
                      list="category-suggestions"
                    />
                    <datalist id="category-suggestions">
                      {availableCategories.map(cat => (
                        <option key={cat} value={cat} />
                      ))}
                    </datalist>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    This will apply to all files. You can override individual files below.
                  </p>
                </div>
              )}

              <div className="space-y-4">
                {pendingFiles.map((pendingFile) => (
                  <div key={pendingFile.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="mb-2">
                      <p className="text-xs text-gray-500 mb-1">Original: {pendingFile.file.name}</p>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        File Name
                      </label>
                      <input
                        type="text"
                        value={pendingFile.customName}
                        onChange={(e) => handleNameChange(pendingFile.id, e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        placeholder="Enter file name"
                      />
                    </div>
                    <div className="mt-3">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Category (optional)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={pendingFile.category}
                          onChange={(e) => handleCategoryChange(pendingFile.id, e.target.value)}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                          placeholder="e.g., Seasonal Climate Prediction"
                          list={`category-suggestions-${pendingFile.id}`}
                        />
                        <datalist id={`category-suggestions-${pendingFile.id}`}>
                          {availableCategories.map(cat => (
                            <option key={cat} value={cat} />
                          ))}
                        </datalist>
                      </div>
                    </div>
                    <p className="text-xs text-gray-400 mt-2">
                      {(pendingFile.file.size / 1024).toFixed(1)} KB • {pendingFile.file.type || 'Unknown type'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="p-6 border-t border-gray-200 flex justify-end gap-3">
              <button
                onClick={handleCancelUpload}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmUpload}
                disabled={isUploading || pendingFiles.some(pf => !pf.customName.trim())}
                className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                  isUploading || pendingFiles.some(pf => !pf.customName.trim())
                    ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                    : 'bg-indigo-600 text-white hover:bg-indigo-700'
                }`}
              >
                {isUploading ? 'Uploading...' : `Upload ${pendingFiles.length} file${pendingFiles.length > 1 ? 's' : ''}`}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex h-screen bg-gray-50">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
          {/* Sidebar Header */}
          <div className="p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <BotIcon className="w-8 h-8 text-emerald-600" />
              <div>
                <h1 className="text-lg font-bold text-gray-800">Admin Panel</h1>
                <p className="text-xs text-gray-500">SCP ChatBot</p>
              </div>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="flex-1 p-4">
            <ul className="space-y-2">
              <li>
                <button
                  onClick={() => setActiveView('upload')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeView === 'upload'
                      ? 'bg-indigo-50 text-indigo-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <UploadIcon className="w-5 h-5" />
                  <span>Upload Documents</span>
                </button>
              </li>
              <li>
                <button
                  onClick={() => setActiveView('users')}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                    activeView === 'users'
                      ? 'bg-indigo-50 text-indigo-700 font-medium'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <UsersIcon className="w-5 h-5" />
                  <span>User Management</span>
                </button>
              </li>
            </ul>
          </nav>

          {/* Sidebar Footer */}
          <div className="p-4 border-t border-gray-200">
            <button
              onClick={handleLogout}
              className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Logout
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Top Header */}
          <header className="bg-white border-b border-gray-200 shadow-sm px-6 py-4">
            <h2 className="text-xl font-semibold text-gray-800">
              {activeView === 'upload' ? 'Document Upload' : 'User Management'}
            </h2>
          </header>

          {/* Content */}
          <main className="flex-1 overflow-y-auto p-6">
            {activeView === 'upload' ? (
              <div className="max-w-7xl mx-auto">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Upload Area */}
                  <div className="lg:col-span-2">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                      <h3 className="text-lg font-semibold text-gray-800 mb-4">Upload Documents</h3>
                      
                      {error && (
                        <div className="mb-4 p-3 bg-red-50 text-red-600 text-sm rounded-lg border border-red-100">
                          {error}
                        </div>
                      )}

                      <div 
                        className={`relative flex flex-col items-center justify-center p-12 border-2 border-dashed rounded-xl transition-all ${
                          dragActive 
                            ? 'border-indigo-500 bg-indigo-50' 
                            : 'border-gray-300 hover:border-indigo-400 hover:bg-gray-50'
                        } ${isUploading ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                        onDragEnter={handleDrag}
                        onDragLeave={handleDrag}
                        onDragOver={handleDrag}
                        onDrop={handleDrop}
                        onClick={onButtonClick}
                      >
                        <input 
                          ref={fileInputRef}
                          type="file"
                          multiple
                          className="hidden"
                          onChange={handleChange}
                          accept=".txt,.md,.json,.js,.ts,.tsx,.csv,.py,.pdf"
                          disabled={isUploading}
                        />
                        <UploadIcon className={`w-12 h-12 mb-4 ${dragActive ? 'text-indigo-600' : 'text-gray-400'}`} />
                        <p className="text-base font-medium text-gray-700 mb-2">
                          {isUploading ? 'Uploading...' : 'Click or Drag files here'}
                        </p>
                        <p className="text-sm text-gray-400">PDF, Text, Markdown, Code files supported</p>
                        <p className="text-xs text-gray-400 mt-2">Max file size: 50MB</p>
                      </div>
                    </div>
                  </div>

                  {/* Files List */}
                  <div className="lg:col-span-1">
                    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                      <h3 className="text-lg font-semibold text-gray-800 mb-4">
                        Documents ({files.length})
                      </h3>
                      
                      {files.length === 0 ? (
                        <div className="text-center py-8 text-gray-400">
                          <FileTextIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
                          <p className="text-sm">No documents uploaded yet</p>
                        </div>
                      ) : (
                        <div className="space-y-4 max-h-[600px] overflow-y-auto">
                          {(() => {
                            // Group files by category
                            const groupedFiles = files.reduce((acc, file) => {
                              const category = file.category || 'Uncategorized';
                              if (!acc[category]) {
                                acc[category] = [];
                              }
                              acc[category].push(file);
                              return acc;
                            }, {} as Record<string, typeof files>);

                            // Sort categories (Uncategorized last)
                            const sortedCategories = Object.keys(groupedFiles).sort((a, b) => {
                              if (a === 'Uncategorized') return 1;
                              if (b === 'Uncategorized') return -1;
                              return a.localeCompare(b);
                            });

                            return sortedCategories.map(category => (
                              <div key={category} className="space-y-2">
                                <h4 className="text-xs font-semibold text-indigo-600 uppercase tracking-wider px-1">
                                  {category} ({groupedFiles[category].length})
                                </h4>
                                <div className="space-y-2">
                                  {groupedFiles[category].map(file => (
                                    <div key={file.id} className="group flex items-center justify-between p-3 bg-gray-50 border border-gray-100 rounded-lg hover:bg-gray-100 transition-all">
                                      <div className="flex items-center overflow-hidden flex-1 min-w-0">
                                        <div className="bg-indigo-50 p-2 rounded-md mr-3 text-indigo-600 flex-shrink-0">
                                          <FileTextIcon className="w-4 h-4" />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-sm font-medium text-gray-700 truncate">{file.name}</p>
                                          <p className="text-xs text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
                                        </div>
                                      </div>
                                      <button 
                                        onClick={() => handleRemoveFile(file.id)}
                                        className="text-gray-400 hover:text-red-500 p-1 rounded-md hover:bg-red-50 transition-colors flex-shrink-0 ml-2"
                                        title="Remove file"
                                      >
                                        <TrashIcon className="w-4 h-4" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            ));
                          })()}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-7xl mx-auto">
                <UserManagement />
              </div>
            )}
          </main>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;

