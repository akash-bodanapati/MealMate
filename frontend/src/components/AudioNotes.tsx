import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';

interface AudioNote {
  id: number;
  audio_data: string;
  duration: number;
  timestamp: string;
}

interface Meal {
  id: number;
  food_name: string;
  calories: number;
  category: string;
  timestamp: string;
}

const AudioNotes: React.FC = () => {
  const { user, getAuthHeader } = useAuth();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [selectedMeal, setSelectedMeal] = useState<Meal | null>(null);
  const [audioNotes, setAudioNotes] = useState<AudioNote[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recordingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetchMeals();
  }, []);

  useEffect(() => {
    if (selectedMeal) {
      fetchAudioNotes(selectedMeal.id);
    }
  }, [selectedMeal]);

  const fetchMeals = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/meals', {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        }
      });
      const data = await response.json();
      if (response.ok) {
        setMeals(data);
      } else {
        setError('Failed to load meals');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setLoading(false);
    }
  };

  const fetchAudioNotes = async (mealId: number) => {
    try {
      const response = await fetch(`http://localhost:5000/api/audio-notes/${mealId}`, {
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader()
        }
      });
      const data = await response.json();
      if (response.ok) {
        setAudioNotes(data);
      } else {
        setError('Failed to load audio notes');
      }
    } catch (err) {
      setError('Network error');
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        audioChunksRef.current.push(event.data);
      };

      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
        saveAudioNote(audioBlob);
      };

      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingDuration(0);

      // Start duration timer
      recordingIntervalRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);
    } catch (err) {
      setError('Failed to access microphone');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      
      if (recordingIntervalRef.current) {
        clearInterval(recordingIntervalRef.current);
      }
    }
  };

  const saveAudioNote = async (audioBlob: Blob) => {
    if (!selectedMeal) return;

    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64Audio = reader.result as string;
        const audioData = base64Audio.split(',')[1]; // Remove data URL prefix

        const response = await fetch('http://localhost:5000/api/audio-notes', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...getAuthHeader()
          },
          body: JSON.stringify({
            meal_id: selectedMeal.id,
            audio_data: audioData,
            duration: recordingDuration
          })
        });

        if (response.ok) {
          fetchAudioNotes(selectedMeal.id);
          setRecordingDuration(0);
        } else {
          setError('Failed to save audio note');
        }
      };
      reader.readAsDataURL(audioBlob);
    } catch (err) {
      setError('Failed to save audio note');
    }
  };

  const playAudio = (audioData: string) => {
    if (audioRef.current) {
      audioRef.current.pause();
    }

    const audio = new Audio(`data:audio/wav;base64,${audioData}`);
    audioRef.current = audio;
    
    audio.onplay = () => setIsPlaying(true);
    audio.onended = () => setIsPlaying(false);
    audio.onpause = () => setIsPlaying(false);
    
    audio.play().catch(err => {
      setError('Failed to play audio');
    });
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <h1 className="text-3xl font-bold text-gray-800 mb-6">Audio Notes</h1>
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Meals List */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Your Meals</h2>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {meals.length === 0 ? (
              <p className="text-gray-500">No meals logged yet. Log some meals first!</p>
            ) : (
              meals.map((meal) => (
                <div
                  key={meal.id}
                  className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                    selectedMeal?.id === meal.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedMeal(meal)}
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-medium text-gray-800">{meal.food_name}</h3>
                      <p className="text-sm text-gray-600">
                        {meal.calories} cal • {meal.category}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatTimestamp(meal.timestamp)}
                      </p>
                    </div>
                    <span className="text-xs bg-gray-100 px-2 py-1 rounded">
                      {meal.category}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Audio Notes Panel */}
        <div className="bg-white rounded-lg shadow-md p-6">
          <h2 className="text-xl font-semibold mb-4">Audio Notes</h2>
          
          {selectedMeal ? (
            <div>
              <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                <h3 className="font-medium text-gray-800">{selectedMeal.food_name}</h3>
                <p className="text-sm text-gray-600">
                  {selectedMeal.calories} cal • {selectedMeal.category}
                </p>
              </div>

              {/* Recording Controls */}
              <div className="mb-6 p-4 bg-gray-50 rounded-lg">
                <h3 className="font-medium mb-3">Record Audio Note</h3>
                <div className="flex items-center space-x-4">
                  {!isRecording ? (
                    <button
                      onClick={startRecording}
                      className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" />
                      </svg>
                      <span>Start Recording</span>
                    </button>
                  ) : (
                    <button
                      onClick={stopRecording}
                      className="bg-gray-500 hover:bg-gray-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                      <span>Stop Recording</span>
                    </button>
                  )}
                  
                  {isRecording && (
                    <div className="flex items-center space-x-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      <span className="text-sm text-gray-600">
                        Recording: {formatDuration(recordingDuration)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Audio Notes List */}
              <div>
                <h3 className="font-medium mb-3">Recorded Notes</h3>
                <div className="space-y-3 max-h-64 overflow-y-auto">
                  {audioNotes.length === 0 ? (
                    <p className="text-gray-500 text-sm">No audio notes for this meal yet.</p>
                  ) : (
                    audioNotes.map((note) => (
                      <div key={note.id} className="p-3 border border-gray-200 rounded-lg">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-gray-600">
                              {formatTimestamp(note.timestamp)}
                            </p>
                            <p className="text-xs text-gray-500">
                              Duration: {formatDuration(note.duration || 0)}
                            </p>
                          </div>
                          <div className="flex space-x-2">
                            {isPlaying ? (
                              <button
                                onClick={stopAudio}
                                className="bg-gray-500 hover:bg-gray-600 text-white px-3 py-1 rounded text-sm"
                              >
                                Stop
                              </button>
                            ) : (
                              <button
                                onClick={() => playAudio(note.audio_data)}
                                className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1 rounded text-sm"
                              >
                                Play
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-8">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
              <p className="text-gray-500">Select a meal to record or play audio notes</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AudioNotes; 