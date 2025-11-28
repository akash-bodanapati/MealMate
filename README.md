# MealMate - Nutrition Tracking MVP

A full-stack meal logging and nutrition tracker application built with Flask (Python) backend and React (TypeScript) frontend, featuring AI-powered nutrition advice and voice recording capabilities.

## 🚀 Features

### ✅ Core Features (Implemented)
- **User Authentication**: Register and login with username/password
- **Meal Logging**: Log meals with food name, quantity, calories, and category
- **Smart Food Search**: Auto-complete food search with calorie lookup using USDA API
- **Dashboard**: Visual summary of daily calories and meal statistics
- **Navigation**: Clean, responsive navigation between features

### 🪄 Stretch Features (Implemented)
- **AI Meal Tips**: Get personalized nutrition advice (using free API)
- **Audio Notes**: Real voice recording functionality with playback
- **Admin Panel**: Placeholder for future admin features
- **AI Chatbot**: Conversational nutrition assistant powered by OpenRouter

## 🛠 Tech Stack

- **Backend**: Flask (Python) + SQLAlchemy ORM
- **Frontend**: React + TypeScript
- **Styling**: Tailwind CSS
- **API**: RESTful
- **Authentication**: JWT-based with PostgreSQL
- **Data Storage**: PostgreSQL database with persistent storage
- **AI Integration**: OpenRouter API for nutrition chatbot

## 📁 Project Structure

```
MealMate/
├── backend/
│   ├── app.py              # Flask backend server with SQLAlchemy
│   ├── requirements.txt    # Python dependencies
│   ├── .env               # Environment variables (PostgreSQL config)
│   └── # PostgreSQL database (configured via DATABASE_URL)
├── frontend/
│   ├── public/
│   │   └── index.html      # Main HTML file
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── contexts/       # React contexts
│   │   ├── App.tsx         # Main app component
│   │   ├── index.tsx       # App entry point
│   │   └── index.css       # Global styles
│   ├── package.json        # Node.js dependencies
│   ├── tailwind.config.js  # Tailwind configuration
│   └── postcss.config.js   # PostCSS configuration
├── migrations/             # Database migration files
├── alembic.ini            # Alembic configuration
└── README.md              # This file
```

## 🚀 Quick Start

### Prerequisites
- Python 3.7+
- Node.js 14+
- npm or yarn
- PostgreSQL database server

### Database Setup

1. **Install PostgreSQL** (if not already installed)
2. **Create a database:**
   ```sql
   CREATE DATABASE mealmate1;
   CREATE USER mealuser WITH PASSWORD 'meal123';
   GRANT ALL PRIVILEGES ON DATABASE mealmate1 TO mealuser;
   ```

### Backend Setup

1. **Navigate to backend directory**:
   ```bash
   cd backend
   ```

2. **Install Python dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

3. **Configure environment variables**:
   - Ensure your `.env` file has the correct PostgreSQL connection string
   - Set up your JWT secret key and OpenRouter API key

4. **Run database migrations** (if using Alembic):
   ```bash
   alembic upgrade head
   ```

5. **Start the Flask server**:
   ```bash
   python app.py
   ```

   The backend will run on `http://localhost:5000`

### Frontend Setup

1. **Navigate to frontend directory**:
   ```bash
   cd frontend
   ```

2. **Install Node.js dependencies**:
   ```bash
   npm install
   ```

3. **Start the React development server**:
   ```bash
   npm start
   ```

   The frontend will run on `http://localhost:3000`

## 🔧 API Endpoints

### Authentication
- `POST /api/register` - Register new user
- `POST /api/login` - User login
- `POST /api/reset-password` - Reset user password

### User Settings
- `POST /api/set-goal` - Set or update user's daily calorie goal

### Meals
- `GET /api/meals?user_id=<id>` - Get user's meals
- `POST /api/meals` - Log a new meal
- `GET /api/search-food?q=<query>` - Search for food items and get nutrition data

### Dashboard
- `GET /api/dashboard/<user_id>` - Get dashboard data (includes user's calorie goal)

### Features
- `GET /api/ai-tips` - Get AI nutrition tips
- `POST /api/chatbot` - Chatbot conversation (send `{ "message": "..." }`, receive `{ "reply": "..." }`)
- `GET /api/admin` - Admin panel data

### Audio Notes
- `POST /api/audio-notes` - Add audio note to a meal
- `GET /api/audio-notes/<meal_id>` - Get audio notes for a meal

### Categories
- `GET /api/categories` - List all meal categories
- `POST /api/categories` - Add new category

## 🗄️ Database Schema

### Users Table
```sql
CREATE TABLE user (
    id SERIAL PRIMARY KEY,
    username VARCHAR(80) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    calorie_goal INTEGER
);
```

### Meals Table
```sql
CREATE TABLE meal (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    food_name VARCHAR(100) NOT NULL,
    quantity VARCHAR(50) NOT NULL,
    calories INTEGER NOT NULL,
    category VARCHAR(20) NOT NULL,
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES user (id)
);
```

### Audio Notes Table
```sql
CREATE TABLE audio_note (
    id SERIAL PRIMARY KEY,
    meal_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    audio_data TEXT NOT NULL,  -- Base64 encoded audio
    duration FLOAT,  -- Duration in seconds
    timestamp TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (meal_id) REFERENCES meal (id),
    FOREIGN KEY (user_id) REFERENCES user (id)
);
```

### Categories Table
```sql
CREATE TABLE category (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(200),
    is_active BOOLEAN DEFAULT TRUE
);
```

### Database Features
- **PostgreSQL Database**: Robust, scalable database with ACID compliance
- **Automatic Setup**: Tables created via SQLAlchemy models
- **Foreign Key Relationships**: Proper user-meal relationships
- **Data Persistence**: All data survives server restarts
- **Migration Support**: Alembic for database schema management

## 👤 Default User

For testing, you can use the pre-created demo user:
- **Username**: `demo`
- **Password**: `demo123`

## 🎯 Features in Detail

### User Authentication
- JWT-based authentication with secure password hashing
- Persistent user storage in PostgreSQL database
- Password reset functionality
- Daily calorie goal setting and tracking
- Automatic login after registration
- Protected routes for authenticated users

### Meal Logging
- **Smart Food Search**: Type food names to get auto-complete with calorie data
- **USDA Database**: Real nutrition data from USDA Food Database API
- **Fallback Database**: Built-in database of common foods when API is unavailable
- **Automatic Calorie Calculation**: Calories update automatically based on quantity
- **Quantity-based Scaling**: Enter quantity in grams, calories scale proportionally
- **Daily Calorie Goal**: Set and track your own daily calorie target
- Form to input: food name, quantity, calories, category
- Categories: Breakfast, Lunch, Dinner, Snack
- Automatic timestamp recording
- User-specific meal storage in PostgreSQL database

### Dashboard
- Total daily calories display
- Meal count for the day
- Goal progress (based on user's calorie target)
- Calories breakdown by meal category
- List of today's meals with timestamps

### AI Tips
- Fetches nutrition tips from backend
- Uses a collection of healthy eating tips
- Fallback tips if external API fails
- Random tip selection for variety

### Audio Notes (Implemented)
- **Real Voice Recording**: Record audio notes using device microphone
- **Audio Playback**: Play back recordings with built-in controls
- **Note Management**: Add titles, timestamps, and delete recordings
- **Recording Timer**: Live timer showing recording duration
- **Database Storage**: Audio files stored in PostgreSQL as Base64

### AI Chatbot
- **Conversational Nutrition Assistant**: Chat with an AI nutrition expert powered by OpenRouter (Mistral-7B-Instruct)
- **Seamless UI**: Floating chat icon on the dashboard opens a modern chat interface
- **Real-time Experience**: User messages appear instantly, bot replies stream in with a typing animation
- **Backend Integration**: Securely connects to OpenRouter via Flask backend

### Admin Panel (Placeholder)
- System status overview
- Quick statistics display
- Coming soon features list
- Development roadmap

## 🎨 UI/UX Features

- **Responsive Design**: Works on desktop and mobile
- **Modern UI**: Clean, professional interface with Tailwind CSS
- **Loading States**: Proper loading indicators
- **Error Handling**: User-friendly error messages
- **Success Feedback**: Confirmation messages for actions
- **Navigation**: Intuitive navigation with active state indicators

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: Bcrypt password hashing for security
- **CORS Configuration**: Proper cross-origin resource sharing setup
- **Environment Variables**: Sensitive data stored in .env file
- **Input Validation**: Server-side validation for all inputs

## 🚀 Future Enhancements

### Planned Features
1. **Advanced Analytics**: Charts and detailed nutrition insights
2. **Mobile App**: React Native version
3. **Social Features**: Share meals and tips with friends
4. **Data Export**: Export nutrition data to CSV/PDF
5. **Meal Photos**: Add photo upload for meals
6. **Barcode Scanning**: Scan food barcodes for automatic entry

### Technical Improvements
1. **API Rate Limiting**: Prevent abuse
2. **Enhanced Input Validation**: More robust form validation
3. **Error Logging**: Proper error tracking and monitoring
4. **Testing**: Unit and integration tests
5. **CI/CD**: Automated deployment pipeline
6. **Database Optimization**: Query optimization and indexing
7. **Backup System**: Automated database backups

## 🤝 Contributing

This is an MVP project. Feel free to fork and enhance it for your own use or contribute improvements.

## 📄 License

This project is open source and available under the MIT License.

## 🙏 Acknowledgments

- **OpenRouter**: For AI chatbot functionality
- **USDA Food Database**: For nutrition data and calorie information
- **Tailwind CSS**: For the beautiful UI components
- **React Router**: For client-side routing
- **Flask & SQLAlchemy**: For the robust backend framework and ORM
- **MediaRecorder API**: For audio recording functionality
- **PostgreSQL**: For reliable and scalable data storage 