# Vercel Deployment Guide

This guide will help you deploy your DocuChat AI application to Vercel, including both the frontend and backend.

## Prerequisites

1. A Vercel account (sign up at [vercel.com](https://vercel.com))
2. Vercel CLI installed (optional, for local testing):
   ```bash
   npm i -g vercel
   ```

## Important Notes

### Storage Limitation
The current implementation uses **in-memory storage** which means:
- ⚠️ **Data resets on cold starts** (when Vercel functions haven't been used for a while)
- ⚠️ **Data is not persistent** across deployments

### Recommended: Use Vercel KV for Persistent Storage

For production use, you should use Vercel KV (Redis) for persistent storage:

1. **Install Vercel KV**:
   ```bash
   npm install @vercel/kv
   ```

2. **Create a KV database** in your Vercel dashboard:
   - Go to your project → Storage → Create Database → KV
   - This will give you connection strings

3. **Update `api/storage.ts`** to use Vercel KV:
   ```typescript
   import { kv } from '@vercel/kv';
   
   export const loadFiles = async (): Promise<UploadedFile[]> => {
     const files = await kv.get<UploadedFile[]>('files') || [];
     return files;
   };
   
   export const saveFiles = async (files: UploadedFile[]): Promise<void> => {
     await kv.set('files', files);
   };
   ```

## Deployment Steps

### Option 1: Deploy via Vercel Dashboard (Recommended)

1. **Push your code to GitHub/GitLab/Bitbucket**

2. **Import project in Vercel**:
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your repository
   - Vercel will auto-detect the settings

3. **Configure Environment Variables**:
   In your Vercel project settings, add these environment variables:
   - `GEMINI_API_KEY` - Your Google Gemini API key
   - `API_KEY` - Same as GEMINI_API_KEY (for compatibility)
   - `VITE_API_URL` - Leave empty (will use same origin)

4. **Deploy**:
   - Click "Deploy"
   - Vercel will build and deploy your app

### Option 2: Deploy via Vercel CLI

1. **Login to Vercel**:
   ```bash
   vercel login
   ```

2. **Deploy**:
   ```bash
   vercel
   ```

3. **Set Environment Variables**:
   ```bash
   vercel env add GEMINI_API_KEY
   vercel env add API_KEY
   ```

4. **Deploy to production**:
   ```bash
   vercel --prod
   ```

## Environment Variables

Set these in your Vercel project settings:

| Variable | Description | Required |
|----------|-------------|----------|
| `GEMINI_API_KEY` | Your Google Gemini API key | Yes |
| `API_KEY` | Same as GEMINI_API_KEY | Yes |
| `VITE_API_URL` | API URL (leave empty for same origin) | No |

## Project Structure

```
├── api/                    # Vercel serverless functions
│   ├── files.ts           # File management API
│   ├── files/[id].ts      # Individual file operations
│   ├── health.ts          # Health check
│   └── storage.ts         # Storage utility
├── server/                 # Local development server (not used on Vercel)
├── components/            # React components
├── services/              # Frontend services
└── vercel.json            # Vercel configuration
```

## API Routes

All API routes are available at `/api/*`:

- `GET /api/files` - Get all files
- `POST /api/files` - Save files
- `DELETE /api/files` - Clear all files
- `DELETE /api/files/:id` - Delete specific file
- `GET /api/health` - Health check

## Troubleshooting

### Build Fails

1. **Check Node.js version**: Vercel uses Node.js 18.x by default
   - Add `.nvmrc` file with your Node version if needed

2. **Check build logs**: Look for TypeScript or dependency errors

### API Routes Not Working

1. **Check function logs**: Go to Vercel dashboard → Functions → View logs
2. **Verify environment variables**: Make sure `GEMINI_API_KEY` is set
3. **Check CORS**: The API functions include CORS headers

### Data Loss

- This is expected with in-memory storage
- Use Vercel KV for persistent storage (see above)

## Local Testing

Test your Vercel deployment locally:

```bash
vercel dev
```

This will:
- Start a local server
- Simulate Vercel's serverless functions
- Use your local environment variables

## Production Considerations

1. **Use Vercel KV** for persistent storage
2. **Set up monitoring** in Vercel dashboard
3. **Configure custom domain** if needed
4. **Set up CI/CD** for automatic deployments
5. **Monitor function execution time** (60s max on free tier)

## Free Tier Limits

- **Function execution**: 10 seconds (Hobby), 60 seconds (Pro)
- **Bandwidth**: 100GB/month
- **Function invocations**: 100GB-hours/month

For production use, consider upgrading to Pro plan.

