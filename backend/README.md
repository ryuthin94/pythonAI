# Face Training Backend Server

Backend server for storing and managing patient face training data with MongoDB.

## Features

- ✅ Patient authentication (login/signup)
- ✅ Admin dashboard for viewing all patient data
- ✅ Session data storage (mouth opens, streaks, turns, etc.)
- ✅ MongoDB database for persistent storage
- ✅ JWT authentication
- ✅ Default admin account (username: `Testink`, password: `linking`)

## Setup Instructions

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Setup MongoDB

**Option A: MongoDB Atlas (Cloud - Recommended)**

1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create free account
3. Create a new cluster (free tier)
4. Click "Connect" → "Connect your application"
5. Copy the connection string

**Option B: Local MongoDB**

Install MongoDB Community Edition from [mongodb.com](https://www.mongodb.com/try/download/community)

### 3. Configure Environment Variables

Create `.env` file in the `backend` folder:

```bash
cp .env.example .env
```

Edit `.env` file:

```
MONGODB_URI=your-mongodb-connection-string-here
JWT_SECRET=your-secret-key-here
PORT=5000
```

**For MongoDB Atlas**, your URI should look like:

```
mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/face-training?retryWrites=true&w=majority
```

### 4. Start the Server

**Development mode (with auto-reload):**

```bash
npm run dev
```

**Production mode:**

```bash
npm start
```

Server will run on `http://localhost:5000`

### 5. Verify Server is Running

Open browser and go to:

```
http://localhost:5000/api/health
```

You should see: `{"status":"OK","message":"Server is running"}`

## Default Admin Account

- **Username:** `Testink`
- **Password:** `linking`

Access admin dashboard at: `http://localhost:5000/admin.html` (or wherever you host the admin.html)

## API Endpoints

### Authentication

- `POST /api/auth/register` - Register new patient
- `POST /api/auth/login` - Login

### Patient Data

- `POST /api/sessions` - Save session data (requires auth)
- `GET /api/sessions` - Get user's sessions (requires auth)
- `GET /api/stats` - Get user statistics (requires auth)

### Admin Routes (requires admin role)

- `GET /api/admin/patients` - Get all patients
- `GET /api/admin/sessions` - Get all sessions
- `GET /api/admin/patients/:username/sessions` - Get specific patient's sessions

## Using with the Frontend

1. Make sure backend server is running on `http://localhost:5000`
2. Open the face training web app
3. Login or signup as a patient
4. Use the app normally
5. Click "📤 Sync Data to Server" button to save session data

## Deployment Options

### Railway (Easiest)

1. Push code to GitHub
2. Go to [Railway.app](https://railway.app)
3. "New Project" → "Deploy from GitHub"
4. Add MongoDB Atlas connection string as environment variable
5. Deploy!

### Render

1. Push code to GitHub
2. Go to [Render.com](https://render.com)
3. "New Web Service" → Connect repository
4. Add environment variables
5. Deploy!

### Heroku

```bash
heroku create your-app-name
heroku config:set MONGODB_URI=your-connection-string
heroku config:set JWT_SECRET=your-secret
git push heroku main
```

## Troubleshooting

**Error: Cannot connect to MongoDB**

- Check your connection string in `.env`
- Verify IP whitelist in MongoDB Atlas (allow 0.0.0.0/0 for development)

**Error: Port already in use**

- Change PORT in `.env` file
- Or stop other process using port 5000

**CORS errors in browser**

- Backend includes CORS middleware
- If issues persist, update `cors()` configuration in `server.js`

## Security Notes

⚠️ **Important for production:**

1. Change JWT_SECRET to a strong random string
2. Use environment variables (never commit `.env` to git)
3. Enable MongoDB authentication
4. Use HTTPS in production
5. Implement rate limiting
6. Add input validation/sanitization
7. Follow HIPAA compliance guidelines for medical data

## Database Schema

### User Collection

```javascript
{
  username: String (unique),
  password: String (hashed),
  role: String ('patient' or 'admin'),
  createdAt: Date
}
```

### Session Collection

```javascript
{
  userId: ObjectId (ref: User),
  username: String,
  sessionDate: Date,
  sessionDuration: Number,
  mouthOpens: Number,
  bestStreak: Number,
  leftTurns: Number,
  rightTurns: Number,
  centerTime: Number,
  calibration: {
    calibratedMax: Number,
    requiredFraction: Number
  }
}
```
