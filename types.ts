export interface UploadedFile {
  id: string;
  name: string;
  content: string;
  type: string;
  size: number;
  category?: string; // Optional category for organizing files (e.g., "Seasonal Climate Prediction")
}

export interface Message {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  error: string | null;
}