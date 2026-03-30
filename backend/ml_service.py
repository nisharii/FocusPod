# ml_service.py
import numpy as np
import json
from sklearn.cluster import KMeans
from sklearn.preprocessing import StandardScaler
import joblib
import os
from typing import Dict, List, Tuple

class MLService:
    """
    Machine Learning Service using K-Means clustering for cognitive profile detection.
    Clusters students into 4 profiles based on learning behaviors and provides
    personalized recommendations including Pomodoro timings and study environments.
    """
    
    # Profile definitions based on K-Means clusters
    PROFILE_DEFINITIONS = {
        0: {
            "name": "High Performer",
            "description": "Excellent focus, high motivation, low stress",
            "pomodoro_duration": 50,  # Can sustain longer focus
            "break_duration": 10,
            "environments": ["Library", "Quiet Room"]
        },
        1: {
            "name": "High Support Needed",
            "description": "High stress, low motivation, needs structure",
            "pomodoro_duration": 15,  # Shorter sessions to avoid overwhelm
            "break_duration": 5,
            "environments": ["Quiet Room", "Nature/Outdoors"]
        },
        2: {
            "name": "Variable Focus",
            "description": "Inconsistent attention, moderate stress",
            "pomodoro_duration": 25,  # Standard Pomodoro
            "break_duration": 5,
            "environments": ["Cafe", "Library"]
        },
        3: {
            "name": "Structured Learner",
            "description": "Good habits, benefits from routine",
            "pomodoro_duration": 30,  # Slightly longer than standard
            "break_duration": 5,
            "environments": ["Library", "Quiet Room"]
        }
    }
    
    def __init__(self):
        """Initialize the ML service with K-Means model"""
        self.scaler = StandardScaler()
        self.kmeans_model = None
        self.feature_names = [
            'learning_style_encoded',
            'study_hours_per_day',
            'attention_span',
            'stress_level',
            'motivation_level',
            'study_environment_encoded',
            'sleep_hours',
            'social_media_hours',
            'time_management_score',
            'mental_health_rating',
            'exam_anxiety_score',
            'attendance_percentage',
            'screen_time'
        ]
        
        # Category mappings for encoding
        self.learning_styles = ['Visual', 'Auditory', 'Reading', 'Kinesthetic']
        self.study_environments = ['Quiet Room', 'Library', 'Cafe', 'Nature/Outdoors']
        
        self._load_or_train_model()
    
    def _encode_categorical(self, value: str, categories: List[str]) -> int:
        """Encode categorical features as integers"""
        try:
            return categories.index(value)
        except ValueError:
            return 0  # Default to first category
    
    def _prepare_features(self, user_data: Dict) -> Dict[str, float]:
        """
        Prepare and normalize features from user questionnaire data.
        
        Args:
            user_data: Dictionary containing user responses
            
        Returns:
            Dictionary of prepared features
        """
        features = {
            'learning_style_encoded': float(self._encode_categorical(
                user_data.get('learning_style', 'Visual'),
                self.learning_styles
            )),
            'study_hours_per_day': float(user_data.get('study_hours_per_day', 4.0)),
            'attention_span': float(user_data.get('attention_span', 5)),
            'stress_level': float(user_data.get('stress_level', 5)),
            'motivation_level': float(user_data.get('motivation_level', 5)),
            'study_environment_encoded': float(self._encode_categorical(
                user_data.get('study_environment', 'Quiet Room'),
                self.study_environments
            )),
            'sleep_hours': float(user_data.get('sleep_hours', 7.0)),
            'social_media_hours': float(user_data.get('social_media_hours', 2.0)),
            'time_management_score': float(user_data.get('time_management_score', 5.0)),
            'mental_health_rating': float(user_data.get('mental_health_rating', 7.0)),
            'exam_anxiety_score': float(user_data.get('exam_anxiety_score', 5.0)),
            'attendance_percentage': float(user_data.get('attendance_percentage', 75.0)),
            'screen_time': float(user_data.get('screen_time', 8.0))
        }
        
        return features
    
    def _load_or_train_model(self):
        """Load existing model or train new one with synthetic data"""
        model_path = 'models/kmeans_model.pkl'
        scaler_path = 'models/scaler.pkl'
        
        if os.path.exists(model_path) and os.path.exists(scaler_path):
            try:
                self.kmeans_model = joblib.load(model_path)
                self.scaler = joblib.load(scaler_path)
                print("Loaded pre-trained K-Means model")
                return
            except Exception as e:
                print(f"Error loading model: {e}")
        
        # Train new model with synthetic data
        print("Training new K-Means model...")
        training_data = self._generate_training_data(500)
        self._train_model(training_data)
    
    def _generate_training_data(self, n_samples: int = 500) -> List[Dict]:
        """
        Generate synthetic training data representing 4 distinct student profiles.
        
        Args:
            n_samples: Number of samples to generate
            
        Returns:
            List of feature dictionaries
        """
        np.random.seed(42)
        training_data = []
        
        samples_per_cluster = n_samples // 4
        
        for cluster_id in range(4):
            for _ in range(samples_per_cluster):
                if cluster_id == 0:  # High Performer
                    sample = {
                        'learning_style_encoded': float(np.random.randint(0, 4)),
                        'study_hours_per_day': np.random.uniform(5.0, 8.0),
                        'attention_span': np.random.uniform(7.0, 10.0),
                        'stress_level': np.random.uniform(1.0, 5.0),
                        'motivation_level': np.random.uniform(7.0, 10.0),
                        'study_environment_encoded': float(np.random.choice([0, 1])),  # Quiet/Library
                        'sleep_hours': np.random.uniform(7.0, 9.0),
                        'social_media_hours': np.random.uniform(0.0, 2.0),
                        'time_management_score': np.random.uniform(7.0, 10.0),
                        'mental_health_rating': np.random.uniform(7.0, 10.0),
                        'exam_anxiety_score': np.random.uniform(1.0, 4.0),
                        'attendance_percentage': np.random.uniform(85.0, 100.0),
                        'screen_time': np.random.uniform(4.0, 8.0)
                    }
                
                elif cluster_id == 1:  # High Support Needed
                    sample = {
                        'learning_style_encoded': float(np.random.randint(0, 4)),
                        'study_hours_per_day': np.random.uniform(1.0, 3.0),
                        'attention_span': np.random.uniform(1.0, 4.0),
                        'stress_level': np.random.uniform(7.0, 10.0),
                        'motivation_level': np.random.uniform(1.0, 4.0),
                        'study_environment_encoded': float(np.random.choice([0, 3])),  # Quiet/Nature
                        'sleep_hours': np.random.uniform(4.0, 6.0),
                        'social_media_hours': np.random.uniform(4.0, 8.0),
                        'time_management_score': np.random.uniform(1.0, 4.0),
                        'mental_health_rating': np.random.uniform(1.0, 4.0),
                        'exam_anxiety_score': np.random.uniform(7.0, 10.0),
                        'attendance_percentage': np.random.uniform(40.0, 70.0),
                        'screen_time': np.random.uniform(10.0, 14.0)
                    }
                
                elif cluster_id == 2:  # Variable Focus
                    sample = {
                        'learning_style_encoded': float(np.random.randint(0, 4)),
                        'study_hours_per_day': np.random.uniform(2.0, 5.0),
                        'attention_span': np.random.uniform(3.0, 6.0),
                        'stress_level': np.random.uniform(4.0, 7.0),
                        'motivation_level': np.random.uniform(4.0, 7.0),
                        'study_environment_encoded': float(np.random.choice([1, 2])),  # Library/Cafe
                        'sleep_hours': np.random.uniform(5.0, 7.5),
                        'social_media_hours': np.random.uniform(3.0, 6.0),
                        'time_management_score': np.random.uniform(3.0, 6.0),
                        'mental_health_rating': np.random.uniform(4.0, 7.0),
                        'exam_anxiety_score': np.random.uniform(4.0, 7.0),
                        'attendance_percentage': np.random.uniform(60.0, 85.0),
                        'screen_time': np.random.uniform(7.0, 11.0)
                    }
                
                else:  # Structured Learner (cluster_id == 3)
                    sample = {
                        'learning_style_encoded': float(np.random.randint(0, 4)),
                        'study_hours_per_day': np.random.uniform(4.0, 6.0),
                        'attention_span': np.random.uniform(5.0, 8.0),
                        'stress_level': np.random.uniform(3.0, 6.0),
                        'motivation_level': np.random.uniform(5.0, 8.0),
                        'study_environment_encoded': float(np.random.choice([0, 1])),  # Quiet/Library
                        'sleep_hours': np.random.uniform(6.5, 8.5),
                        'social_media_hours': np.random.uniform(1.0, 3.0),
                        'time_management_score': np.random.uniform(5.0, 8.0),
                        'mental_health_rating': np.random.uniform(5.0, 8.0),
                        'exam_anxiety_score': np.random.uniform(3.0, 6.0),
                        'attendance_percentage': np.random.uniform(75.0, 95.0),
                        'screen_time': np.random.uniform(5.0, 9.0)
                    }
                
                training_data.append(sample)
        
        return training_data
    
    def _train_model(self, training_data: List[Dict]):
        """
        Train K-Means model with provided data.
        
        Args:
            training_data: List of feature dictionaries
        """
        try:
            # Convert to numpy array
            X = np.array([list(sample.values()) for sample in training_data])
            
            # Fit scaler and transform data
            X_scaled = self.scaler.fit_transform(X)
            
            # Train K-Means with 4 clusters
            self.kmeans_model = KMeans(
                n_clusters=4,
                random_state=42,
                n_init=20,
                max_iter=500
            )
            self.kmeans_model.fit(X_scaled)
            
            # Save models
            os.makedirs('models', exist_ok=True)
            joblib.dump(self.kmeans_model, 'models/kmeans_model.pkl')
            joblib.dump(self.scaler, 'models/scaler.pkl')
            
            print(f"K-Means model trained with {len(training_data)} samples")
            print(f"Model saved to models/")
            
        except Exception as e:
            print(f"Training error: {e}")
            raise
    
    def predict_profile(self, user_data: Dict) -> Dict:
        """
        Predict cognitive profile using K-Means clustering.
        
        Args:
            user_data: Dictionary containing user questionnaire responses
            
        Returns:
            Dictionary with profile prediction and recommendations
        """
        try:
            # Prepare features
            features = self._prepare_features(user_data)
            feature_vector = np.array([list(features.values())]).reshape(1, -1)
            
            # Scale features
            feature_vector_scaled = self.scaler.transform(feature_vector)
            
            # Predict cluster
            cluster = int(self.kmeans_model.predict(feature_vector_scaled)[0])
            
            # Calculate confidence based on distance to cluster center
            distances = self.kmeans_model.transform(feature_vector_scaled)[0]
            min_distance = distances[cluster]
            confidence = self._calculate_confidence(distances, cluster)
            
            # Get profile definition
            profile_def = self.PROFILE_DEFINITIONS[cluster]
            profile_type = profile_def['name']
            
            # Determine best environment
            recommended_environment = self._select_environment(
                features,
                profile_def['environments']
            )
            
            # Generate personalized recommendations
            recommendations = self._generate_recommendations(
                cluster,
                features,
                profile_def
            )
            
            print(f"\n📊 K-Means Prediction Results:")
            print(f"   Cluster: {cluster}")
            print(f"   Profile: {profile_type}")
            print(f"   Confidence: {confidence:.1%}")
            print(f"   Pomodoro: {profile_def['pomodoro_duration']}min focus / {profile_def['break_duration']}min break")
            print(f"   Environment: {recommended_environment}")
            
            return {
                'profile_type': profile_type,
                'cluster': cluster,
                'confidence': confidence,
                'recommended_pomodoro_duration': profile_def['pomodoro_duration'],
                'recommended_break_duration': profile_def['break_duration'],
                'recommended_environment': recommended_environment,
                'recommendations': recommendations,
                'cluster_distance': float(min_distance)
            }
            
        except Exception as e:
            print(f"⚠️ Prediction error: {e}")
            # Return safe fallback
            return self._fallback_prediction(features)
    
    def _calculate_confidence(self, distances: np.ndarray, predicted_cluster: int) -> float:
        """
        Calculate prediction confidence based on cluster distances.
        
        Args:
            distances: Array of distances to each cluster center
            predicted_cluster: The predicted cluster index
            
        Returns:
            Confidence score between 0.5 and 0.98
        """
        min_distance = distances[predicted_cluster]
        sorted_distances = np.sort(distances)
        
        # If very close to center, high confidence
        if min_distance < 1.0:
            confidence = 0.95
        else:
            # Calculate based on separation from next closest cluster
            if len(sorted_distances) > 1:
                second_min = sorted_distances[1]
                separation = second_min - min_distance
                confidence = min(0.5 + (separation / 5.0), 0.98)
            else:
                confidence = 0.75
        
        return max(0.5, min(confidence, 0.98))
    
    def _select_environment(self, features: Dict, preferred_envs: List[str]) -> str:
        """
        Select best study environment based on user preferences and profile.
        
        Args:
            features: User feature dictionary
            preferred_envs: List of recommended environments for this profile
            
        Returns:
            Selected environment name
        """
        # Check user's stated preference
        user_env_idx = int(features['study_environment_encoded'])
        user_preference = self.study_environments[user_env_idx]
        
        # If user preference matches profile recommendations, use it
        if user_preference in preferred_envs:
            return user_preference
        
        # Otherwise, select based on stress and attention
        stress = features['stress_level']
        attention = features['attention_span']
        
        if stress >= 7:
            # High stress: prefer calm environments
            return 'Quiet Room' if 'Quiet Room' in preferred_envs else preferred_envs[0]
        elif attention <= 4:
            # Low attention: might benefit from structured environment
            return 'Library' if 'Library' in preferred_envs else preferred_envs[0]
        else:
            return preferred_envs[0]
    
    def _generate_recommendations(self, cluster: int, features: Dict, 
                                 profile_def: Dict) -> List[str]:
        """
        Generate personalized recommendations based on cluster and features.
        
        Args:
            cluster: Predicted cluster ID
            features: User features
            profile_def: Profile definition dictionary
            
        Returns:
            List of recommendation strings
        """
        recommendations = []
        
        # Base recommendations for each profile
        if cluster == 0:  # High Performer
            recommendations.extend([
                f"Use {profile_def['pomodoro_duration']}-minute focus sessions to maximize your strong attention span",
                "Consider leading body doubling sessions to help peers",
                "Explore advanced study techniques like Feynman method",
                "Challenge yourself with complex materials during peak focus times"
            ])
        
        elif cluster == 1:  # High Support Needed
            recommendations.extend([
                f"Start with short {profile_def['pomodoro_duration']}-minute sessions to build focus gradually",
                "Join body doubling rooms for accountability and motivation",
                "Use Quiet Room environment to minimize sensory overload",
                "Take breaks for self-care and stress management",
                "Consider professional support for stress and anxiety"
            ])
        
        elif cluster == 2:  # Variable Focus
            recommendations.extend([
                f"Use flexible {profile_def['pomodoro_duration']}-minute Pomodoro sessions",
                "Switch study environments when focus wanes",
                "Try different ambient sounds to find what works best",
                "Plan shorter study blocks throughout the day",
                "Use visual learning aids to maintain engagement"
            ])
        
        else:  # Structured Learner
            recommendations.extend([
                f"Maintain consistent {profile_def['pomodoro_duration']}-minute study sessions",
                "Create a regular study schedule and stick to it",
                "Track progress daily in your dashboard",
                "Prepare materials before each session",
                "Use time-blocking for better organization"
            ])
        
        # Feature-specific recommendations
        if features['sleep_hours'] < 6.5:
            recommendations.append("⚠️ Prioritize 7-9 hours of sleep for better focus and memory consolidation")
        
        if features['social_media_hours'] > 4:
            recommendations.append("⚠️ Reduce social media to under 2 hours daily to improve attention span")
        
        if features['exam_anxiety_score'] >= 7:
            recommendations.append("Practice breathing exercises and progressive muscle relaxation before exams")
        
        if features['time_management_score'] <= 4:
            recommendations.append("Use the Eisenhower Matrix to prioritize tasks effectively")
        
        if features['mental_health_rating'] <= 4:
            recommendations.append("⚠️ Consider speaking with a counselor about stress management strategies")
        
        if features['attendance_percentage'] < 75:
            recommendations.append("Aim for 80%+ attendance to stay engaged with course material")
        
        if features['screen_time'] > 10:
            recommendations.append("Take regular screen breaks using the 20-20-20 rule")
        
        return recommendations
    
    def _fallback_prediction(self, features: Dict) -> Dict:
        """
        Fallback prediction if ML model fails.
        
        Args:
            features: User feature dictionary
            
        Returns:
            Dictionary with fallback prediction
        """
        attention = features['attention_span']
        motivation = features['motivation_level']
        stress = features['stress_level']
        
        if attention >= 7 and motivation >= 7 and stress <= 5:
            cluster = 0  # High Performer
        elif stress >= 8 or motivation <= 3:
            cluster = 1  # High Support Needed
        elif attention <= 4:
            cluster = 2  # Variable Focus
        else:
            cluster = 3  # Structured Learner
        
        profile_def = self.PROFILE_DEFINITIONS[cluster]
        
        return {
            'profile_type': profile_def['name'],
            'cluster': cluster,
            'confidence': 0.70,
            'recommended_pomodoro_duration': profile_def['pomodoro_duration'],
            'recommended_break_duration': profile_def['break_duration'],
            'recommended_environment': profile_def['environments'][0],
            'recommendations': self._generate_recommendations(cluster, features, profile_def),
            'cluster_distance': 0.0
        }

# Create global instance
ml_service = MLService()

if __name__ == "__main__":
    print("\nTesting K-Means ML Service\n")
    
    # Test with sample data
    test_user = {
        'learning_style': 'Visual',
        'study_hours_per_day': 6.0,
        'attention_span': 8,
        'stress_level': 4,
        'motivation_level': 8,
        'study_environment': 'Library',
        'sleep_hours': 7.5,
        'social_media_hours': 1.5,
        'time_management_score': 7.0,
        'mental_health_rating': 8.0,
        'exam_anxiety_score': 3.0,
        'attendance_percentage': 90.0,
        'screen_time': 6.0
    }
    
    result = ml_service.predict_profile(test_user)
    print(f"   Profile: {result['profile_type']}")
    print(f"   Recommendations: {len(result['recommendations'])} items")