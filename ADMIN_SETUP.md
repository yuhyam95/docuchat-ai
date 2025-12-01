# Admin Interface Setup

The SCP ChatBot now includes an admin interface for document management. Only administrators can upload documents.

## Default Admin Password

The default admin password is: `admin123`

**⚠️ IMPORTANT: Change this password in production!**

## How to Access Admin Panel

1. Navigate to `http://localhost:3000/#admin` in your browser
2. Enter the admin password
3. You'll be redirected to the admin panel where you can upload and manage documents

## Changing the Admin Password

### Option 1: Environment Variable (Recommended for Production)

Add to your `.env.local` file:

```env
VITE_ADMIN_PASSWORD=your_secure_password_here
```

### Option 2: Browser Console (Quick Setup)

Open browser console and run:

```javascript
localStorage.setItem('scp_chatbot_admin_password', 'your_new_password');
```

## Features

### Admin Panel
- Upload multiple documents (PDF, TXT, MD, JSON, etc.)
- View all uploaded documents
- Remove documents
- Documents are automatically converted from PDF to text for faster processing

### Regular Users
- Can only view documents (no upload/delete)
- Can chat with the AI about available documents
- See a link to admin login if they try to access upload features

## Security Notes

- Admin sessions expire after 24 hours
- Password is stored in localStorage (for simple setup) or environment variables (for production)
- For production, use environment variables and never commit passwords to git
- Consider implementing more robust authentication (JWT, OAuth, etc.) for production use

## URL Routing

- `/` or `/#` - Regular chat interface
- `/#admin` - Admin login/panel (requires authentication)

