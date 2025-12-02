import React, { useRef, useState } from 'react';
import { UploadedFile } from '../types';
import { UploadIcon, FileTextIcon } from './Icons';
import { MAX_FILE_SIZE } from '../constants';

interface FileSidebarProps {
  files: UploadedFile[];
  onAddFile?: (file: UploadedFile) => void;
  className?: string;
  allowUpload?: boolean;
}

const FileSidebar: React.FC<FileSidebarProps> = ({ files, onAddFile, className, allowUpload = false }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const readFile = (file: File) => {
    setError(null);
    if (file.size > MAX_FILE_SIZE) {
      setError(`File ${file.name} exceeds 50MB limit.`);
      return;
    }
    
    // Check for images (not supported in this specific text-focused UI flow yet, though Gemini supports them)
    // We explicitly allow application/pdf now.
    if (file.type.startsWith('image/')) {
        setError("For this demo, please upload text-based files or PDFs.");
        return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      let content = e.target?.result as string;
      
      // If it's a PDF, we need the raw base64 string without the data URL prefix
      if (file.type === 'application/pdf') {
         content = content.split(',')[1];
      }

      const newFile: UploadedFile = {
        id: crypto.randomUUID(),
        name: file.name,
        content: content,
        type: file.type,
        size: file.size
      };
      onAddFile?.(newFile);
    };
    reader.onerror = () => setError("Failed to read file.");

    // Read PDF as DataURL (base64), others as Text
    if (file.type === 'application/pdf') {
      reader.readAsDataURL(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      // Handle multiple files
      Array.from(e.dataTransfer.files).forEach(file => readFile(file as File));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
       Array.from(e.target.files).forEach(file => readFile(file as File));
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className={`flex flex-col bg-white border-r border-gray-200 h-full ${className}`}>
      <div className="p-6 border-b border-gray-100">
        <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
          <FileTextIcon className="text-indigo-600" />
          SCP ChatBot
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {files.length === 0 ? (
           <div className="text-center py-10 px-4 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50">
             <p className="text-sm text-gray-500 mb-2">No documents yet.</p>
             <p className="text-xs text-gray-400">Upload PDF, text, code, or markdown files to start analyzing.</p>
           </div>
        ) : (
          <div className="space-y-3">
             <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Categories</h3>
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

               return sortedCategories.map(category => {
                 const fileCount = groupedFiles[category].length;
                 return (
                   <div key={category} className="group flex items-center justify-between p-3 bg-white border border-gray-100 rounded-lg shadow-sm hover:shadow-md transition-all">
                     <div className="flex items-center overflow-hidden flex-1 min-w-0">
                       <div className="bg-indigo-50 p-2 rounded-md mr-3 text-indigo-600 flex-shrink-0">
                         <FileTextIcon className="w-4 h-4" />
                       </div>
                       <div className="min-w-0 flex-1">
                         <p className="text-sm font-medium text-gray-700 truncate">{category}</p>
                         {/* <p className="text-xs text-gray-400">{fileCount} {fileCount === 1 ? 'document' : 'documents'}</p> */}
                       </div>
                     </div>
                   </div>
                 );
               });
             })()}
          </div>
        )}
      </div>
{/* 
      {allowUpload && (
        <div className="p-4 bg-gray-50 border-t border-gray-200">
          {error && (
            <div className="mb-3 p-2 bg-red-50 text-red-600 text-xs rounded border border-red-100">
              {error}
            </div>
          )}
          <div 
            className={`relative flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl transition-all cursor-pointer ${dragActive ? 'border-indigo-500 bg-indigo-50' : 'border-gray-300 hover:border-indigo-400 hover:bg-white'}`}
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
            />
            <UploadIcon className={`w-8 h-8 mb-2 ${dragActive ? 'text-indigo-600' : 'text-gray-400'}`} />
            <p className="text-sm font-medium text-gray-700">Click or Drag files</p>
            <p className="text-xs text-gray-400 mt-1">PDF & Text files supported</p>
          </div>
        </div>
      )}
      {!allowUpload && files.length > 0 && (
        <div className="p-4 bg-gray-50 border-t border-gray-200">
          <p className="text-xs text-center text-gray-500">
            Only administrators can upload documents. <a href="#admin" className="text-indigo-600 hover:underline">Admin login</a>
          </p>
        </div>
      )} */}
    </div>
  );
};

export default FileSidebar;