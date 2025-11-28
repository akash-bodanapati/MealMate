from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from datetime import datetime, date, timedelta
import requests
import json
import os
from dotenv import load_dotenv
import logging
from werkzeug.security import generate_password_hash, check_password_hash
import psycopg2  # Ensure psycopg2-binary is installed
import random

load_dotenv()

app = Flask(__name__)
CORS(app)

# Database configuration
DATABASE_URL = os.getenv('DATABASE_URL')
if not DATABASE_URL:
    raise RuntimeError('DATABASE_URL not set in .env')
app.config['SQLALCHEMY_DATABASE_URI'] = DATABASE_URL
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = os.getenv('JWT_SECRET_KEY', 'super-secret-key')
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=1)

db = SQLAlchemy(app)
jwt = JWTManager(app)

# Database Models
class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    calorie_goal = db.Column(db.Integer, nullable=True)
    meals = db.relationship('Meal', backref='user', lazy=True)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

    def __repr__(self):
        return f'<User {self.username}>'

class Meal(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    food_name = db.Column(db.String(100), nullable=False)
    quantity = db.Column(db.String(50), nullable=False)
    calories = db.Column(db.Integer, nullable=False)
    category = db.Column(db.String(20), nullable=False)
    timestamp = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    audio_notes = db.relationship('AudioNote', backref='meal', lazy=True, cascade='all, delete-orphan')

    def __repr__(self):
        return f'<Meal {self.food_name} - {self.calories} cal>'

class AudioNote(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    meal_id = db.Column(db.Integer, db.ForeignKey('meal.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    audio_data = db.Column(db.Text, nullable=False)  # Base64 encoded audio
    duration = db.Column(db.Float, nullable=True)  # Duration in seconds
    timestamp = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)
    
    def __repr__(self):
        return f'<AudioNote {self.id} for Meal {self.meal_id}>'

class Category(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(50), unique=True, nullable=False)
    description = db.Column(db.String(200), nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    
    def __repr__(self):
        return f'<Category {self.name}>'

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@app.route('/', methods=['GET'])
def home():
    return jsonify({"message": "Welcome to MealMate Nutrition Tracker API!"}), 200

@app.route('/api/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    if not username or not password:
        return jsonify({"error": "Username and password required"}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "Username already exists"}), 400
    new_user = User(username=username)
    new_user.set_password(password)
    db.session.add(new_user)
    db.session.commit()
    return jsonify({
        "message": "User registered successfully",
        "user_id": new_user.id
    }), 201

@app.route('/api/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')
    if not username or not password:
        return jsonify({"error": "Username and password required"}), 400
    user = User.query.filter_by(username=username).first()
    if user and user.check_password(password):
        access_token = create_access_token(identity=str(user.id))
        return jsonify({
            "message": "Login successful",
            "access_token": access_token,
            "user_id": user.id,
            "username": user.username
        }), 200
    return jsonify({"error": "Invalid credentials"}), 401

@app.route('/api/auth/verify', methods=['GET'])
@jwt_required()
def auth_verify():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify({
        "user_id": user.id,
        "username": user.username,
        "calorie_goal": user.calorie_goal
    }), 200

@app.route('/api/meals', methods=['GET'])
@jwt_required()
def get_meals():
    user_id = int(get_jwt_identity())
    # Optionally allow admin to view other users' meals
    query_user_id = request.args.get('user_id', type=int)
    if query_user_id and query_user_id != user_id:
        return jsonify({"error": "Unauthorized access"}), 403
    meals = Meal.query.filter_by(user_id=user_id).order_by(Meal.timestamp.desc()).all()
    meals_data = [{
        "id": meal.id,
        "user_id": meal.user_id,
        "food_name": meal.food_name,
        "quantity": meal.quantity,
        "calories": meal.calories,
        "category": meal.category,
        "timestamp": meal.timestamp.isoformat()
    } for meal in meals]
    return jsonify(meals_data), 200

@app.route('/api/meals', methods=['POST'])
@jwt_required()
def add_meal():
    data = request.get_json()
    user_id = int(get_jwt_identity())
    food_name = data.get('food_name')
    quantity = data.get('quantity')
    calories = data.get('calories')
    category = data.get('category')
    if not all([food_name, quantity, calories, category]):
        return jsonify({"error": "All fields required"}), 400
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    new_meal = Meal(
        user_id=user_id,
        food_name=food_name,
        quantity=quantity,
        calories=calories,
        category=category,
        timestamp=datetime.utcnow()
    )
    db.session.add(new_meal)
    db.session.commit()
    meal_data = {
        "id": new_meal.id,
        "user_id": new_meal.user_id,
        "food_name": new_meal.food_name,
        "quantity": new_meal.quantity,
        "calories": new_meal.calories,
        "category": new_meal.category,
        "timestamp": new_meal.timestamp.isoformat()
    }
    return jsonify(meal_data), 201

@app.route('/api/dashboard', methods=['GET'])
@jwt_required()
def get_dashboard():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    today = date.today()
    today_meals = Meal.query.filter(
        Meal.user_id == user_id,
        db.func.date(Meal.timestamp) == today
    ).order_by(Meal.timestamp.desc()).all()
    total_calories = sum(meal.calories for meal in today_meals)
    calories_by_category = {}
    for meal in today_meals:
        category = meal.category
        calories_by_category[category] = calories_by_category.get(category, 0) + meal.calories
    today_meals_data = [{
        "id": meal.id,
        "user_id": meal.user_id,
        "food_name": meal.food_name,
        "quantity": meal.quantity,
        "calories": meal.calories,
        "category": meal.category,
        "timestamp": meal.timestamp.isoformat()
    } for meal in today_meals]
    return jsonify({
        "total_calories": total_calories,
        "meals_count": len(today_meals),
        "calories_by_category": calories_by_category,
        "today_meals": today_meals_data,
        "calorie_goal": user.calorie_goal
    }), 200

@app.route('/api/search-food', methods=['GET'])
def search_food():
    """Search for food items and get nutrition data"""
    query = request.args.get('q', '').strip()
    
    if not query:
        return jsonify({"error": "Query parameter 'q' is required"}), 400
    
    try:
       
        response = requests.get(
            f'https://api.nal.usda.gov/fdc/v1/foods/search',
            params={
                'api_key': 'MJWjEHqnxdgLGqt4sQZLCx2xEXYLVxhZih8YU8op',  
                'query': query,
                'pageSize': 10,
                'dataType': ['Foundation', 'SR Legacy']
            },
            timeout=10
        )
        
        if response.status_code == 200:
            data = response.json()
            foods = []
            
            for food in data.get('foods', []):
                # Extract nutrition info
                nutrients = {}
                for nutrient in food.get('foodNutrients', []):
                    nutrient_id = nutrient.get('nutrientId')
                    if nutrient_id == 1008:  # Calories
                        nutrients['calories'] = nutrient.get('value', 0)
                    elif nutrient_id == 1003:  # Protein
                        nutrients['protein'] = nutrient.get('value', 0)
                    elif nutrient_id == 1004:  # Fat
                        nutrients['fat'] = nutrient.get('value', 0)
                    elif nutrient_id == 1005:  # Carbohydrates
                        nutrients['carbs'] = nutrient.get('value', 0)
                
                foods.append({
                    'fdcId': food.get('fdcId'),
                    'description': food.get('description', ''),
                    'brandName': food.get('brandName', ''),
                    'calories': nutrients.get('calories', 0),
                    'protein': nutrients.get('protein', 0),
                    'fat': nutrients.get('fat', 0),
                    'carbs': nutrients.get('carbs', 0),
                    'servingSize': food.get('servingSize', 100),
                    'servingSizeUnit': food.get('servingSizeUnit', 'g')
                })
            
            return jsonify({
                'foods': foods,
                'totalHits': data.get('totalHits', 0)
            }), 200
        else:
            # Fallback to a simple food database
            return get_fallback_food_data(query)
            
    except Exception as e:
        # Fallback to simple food database
        return get_fallback_food_data(query)

def get_fallback_food_data(query):
    """Fallback food database with common foods"""
    food_database = {
        'apple': {'calories': 95, 'protein': 0.5, 'fat': 0.3, 'carbs': 25, 'serving': '1 medium (182g)'},
        'banana': {'calories': 105, 'protein': 1.3, 'fat': 0.4, 'carbs': 27, 'serving': '1 medium (118g)'},
        'chicken breast': {'calories': 165, 'protein': 31, 'fat': 3.6, 'carbs': 0, 'serving': '100g'},
        'rice': {'calories': 130, 'protein': 2.7, 'fat': 0.3, 'carbs': 28, 'serving': '100g cooked'},
        'salmon': {'calories': 208, 'protein': 25, 'fat': 12, 'carbs': 0, 'serving': '100g'},
        'broccoli': {'calories': 55, 'protein': 3.7, 'fat': 0.6, 'carbs': 11, 'serving': '100g'},
        'eggs': {'calories': 155, 'protein': 13, 'fat': 11, 'carbs': 1.1, 'serving': '2 large eggs'},
        'milk': {'calories': 103, 'protein': 8, 'fat': 2.4, 'carbs': 12, 'serving': '1 cup (244ml)'},
        'bread': {'calories': 79, 'protein': 3.1, 'fat': 1, 'carbs': 15, 'serving': '1 slice (30g)'},
        'pasta': {'calories': 131, 'protein': 5, 'fat': 1.1, 'carbs': 25, 'serving': '100g cooked'},
        'beef': {'calories': 250, 'protein': 26, 'fat': 15, 'carbs': 0, 'serving': '100g'},
        'fish': {'calories': 100, 'protein': 20, 'fat': 2, 'carbs': 0, 'serving': '100g'},
        'vegetables': {'calories': 25, 'protein': 2, 'fat': 0.2, 'carbs': 5, 'serving': '100g'},
        'fruits': {'calories': 60, 'protein': 0.5, 'fat': 0.2, 'carbs': 15, 'serving': '100g'},
        'yogurt': {'calories': 59, 'protein': 10, 'fat': 0.4, 'carbs': 3.6, 'serving': '100g'},
        'cheese': {'calories': 113, 'protein': 7, 'fat': 9, 'carbs': 0.4, 'serving': '30g'},
        'nuts': {'calories': 607, 'protein': 20, 'fat': 54, 'carbs': 21, 'serving': '100g'},
        'oats': {'calories': 389, 'protein': 17, 'fat': 7, 'carbs': 66, 'serving': '100g'},
        'potato': {'calories': 77, 'protein': 2, 'fat': 0.1, 'carbs': 17, 'serving': '100g'},
        'tomato': {'calories': 18, 'protein': 0.9, 'fat': 0.2, 'carbs': 3.9, 'serving': '100g'}
    }
    
    query_lower = query.lower()
    matching_foods = []
    
    for food_name, nutrition in food_database.items():
        if query_lower in food_name or food_name in query_lower:
            matching_foods.append({
                'fdcId': f'fallback_{food_name}',
                'description': food_name.title(),
                'brandName': '',
                'calories': nutrition['calories'],
                'protein': nutrition['protein'],
                'fat': nutrition['fat'],
                'carbs': nutrition['carbs'],
                'servingSize': 100,
                'servingSizeUnit': 'g',
                'serving': nutrition['serving']
            })
    
    return jsonify({
        'foods': matching_foods[:5],  # Limit to 5 results
        'totalHits': len(matching_foods),
        'source': 'fallback'
    }), 200

@app.route('/api/ai-tips', methods=['GET'])
@jwt_required()
def get_ai_tips():
    """Get personalized AI meal tips based on user's meal history"""
    try:
        user_id = int(get_jwt_identity())
        recent_meals = Meal.query.filter_by(user_id=user_id).order_by(Meal.timestamp.desc()).limit(10).all()
        if not recent_meals:
            return jsonify({
                "tip": "Start logging your meals to receive personalized nutrition tips!",
                "source": "MealMate AI Assistant"
            }), 200

        # Create a summary of recent meals
        meal_summary = "; ".join([
            f"{meal.food_name} ({meal.calories} cal, {meal.category})" for meal in recent_meals
        ])
        prompt = (
            f"Here is a summary of a user's recent meals: {meal_summary}. "
            "Based on this, provide a personalized, friendly, and actionable nutrition tip."
        )

        # Call the AI API (OpenRouter)
        openrouter_url = os.getenv("OPENROUTER_BASE_URL")
        openrouter_api_key = os.getenv("OPENROUTER_API_KEY")
        headers = {
            "Authorization": f"Bearer {openrouter_api_key}",
            "Content-Type": "application/json"
        }
        payload = {
            "model": "mistralai/mistral-7b-instruct",
            "messages": [
                {"role": "user", "content": prompt}
            ]
        }
        response = requests.post(openrouter_url, headers=headers, json=payload, timeout=20)
        if response.status_code == 200:
            data = response.json()
            ai_tip = data["choices"][0]["message"]["content"] if data.get("choices") and data["choices"][0].get("message") else "Sorry, I couldn't generate a tip."
            return jsonify({
                "tip": ai_tip,
                "source": "MealMate AI Assistant (AI Generated)"
            }), 200
        else:
            return jsonify({
                "tip": "AI service error. Please try again later.",
                "source": "MealMate AI Assistant"
            }), 200

    except Exception as e:
        print(f"AI tip error: {e}")
        return jsonify({
            "tip": "Stay consistent with your meal logging to track your nutrition better!",
            "source": "MealMate AI Assistant"
        }), 200

@app.route('/api/reset-password', methods=['POST'])
def reset_password():
    data = request.get_json()
    username = data.get('username')
    new_password = data.get('new_password')
    if not username or not new_password:
        return jsonify({"error": "Username and new password required"}), 400
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({"error": "User not found"}), 404
    user.set_password(new_password)
    db.session.commit()
    return jsonify({
        "message": "Password updated successfully",
        "username": username
    }), 200

@app.route('/api/set-goal', methods=['POST'])
@jwt_required()
def set_goal():
    data = request.get_json()
    user_id = int(get_jwt_identity())
    goal = data.get('goal')
    if goal is None:
        return jsonify({"error": "Goal required"}), 400
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found"}), 404
    user.calorie_goal = int(goal)
    db.session.commit()
    return jsonify({"message": "Calorie goal updated successfully", "username": user.username, "goal": user.calorie_goal}), 200

@app.route('/api/audio-notes', methods=['POST'])
@jwt_required()
def add_audio_note():
    data = request.get_json()
    user_id = int(get_jwt_identity())
    meal_id = data.get('meal_id')
    audio_data = data.get('audio_data')
    duration = data.get('duration')
    
    if not meal_id or not audio_data:
        return jsonify({"error": "Meal ID and audio data required"}), 400
    
    meal = Meal.query.get(meal_id)
    if not meal or meal.user_id != user_id:
        return jsonify({"error": "Meal not found or unauthorized"}), 404
    
    audio_note = AudioNote(
        meal_id=meal_id,
        user_id=user_id,
        audio_data=audio_data,
        duration=duration
    )
    db.session.add(audio_note)
    db.session.commit()
    
    return jsonify({
        "message": "Audio note added successfully",
        "audio_note_id": audio_note.id
    }), 201

@app.route('/api/audio-notes/<int:meal_id>', methods=['GET'])
@jwt_required()
def get_audio_notes(meal_id):
    user_id = int(get_jwt_identity())
    meal = Meal.query.get(meal_id)
    if not meal or meal.user_id != user_id:
        return jsonify({"error": "Meal not found or unauthorized"}), 404
    
    audio_notes = AudioNote.query.filter_by(meal_id=meal_id).order_by(AudioNote.timestamp.desc()).all()
    audio_notes_data = [{
        "id": note.id,
        "audio_data": note.audio_data,
        "duration": note.duration,
        "timestamp": note.timestamp.isoformat()
    } for note in audio_notes]
    
    return jsonify(audio_notes_data), 200

@app.route('/api/categories', methods=['GET'])
def get_categories():
    categories = Category.query.filter_by(is_active=True).all()
    categories_data = [{
        "id": cat.id,
        "name": cat.name,
        "description": cat.description
    } for cat in categories]
    return jsonify(categories_data), 200

@app.route('/api/categories', methods=['POST'])
@jwt_required()
def add_category():
    data = request.get_json()
    name = data.get('name')
    description = data.get('description')
    
    if not name:
        return jsonify({"error": "Category name required"}), 400
    
    if Category.query.filter_by(name=name).first():
        return jsonify({"error": "Category already exists"}), 400
    
    category = Category(name=name, description=description)
    db.session.add(category)
    db.session.commit()
    
    return jsonify({
        "message": "Category added successfully",
        "category_id": category.id
    }), 201

@app.route('/api/admin', methods=['GET'])
@jwt_required()
def admin_panel():
    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    
    if not user or user.username != 'admin':  # Simple admin check
        return jsonify({"error": "Admin access required"}), 403
    
    # Get system statistics
    total_users = User.query.count()
    total_meals = Meal.query.count()
    total_audio_notes = AudioNote.query.count()
    total_categories = Category.query.count()
    
    # Get recent activity
    recent_meals = Meal.query.order_by(Meal.timestamp.desc()).limit(10).all()
    recent_meals_data = [{
        "id": meal.id,
        "user_id": meal.user_id,
        "food_name": meal.food_name,
        "calories": meal.calories,
        "category": meal.category,
        "timestamp": meal.timestamp.isoformat()
    } for meal in recent_meals]
    
    # Get category statistics
    categories = Category.query.filter_by(is_active=True).all()
    categories_data = [{
        "id": cat.id,
        "name": cat.name,
        "description": cat.description,
        "meal_count": Meal.query.filter_by(category=cat.name).count()
    } for cat in categories]
    
    return jsonify({
        "message": "Admin Panel Data",
        "statistics": {
            "total_users": total_users,
            "total_meals": total_meals,
            "total_audio_notes": total_audio_notes,
            "total_categories": total_categories
        },
        "recent_activity": recent_meals_data,
        "categories": categories_data
    }), 200

@app.route('/api/chatbot', methods=['POST'])
def chatbot():
    data = request.get_json()
    user_message = data.get("message")
    if not user_message:
        return jsonify({"reply": "Please enter a message."}), 400

    # Create nutrition-focused system prompt
    nutrition_system_prompt = """You are a professional nutritionist and dietary expert. Your role is to provide helpful, accurate, and practical nutrition advice. 

IMPORTANT GUIDELINES:
- ONLY answer questions related to nutrition, diet, food, health, and wellness
- If asked about non-nutrition topics, politely redirect to nutrition-related advice
- Provide evidence-based recommendations
- Be encouraging and supportive
- Keep responses concise but informative
- Focus on practical, actionable advice
- Always prioritize safety and recommend consulting healthcare professionals for medical issues

Your expertise areas include:
- Meal planning and nutrition
- Calorie counting and weight management
- Healthy eating habits
- Food choices and alternatives
- Nutritional value of foods
- Dietary restrictions and special diets
- General wellness through nutrition

If someone asks about non-nutrition topics, respond with: "I'm a nutrition expert focused on helping with diet and health questions. How can I help you with your nutrition goals today?" """

    # OpenRouter API call
    try:
        openrouter_url = os.getenv("OPENROUTER_BASE_URL")
        headers = {
            "Authorization": "Bearer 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",
            "Content-Type": "application/json"
        }
        payload = {
            "model": "mistralai/mistral-7b-instruct",
            "messages": [
                {"role": "system", "content": nutrition_system_prompt},
                {"role": "user", "content": user_message}
            ]
        }
        response = requests.post(openrouter_url, headers=headers, json=payload, timeout=20)
        if response.status_code == 200:
            data = response.json()
            ai_reply = data["choices"][0]["message"]["content"] if data.get("choices") and data["choices"][0].get("message") else "Sorry, I couldn't understand the response."
            return jsonify({"reply": ai_reply}), 200
        else:
            return jsonify({"reply": f"AI service error: {response.status_code} {response.text}"}), 500
    except Exception as e:
        return jsonify({"reply": f"Error communicating with AI service: {str(e)}"}), 500

# Initialize database and create demo user
# (Optional: Remove demo user creation for production)
def init_db():
    with app.app_context():
        db.create_all()
        # Demo user for testing (remove in production)
        demo_user = User.query.filter_by(username='demo').first()
        if not demo_user:
            demo_user = User(username='demo')
            demo_user.set_password('demo123')
            db.session.add(demo_user)
            db.session.commit()
            print("Demo user created: username='demo', password='demo123'")
        else:
            print("Demo user already exists")
        # Admin user for admin panel access
        admin_user = User.query.filter_by(username='admin').first()
        if not admin_user:
            admin_user = User(username='admin')
            admin_user.set_password('admin123')
            db.session.add(admin_user)
            db.session.commit()
            print("Admin user created: username='admin', password='admin123'")
        else:
            print("Admin user already exists")

if __name__ == '__main__':
    init_db()
    app.run(debug=True, port=5000) 