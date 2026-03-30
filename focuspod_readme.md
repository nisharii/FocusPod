# FocusPod - Setup Guide

AI-powered study platform with K-Means cognitive profiling and Pomodoro timer.

## Quick Start

### Backend Setup

1. **Create virtual environment in the backend folder:**
```bash
python -m venv .venv
```
2. **Activate the virtual environment**
   - `Windows Powershell` 
   ```bash 
   .venv\Scripts\Activate.ps1
   ```
   - `Windows Command Prompt` 
   ```bash 
   .venv\Scripts\activate
   ```

4. **Install dependencies:**
```bash
pip install -r requirements.txt
```

5. **Run the backend server:**
```bash
python main.py
```

Backend will start at `http://localhost:8000`

### Frontend Setup

1. **Install dependencies:**
```bash
npm install lucide-react
```

2. **Start development server:**
```bash
npm start
```

## Features

- **K-Means Profiling**: ML-powered cognitive profile detection
- **Pomodoro Timer**: AI-optimized focus/break durations
- **Body Doubling**: Camera-based accountability
- **Progress Tracking**: Detailed analytics dashboard
- **Ambient Environments**: Library, Cafe, Nature sounds

## Profile Types

- **High Performer**: 50min focus / 10min break
- **High Support Needed**: 15min focus / 5min break
- **Variable Focus**: 25min focus / 5min break
- **Structured Learner**: 30min focus / 5min break

## Default Login (for testing)

After registration, complete the 13-question cognitive profile quiz to receive your personalized K-Means cluster assignment.

## Tech Stack

- **Frontend**: React, Tailwind CSS, Lucide Icons
- **Backend**: FastAPI, SQLite
- **ML**: scikit-learn K-Means clustering
- **Real-time**: WebSockets for body doubling

## Troubleshooting

**ML Service not loading?**
- Ensure scikit-learn and joblib are installed
- Check if `backend/models/` folder exists with saved models
- If models missing, they will auto-generate on first run

**CORS errors?**
- Backend must run on port 8000
- Frontend must point to `http://localhost:8000/api`

**Camera not working?**
- Allow camera permissions in browser
- Use HTTPS in production

## API Endpoints

- `POST /api/auth/register` - Create account
- `POST /api/auth/login` - Login
- `POST /api/profile` - Create cognitive profile
- `GET /api/stats` - Get user statistics
- `POST /api/sessions` - Start study session

---

**Note**: The ML service automatically loads pre-trained K-Means models from `backend/models/kmeans_model.pkl` and `backend/models/scaler.pkl` if they exist. If not found, it trains a new model with 500 synthetic samples representing 4 cognitive profiles based on 13 learning behavior features. Once trained, the model is saved and reused for all future predictions.