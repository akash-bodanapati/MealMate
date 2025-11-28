import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

interface FoodItem {
  fdcId: string;
  description: string;
  brandName: string;
  calories: number;
  protein: number;
  fat: number;
  carbs: number;
  servingSize: number;
  servingSizeUnit: string;
  serving?: string;
}

const LogMeal = () => {
  const { user, getAuthHeader } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    food_name: '',
    quantity: '',
    calories: '',
    category: 'breakfast'
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<FoodItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);

  const categories = [
    { value: 'breakfast', label: 'Breakfast' },
    { value: 'lunch', label: 'Lunch' },
    { value: 'dinner', label: 'Dinner' },
    { value: 'snack', label: 'Snack' }
  ];

  // Debounced search effect
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery.trim().length > 2) {
        searchFood(searchQuery);
      } else {
        setSearchResults([]);
        setShowSearchResults(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const searchFood = async (query: string) => {
    setIsSearching(true);
    try {
      const response = await fetch(`http://localhost:5000/api/search-food?q=${encodeURIComponent(query)}`);
      const data = await response.json();
      
      if (response.ok) {
        setSearchResults(data.foods || []);
        setShowSearchResults(true);
      } else {
        setSearchResults([]);
      }
    } catch (err) {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  const selectFood = (food: FoodItem) => {
    setFormData(prev => ({
      ...prev,
      food_name: food.description,
      calories: food.calories.toString(),
      quantity: '100' // Default to 100g
    }));
    setSearchQuery(food.description);
    setShowSearchResults(false);
  };

  // Calculate calories based on quantity
  const calculateCalories = (baseCalories: number, quantity: string) => {
    const quantityNum = parseFloat(quantity) || 0;
    const baseQuantity = 100; // Base calories are per 100g
    return Math.round((baseCalories * quantityNum) / baseQuantity);
  };

  // Update calories when quantity changes
  const handleQuantityChange = (e: any) => {
    const { value } = e.target;
    setFormData(prev => ({
      ...prev,
      quantity: value
    }));

    // Find the selected food to get base calories
    const selectedFood = searchResults.find(food => food.description === formData.food_name);
    if (selectedFood) {
      const calculatedCalories = calculateCalories(selectedFood.calories, value);
      setFormData(prev => ({
        ...prev,
        calories: calculatedCalories.toString()
      }));
    }
  };

  // Handle manual calorie changes
  const handleCaloriesChange = (e: any) => {
    const { value } = e.target;
    setFormData(prev => ({
      ...prev,
      calories: value
    }));
  };

  // Close search results when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Element;
      if (!target.closest('.search-container')) {
        setShowSearchResults(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('http://localhost:5000/api/meals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        },
        body: JSON.stringify({
          ...formData,
          calories: parseInt(formData.calories)
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        setFormData({
          food_name: '',
          quantity: '',
          calories: '',
          category: 'breakfast'
        });
        setTimeout(() => {
          navigate('/dashboard');
        }, 2000);
      } else {
        setError(data.error || 'Failed to log meal');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Log a Meal</h1>
        <p className="text-gray-600">Track your nutrition by logging your meals</p>
      </div>

      <div className="mt-8 bg-white p-6 rounded-lg shadow-md">
        {success && (
          <div className="mb-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded">
            Meal logged successfully! Redirecting to dashboard...
          </div>
        )}

        {error && (
          <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="relative search-container">
            <label htmlFor="food_search" className="block text-sm font-medium text-gray-700">
              Search Food
            </label>
            <div className="mt-1 relative">
              <input
                type="text"
                id="food_search"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Search for food (e.g., apple, chicken, rice)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {isSearching && (
                <div className="absolute right-3 top-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-indigo-600"></div>
                </div>
              )}
            </div>
            
            {/* Search Results Dropdown */}
            {showSearchResults && searchResults.length > 0 && (
              <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
                {searchResults.map((food) => (
                  <div
                    key={food.fdcId}
                    className="px-4 py-3 hover:bg-gray-50 cursor-pointer border-b border-gray-100 last:border-b-0"
                    onClick={() => selectFood(food)}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium text-gray-900">{food.description}</div>
                        {food.brandName && (
                          <div className="text-sm text-gray-500">{food.brandName}</div>
                        )}
                        <div className="text-xs text-gray-400">
                          {food.serving ? `Serving: ${food.serving}` : `${food.servingSize}${food.servingSizeUnit}`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-semibold text-indigo-600">{food.calories} cal</div>
                        <div className="text-xs text-gray-500">
                          P: {food.protein}g | F: {food.fat}g | C: {food.carbs}g
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="food_name" className="block text-sm font-medium text-gray-700">
              Food Name
            </label>
            <input
              type="text"
              id="food_name"
              name="food_name"
              required
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="e.g., Grilled Chicken Breast"
              value={formData.food_name}
              onChange={handleChange}
            />
          </div>

          <div>
            <label htmlFor="quantity" className="block text-sm font-medium text-gray-700">
              Quantity (grams)
            </label>
            <input
              type="number"
              id="quantity"
              name="quantity"
              required
              min="0"
              step="0.1"
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              placeholder="e.g., 100, 200, 150"
              value={formData.quantity}
              onChange={handleQuantityChange}
            />
            <p className="mt-1 text-sm text-gray-500">
              Calories will update automatically based on quantity
            </p>
          </div>

          <div>
            <label htmlFor="calories" className="block text-sm font-medium text-gray-700">
              Calories
            </label>
            <div className="mt-1 relative">
              <input
                type="number"
                id="calories"
                name="calories"
                required
                min="0"
                className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
                placeholder="Enter calories or let it calculate automatically"
                value={formData.calories}
                onChange={handleCaloriesChange}
              />
            </div>
            <p className="mt-1 text-sm text-gray-500">
              You can edit this manually or let it calculate automatically based on food and quantity
            </p>
          </div>

          <div>
            <label htmlFor="category" className="block text-sm font-medium text-gray-700">
              Meal Category
            </label>
            <select
              id="category"
              name="category"
              required
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-indigo-500 focus:border-indigo-500"
              value={formData.category}
              onChange={handleChange}
            >
              {categories.map(category => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex space-x-4">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-indigo-600 text-white py-2 px-4 rounded-md hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
            >
              {loading ? 'Logging Meal...' : 'Log Meal'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="flex-1 bg-gray-300 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-400 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default LogMeal; 