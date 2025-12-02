import { GoogleGenAI, Chat, GenerateContentResponse, Part } from "@google/genai";
import { UploadedFile } from '../types';
import { GEMINI_MODEL } from '../constants';

let chatSession: Chat | null = null;
let genAI: GoogleGenAI | null = null;
let currentFiles: UploadedFile[] = [];
let isFirstMessage = true;

const getGenAI = (): GoogleGenAI => {
  if (!genAI) {
    if (!process.env.API_KEY) {
      throw new Error("API_KEY is missing from environment variables");
    }
    genAI = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }
  return genAI;
};

export const initializeChat = (files: UploadedFile[]) => {
  const ai = getGenAI();
  
  // Store files for use in messages
  currentFiles = files;
  isFirstMessage = true;
  
  // System instruction can only contain text, not PDFs or other multimodal content
  // So we only put the role/prompt here
  const systemInstructionText = files.length === 0
    ? "You are a helpful, intelligent document assistant. The user has not uploaded any documents yet. Assist them with general questions. Always respond in the same language that the user uses in their questions."
    : "You are a helpful, intelligent document assistant. The user has provided documents organized by categories that will be included in the conversation. Use the content of these documents to answer questions. When referencing information from the documents, ALWAYS cite the category name (e.g., 'according to the Seasonal Climate Prediction...' or 'based on the [Category Name]...') instead of saying 'according to the documents provided' or 'according to the documents'. If the answer is not in the documents, state that clearly but try to use your general knowledge to help if appropriate, while distinguishing between document facts and general knowledge. IMPORTANT: Always detect the primary language of the documents and the user's questions, and respond in the same language. If documents are in Hausa, Igbo, Yoruba, or any other language, respond in that language. If the user asks in a different language than the documents, prioritize matching the user's question language, but maintain consistency throughout the conversation.";

  chatSession = ai.chats.create({
    model: GEMINI_MODEL,
    config: {
      systemInstruction: systemInstructionText, // Only text allowed in system instruction
      temperature: 0.2, // Lower temperature for faster, more focused responses
      maxOutputTokens: 4096, // Reduced for faster responses (can be increased if needed)
      topP: 0.8, // More focused sampling
      topK: 20, // Limit vocabulary for faster generation
    },
  });
};

// Helper function to truncate very long documents to improve response time
// Reduced to 300K chars to prevent API overload (503 errors)
const truncateContent = (content: string, maxLength: number = 300000): string => {
  if (content.length <= maxLength) {
    return content;
  }
  // Truncate but keep it at a sentence boundary if possible
  const truncated = content.substring(0, maxLength);
  const lastPeriod = truncated.lastIndexOf('.');
  if (lastPeriod > maxLength * 0.9) {
    return truncated.substring(0, lastPeriod + 1) + '\n\n[Document truncated for performance - first 300K characters shown]';
  }
  return truncated + '\n\n[Document truncated for performance - first 300K characters shown]';
};

// Helper function to build document parts for inclusion in messages
// Now optimized for text files (PDFs are converted to text on upload)
const buildDocumentParts = (): Part[] => {
  const parts: Part[] = [];
  
  if (currentFiles.length === 0) {
    return parts;
  }
  
  // Group files by category
  const filesByCategory = currentFiles.reduce((acc, file) => {
    const category = file.category || 'Uncategorized';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(file);
    return acc;
  }, {} as Record<string, typeof currentFiles>);
  
  // Add instruction text
  parts.push({ text: "Here are the documents organized by category. When answering questions, always reference the category name (e.g., 'according to the [Category Name]...') instead of saying 'according to the documents provided':\n\n" });
  
  // Iterate through categories
  Object.entries(filesByCategory).forEach(([category, files]) => {
    // Add category header
    parts.push({ text: `=== CATEGORY: ${category} ===\n\n` });
    
    // Add documents in this category
    files.forEach((file, index) => {
      // Add a header for the document
      parts.push({ text: `--- Document ${index + 1} in ${category}: ${file.name} ---\n` });
      
      // All files are now text (PDFs converted on upload)
      if (file.content) {
        // Truncate very long documents to improve response time
        const content = truncateContent(file.content);
        parts.push({ text: content });
      }
      
      // Add a separator/newline after each document
      parts.push({ text: "\n\n" });
    });
    
    // Add separator between categories
    parts.push({ text: "\n" });
  });
  
  return parts;
};

// Helper function to parse error messages from Gemini API
const parseGeminiError = (error: any): string => {
  try {
    // Try to extract error message from various error formats
    if (error?.error?.message) {
      // Try to parse nested JSON error message
      try {
        const parsed = JSON.parse(error.error.message);
        if (parsed?.error?.message) {
          return parsed.error.message;
        }
      } catch {
        // If not JSON, use the message directly
        return error.error.message;
      }
      return error.error.message;
    }
    if (error?.message) {
      return error.message;
    }
    if (typeof error === 'string') {
      return error;
    }
    return 'An unknown error occurred';
  } catch {
    return 'An error occurred while processing your request';
  }
};

// Helper function to check if error is retryable (503, 429, etc.)
const isRetryableError = (error: any): boolean => {
  const errorCode = error?.code || error?.error?.code || error?.status;
  const status = error?.status || error?.error?.status;
  
  // Retry on 503 (service unavailable), 429 (rate limit), 500 (server error)
  return errorCode === 503 || errorCode === 429 || errorCode === 500 ||
         status === 'UNAVAILABLE' || status === 'RESOURCE_EXHAUSTED' ||
         status === 'INTERNAL';
};

// Helper function to sleep/delay
const sleep = (ms: number): Promise<void> => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

// Retry with exponential backoff
const retryWithBackoff = async <T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> => {
  let lastError: any;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      // Don't retry if it's not a retryable error or we've exhausted retries
      if (!isRetryableError(error) || attempt === maxRetries) {
        throw error;
      }
      
      // Calculate exponential backoff delay
      const delay = baseDelay * Math.pow(2, attempt);
      console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms...`);
      await sleep(delay);
    }
  }
  
  throw lastError;
};

export const sendMessageStream = async function* (text: string): AsyncGenerator<string, void, unknown> {
  if (!chatSession) {
    throw new Error("Chat session not initialized");
  }

  try {
    // For the first message, include all documents so they're in the chat history
    // For subsequent messages, just send the user's text (documents are already in history)
    let message: string | Part[] = text;
    
    if (isFirstMessage && currentFiles.length > 0) {
      const totalChars = currentFiles.reduce((sum, f) => sum + (f.content?.length || 0), 0);
      console.log(`Including ${currentFiles.length} file(s) (${(totalChars / 1000).toFixed(0)}K chars) in first message...`);
      const startTime = Date.now();
      
      // Include documents in the first message
      const documentParts = buildDocumentParts();
      message = [
        ...documentParts,
        { text: `\nNow, please answer this question in the same language as the documents (or the question if it's in a different language): ${text}` }
      ];
      
      const buildTime = Date.now() - startTime;
      console.log(`Document parts built in ${buildTime}ms`);
      
      isFirstMessage = false;
    }
    
    // Retry logic with exponential backoff for 503/429 errors
    const streamStartTime = Date.now();
    let resultStream: any;
    
    try {
      resultStream = await retryWithBackoff(async () => {
        return await chatSession!.sendMessageStream({ message });
      });
    } catch (error: any) {
      // If retries failed, throw a user-friendly error
      const errorMessage = parseGeminiError(error);
      if (isRetryableError(error)) {
        throw new Error(`The model is currently overloaded. Please try again in a few moments. (${errorMessage})`);
      }
      throw new Error(errorMessage);
    }
    
    console.log(`Stream started in ${Date.now() - streamStartTime}ms`);

    let firstChunkTime: number | null = null;
    for await (const chunk of resultStream) {
       // Type assertion to handle the chunk safely
       const c = chunk as GenerateContentResponse;
       if (c.text) {
         if (firstChunkTime === null) {
           firstChunkTime = Date.now();
           console.log(`First chunk received in ${firstChunkTime - streamStartTime}ms`);
         }
         yield c.text;
       }
    }
  } catch (error) {
    console.error("Error sending message to Gemini:", error);
    // Re-throw with parsed error message
    const errorMessage = parseGeminiError(error);
    throw new Error(errorMessage);
  }
};