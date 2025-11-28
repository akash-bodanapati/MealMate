import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface AITip {
  tip: string;
  source: string;
}

const AITips = () => {
  const { getAuthHeader } = useAuth();
  const [tip, setTip] = useState<AITip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAITip();
  }, []);

  const fetchAITip = async () => {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('http://localhost:5000/api/ai-tips', {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        }
      });
      const data = await response.json();

      if (response.ok) {
        setTip(data);
      } else {
        setError(data.error || 'Failed to fetch AI tip');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">AI Nutrition Tips</h1>
        <p className="text-gray-600">Get personalized nutrition advice powered by AI</p>
      </div>

      <div className="mt-8 bg-white p-8 rounded-lg shadow-md">
        {loading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Getting your personalized tip...</p>
          </div>
        ) : error ? (
          <div className="text-center py-12">
            <div className="text-red-600 mb-4">{error}</div>
            <button
              onClick={fetchAITip}
              className="bg-indigo-600 text-white px-6 py-2 rounded-md hover:bg-indigo-700"
            >
              Try Again
            </button>
          </div>
        ) : tip ? (
          <div className="text-center">
            <div className="mb-6">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-indigo-100 rounded-full mb-4">
                <svg className="w-8 h-8 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">Today's Tip</h2>
            </div>

            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 p-8 rounded-lg border-l-4 border-indigo-500">
              <blockquote className="text-xl text-gray-800 italic leading-relaxed">
                "{tip.tip}"
              </blockquote>
              <div className="mt-4 text-sm text-gray-600">
                — {tip.source}
              </div>
            </div>

            <div className="mt-8">
              <button
                onClick={fetchAITip}
                className="bg-indigo-600 text-white px-6 py-3 rounded-md hover:bg-indigo-700 transition-colors"
              >
                Get Another Tip
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-8 bg-blue-50 p-6 rounded-lg">
        <h3 className="text-lg font-semibold text-blue-900 mb-3">About AI Tips</h3>
        <p className="text-blue-800">
          Our AI nutrition assistant provides personalized tips based on healthy eating principles. 
          These tips are designed to help you make better food choices and maintain a balanced diet.
        </p>
        <div className="mt-4 text-sm text-blue-700">
          <p><strong>Note:</strong> These tips are for informational purposes only and should not replace professional medical advice.</p>
        </div>
      </div>
    </div>
  );
};

export default AITips; 