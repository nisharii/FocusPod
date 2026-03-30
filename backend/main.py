# main.py
from fastapi import FastAPI, HTTPException, Depends, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict
from datetime import datetime, timedelta
from contextlib import contextmanager
import sqlite3
import hashlib
import secrets
import json
import asyncio

# Import ML service
try:
    from ml_service import MLService
    ml_service = MLService()
    ML_ENABLED = True
    print("K-Means ML Service loaded successfully")
except ImportError as e:
    ML_ENABLED = False
    print(f"ML Service not available: {e}")

app = FastAPI(title="FocusPod API", version="3.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()

# ==================== DATABASE MANAGER ====================
class DatabaseManager:
    """Handles all database operations with proper connection management"""
    
    def __init__(self, db_name: str = "focuspod.db"):
        self.db_name = db_name
        self.init_db()
    
    @contextmanager
    def get_connection(self):
        """Context manager for database connections"""
        conn = sqlite3.connect(self.db_name)
        conn.row_factory = sqlite3.Row
        try:
            yield conn
            conn.commit()
        except Exception as e:
            conn.rollback()
            raise e
        finally:
            conn.close()
    
    def init_db(self):
        """Initialize database schema"""
        with self.get_connection() as conn:
            cursor = conn.cursor()
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    email TEXT UNIQUE NOT NULL,
                    password_hash TEXT NOT NULL,
                    name TEXT NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                )
            """)
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS tokens (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    token TEXT UNIQUE NOT NULL,
                    expires_at TIMESTAMP NOT NULL,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            """)
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS cognitive_profiles (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER UNIQUE NOT NULL,
                    profile_type TEXT NOT NULL,
                    learning_style TEXT,
                    study_hours_per_day REAL,
                    attention_span INTEGER,
                    stress_level INTEGER,
                    motivation_level INTEGER,
                    study_environment TEXT,
                    sleep_hours REAL,
                    social_media_hours REAL,
                    kmeans_cluster INTEGER NOT NULL,
                    cluster_confidence REAL,
                    recommended_pomodoro_duration INTEGER,
                    recommended_break_duration INTEGER,
                    quiz_responses TEXT,
                    recommendations TEXT,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            """)
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS study_sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER NOT NULL,
                    theme TEXT NOT NULL,
                    duration_minutes INTEGER DEFAULT 0,
                    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    ended_at TIMESTAMP,
                    pomodoros_completed INTEGER DEFAULT 0,
                    total_focus_minutes INTEGER DEFAULT 0,
                    total_break_minutes INTEGER DEFAULT 0,
                    body_doubling_enabled INTEGER DEFAULT 0,
                    sound_enabled INTEGER DEFAULT 1,
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            """)
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS session_minutes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id INTEGER NOT NULL,
                    minute_timestamp TIMESTAMP NOT NULL,
                    activity_type TEXT NOT NULL,
                    FOREIGN KEY (session_id) REFERENCES study_sessions(id)
                )
            """)
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS body_doubling_sessions (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    room_id TEXT UNIQUE NOT NULL,
                    created_by INTEGER NOT NULL,
                    theme TEXT NOT NULL,
                    is_active INTEGER DEFAULT 1,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (created_by) REFERENCES users(id)
                )
            """)
            
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS body_doubling_participants (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    room_id TEXT NOT NULL,
                    user_id INTEGER NOT NULL,
                    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    left_at TIMESTAMP,
                    is_active INTEGER DEFAULT 1,
                    FOREIGN KEY (room_id) REFERENCES body_doubling_sessions(room_id),
                    FOREIGN KEY (user_id) REFERENCES users(id)
                )
            """)

db = DatabaseManager()

# ==================== MODELS ====================
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    name: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class CognitiveProfileCreate(BaseModel):
    learning_style: str
    study_hours_per_day: float = Field(ge=0, le=12)
    attention_span: int = Field(ge=1, le=10)
    stress_level: int = Field(ge=1, le=10)
    motivation_level: int = Field(ge=1, le=10)
    study_environment: str
    sleep_hours: float = Field(ge=3, le=12)
    social_media_hours: float = Field(ge=0, le=12)
    quiz_responses: Dict

class StudySessionCreate(BaseModel):
    theme: str
    body_doubling_enabled: bool = False
    sound_enabled: bool = True

class StudySessionUpdate(BaseModel):
    duration_minutes: int
    pomodoros_completed: int
    total_focus_minutes: int
    total_break_minutes: int

class MinuteActivity(BaseModel):
    activity_type: str  

class CreateRoomRequest(BaseModel):
    theme: str

# ==================== SERVICES ====================
class AuthService:
    """Handles authentication and authorization"""
    
    @staticmethod
    def hash_password(password: str) -> str:
        return hashlib.sha256(password.encode()).hexdigest()
    
    @staticmethod
    def generate_token() -> str:
        return secrets.token_urlsafe(32)
    
    @staticmethod
    def create_user(email: str, password: str, name: str) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            password_hash = AuthService.hash_password(password)
            
            try:
                cursor.execute(
                    "INSERT INTO users (email, password_hash, name) VALUES (?, ?, ?)",
                    (email, password_hash, name)
                )
                user_id = cursor.lastrowid
                
                token = AuthService.generate_token()
                expires_at = datetime.now() + timedelta(days=30)
                cursor.execute(
                    "INSERT INTO tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
                    (user_id, token, expires_at)
                )
                
                return {
                    "user_id": user_id,
                    "email": email,
                    "name": name,
                    "token": token
                }
            except sqlite3.IntegrityError:
                raise HTTPException(status_code=400, detail="Email already registered")
    
    @staticmethod
    def login_user(email: str, password: str) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            password_hash = AuthService.hash_password(password)
            
            cursor.execute(
                "SELECT id, email, name FROM users WHERE email = ? AND password_hash = ?",
                (email, password_hash)
            )
            user = cursor.fetchone()
            
            if not user:
                raise HTTPException(status_code=401, detail="Invalid credentials")
            
            token = AuthService.generate_token()
            expires_at = datetime.now() + timedelta(days=30)
            cursor.execute(
                "INSERT INTO tokens (user_id, token, expires_at) VALUES (?, ?, ?)",
                (user['id'], token, expires_at)
            )
            
            return {
                "user_id": user['id'],
                "email": user['email'],
                "name": user['name'],
                "token": token
            }
    
    @staticmethod
    def verify_token(token: str) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT u.id, u.email, u.name 
                FROM tokens t 
                JOIN users u ON t.user_id = u.id 
                WHERE t.token = ? AND t.expires_at > ?
            """, (token, datetime.now()))
            
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=401, detail="Invalid or expired token")
            
            return dict(user)


class ProfileService:
    """Manages cognitive profiles using K-Means clustering"""

    @staticmethod
    def _run_ml(profile_data: CognitiveProfileCreate) -> dict:
        """Run K-Means ML on the provided profile data and return results."""
        if not ML_ENABLED:
            raise HTTPException(status_code=503, detail="ML Service not available")

        user_data = {
            'learning_style': profile_data.learning_style,
            'study_hours_per_day': profile_data.study_hours_per_day,
            'attention_span': profile_data.attention_span,
            'stress_level': profile_data.stress_level,
            'motivation_level': profile_data.motivation_level,
            'study_environment': profile_data.study_environment,
            'sleep_hours': profile_data.sleep_hours,
            'social_media_hours': profile_data.social_media_hours,
            **profile_data.quiz_responses
        }

        ml_result = ml_service.predict_profile(user_data)
        print(f"K-Means Classification: {ml_result['profile_type']} (Cluster {ml_result['cluster']}, Confidence {ml_result['confidence']:.2%})")
        return ml_result

    @staticmethod
    def create_profile(user_id: int, profile_data: CognitiveProfileCreate) -> dict:
        ml_result = ProfileService._run_ml(profile_data)

        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO cognitive_profiles 
                (user_id, profile_type, learning_style, study_hours_per_day, 
                 attention_span, stress_level, motivation_level, study_environment,
                 sleep_hours, social_media_hours, kmeans_cluster, cluster_confidence,
                 recommended_pomodoro_duration, recommended_break_duration,
                 quiz_responses, recommendations)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                user_id, ml_result['profile_type'], profile_data.learning_style,
                profile_data.study_hours_per_day, profile_data.attention_span,
                profile_data.stress_level, profile_data.motivation_level,
                ml_result['recommended_environment'], profile_data.sleep_hours,
                profile_data.social_media_hours, ml_result['cluster'],
                ml_result['confidence'], ml_result['recommended_pomodoro_duration'],
                ml_result['recommended_break_duration'],
                json.dumps(profile_data.quiz_responses),
                json.dumps(ml_result['recommendations'])
            ))

        return ProfileService.get_profile(user_id)

    @staticmethod
    def update_profile(user_id: int, profile_data: CognitiveProfileCreate) -> dict:
        """Re-run ML with new answers and update the profile in place."""
        ml_result = ProfileService._run_ml(profile_data)

        with db.get_connection() as conn:
            cursor = conn.cursor()
            # Check the profile exists first
            cursor.execute("SELECT id FROM cognitive_profiles WHERE user_id = ?", (user_id,))
            if not cursor.fetchone():
                raise HTTPException(status_code=404, detail="Profile not found. Create a profile first.")

            cursor.execute("""
                UPDATE cognitive_profiles SET
                    profile_type = ?,
                    learning_style = ?,
                    study_hours_per_day = ?,
                    attention_span = ?,
                    stress_level = ?,
                    motivation_level = ?,
                    study_environment = ?,
                    sleep_hours = ?,
                    social_media_hours = ?,
                    kmeans_cluster = ?,
                    cluster_confidence = ?,
                    recommended_pomodoro_duration = ?,
                    recommended_break_duration = ?,
                    quiz_responses = ?,
                    recommendations = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE user_id = ?
            """, (
                ml_result['profile_type'], profile_data.learning_style,
                profile_data.study_hours_per_day, profile_data.attention_span,
                profile_data.stress_level, profile_data.motivation_level,
                ml_result['recommended_environment'], profile_data.sleep_hours,
                profile_data.social_media_hours, ml_result['cluster'],
                ml_result['confidence'], ml_result['recommended_pomodoro_duration'],
                ml_result['recommended_break_duration'],
                json.dumps(profile_data.quiz_responses),
                json.dumps(ml_result['recommendations']),
                user_id
            ))

        return ProfileService.get_profile(user_id)

    @staticmethod
    def get_profile(user_id: int) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT * FROM cognitive_profiles WHERE user_id = ?",
                (user_id,)
            )
            profile = cursor.fetchone()
            
            if not profile:
                return None
            
            profile_dict = dict(profile)
            if profile_dict.get('recommendations'):
                profile_dict['recommendations'] = json.loads(profile_dict['recommendations'])
            if profile_dict.get('quiz_responses'):
                try:
                    profile_dict['quiz_responses'] = json.loads(profile_dict['quiz_responses'])
                except (json.JSONDecodeError, TypeError):
                    profile_dict['quiz_responses'] = {}

            return profile_dict


class StudySessionService:
    """Manages study sessions with minute-level tracking"""
    
    @staticmethod
    def create_session(user_id: int, session_data: StudySessionCreate) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO study_sessions 
                (user_id, theme, body_doubling_enabled, sound_enabled) 
                VALUES (?, ?, ?, ?)
            """, (user_id, session_data.theme, 
                  1 if session_data.body_doubling_enabled else 0,
                  1 if session_data.sound_enabled else 0))
            
            session_id = cursor.lastrowid
            
            return {
                "session_id": session_id,
                "started_at": datetime.now().isoformat(),
                "theme": session_data.theme
            }
    
    @staticmethod
    def log_minute(session_id: int, activity_type: str):
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO session_minutes (session_id, minute_timestamp, activity_type)
                VALUES (?, ?, ?)
            """, (session_id, datetime.now(), activity_type))
    
    @staticmethod
    def end_session(session_id: int, user_id: int, update_data: StudySessionUpdate):
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                UPDATE study_sessions 
                SET ended_at = ?, 
                    duration_minutes = ?,
                    pomodoros_completed = ?,
                    total_focus_minutes = ?,
                    total_break_minutes = ?
                WHERE id = ? AND user_id = ?
            """, (datetime.now(), update_data.duration_minutes,
                  update_data.pomodoros_completed, update_data.total_focus_minutes,
                  update_data.total_break_minutes, session_id, user_id))
    
    @staticmethod
    def get_user_stats(user_id: int) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            
            cursor.execute("""
                SELECT COALESCE(SUM(duration_minutes), 0) as total_minutes,
                       COALESCE(SUM(total_focus_minutes), 0) as focus_minutes,
                       COALESCE(SUM(total_break_minutes), 0) as break_minutes
                FROM study_sessions 
                WHERE user_id = ? AND ended_at IS NOT NULL
            """, (user_id,))
            time_data = cursor.fetchone()
            
            cursor.execute("""
                SELECT COUNT(*) as count,
                       COALESCE(SUM(pomodoros_completed), 0) as total_pomodoros
                FROM study_sessions 
                WHERE user_id = ? AND ended_at IS NOT NULL
            """, (user_id,))
            session_data = cursor.fetchone()
            
            cursor.execute("""
                SELECT 
                    DATE(started_at) as study_date,
                    CAST(strftime('%w', started_at) AS INTEGER) as day_of_week,
                    COALESCE(SUM(duration_minutes), 0) as total_minutes,
                    COALESCE(SUM(pomodoros_completed), 0) as pomodoros
                FROM study_sessions
                WHERE user_id = ? 
                AND started_at >= datetime('now', '-7 days')
                AND ended_at IS NOT NULL
                GROUP BY DATE(started_at)
                ORDER BY study_date
            """, (user_id,))
            
            weekly_results = cursor.fetchall()
            weekly_data = []
            
            days_dict = {}
            for row in weekly_results:
                day = row['day_of_week']
                days_dict[day] = {
                    'minutes': row['total_minutes'],
                    'hours': round(row['total_minutes'] / 60, 1),
                    'pomodoros': row['pomodoros']
                }
            
            for day in range(7):
                if day in days_dict:
                    weekly_data.append({
                        'day': day,
                        **days_dict[day]
                    })
                else:
                    weekly_data.append({
                        'day': day,
                        'minutes': 0,
                        'hours': 0.0,
                        'pomodoros': 0
                    })
            
            cursor.execute("""
                SELECT 
                    DATE(started_at) as study_date,
                    COALESCE(SUM(duration_minutes), 0) as total_minutes
                FROM study_sessions
                WHERE user_id = ? 
                AND started_at >= datetime('now', '-30 days')
                AND ended_at IS NOT NULL
                GROUP BY DATE(started_at)
                ORDER BY study_date
            """, (user_id,))
            
            monthly_results = cursor.fetchall()
            monthly_data = [
                {'date': row['study_date'], 'minutes': row['total_minutes']}
                for row in monthly_results
            ]
            
            return {
                "total_minutes": int(time_data['total_minutes']),
                "total_hours": round(time_data['total_minutes'] / 60, 1),
                "focus_minutes": int(time_data['focus_minutes']),
                "break_minutes": int(time_data['break_minutes']),
                "total_sessions": session_data['count'],
                "total_pomodoros": session_data['total_pomodoros'],
                "weekly_data": weekly_data,
                "monthly_data": monthly_data
            }


class BodyDoublingService:
    """Manages body doubling rooms and participants"""
    
    @staticmethod
    def create_room(user_id: int, theme: str) -> dict:
        room_id = secrets.token_urlsafe(8) 
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO body_doubling_sessions (room_id, created_by, theme)
                VALUES (?, ?, ?)
            """, (room_id, user_id, theme))
            
            cursor.execute("""
                INSERT INTO body_doubling_participants (room_id, user_id)
                VALUES (?, ?)
            """, (room_id, user_id))
            
            return {"room_id": room_id, "theme": theme}
    
    @staticmethod
    def join_room(room_id: str, user_id: int) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            
            cursor.execute(
                "SELECT room_id, theme FROM body_doubling_sessions WHERE room_id = ? AND is_active = 1",
                (room_id,)
            )
            room = cursor.fetchone()
            if not room:
                raise HTTPException(status_code=404, detail="Room not found or no longer active")

            
            cursor.execute(
                "SELECT id FROM body_doubling_participants WHERE room_id = ? AND user_id = ? AND is_active = 1",
                (room_id, user_id)
            )
            if cursor.fetchone():
                return {"room_id": room_id, "theme": room['theme'], "rejoined": True}

            cursor.execute("""
                INSERT INTO body_doubling_participants (room_id, user_id)
                VALUES (?, ?)
            """, (room_id, user_id))

            return {"room_id": room_id, "theme": room['theme'], "rejoined": False}
    
    @staticmethod
    def leave_room(room_id: str, user_id: int):
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                UPDATE body_doubling_participants
                SET left_at = ?, is_active = 0
                WHERE room_id = ? AND user_id = ? AND is_active = 1
            """, (datetime.now(), room_id, user_id))
    
    @staticmethod
    def get_active_participants(room_id: str) -> List[dict]:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT u.id, u.name, bp.joined_at
                FROM body_doubling_participants bp
                JOIN users u ON bp.user_id = u.id
                WHERE bp.room_id = ? AND bp.is_active = 1
                ORDER BY bp.joined_at
            """, (room_id,))
            
            return [dict(row) for row in cursor.fetchall()]

    @staticmethod
    def get_active_rooms() -> List[dict]:
        """List all currently active rooms with participant counts."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT bds.room_id, bds.theme, u.name AS host_name,
                       COUNT(bdp.id) AS participant_count,
                       bds.created_at
                FROM body_doubling_sessions bds
                JOIN users u ON bds.created_by = u.id
                LEFT JOIN body_doubling_participants bdp
                    ON bds.room_id = bdp.room_id AND bdp.is_active = 1
                WHERE bds.is_active = 1
                GROUP BY bds.room_id
                ORDER BY bds.created_at DESC
            """)
            return [dict(row) for row in cursor.fetchall()]

    @staticmethod
    def get_room_info(room_id: str) -> dict:
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT bds.room_id, bds.theme, u.name AS host_name, bds.is_active, bds.created_at
                FROM body_doubling_sessions bds
                JOIN users u ON bds.created_by = u.id
                WHERE bds.room_id = ?
            """, (room_id,))
            row = cursor.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Room not found")
            return dict(row)

    @staticmethod
    def close_room(room_id: str, user_id: int):
        """Mark a room as inactive (host only)."""
        with db.get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "UPDATE body_doubling_sessions SET is_active = 0 WHERE room_id = ? AND created_by = ?",
                (room_id, user_id)
            )
            cursor.execute(
                "UPDATE body_doubling_participants SET is_active = 0, left_at = ? WHERE room_id = ?",
                (datetime.now(), room_id)
            )


# ==================== WEBSOCKET MANAGER ====================
class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, List[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket, room_id: str):
        await websocket.accept()
        if room_id not in self.active_connections:
            self.active_connections[room_id] = []
        self.active_connections[room_id].append(websocket)
    
    def disconnect(self, websocket: WebSocket, room_id: str):
        if room_id in self.active_connections:
            try:
                self.active_connections[room_id].remove(websocket)
            except ValueError:
                pass
    
    async def broadcast(self, message: dict, room_id: str):
        if room_id in self.active_connections:
            dead = []
            for connection in self.active_connections[room_id]:
                try:
                    await connection.send_json(message)
                except Exception:
                    dead.append(connection)
            for c in dead:
                self.active_connections[room_id].remove(c)

manager = ConnectionManager()

# ==================== DEPENDENCIES ====================
async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    token = credentials.credentials
    return AuthService.verify_token(token)

# ==================== ROUTES ====================
@app.get("/")
async def root():
    return {
        "message": "FocusPod API with K-Means ML", 
        "version": "3.1.0",
        "ml_enabled": ML_ENABLED,
        "clustering": "K-Means"
    }

@app.post("/api/auth/register")
async def register(user: UserRegister):
    return AuthService.create_user(user.email, user.password, user.name)

@app.post("/api/auth/login")
async def login(credentials: UserLogin):
    return AuthService.login_user(credentials.email, credentials.password)

@app.get("/api/auth/me")
async def get_me(current_user: dict = Depends(get_current_user)):
    return current_user

# --- Profile ---
@app.post("/api/profile")
async def create_profile(
    profile: CognitiveProfileCreate,
    current_user: dict = Depends(get_current_user)
):
    return ProfileService.create_profile(current_user['id'], profile)

@app.put("/api/profile")
async def update_profile(
    profile: CognitiveProfileCreate,
    current_user: dict = Depends(get_current_user)
):
    """Re-run K-Means with updated answers and refresh the stored profile."""
    return ProfileService.update_profile(current_user['id'], profile)

@app.get("/api/profile")
async def get_profile(current_user: dict = Depends(get_current_user)):
    profile = ProfileService.get_profile(current_user['id'])
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile

# --- Sessions ---
@app.post("/api/sessions")
async def create_session(
    session: StudySessionCreate,
    current_user: dict = Depends(get_current_user)
):
    return StudySessionService.create_session(current_user['id'], session)

@app.post("/api/sessions/{session_id}/log-minute")
async def log_minute(
    session_id: int,
    activity: MinuteActivity,
    current_user: dict = Depends(get_current_user)
):
    StudySessionService.log_minute(session_id, activity.activity_type)
    return {"message": "Minute logged"}

@app.put("/api/sessions/{session_id}/end")
async def end_session(
    session_id: int,
    update: StudySessionUpdate,
    current_user: dict = Depends(get_current_user)
):
    StudySessionService.end_session(session_id, current_user['id'], update)
    return {"message": "Session ended successfully"}

@app.get("/api/stats")
async def get_stats(current_user: dict = Depends(get_current_user)):
    return StudySessionService.get_user_stats(current_user['id'])

# --- Body Doubling / Classrooms ---
@app.get("/api/body-doubling/rooms")
async def list_active_rooms(current_user: dict = Depends(get_current_user)):
    """Return all currently active study classrooms."""
    return BodyDoublingService.get_active_rooms()

@app.post("/api/body-doubling/create")
async def create_body_doubling_room(
    body: CreateRoomRequest,
    current_user: dict = Depends(get_current_user)
):
    return BodyDoublingService.create_room(current_user['id'], body.theme)

@app.post("/api/body-doubling/{room_id}/join")
async def join_body_doubling_room(
    room_id: str,
    current_user: dict = Depends(get_current_user)
):
    return BodyDoublingService.join_room(room_id, current_user['id'])

@app.post("/api/body-doubling/{room_id}/leave")
async def leave_body_doubling_room(
    room_id: str,
    current_user: dict = Depends(get_current_user)
):
    BodyDoublingService.leave_room(room_id, current_user['id'])
    return {"message": "Left room"}

@app.get("/api/body-doubling/{room_id}/info")
async def get_room_info(room_id: str):
    return BodyDoublingService.get_room_info(room_id)

@app.get("/api/body-doubling/{room_id}/participants")
async def get_room_participants(room_id: str):
    return BodyDoublingService.get_active_participants(room_id)

@app.websocket("/ws/body-doubling/{room_id}")
async def websocket_body_doubling(websocket: WebSocket, room_id: str):
    await manager.connect(websocket, room_id)
    try:
        while True:
            data = await websocket.receive_json()
            await manager.broadcast(data, room_id)
    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)

if __name__ == "__main__":
    import uvicorn
    print("Starting FocusPod API Server...")
    print(f"K-Means ML Service: {'Enabled' if ML_ENABLED else 'Disabled'}")
    uvicorn.run(app, host="0.0.0.0", port=8000)
