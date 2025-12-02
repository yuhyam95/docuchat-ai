import { UploadedFile } from '../types';

// Use same origin if VITE_API_URL is empty (for Vercel deployment)
const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl;
  if (typeof window !== 'undefined') return window.location.origin;
  return 'http://localhost:3001';
};

const API_URL = getApiUrl();


/**
 * Saves files to backend server
 */
export const saveFilesToStorage = async (files: UploadedFile[]): Promise<void> => {
  try {
    const response = await fetch(`${API_URL}/api/files`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ files }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: response.statusText }));
      throw new Error(error.error || `Failed to save files: ${response.statusText}`);
    }
  } catch (error) {
    console.error('Failed to save files to server:', error);
    throw error;
  }
};

/**
 * Loads files from backend server
 */
export const loadFilesFromStorage = async (): Promise<UploadedFile[]> => {
  try {
    const response = await fetch(`${API_URL}/api/files`, {
      method: 'GET',
    });

    if (!response.ok) {
      if (response.status === 404) {
        return []; // No files found
      }
      throw new Error(`Failed to load files: ${response.statusText}`);
    }

    const data = await response.json();
    return data.files || [];
  } catch (error) {
    console.error('Failed to load files from server:', error);
    // Return empty array on error so app can still function
    return [];
  }
};

/**
 * Deletes a specific file from the server
 */
export const deleteFileFromStorage = async (fileId: string): Promise<void> => {
  try {
    const response = await fetch(`${API_URL}/api/files/${fileId}`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(`Failed to delete file: ${response.statusText}`);
    }
  } catch (error) {
    console.error('Failed to delete file from server:', error);
    throw error;
  }
};

/**
 * Clears all stored files from the server
 */
export const clearFilesFromStorage = async (): Promise<void> => {
  try {
    const response = await fetch(`${API_URL}/api/files`, {
      method: 'DELETE',
    });

    if (!response.ok) {
      throw new Error(`Failed to clear files: ${response.statusText}`);
    }
  } catch (error) {
    console.error('Failed to clear files from server:', error);
    throw error;
  }
};
