import React, { useState, useEffect, useRef } from 'react';
import {
  Play, Pause, RotateCcw, Volume2, VolumeX, Coffee, Library, Trees,
  Video, VideoOff, MessageSquare, Send, Clock, LogOut, Check, BookOpen,
  BarChart3, Users, AlertCircle, TrendingUp, Target, Brain, Zap,
  User, Settings, Copy, Link, ChevronRight, X, Hash, RefreshCw, Edit3,
  UserPlus, DoorOpen, CheckCircle
} from 'lucide-react';

const API_BASE = 'http://localhost:8000/api';
const WS_BASE  = 'ws://localhost:8000/ws';

// ==================== API SERVICE ====================
class APIService {
  static async request(endpoint, options = {}) {
    const token = sessionStorage.getItem('token');
    const headers = {
      'Content-Type': 'application/json',
      ...(token && { 'Authorization': `Bearer ${token}` }),
      ...options.headers
    };
    const response = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ detail: 'Request failed' }));
      throw new Error(error.detail || 'Request failed');
    }
    return response.json();
  }

  static auth = {
    register: (data) => APIService.request('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
    login:    (data) => APIService.request('/auth/login',    { method: 'POST', body: JSON.stringify(data) }),
    getMe:    ()     => APIService.request('/auth/me')
  };

  static profile = {
    create: (data) => APIService.request('/profile', { method: 'POST', body: JSON.stringify(data) }),
    update: (data) => APIService.request('/profile', { method: 'PUT',  body: JSON.stringify(data) }),
    get:    ()     => APIService.request('/profile')
  };

  static sessions = {
    create:    (data)    => APIService.request('/sessions', { method: 'POST', body: JSON.stringify(data) }),
    logMinute: (id, data) => APIService.request(`/sessions/${id}/log-minute`, { method: 'POST', body: JSON.stringify(data) }),
    end:       (id, data) => APIService.request(`/sessions/${id}/end`,        { method: 'PUT',  body: JSON.stringify(data) })
  };

  static stats = {
    get: () => APIService.request('/stats')
  };

  static bodyDoubling = {
    listRooms:   ()         => APIService.request('/body-doubling/rooms'),
    createRoom:  (theme)    => APIService.request('/body-doubling/create', { method: 'POST', body: JSON.stringify({ theme }) }),
    joinRoom:    (roomId)   => APIService.request(`/body-doubling/${roomId}/join`, { method: 'POST' }),
    leaveRoom:   (roomId)   => APIService.request(`/body-doubling/${roomId}/leave`, { method: 'POST' }),
    participants:(roomId)   => APIService.request(`/body-doubling/${roomId}/participants`),
    roomInfo:    (roomId)   => APIService.request(`/body-doubling/${roomId}/info`)
  };
}

// ==================== MAIN APP ====================
const FocusPodApp = () => {
  const [user, setUser]               = useState(null);
  const [currentView, setCurrentView] = useState('landing');
  const [profile, setProfile]         = useState(null);
  const [loading, setLoading]         = useState(true);

  useEffect(() => { checkAuth(); }, []);

  const checkAuth = async () => {
    const token = sessionStorage.getItem('token');
    if (token) {
      try {
        const userData    = await APIService.auth.getMe();
        setUser(userData);
        try {
          const profileData = await APIService.profile.get();
          setProfile(profileData);
          setCurrentView('home');
        } catch { setCurrentView('profile-quiz'); }
      } catch { sessionStorage.removeItem('token'); }
    }
    setLoading(false);
  };

  const handleLogin = async (userData) => {
    sessionStorage.setItem('token', userData.token);
    setUser(userData);
    try {
      const profileData = await APIService.profile.get();
      setProfile(profileData);
      setCurrentView('home');
    } catch { setCurrentView('profile-quiz'); }
  };

  const handleLogout = () => {
    sessionStorage.removeItem('token');
    setUser(null);
    setProfile(null);
    setCurrentView('landing');
  };

  const handleProfileUpdate = (updatedProfile) => {
    setProfile(updatedProfile);
    setCurrentView('profile');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-neutral-900"></div>
      </div>
    );
  }

  const renderView = () => {
    if (!user) return <AuthView onLogin={handleLogin} />;
    if (!profile) return <ProfileQuizView user={user} onComplete={(p) => { setProfile(p); setCurrentView('home'); }} />;

    switch (currentView) {
      case 'study':
        return <StudyRoomView user={user} profile={profile} onNavigate={setCurrentView} />;
      case 'dashboard':
        return <DashboardView user={user} profile={profile} />;
      case 'profile':
        return <ProfileView user={user} profile={profile} onNavigate={setCurrentView} />;
      case 'edit-profile':
        return (
          <ProfileQuizView
            user={user}
            editMode
            existingProfile={profile}
            onComplete={handleProfileUpdate}
            onCancel={() => setCurrentView('profile')}
          />
        );
      default:
        return <HomeView user={user} profile={profile} onNavigate={setCurrentView} />;
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      {user && profile && (
        <Navigation currentView={currentView} onNavigate={setCurrentView} onLogout={handleLogout} />
      )}
      {renderView()}
    </div>
  );
};

// ==================== NAVIGATION ====================
const Navigation = ({ currentView, onNavigate, onLogout }) => (
  <nav className="bg-white border-b border-neutral-200 sticky top-0 z-50">
    <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
      <div className="flex items-center space-x-8">
        <h1 className="text-2xl font-bold text-neutral-900">FocusPod</h1>
        <div className="flex space-x-1">
          <NavButton icon={BookOpen}  label="Home"      active={currentView === 'home'}      onClick={() => onNavigate('home')} />
          <NavButton icon={Coffee}    label="Study"     active={currentView === 'study'}     onClick={() => onNavigate('study')} />
          <NavButton icon={BarChart3} label="Dashboard" active={currentView === 'dashboard'} onClick={() => onNavigate('dashboard')} />
          <NavButton icon={User}      label="Profile"   active={currentView === 'profile' || currentView === 'edit-profile'} onClick={() => onNavigate('profile')} />
        </div>
      </div>
      <button onClick={onLogout} className="flex items-center space-x-2 px-4 py-2 text-neutral-600 hover:text-neutral-900 transition">
        <LogOut size={18} /><span className="text-sm font-medium">Logout</span>
      </button>
    </div>
  </nav>
);

const NavButton = ({ icon: Icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${
      active ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'
    }`}
  >
    <Icon size={18} /><span className="text-sm font-medium">{label}</span>
  </button>
);

// ==================== AUTH VIEW ====================
const AuthView = ({ onLogin }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({ email: '', password: '', name: '' });
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const result = isLogin
        ? await APIService.auth.login({ email: formData.email, password: formData.password })
        : await APIService.auth.register(formData);
      onLogin(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-neutral-50 to-neutral-100 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-neutral-900 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Brain size={32} className="text-white" />
          </div>
          <h1 className="text-4xl font-bold text-neutral-900 mb-2">FocusPod</h1>
          <p className="text-neutral-600">AI-powered study platform with K-Means profiling</p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-8 shadow-sm">
          <div className="flex space-x-2 mb-6">
            <button onClick={() => setIsLogin(true)}  className={`flex-1 py-2 rounded-lg font-medium transition ${isLogin  ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'}`}>Login</button>
            <button onClick={() => setIsLogin(false)} className={`flex-1 py-2 rounded-lg font-medium transition ${!isLogin ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'}`}>Sign Up</button>
          </div>
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2 text-red-700 text-sm">
              <AlertCircle size={16} /><span>{error}</span>
            </div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <input type="text" placeholder="Full Name" value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900" required />
            )}
            <input type="email" placeholder="Email" value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900" required />
            <input type="password" placeholder="Password" value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full px-4 py-3 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900" required />
            <button type="submit" disabled={loading}
              className="w-full py-3 bg-neutral-900 text-white rounded-lg font-medium hover:bg-neutral-800 disabled:opacity-50 transition">
              {loading ? 'Processing...' : (isLogin ? 'Login' : 'Create Account')}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

// ==================== PROFILE QUIZ VIEW ====================
const ProfileQuizView = ({ user, onComplete, editMode = false, existingProfile = null, onCancel }) => {
  const getInitialAnswers = () => {
    if (!editMode || !existingProfile) return {};
    const qr = (() => {
      if (!existingProfile.quiz_responses) return {};
      if (typeof existingProfile.quiz_responses === 'object') return existingProfile.quiz_responses;
      try { return JSON.parse(existingProfile.quiz_responses); } catch { return {}; }
    })();
    return {
      learning_style:     existingProfile.learning_style       || '',
      study_hours_per_day:existingProfile.study_hours_per_day  || 4,
      attention_span:     existingProfile.attention_span        || 5,
      stress_level:       existingProfile.stress_level          || 5,
      motivation_level:   existingProfile.motivation_level      || 5,
      study_environment:  existingProfile.study_environment     || '',
      sleep_hours:        existingProfile.sleep_hours           || 7,
      social_media_hours: existingProfile.social_media_hours    || 2,
      time_management_score: qr.time_management_score  || 5,
      mental_health_rating:  qr.mental_health_rating   || 5,
      exam_anxiety_score:    qr.exam_anxiety_score     || 5,
      attendance_percentage: qr.attendance_percentage  || 80,
      screen_time:           qr.screen_time            || 4
    };
  };

  const [step, setStep]       = useState(0);
  const [answers, setAnswers] = useState(getInitialAnswers);
  const [loading, setLoading] = useState(false);

  const questions = [
    { id: 'learning_style',      question: 'Preferred learning style?',    description: 'How do you learn best?',           options: ['Visual', 'Auditory', 'Reading', 'Kinesthetic'] },
    { id: 'study_hours_per_day', question: 'Study hours per day?',          description: 'Average daily study time',          type: 'number', min: 0,  max: 12,  step: 0.5 },
    { id: 'attention_span',      question: 'Rate your attention span',      description: '1 = Very short, 10 = Very long',    type: 'scale',  min: 1,  max: 10 },
    { id: 'stress_level',        question: 'Typical stress level?',         description: '1 = Relaxed, 10 = Very stressed',   type: 'scale',  min: 1,  max: 10 },
    { id: 'motivation_level',    question: 'Current motivation level?',     description: '1 = Low, 10 = High',               type: 'scale',  min: 1,  max: 10 },
    { id: 'study_environment',   question: 'Preferred study setting?',      description: 'Where you focus best',             options: ['Quiet Room', 'Library', 'Cafe', 'Nature/Outdoors'] },
    { id: 'sleep_hours',         question: 'Sleep hours per night?',        description: 'Average sleep duration',           type: 'number', min: 3,  max: 12,  step: 0.5 },
    { id: 'social_media_hours',  question: 'Social media hours daily?',     description: 'All platforms combined',           type: 'number', min: 0,  max: 12,  step: 0.5 },
    { id: 'time_management_score',question:'Time management skills?',       description: '1 = Poor, 10 = Excellent',         type: 'scale',  min: 1,  max: 10 },
    { id: 'mental_health_rating', question:'Current mental health?',        description: '1 = Struggling, 10 = Great',       type: 'scale',  min: 1,  max: 10 },
    { id: 'exam_anxiety_score',  question: 'Exam anxiety level?',           description: '1 = None, 10 = Severe',            type: 'scale',  min: 1,  max: 10 },
    { id: 'attendance_percentage',question:'Class attendance %?',           description: 'Typical attendance rate',          type: 'number', min: 0,  max: 100, step: 5 },
    { id: 'screen_time',         question: 'Daily screen time (hours)?',    description: 'All devices combined',             type: 'number', min: 0,  max: 16,  step: 0.5 }
  ];

  const currentQ  = questions[step];
  const progress  = ((step + 1) / questions.length) * 100;
  const numInputRef = useRef(null);

  useEffect(() => {
    if (numInputRef.current && answers[currentQ?.id] !== undefined) {
      numInputRef.current.value = answers[currentQ.id];
    }
  }, [step]);

  const handleAnswer = async (value) => {
    const updated = { ...answers, [currentQ.id]: value };
    setAnswers(updated);

    if (step < questions.length - 1) {
      setStep(step + 1);
    } else {
      // Final step → submit
      setLoading(true);
      try {
        const profileData = {
          learning_style:      updated.learning_style,
          study_hours_per_day: parseFloat(updated.study_hours_per_day),
          attention_span:      parseInt(updated.attention_span),
          stress_level:        parseInt(updated.stress_level),
          motivation_level:    parseInt(updated.motivation_level),
          study_environment:   updated.study_environment,
          sleep_hours:         parseFloat(updated.sleep_hours),
          social_media_hours:  parseFloat(updated.social_media_hours),
          quiz_responses: {
            time_management_score: parseFloat(updated.time_management_score),
            mental_health_rating:  parseFloat(updated.mental_health_rating),
            exam_anxiety_score:    parseFloat(updated.exam_anxiety_score),
            attendance_percentage: parseFloat(updated.attendance_percentage),
            screen_time:           parseFloat(updated.screen_time)
          }
        };
        const result = editMode
          ? await APIService.profile.update(profileData)
          : await APIService.profile.create(profileData);
        onComplete(result);
      } catch (error) {
        alert((editMode ? 'Failed to update profile: ' : 'Failed to create profile: ') + error.message);
      } finally {
        setLoading(false);
      }
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="text-center">
          <div className="w-16 h-16 bg-neutral-900 rounded-full flex items-center justify-center mx-auto mb-4 animate-pulse">
            <Brain size={32} className="text-white" />
          </div>
          <h3 className="text-xl font-bold text-neutral-900 mb-2">
            {editMode ? 'Updating Your Cognitive Profile' : 'Analyzing Your Cognitive Profile'}
          </h3>
          <p className="text-neutral-600">K-Means algorithm processing your responses…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4 py-12">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">
              {editMode ? 'Update Your Preferences' : 'Cognitive Profile Setup'}
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              {editMode
                ? 'Change any answers — the ML model will re-analyse and update your profile.'
                : 'Answer these questions so K-Means can personalise your study plan.'}
            </p>
          </div>
          {editMode && onCancel && (
            <button onClick={onCancel} className="p-2 text-neutral-500 hover:text-neutral-900 transition">
              <X size={20} />
            </button>
          )}
        </div>

        {/* Progress bar */}
        <div className="mb-8">
          <div className="h-2 bg-neutral-200 rounded-full overflow-hidden">
            <div className="h-full bg-neutral-900 transition-all duration-300" style={{ width: `${progress}%` }} />
          </div>
          <div className="flex justify-between items-center mt-2">
            <p className="text-sm text-neutral-600">Question {step + 1} of {questions.length}</p>
            <p className="text-sm font-medium text-neutral-900">{Math.round(progress)}%</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-neutral-200 p-8 shadow-sm">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-neutral-900 mb-2">{currentQ.question}</h2>
            <p className="text-sm text-neutral-600">{currentQ.description}</p>
          </div>

          {currentQ.options ? (
            <div className="grid grid-cols-2 gap-3">
              {currentQ.options.map(opt => (
                <button
                  key={opt}
                  onClick={() => handleAnswer(opt)}
                  className={`p-4 border-2 rounded-lg transition text-left font-medium ${
                    answers[currentQ.id] === opt
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-200 hover:border-neutral-900 hover:bg-neutral-50'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : currentQ.type === 'scale' ? (
            <div className="space-y-4">
              <div className="flex justify-between text-sm text-neutral-600 mb-2">
                <span>Low ({currentQ.min})</span>
                <span>High ({currentQ.max})</span>
              </div>
              <div className="grid grid-cols-10 gap-2">
                {[...Array(10)].map((_, i) => (
                  <button
                    key={i}
                    onClick={() => handleAnswer(i + 1)}
                    className={`aspect-square border-2 rounded-lg transition font-medium text-sm ${
                      answers[currentQ.id] === i + 1
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-neutral-200 hover:border-neutral-900 hover:bg-neutral-900 hover:text-white'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              {answers[currentQ.id] && (
                <p className="text-sm text-neutral-600 text-center">
                  Currently selected: <strong>{answers[currentQ.id]}</strong>
                  {' '}— click a number to change, or{' '}
                  <button
                    onClick={() => handleAnswer(answers[currentQ.id])}
                    className="underline text-neutral-900"
                  >
                    keep &amp; continue
                  </button>
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <input
                ref={numInputRef}
                id="numInput"
                type="number"
                min={currentQ.min}
                max={currentQ.max}
                step={currentQ.step || 1}
                defaultValue={answers[currentQ.id] ?? ''}
                className="w-full px-4 py-3 border-2 border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 text-lg"
                placeholder={`Enter ${currentQ.min}–${currentQ.max}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const val = parseFloat(e.target.value);
                    if (val >= currentQ.min && val <= currentQ.max) handleAnswer(val);
                  }
                }}
              />
              <button
                onClick={() => {
                  const val = parseFloat(numInputRef.current?.value);
                  if (val >= currentQ.min && val <= currentQ.max) handleAnswer(val);
                  else alert(`Please enter a value between ${currentQ.min} and ${currentQ.max}`);
                }}
                className="w-full py-3 bg-neutral-900 text-white rounded-lg font-medium hover:bg-neutral-800 transition"
              >
                {step === questions.length - 1
                  ? (editMode ? 'Update Profile →' : 'Complete Profile →')
                  : 'Continue →'}
              </button>
            </div>
          )}

          {step > 0 && (
            <button
              onClick={() => setStep(step - 1)}
              className="mt-4 text-sm text-neutral-600 hover:text-neutral-900 transition"
            >
              ← Back
            </button>
          )}
          {editMode && step === 0 && onCancel && (
            <button onClick={onCancel} className="mt-4 text-sm text-neutral-500 hover:text-neutral-900 transition">
              ← Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ==================== PROFILE VIEW ====================
const ProfileView = ({ user, profile, onNavigate }) => {
  const qr = (() => {
    if (!profile.quiz_responses) return {};
    if (typeof profile.quiz_responses === 'object') return profile.quiz_responses;
    try { return JSON.parse(profile.quiz_responses); } catch { return {}; }
  })();

  const insights = {
    "High Performer":      { color: "text-emerald-600", bg: "bg-emerald-50" },
    "High Support Needed": { color: "text-orange-600",  bg: "bg-orange-50"  },
    "Variable Focus":      { color: "text-blue-600",    bg: "bg-blue-50"    },
    "Structured Learner":  { color: "text-purple-600",  bg: "bg-purple-50"  }
  };
  const insight = insights[profile.profile_type] || insights["Structured Learner"];

  const MetaRow = ({ label, value }) => (
    <div className="flex justify-between py-3 border-b border-neutral-100 last:border-0">
      <span className="text-sm text-neutral-600">{label}</span>
      <span className="text-sm font-semibold text-neutral-900">{value}</span>
    </div>
  );

  const ScaleBar = ({ label, value, max = 10 }) => (
    <div className="mb-4">
      <div className="flex justify-between mb-1">
        <span className="text-sm text-neutral-600">{label}</span>
        <span className="text-sm font-semibold text-neutral-900">{value}/{max}</span>
      </div>
      <div className="h-2 bg-neutral-200 rounded-full">
        <div className="h-full bg-neutral-900 rounded-full" style={{ width: `${(value / max) * 100}%` }} />
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-6 py-12">
      {/* Header */}
      <div className="flex items-start justify-between mb-8">
        <div>
          <h2 className="text-3xl font-bold text-neutral-900 mb-2">Your Profile</h2>
          <div className={`inline-flex items-center space-x-2 ${insight.bg} px-4 py-2 rounded-lg`}>
            <Brain size={18} className={insight.color} />
            <span className="font-semibold text-neutral-900">{profile.profile_type}</span>
            <span className="text-neutral-500">•</span>
            <span className="text-sm text-neutral-600">Cluster {profile.kmeans_cluster}</span>
            <span className="text-neutral-500">•</span>
            <span className="text-sm text-neutral-600">{Math.round((profile.cluster_confidence || 0) * 100)}% confidence</span>
          </div>
        </div>
        <button
          onClick={() => onNavigate('edit-profile')}
          className="flex items-center space-x-2 px-5 py-2.5 bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition font-medium"
        >
          <Edit3 size={16} />
          <span>Edit Preferences</span>
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-6">
        {/* Study settings */}
        <div className="bg-white rounded-2xl border border-neutral-200 p-6">
          <h3 className="font-bold text-neutral-900 mb-4 flex items-center">
            <Settings size={18} className="mr-2" />Study Settings
          </h3>
          <MetaRow label="Learning Style"      value={profile.learning_style || '—'} />
          <MetaRow label="Study Environment"   value={profile.study_environment || '—'} />
          <MetaRow label="Study Hours / Day"   value={`${profile.study_hours_per_day || '—'}h`} />
          <MetaRow label="Sleep Hours / Night" value={`${profile.sleep_hours || '—'}h`} />
          <MetaRow label="Social Media / Day"  value={`${profile.social_media_hours || '—'}h`} />
        </div>

        {/* ML recommendations */}
        <div className="bg-white rounded-2xl border border-neutral-200 p-6">
          <h3 className="font-bold text-neutral-900 mb-4 flex items-center">
            <Brain size={18} className="mr-2" />ML Recommendations
          </h3>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="p-3 bg-neutral-50 rounded-lg text-center">
              <p className="text-2xl font-bold text-neutral-900">{profile.recommended_pomodoro_duration}min</p>
              <p className="text-xs text-neutral-600 mt-1">Focus Duration</p>
            </div>
            <div className="p-3 bg-neutral-50 rounded-lg text-center">
              <p className="text-2xl font-bold text-neutral-900">{profile.recommended_break_duration}min</p>
              <p className="text-xs text-neutral-600 mt-1">Break Duration</p>
            </div>
          </div>
          {profile.updated_at && (
            <p className="text-xs text-neutral-400 text-center">
              Last updated: {new Date(profile.updated_at).toLocaleDateString()}
            </p>
          )}
        </div>
      </div>

      {/* Scale metrics */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6 mb-6">
        <h3 className="font-bold text-neutral-900 mb-5 flex items-center">
          <TrendingUp size={18} className="mr-2" />Your Metrics
        </h3>
        <div className="grid md:grid-cols-2 gap-x-8">
          <div>
            <ScaleBar label="Attention Span"    value={profile.attention_span    || 0} />
            <ScaleBar label="Stress Level"      value={profile.stress_level      || 0} />
            <ScaleBar label="Motivation Level"  value={profile.motivation_level  || 0} />
          </div>
          <div>
            <ScaleBar label="Time Management"   value={qr.time_management_score  || 0} />
            <ScaleBar label="Mental Health"     value={qr.mental_health_rating   || 0} />
            <ScaleBar label="Exam Anxiety"      value={qr.exam_anxiety_score     || 0} />
          </div>
        </div>
        {qr.attendance_percentage !== undefined && (
          <ScaleBar label="Attendance" value={qr.attendance_percentage} max={100} />
        )}
      </div>

      {/* AI Recommendations */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-6">
        <h3 className="font-bold text-neutral-900 mb-4 flex items-center">
          <CheckCircle size={18} className="mr-2 text-emerald-600" />AI Recommendations
        </h3>
        <div className="grid md:grid-cols-2 gap-3">
          {(profile.recommendations || []).map((rec, i) => (
            <div key={i} className="flex items-start space-x-3 p-3 bg-neutral-50 rounded-lg">
              <Check size={18} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-neutral-700">{rec}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-neutral-500 mt-4 text-center">
          Edit your preferences above to re-run the K-Means model and get updated recommendations.
        </p>
      </div>
    </div>
  );
};

// ==================== HOME VIEW ====================
const HomeView = ({ user, profile, onNavigate }) => {
  const [stats, setStats]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    APIService.stats.get().then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  const insights = {
    "High Performer":      { icon: TrendingUp, color: "text-emerald-600", bg: "bg-emerald-50", desc: "Excellent focus capacity" },
    "High Support Needed": { icon: Target,     color: "text-orange-600",  bg: "bg-orange-50",  desc: "Structured support recommended" },
    "Variable Focus":      { icon: Zap,        color: "text-blue-600",    bg: "bg-blue-50",    desc: "Flexible strategies work best" },
    "Structured Learner":  { icon: Brain,      color: "text-purple-600",  bg: "bg-purple-50",  desc: "Consistent routines optimal" }
  };
  const insight    = insights[profile.profile_type] || insights["Structured Learner"];
  const InsightIcon = insight.icon;

  if (loading) return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="animate-pulse space-y-6">
        <div className="h-8 bg-neutral-200 rounded w-1/3"></div>
        <div className="grid md:grid-cols-3 gap-6">{[1,2,3].map(i => <div key={i} className="h-32 bg-neutral-200 rounded-xl"></div>)}</div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-8">
        <h2 className="text-3xl font-bold text-neutral-900 mb-3">Welcome back, {user.name}!</h2>
        <div className={`inline-flex items-center space-x-2 ${insight.bg} px-4 py-2 rounded-lg`}>
          <InsightIcon size={20} className={insight.color} />
          <span className="font-semibold text-neutral-900">{profile.profile_type}</span>
          <span className="text-neutral-600">•</span>
          <span className="text-neutral-600 text-sm">{insight.desc}</span>
          <span className="text-neutral-600">•</span>
          <span className="text-neutral-600 text-sm">Cluster {profile.kmeans_cluster}</span>
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6 mb-12">
        <StatCard icon={Clock}    label="Total Study Time"    value={`${stats?.total_hours || 0}h`}  sublabel={`${stats?.total_minutes || 0} minutes`} />
        <StatCard icon={BarChart3} label="Pomodoros Completed" value={stats?.total_pomodoros || 0}    sublabel={`${stats?.total_sessions || 0} sessions`} />
        <StatCard icon={Users}    label="Focus Minutes"       value={stats?.focus_minutes || 0}       sublabel="Active studying" />
      </div>

      <div className="grid md:grid-cols-2 gap-6 mb-12">
        <ActionCard icon={Coffee}    title="Start Study Session" description={`Optimised ${profile.recommended_pomodoro_duration}min focus • ${profile.recommended_break_duration}min breaks`} onClick={() => onNavigate('study')} primary />
        <ActionCard icon={BarChart3} title="View Analytics"      description="K-Means insights and progress tracking"                                                                       onClick={() => onNavigate('dashboard')} />
      </div>

      <div className="bg-white rounded-2xl border border-neutral-200 p-8">
        <h3 className="text-xl font-bold text-neutral-900 mb-4 flex items-center">
          <Brain size={24} className="mr-2" />AI Recommendations (K-Means Cluster {profile.kmeans_cluster})
        </h3>
        <div className="space-y-3">
          {profile.recommendations?.map((rec, i) => <RecommendationItem key={i} text={rec} />)}
        </div>
        <div className="mt-6 p-4 bg-neutral-50 rounded-lg">
          <p className="text-sm text-neutral-600">
            <strong>Your Optimal Setup:</strong> {profile.study_environment} environment • {profile.recommended_pomodoro_duration} min focus sessions
          </p>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, sublabel }) => (
  <div className="bg-white rounded-xl border border-neutral-200 p-6">
    <Icon size={24} className="text-neutral-400 mb-2" />
    <p className="text-3xl font-bold text-neutral-900 mb-1">{value}</p>
    <p className="text-sm text-neutral-600 mb-1">{label}</p>
    {sublabel && <p className="text-xs text-neutral-500">{sublabel}</p>}
  </div>
);

const ActionCard = ({ icon: Icon, title, description, onClick, primary }) => (
  <button onClick={onClick} className={`text-left p-8 rounded-2xl border-2 transition hover:scale-105 ${primary ? 'bg-neutral-900 text-white border-neutral-900 hover:bg-neutral-800' : 'bg-white border-neutral-200 hover:border-neutral-900'}`}>
    <Icon size={32} className={`mb-4 ${primary ? 'text-white' : 'text-neutral-900'}`} />
    <h3 className="text-xl font-bold mb-2">{title}</h3>
    <p className={`text-sm ${primary ? 'text-neutral-300' : 'text-neutral-600'}`}>{description}</p>
  </button>
);

const RecommendationItem = ({ text }) => (
  <div className="flex items-start space-x-3">
    <Check size={20} className="text-emerald-600 flex-shrink-0 mt-0.5" />
    <p className="text-neutral-700">{text}</p>
  </div>
);

// ==================== JOIN CLASSROOM PANEL ====================
const JoinClassroomPanel = ({ user, theme }) => {
  const [mode, setMode]               = useState('idle');   
  const [joinCode, setJoinCode]       = useState('');
  const [roomId, setRoomId]           = useState(null);
  const [roomTheme, setRoomTheme]     = useState('');
  const [participants, setParticipants] = useState([]);
  const [activeRooms, setActiveRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied]           = useState(false);
  const [error, setError]             = useState('');
  const wsRef                         = useRef(null);

  const connectWs = (rid, userName) => {
    if (wsRef.current) wsRef.current.close();
    const ws = new WebSocket(`${WS_BASE}/body-doubling/${rid}`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'user_joined', user: userName }));
    };
    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        if (msg.type === 'user_joined' || msg.type === 'user_left') {
          // Refresh participant list
          APIService.bodyDoubling.participants(rid).then(setParticipants).catch(() => {});
        }
      } catch {}
    };
    wsRef.current = ws;
  };

  useEffect(() => {
    return () => { if (wsRef.current) wsRef.current.close(); };
  }, []);

  const refreshParticipants = async (rid) => {
    try {
      const list = await APIService.bodyDoubling.participants(rid);
      setParticipants(list);
    } catch {}
  };

  
  useEffect(() => {
    if (mode !== 'in-room' || !roomId) return;
    const id = setInterval(() => refreshParticipants(roomId), 15000);
    return () => clearInterval(id);
  }, [mode, roomId]);

  const createRoom = async () => {
    setError('');
    try {
      const result = await APIService.bodyDoubling.createRoom(theme);
      setRoomId(result.room_id);
      setRoomTheme(result.theme);
      await refreshParticipants(result.room_id);
      connectWs(result.room_id, user.name);
      setMode('in-room');
    } catch (err) {
      setError(err.message);
    }
  };

  const joinRoom = async (code) => {
    const rid = (code || joinCode).trim();
    if (!rid) return;
    setError('');
    try {
      const result = await APIService.bodyDoubling.joinRoom(rid);
      setRoomId(result.room_id);
      setRoomTheme(result.theme);
      await refreshParticipants(result.room_id);
      connectWs(result.room_id, user.name);
      setMode('in-room');
      setJoinCode('');
    } catch (err) {
      setError(err.message);
    }
  };

  const leaveRoom = async () => {
    if (roomId) {
      if (wsRef.current) {
        try { wsRef.current.send(JSON.stringify({ type: 'user_left', user: user.name })); } catch {}
        wsRef.current.close();
        wsRef.current = null;
      }
      try { await APIService.bodyDoubling.leaveRoom(roomId); } catch {}
    }
    setRoomId(null);
    setParticipants([]);
    setMode('idle');
  };

  const fetchActiveRooms = async () => {
    setLoadingRooms(true);
    try {
      const rooms = await APIService.bodyDoubling.listRooms();
      setActiveRooms(rooms);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingRooms(false);
    }
  };

  const copyCode = () => {
    navigator.clipboard.writeText(roomId).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // ---- In-room state ----
  if (mode === 'in-room') {
    return (
      <div className="bg-white rounded-2xl border border-neutral-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-neutral-900 flex items-center">
            <Users size={18} className="mr-2 text-emerald-600" />
            Classroom — {participants.length} online
          </h3>
          <button onClick={leaveRoom} className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center space-x-1">
            <DoorOpen size={14} /><span>Leave</span>
          </button>
        </div>

        {/* Room code */}
        <div className="mb-4 p-3 bg-neutral-50 rounded-lg">
          <p className="text-xs text-neutral-500 mb-1">Room code — share with study partners</p>
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-neutral-900 text-sm tracking-wider">{roomId}</span>
            <button onClick={copyCode} className="flex items-center space-x-1 text-xs text-neutral-600 hover:text-neutral-900 transition">
              {copied ? <CheckCircle size={14} className="text-emerald-600" /> : <Copy size={14} />}
              <span>{copied ? 'Copied!' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Participants */}
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {participants.length === 0 ? (
            <p className="text-sm text-neutral-400 text-center py-4">Loading participants…</p>
          ) : (
            participants.map((p, i) => (
              <div key={i} className="flex items-center space-x-3 p-2 rounded-lg bg-neutral-50">
                <div className="w-8 h-8 bg-neutral-900 text-white rounded-full flex items-center justify-center font-medium text-xs flex-shrink-0">
                  {p.name[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-neutral-900 truncate">{p.name}</p>
                  <p className="text-xs text-neutral-500">Studying</p>
                </div>
                <div className="w-2 h-2 bg-emerald-500 rounded-full flex-shrink-0" />
              </div>
            ))
          )}
        </div>
        <p className="text-xs text-neutral-400 mt-3 text-center">Body doubling helps maintain focus through presence</p>
      </div>
    );
  }

  // ---- Browse rooms ----
  if (mode === 'browse') {
    return (
      <div className="bg-white rounded-2xl border border-neutral-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-neutral-900 flex items-center">
            <Hash size={18} className="mr-2" />Active Classrooms
          </h3>
          <div className="flex items-center space-x-2">
            <button onClick={fetchActiveRooms} className="p-1 text-neutral-500 hover:text-neutral-900 transition" title="Refresh">
              <RefreshCw size={14} />
            </button>
            <button onClick={() => { setMode('idle'); setError(''); }} className="p-1 text-neutral-500 hover:text-neutral-900">
              <X size={16} />
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}

        {loadingRooms ? (
          <p className="text-sm text-neutral-400 text-center py-6 animate-pulse">Loading rooms…</p>
        ) : activeRooms.length === 0 ? (
          <div className="text-center py-6">
            <p className="text-sm text-neutral-500 mb-3">No active classrooms right now.</p>
            <button onClick={createRoom} className="text-sm font-medium text-neutral-900 underline">Create one</button>
          </div>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {activeRooms.map((room) => (
              <div key={room.room_id} className="flex items-center justify-between p-3 border border-neutral-200 rounded-lg hover:border-neutral-400 transition">
                <div>
                  <p className="text-sm font-semibold text-neutral-900">{room.theme}</p>
                  <p className="text-xs text-neutral-500">Host: {room.host_name} • {room.participant_count} studying</p>
                </div>
                <button
                  onClick={() => joinRoom(room.room_id)}
                  className="px-3 py-1.5 bg-neutral-900 text-white rounded-lg text-xs font-medium hover:bg-neutral-800 transition"
                >
                  Join
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          onClick={() => setMode('join-input')}
          className="mt-3 w-full py-2 border border-neutral-200 rounded-lg text-sm text-neutral-600 hover:border-neutral-900 hover:text-neutral-900 transition"
        >
          Enter room code manually
        </button>
      </div>
    );
  }

  // ---- Join by code input ----
  if (mode === 'join-input') {
    return (
      <div className="bg-white rounded-2xl border border-neutral-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-neutral-900 flex items-center">
            <Link size={18} className="mr-2" />Enter Room Code
          </h3>
          <button onClick={() => { setMode('idle'); setError(''); }} className="p-1 text-neutral-500 hover:text-neutral-900">
            <X size={16} />
          </button>
        </div>
        {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
        <input
          type="text"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value)}
          placeholder="Paste room code here…"
          className="w-full px-4 py-3 border-2 border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 font-mono text-sm mb-3"
          onKeyDown={(e) => { if (e.key === 'Enter') joinRoom(); }}
          autoFocus
        />
        <div className="flex space-x-2">
          <button
            onClick={() => joinRoom()}
            disabled={!joinCode.trim()}
            className="flex-1 py-2.5 bg-neutral-900 text-white rounded-lg text-sm font-medium hover:bg-neutral-800 disabled:opacity-40 transition"
          >
            Join Classroom
          </button>
          <button
            onClick={() => { setMode('browse'); fetchActiveRooms(); }}
            className="px-3 py-2.5 border border-neutral-200 rounded-lg text-sm text-neutral-600 hover:border-neutral-900 transition"
          >
            Browse
          </button>
        </div>
      </div>
    );
  }

  // ---- Idle (default) ----
  return (
    <div className="bg-white rounded-2xl border border-neutral-200 p-6">
      <h3 className="font-bold text-neutral-900 mb-1 flex items-center">
        <Users size={18} className="mr-2" />Study Classroom
      </h3>
      <p className="text-xs text-neutral-500 mb-4">Study alongside others for focus &amp; accountability</p>
      {error && <p className="text-xs text-red-600 mb-3">{error}</p>}
      <div className="space-y-2">
        <button
          onClick={createRoom}
          className="w-full flex items-center justify-between px-4 py-3 bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition"
        >
          <div className="flex items-center space-x-2">
            <UserPlus size={16} />
            <span className="text-sm font-medium">Create Classroom</span>
          </div>
          <ChevronRight size={16} className="text-neutral-400" />
        </button>
        <button
          onClick={() => { setMode('join-input'); setError(''); }}
          className="w-full flex items-center justify-between px-4 py-3 border-2 border-neutral-200 rounded-lg hover:border-neutral-900 transition"
        >
          <div className="flex items-center space-x-2">
            <Hash size={16} className="text-neutral-700" />
            <span className="text-sm font-medium text-neutral-700">Join with Code</span>
          </div>
          <ChevronRight size={16} className="text-neutral-400" />
        </button>
        <button
          onClick={() => { setMode('browse'); fetchActiveRooms(); setError(''); }}
          className="w-full flex items-center justify-between px-4 py-3 border border-neutral-200 rounded-lg hover:border-neutral-400 transition"
        >
          <div className="flex items-center space-x-2">
            <Library size={16} className="text-neutral-500" />
            <span className="text-sm text-neutral-600">Browse Active Rooms</span>
          </div>
          <ChevronRight size={16} className="text-neutral-400" />
        </button>
      </div>
    </div>
  );
};

// ==================== STUDY ROOM VIEW ====================
const StudyRoomView = ({ user, profile, onNavigate }) => {
  const [theme, setTheme]                     = useState(profile.study_environment || 'Library');
  const [timerRunning, setTimerRunning]       = useState(false);
  const [timeLeft, setTimeLeft]               = useState(profile.recommended_pomodoro_duration * 60);
  const [initialTime, setInitialTime]         = useState(profile.recommended_pomodoro_duration * 60);
  const [soundEnabled, setSoundEnabled]       = useState(true);
  const [videoEnabled, setVideoEnabled]       = useState(false);
  const [brightness, setBrightness]           = useState(100);
  const [sessionType, setSessionType]         = useState('focus');
  const [sessionId, setSessionId]             = useState(null);
  const [pomodorosCompleted, setPomodorosCompleted] = useState(0);
  const [totalFocusMinutes, setTotalFocusMinutes]   = useState(0);
  const [totalBreakMinutes, setTotalBreakMinutes]   = useState(0);
  const [messages, setMessages]               = useState([]);
  const [messageInput, setMessageInput]       = useState('');
  const ambientAudioRef                       = useRef(null);
  const [hasUnsavedData, setHasUnsavedData]   = useState(false);
  const videoRef                              = useRef(null);
  const streamRef                             = useRef(null);
  const minuteLogInterval                     = useRef(null);

  const themes = [
    { id: 'Quiet Room',      name: 'Quiet Room', icon: Library,  bg: 'bg-neutral-50',  sound: 'Complete Silence' },
    { id: 'Library',         name: 'Library',    icon: BookOpen, bg: 'bg-amber-50',    sound: 'Pages Turning' },
    { id: 'Cafe',            name: 'Cafe',        icon: Coffee,   bg: 'bg-orange-50',   sound: 'Coffee Shop' },
    { id: 'Nature/Outdoors', name: 'Nature',      icon: Trees,    bg: 'bg-emerald-50',  sound: 'Birds Chirping' }
  ];

  useEffect(() => {
    if (sessionId && (totalFocusMinutes > 0 || totalBreakMinutes > 0 || pomodorosCompleted > 0)) {
      setHasUnsavedData(true);
    }
  }, [sessionId, totalFocusMinutes, totalBreakMinutes, pomodorosCompleted]);

  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (hasUnsavedData) { e.preventDefault(); e.returnValue = ''; return ''; }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedData]);

  useEffect(() => {
    return () => {
      if (ambientAudioRef.current) { ambientAudioRef.current.pause(); ambientAudioRef.current = null; }
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
      if (minuteLogInterval.current) clearInterval(minuteLogInterval.current);
    };
  }, []);

  useEffect(() => {
    if (ambientAudioRef.current) { ambientAudioRef.current.pause(); ambientAudioRef.current = null; }
    if (!soundEnabled || theme === 'Quiet Room') return;
    const soundMap = {
      'Library':        'https://cdn.freesound.org/previews/71/71120_1038016-lq.mp3',
      'Cafe':           'https://cdn.freesound.org/previews/380/380200_6692504-lq.mp3',
      'Nature/Outdoors':'https://cdn.freesound.org/previews/234/234378_2147148-lq.mp3'
    };
    const src = soundMap[theme];
    if (!src) return;
    const audio = new Audio(src);
    audio.loop = true; audio.volume = 0.2;
    audio.play().catch(() => {});
    ambientAudioRef.current = audio;
  }, [theme, soundEnabled]);

  useEffect(() => {
    let interval;
    if (timerRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(t => {
          if (t <= 1) {
            setTimerRunning(false);
            handleTimerComplete();
            return sessionType === 'focus'
              ? profile.recommended_break_duration * 60
              : profile.recommended_pomodoro_duration * 60;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerRunning, timeLeft, sessionType, profile]);

  useEffect(() => {
    if (timerRunning && sessionId) {
      minuteLogInterval.current = setInterval(() => {
        APIService.sessions.logMinute(sessionId, { activity_type: sessionType });
        if (sessionType === 'focus') setTotalFocusMinutes(m => m + 1);
        else setTotalBreakMinutes(m => m + 1);
      }, 60000);
    } else {
      if (minuteLogInterval.current) clearInterval(minuteLogInterval.current);
    }
    return () => { if (minuteLogInterval.current) clearInterval(minuteLogInterval.current); };
  }, [timerRunning, sessionId, sessionType]);

  useEffect(() => {
    const startSession = async () => {
      if (!sessionId) {
        try {
          const result = await APIService.sessions.create({ theme, body_doubling_enabled: videoEnabled, sound_enabled: soundEnabled });
          setSessionId(result.session_id);
        } catch (error) { console.error('Failed to start session:', error); }
      }
    };
    startSession();
  }, []);

  const handleTimerComplete = () => {
    if (sessionType === 'focus') {
      setPomodorosCompleted(p => p + 1);
      setSessionType('break');
      setInitialTime(profile.recommended_break_duration * 60);
      playSound('complete');
    } else {
      setSessionType('focus');
      setInitialTime(profile.recommended_pomodoro_duration * 60);
      playSound('break-end');
    }
  };

  const playSound = (type) => {
    if (!soundEnabled) return;
    try {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)();
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      if (type === 'start') {
        osc.frequency.setValueAtTime(400, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(800, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
        osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.3);
      } else if (type === 'pause') {
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
        osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.2);
      } else if (type === 'resume') {
        osc.frequency.value = 600;
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
        osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.1);
      } else if (type === 'complete') {
        [523, 659, 784].forEach((freq, i) => {
          setTimeout(() => {
            const o = ctx.createOscillator(); const g = ctx.createGain();
            o.connect(g); g.connect(ctx.destination);
            o.frequency.value = freq;
            g.gain.setValueAtTime(0.3, ctx.currentTime);
            g.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2);
            o.start(ctx.currentTime); o.stop(ctx.currentTime + 0.2);
          }, i * 150);
        });
      } else if (type === 'break-end') {
        osc.frequency.value = 600;
        gain.gain.setValueAtTime(0.3, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.4);
      }
    } catch (err) { console.log('Audio notification failed:', err); }
  };

  const adjustTime = (seconds) => {
    setTimeLeft(prev => {
      const newTime = Math.max(60, Math.min(prev + seconds, 90 * 60));
      setInitialTime(newTime);
      return newTime;
    });
  };

  const toggleTimer = () => {
    if (!timerRunning) playSound(timeLeft === initialTime ? 'start' : 'resume');
    else playSound('pause');
    setTimerRunning(!timerRunning);
  };

  const resetTimer = () => {
    setTimerRunning(false);
    const resetTime = sessionType === 'focus' ? profile.recommended_pomodoro_duration * 60 : profile.recommended_break_duration * 60;
    setTimeLeft(resetTime); setInitialTime(resetTime); setSessionType('focus'); playSound('pause');
  };

  const startVideo = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setVideoEnabled(true);
    } catch (error) {
      alert('Camera access denied or unavailable.');
    }
  };

  const stopVideo = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;
    setVideoEnabled(false);
  };

  const endSession = async () => {
    if (hasUnsavedData) {
      const confirmEnd = window.confirm(
        `You have unsaved progress:\n\n• ${pomodorosCompleted} Pomodoros completed\n• ${totalFocusMinutes} focus minutes\n• ${totalBreakMinutes} break minutes\n\nDo you want to save and end this session?`
      );
      if (!confirmEnd) return;
    }
    if (ambientAudioRef.current) { ambientAudioRef.current.pause(); ambientAudioRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (minuteLogInterval.current) clearInterval(minuteLogInterval.current);
    if (sessionId) {
      try {
        await APIService.sessions.end(sessionId, {
          duration_minutes:    totalFocusMinutes + totalBreakMinutes,
          pomodoros_completed: pomodorosCompleted,
          total_focus_minutes: totalFocusMinutes,
          total_break_minutes: totalBreakMinutes
        });
        setHasUnsavedData(false);
        alert(`Session saved! ${pomodorosCompleted} Pomodoros, ${totalFocusMinutes} focus mins`);
      } catch (error) {
        alert('Failed to save session. Please try again.');
        return;
      }
    }
    if (onNavigate) onNavigate('home');
  };

  const sendMessage = () => {
    if (messageInput.trim()) {
      setMessages([...messages, { user: user.name, text: messageInput, time: new Date().toLocaleTimeString() }]);
      setMessageInput('');
    }
  };

  const formatTime = (s) => {
    const m = Math.floor(s / 60); const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const currentTheme = themes.find(t => t.id === theme) || themes[0];

  return (
    <div className={`min-h-screen ${currentTheme.bg} transition-colors duration-500`} style={{ filter: `brightness(${brightness}%)` }}>
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* Theme bar + End session */}
        <div className="flex justify-between items-center mb-8">
          <div className="inline-flex space-x-2 bg-white rounded-xl border border-neutral-200 p-2">
            {themes.map(t => (
              <button key={t.id} onClick={() => setTheme(t.id)}
                className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition ${theme === t.id ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-100'}`}>
                <t.icon size={18} /><span className="text-sm font-medium">{t.name}</span>
              </button>
            ))}
          </div>
          <button onClick={endSession} className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition">End Session</button>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* ---- LEFT: Timer + controls ---- */}
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-white rounded-2xl border-2 border-neutral-200 p-8">
              <div className="text-center mb-8">
                <p className="text-sm font-medium text-neutral-600 mb-4 uppercase tracking-wide">
                  {sessionType === 'focus' ? '🎯 Focus Time' : '☕ Break Time'}
                </p>
                <div className="text-7xl font-bold text-neutral-900 mb-4 font-mono">{formatTime(timeLeft)}</div>
                <div className="flex justify-center items-center space-x-3 mb-8">
                  <button onClick={() => adjustTime(-60)} className="p-2 border-2 border-neutral-200 rounded-lg hover:border-neutral-900 hover:bg-neutral-50 transition" title="Decrease 1 minute">
                    <span className="text-2xl font-bold text-neutral-700">−</span>
                  </button>
                  <button onClick={toggleTimer} className="p-4 bg-neutral-900 text-white rounded-full hover:bg-neutral-800 transition">
                    {timerRunning ? <Pause size={24} /> : <Play size={24} />}
                  </button>
                  <button onClick={() => adjustTime(60)} className="p-2 border-2 border-neutral-200 rounded-lg hover:border-neutral-900 hover:bg-neutral-50 transition" title="Increase 1 minute">
                    <span className="text-2xl font-bold text-neutral-700">+</span>
                  </button>
                </div>
                <div className="flex justify-center space-x-4 mb-6">
                  <button onClick={resetTimer} className="p-3 border-2 border-neutral-200 rounded-full hover:border-neutral-900 transition" title="Reset timer">
                    <RotateCcw size={20} />
                  </button>
                </div>
                <p className="text-sm text-neutral-600 mb-2">Recommended by K-Means analysis</p>
                <p className="text-xs text-neutral-500">Profile: {profile.profile_type} | Cluster {profile.kmeans_cluster}</p>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <button onClick={() => { setTimeLeft(profile.recommended_pomodoro_duration * 60); setInitialTime(profile.recommended_pomodoro_duration * 60); setSessionType('focus'); setTimerRunning(false); }} className="py-3 border border-neutral-200 rounded-lg hover:border-neutral-900 transition">
                  <p className="font-bold text-neutral-900">{profile.recommended_pomodoro_duration}</p>
                  <p className="text-xs text-neutral-600">Optimised Focus</p>
                </button>
                <button onClick={() => { setTimeLeft(profile.recommended_break_duration * 60); setInitialTime(profile.recommended_break_duration * 60); setSessionType('break'); setTimerRunning(false); }} className="py-3 border border-neutral-200 rounded-lg hover:border-neutral-900 transition">
                  <p className="font-bold text-neutral-900">{profile.recommended_break_duration}</p>
                  <p className="text-xs text-neutral-600">Short Break</p>
                </button>
                <button onClick={() => { setTimeLeft(15 * 60); setInitialTime(15 * 60); setSessionType('break'); setTimerRunning(false); }} className="py-3 border border-neutral-200 rounded-lg hover:border-neutral-900 transition">
                  <p className="font-bold text-neutral-900">15</p>
                  <p className="text-xs text-neutral-600">Long Break</p>
                </button>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-4 text-center">
                <div><p className="text-2xl font-bold text-neutral-900">{pomodorosCompleted}</p><p className="text-xs text-neutral-600">Pomodoros</p></div>
                <div><p className="text-2xl font-bold text-neutral-900">{totalFocusMinutes}</p><p className="text-xs text-neutral-600">Focus Minutes</p></div>
                <div><p className="text-2xl font-bold text-neutral-900">{totalBreakMinutes}</p><p className="text-xs text-neutral-600">Break Minutes</p></div>
              </div>
            </div>

            {/* Environment controls */}
            <div className="bg-white rounded-2xl border border-neutral-200 p-6">
              <h3 className="font-bold text-neutral-900 mb-4">Environment Controls</h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <button onClick={() => setSoundEnabled(!soundEnabled)} className="flex items-center justify-center space-x-2 py-3 border border-neutral-200 rounded-lg hover:border-neutral-900 transition">
                  {soundEnabled ? <Volume2 size={20} /> : <VolumeX size={20} />}
                  <span className="text-sm font-medium">{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
                </button>
                <button onClick={videoEnabled ? stopVideo : startVideo} className="flex items-center justify-center space-x-2 py-3 border border-neutral-200 rounded-lg hover:border-neutral-900 transition">
                  {videoEnabled ? <Video size={20} /> : <VideoOff size={20} />}
                  <span className="text-sm font-medium">{videoEnabled ? 'Camera On' : 'Camera Off'}</span>
                </button>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-neutral-900">Brightness</label>
                  <span className="text-sm text-neutral-600">{brightness}%</span>
                </div>
                <div className="flex items-center space-x-3">
                  <span className="text-xl">🌙</span>
                  <input type="range" min="30" max="100" value={brightness} onChange={(e) => setBrightness(Number(e.target.value))}
                    className="flex-1 h-2 bg-neutral-200 rounded-lg appearance-none cursor-pointer accent-neutral-900" />
                  <span className="text-xl">☀️</span>
                </div>
              </div>
              {soundEnabled && theme !== 'Quiet Room' && <div className="mt-4 p-3 bg-neutral-50 rounded-lg text-sm text-neutral-600 text-center">🎵 {currentTheme.sound}</div>}
              {!soundEnabled && <div className="mt-4 p-3 bg-neutral-50 rounded-lg text-sm text-neutral-600 text-center">🔇 Sound Off</div>}
              {soundEnabled && theme === 'Quiet Room' && <div className="mt-4 p-3 bg-neutral-50 rounded-lg text-sm text-neutral-600 text-center">🤫 Complete Silence</div>}
            </div>

            {/* Camera feed */}
            {videoEnabled && (
              <div className="bg-white rounded-2xl border border-neutral-200 p-6">
                <h3 className="font-bold text-neutral-900 mb-4 flex items-center"><Video size={20} className="mr-2" />Body Doubling — Your Camera</h3>
                <div className="relative bg-neutral-900 rounded-lg overflow-hidden" style={{ paddingTop: '56.25%' }}>
                  <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 w-full h-full object-cover" />
                </div>
                <p className="text-xs text-neutral-600 mt-3 text-center">✓ Your camera creates accountability • Others are studying alongside you</p>
              </div>
            )}
          </div>

          {/* ---- RIGHT: Classroom + Chat ---- */}
          <div className="space-y-6">
            {/* Join Classroom Panel — always visible */}
            <JoinClassroomPanel user={user} theme={theme} />

            {/* Silent Chat */}
            <div className="bg-white rounded-2xl border border-neutral-200 p-6">
              <h3 className="font-bold text-neutral-900 mb-4 flex items-center"><MessageSquare size={20} className="mr-2" />Silent Chat</h3>
              <div className="h-48 overflow-y-auto mb-4 space-y-2 bg-neutral-50 rounded-lg p-3">
                {messages.length === 0 ? (
                  <p className="text-sm text-neutral-400 text-center py-8">No messages yet. Stay focused!</p>
                ) : (
                  messages.map((msg, i) => (
                    <div key={i} className="bg-white p-2 rounded text-xs">
                      <p className="font-medium text-neutral-900">{msg.user}</p>
                      <p className="text-neutral-600">{msg.text}</p>
                      <p className="text-neutral-400 text-right">{msg.time}</p>
                    </div>
                  ))
                )}
              </div>
              <div className="flex space-x-2">
                <input type="text" placeholder="Type message…" value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && sendMessage()}
                  className="flex-1 px-3 py-2 border border-neutral-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-neutral-900 text-sm" />
                <button onClick={sendMessage} className="p-2 bg-neutral-900 text-white rounded-lg hover:bg-neutral-800 transition"><Send size={18} /></button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ==================== DASHBOARD VIEW ====================
const DashboardView = ({ user, profile }) => {
  const [stats, setStats]                   = useState(null);
  const [currentProfile, setCurrentProfile] = useState(profile);
  const [loading, setLoading]               = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, profileData] = await Promise.all([
          APIService.stats.get(),
          APIService.profile.get()
        ]);
        setStats(statsData);
        setCurrentProfile(profileData);
      } catch (error) {
        console.error('Failed to fetch data:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-neutral-200 rounded w-1/3"></div>
          <div className="grid md:grid-cols-4 gap-6">{[1,2,3,4].map(i => <div key={i} className="h-32 bg-neutral-200 rounded-xl"></div>)}</div>
        </div>
      </div>
    );
  }

  const weekData  = stats?.weekly_data || [];
  const maxHours  = Math.max(...weekData.map(d => d.hours), 1);
  const dayNames  = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <h2 className="text-3xl font-bold text-neutral-900 mb-8">Your Progress Dashboard</h2>

      <div className="grid md:grid-cols-4 gap-6 mb-12">
        <StatCard icon={Clock}    label="Total Study Time"  value={`${stats?.total_hours || 0}h`}   sublabel={`${stats?.total_minutes || 0} min`} />
        <StatCard icon={BarChart3} label="Study Sessions"   value={stats?.total_sessions || 0}       sublabel="Completed" />
        <StatCard icon={Target}   label="Pomodoros"         value={stats?.total_pomodoros || 0}      sublabel="Completed" />
        <StatCard icon={Brain}    label="Focus Time"        value={`${Math.floor((stats?.focus_minutes || 0) / 60)}h`} sublabel={`${stats?.focus_minutes || 0} min`} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-8">
        {/* Weekly chart */}
        <div className="bg-white rounded-2xl border border-neutral-200 p-8">
          <h3 className="text-xl font-bold text-neutral-900 mb-6">Weekly Study Hours</h3>
          <div className="h-64 flex items-end justify-between space-x-2">
            {weekData.map((d, i) => {
              const heightPercent = maxHours > 0 ? (d.hours / maxHours) * 100 : 0;
              return (
                <div key={i} className="flex-1 flex flex-col items-center">
                  <div className="w-full bg-neutral-900 rounded-t-lg transition-all hover:bg-neutral-800 cursor-pointer"
                    style={{ height: `${heightPercent}%`, minHeight: d.hours > 0 ? '8px' : '2px' }}
                    title={`${d.hours}h, ${d.pomodoros} pomodoros`} />
                  <p className="text-xs text-neutral-600 mt-2 font-medium">{dayNames[d.day]}</p>
                  <p className="text-xs text-neutral-900 font-bold">{d.hours}h</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* K-Means profile card */}
        <div className="bg-white rounded-2xl border border-neutral-200 p-8">
          <h3 className="text-xl font-bold text-neutral-900 mb-6 flex items-center"><Brain size={24} className="mr-2" />K-Means Profile Analysis</h3>
          <div className="space-y-4">
            <div className="p-4 bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg">
              <p className="text-sm text-neutral-600 mb-1">Cognitive Profile</p>
              <p className="text-lg font-bold text-neutral-900">{currentProfile.profile_type}</p>
              <p className="text-xs text-neutral-600 mt-1">Cluster {currentProfile.kmeans_cluster} • {Math.round((currentProfile.cluster_confidence || 0) * 100)}% confidence</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-3 bg-neutral-50 rounded-lg"><p className="text-xs text-neutral-600 mb-1">Focus Duration</p><p className="text-lg font-bold text-neutral-900">{currentProfile.recommended_pomodoro_duration}min</p></div>
              <div className="p-3 bg-neutral-50 rounded-lg"><p className="text-xs text-neutral-600 mb-1">Break Duration</p><p className="text-lg font-bold text-neutral-900">{currentProfile.recommended_break_duration}min</p></div>
            </div>
            <div><p className="text-sm text-neutral-600 mb-1">Learning Style</p><p className="text-neutral-900 font-medium">{currentProfile.learning_style || 'Visual'}</p></div>
            <div><p className="text-sm text-neutral-600 mb-1">Recommended Environment</p><p className="text-neutral-900 font-medium">{currentProfile.recommended_environment || currentProfile.study_environment || 'Library'}</p></div>
            <div>
              <p className="text-sm text-neutral-600 mb-1">Attention Span</p>
              <div className="flex items-center space-x-2">
                <div className="flex-1 h-2 bg-neutral-200 rounded-full"><div className="h-full bg-neutral-900 rounded-full" style={{ width: `${currentProfile.attention_span * 10}%` }}></div></div>
                <span className="text-sm font-medium">{currentProfile.attention_span}/10</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ML Recommendations */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-8 mb-8">
        <h3 className="text-xl font-bold text-neutral-900 mb-6">ML-Generated Recommendations</h3>
        <div className="grid md:grid-cols-2 gap-4">
          {currentProfile.recommendations?.map((rec, i) => (
            <div key={i} className="flex items-start space-x-3 p-4 bg-neutral-50 rounded-lg">
              <Check size={20} className="text-emerald-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-neutral-700">{rec}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 text-center">
          <div className="w-16 h-16 bg-neutral-900 text-white rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">🔥</div>
          <h4 className="font-bold text-neutral-900 mb-1">Study Streak</h4>
          <p className="text-sm text-neutral-600">Keep studying daily!</p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 text-center">
          <div className="w-16 h-16 bg-neutral-900 text-white rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">⭐</div>
          <h4 className="font-bold text-neutral-900 mb-1">{stats?.total_pomodoros || 0} Pomodoros</h4>
          <p className="text-sm text-neutral-600">Great progress!</p>
        </div>
        <div className="bg-white rounded-2xl border border-neutral-200 p-6 text-center">
          <div className="w-16 h-16 bg-neutral-900 text-white rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">🎯</div>
          <h4 className="font-bold text-neutral-900 mb-1">Optimised</h4>
          <p className="text-sm text-neutral-600">K-Means personalised</p>
        </div>
      </div>
    </div>
  );
};

export default FocusPodApp;
