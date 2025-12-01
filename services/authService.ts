/**
 * Simple admin authentication service
 * Uses localStorage to persist admin session
 */

const ADMIN_SESSION_KEY = 'scp_chatbot_admin_session';
const ADMIN_PASSWORD_KEY = 'scp_chatbot_admin_password';

// Default admin password (should be changed in production)
const DEFAULT_ADMIN_PASSWORD = 'admin123';

/**
 * Get admin password from environment or use default
 */
const getAdminPassword = (): string => {
  // Check if password is set in localStorage (for easy configuration)
  const storedPassword = localStorage.getItem(ADMIN_PASSWORD_KEY);
  if (storedPassword) {
    return storedPassword;
  }
  
  // Check environment variable (for production)
  const envPassword = import.meta.env.VITE_ADMIN_PASSWORD;
  if (envPassword) {
    return envPassword;
  }
  
  // Default password (change this!)
  return DEFAULT_ADMIN_PASSWORD;
};

/**
 * Check if user is authenticated as admin
 */
export const isAdminAuthenticated = (): boolean => {
  const session = localStorage.getItem(ADMIN_SESSION_KEY);
  if (!session) return false;
  
  try {
    const sessionData = JSON.parse(session);
    // Check if session is still valid (24 hours)
    const now = Date.now();
    if (now > sessionData.expires) {
      localStorage.removeItem(ADMIN_SESSION_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
};

/**
 * Authenticate admin with password
 */
export const authenticateAdmin = (password: string): boolean => {
  const adminPassword = getAdminPassword();
  if (password === adminPassword) {
    // Create session that expires in 24 hours
    const sessionData = {
      authenticated: true,
      expires: Date.now() + (24 * 60 * 60 * 1000), // 24 hours
      timestamp: Date.now()
    };
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(sessionData));
    return true;
  }
  return false;
};

/**
 * Logout admin
 */
export const logoutAdmin = (): void => {
  localStorage.removeItem(ADMIN_SESSION_KEY);
};

/**
 * Set admin password (for configuration)
 */
export const setAdminPassword = (password: string): void => {
  localStorage.setItem(ADMIN_PASSWORD_KEY, password);
};

