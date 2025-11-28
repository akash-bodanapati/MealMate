import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import NutritionChatbot from './NutritionChatbot';

interface Meal {
  id: number;
  food_name: string;
  quantity: string;
  calories: number;
  category: string;
  timestamp: string;
}

interface DashboardData {
  total_calories: number;
  meals_count: number;
  calories_by_category: Record<string, number>;
  today_meals: Meal[];
  calorie_goal?: number | null;
}

interface AITip {
  tip: string;
  source: string;
  meal_context?: string;
}

const Dashboard = () => {
  const { user, getAuthHeader } = useAuth();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [goalInput, setGoalInput] = useState('');
  const [goalLoading, setGoalLoading] = useState(false);
  const [goalError, setGoalError] = useState('');
  const [goalSuccess, setGoalSuccess] = useState(false);
  const [showChatbot, setShowChatbot] = useState(false);
  const [aiTip, setAiTip] = useState<AITip | null>(null);
  const [loadingTip, setLoadingTip] = useState(false);

  useEffect(() => {
    fetchDashboardData();
    fetchAITip();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('http://localhost:5000/api/dashboard', {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        }
      });
      const data = await response.json();
      if (response.ok) {
        setDashboardData(data);
        setGoalInput(data.calorie_goal ? data.calorie_goal.toString() : '');
      } else {
        setError(data.error || 'Failed to load dashboard data');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAITip = async () => {
    setLoadingTip(true);
    try {
      const response = await fetch('http://localhost:5000/api/ai-tips', {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        }
      });
      const data = await response.json();
      if (response.ok) {
        setAiTip(data);
      }
    } catch (err) {
      console.error('Failed to fetch AI tip:', err);
    } finally {
      setLoadingTip(false);
    }
  };

  const handleGoalChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setGoalInput(e.target.value.replace(/[^0-9]/g, ''));
    setGoalError('');
    setGoalSuccess(false);
  };

  const handleGoalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGoalError('');
    setGoalSuccess(false);
    if (!goalInput || isNaN(Number(goalInput)) || Number(goalInput) < 100) {
      setGoalError('Please enter a valid calorie goal (minimum 100).');
      return;
    }
    setGoalLoading(true);
    try {
      const response = await fetch('http://localhost:5000/api/set-goal', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({ goal: Number(goalInput) })
      });
      const data = await response.json();
      if (response.ok) {
        setGoalSuccess(true);
        setDashboardData(prev => prev ? { ...prev, calorie_goal: Number(goalInput) } : prev);
      } else {
        setGoalError(data.error || 'Failed to update goal');
      }
    } catch (err) {
      setGoalError('Network error. Please try again.');
    } finally {
      setGoalLoading(false);
    }
  };

  const getProgressPercentage = () => {
    if (!dashboardData?.calorie_goal || !dashboardData?.total_calories) return 0;
    return Math.min((dashboardData.total_calories / dashboardData.calorie_goal) * 100, 100);
  };

  const getProgressColor = () => {
    const percentage = getProgressPercentage();
    if (percentage >= 90) return 'bg-red-500';
    if (percentage >= 75) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-800">Dashboard</h1>
        <button
          onClick={() => setShowChatbot(!showChatbot)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span>{showChatbot ? 'Hide' : 'Show'} AI Assistant</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Dashboard Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Today's Summary */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4">Today's Summary</h2>
            {dashboardData && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="text-center p-4 bg-blue-50 rounded-lg">
                  <div className="text-2xl font-bold text-blue-600">{dashboardData.total_calories}</div>
                  <div className="text-sm text-gray-600">Calories</div>
                </div>
                <div className="text-center p-4 bg-green-50 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{dashboardData.meals_count}</div>
                  <div className="text-sm text-gray-600">Meals</div>
                </div>
                <div className="text-center p-4 bg-purple-50 rounded-lg">
                  <div className="text-2xl font-bold text-purple-600">
                    {Object.keys(dashboardData.calories_by_category).length}
                  </div>
                  <div className="text-sm text-gray-600">Categories</div>
                </div>
              </div>
            )}
          </div>

          {/* Calorie Goal Progress */}
          {dashboardData?.calorie_goal && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Calorie Goal Progress</h2>
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Progress</span>
                  <span className="text-sm font-medium text-gray-700">
                    {dashboardData.total_calories} / {dashboardData.calorie_goal} cal
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div
                    className={`h-2.5 rounded-full ${getProgressColor()}`}
                    style={{ width: `${getProgressPercentage()}%` }}
                  ></div>
                </div>
                <div className="text-center">
                  <span className="text-sm text-gray-600">
                    {getProgressPercentage().toFixed(1)}% of daily goal
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Calories by Category */}
          {dashboardData && Object.keys(dashboardData.calories_by_category).length > 0 && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Calories by Category</h2>
              <div className="space-y-3">
                {Object.entries(dashboardData.calories_by_category).map(([category, calories]) => (
                  <div key={category} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <span className="font-medium text-gray-800 capitalize">{category}</span>
                    <span className="text-sm font-medium text-gray-600">{calories} cal</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Today's Meals */}
          {dashboardData && dashboardData.today_meals.length > 0 && (
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Today's Meals</h2>
              <div className="space-y-3">
                {dashboardData.today_meals.map((meal) => (
                  <div key={meal.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                    <div>
                      <h3 className="font-medium text-gray-800">{meal.food_name}</h3>
                      <p className="text-sm text-gray-600">
                        {meal.quantity} • {meal.category}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-medium text-gray-800">{meal.calories} cal</span>
                      <p className="text-xs text-gray-500">
                        {new Date(meal.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* AI Tips */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4">AI Nutrition Tips</h2>
            {loadingTip ? (
              <div className="flex justify-center items-center h-32">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              </div>
            ) : aiTip ? (
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <p className="text-gray-800 mb-2">{aiTip.tip}</p>
                  <p className="text-xs text-gray-600">Source: {aiTip.source}</p>
                </div>
                <button
                  onClick={fetchAITip}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm"
                >
                  Get New Tip
                </button>
              </div>
            ) : (
              <p className="text-gray-500">No tips available</p>
            )}
          </div>

          {/* Set Calorie Goal */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4">Set Calorie Goal</h2>
            <form onSubmit={handleGoalSubmit} className="space-y-4">
              <div>
                <label htmlFor="goal" className="block text-sm font-medium text-gray-700 mb-1">
                  Daily Calorie Goal
                </label>
                <input
                  type="number"
                  id="goal"
                  value={goalInput}
                  onChange={handleGoalChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  placeholder="e.g., 2000"
                  min="100"
                />
              </div>
              {goalError && (
                <p className="text-red-600 text-sm">{goalError}</p>
              )}
              {goalSuccess && (
                <p className="text-green-600 text-sm">Goal updated successfully!</p>
              )}
              <button
                type="submit"
                disabled={goalLoading}
                className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-md font-medium"
              >
                {goalLoading ? 'Updating...' : 'Update Goal'}
              </button>
            </form>
          </div>

          {/* Quick Actions */}
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4">Quick Actions</h2>
            <div className="space-y-3">
              <button className="w-full bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm">
                Log New Meal
              </button>
              <button className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-md text-sm">
                View History
              </button>
              <button className="w-full bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-md text-sm">
                Audio Notes
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* AI Chatbot */}
      {showChatbot && (
        <div className="mt-6">
          <NutritionChatbot />
        </div>
      )}
    </div>
  );
};

export default Dashboard; 