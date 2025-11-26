import React, { useState, useRef } from 'react';
import './App.css';

function App() {
  const [recording, setRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [transcript, setTranscript] = useState('');
  const [notes, setNotes] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startRecording = async () => {
    setError('');
    setTranscript('');
    setNotes(null);
    setAudioBlob(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Your browser does not support audio recording.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true
        } 
      });
      
      mediaRecorderRef.current = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });
      
      audioChunksRef.current = [];

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorderRef.current.start();
      setRecording(true);
    } catch (err) {
      setError('Error accessing microphone: ' + err.message);
      console.error('Microphone error:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && recording) {
      mediaRecorderRef.current.stop();
      setRecording(false);
    }
  };

  const transcribeAudio = async () => {
    if (!audioBlob) {
      setError('No audio recorded. Please record something first.');
      return;
    }

    setLoading(true);
    setError('');
    setTranscript('');
    setNotes(null);

    try {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'recording.webm');

      const response = await fetch('http://localhost:5000/transcribe', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.details || 'Transcription failed');
      }

      if (data.success) {
        setTranscript(data.transcript);
        setNotes(data.notes);
      } else {
        throw new Error(data.error || 'Transcription failed');
      }
    } catch (err) {
      setError('Error during transcription: ' + err.message);
      console.error('Transcription error:', err);
    } finally {
      setLoading(false);
    }
  };

  const downloadNotes = () => {
    if (!transcript || !notes) return;

    const content = `
LECTURE NOTES
Generated on: ${new Date().toLocaleString()}

TRANSCRIPT:
${transcript}

SUMMARY:
${notes.summary}

KEY POINTS:
${notes.keyPoints.map(point => `• ${point}`).join('\n')}

Word Count: ${notes.wordCount}
    `.trim();

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lecture-notes-${new Date().getTime()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      alert('Copied to clipboard!');
    }).catch(err => {
      console.error('Copy failed:', err);
    });
  };

  return (
    <div className="app">
      <header className="app-header">
        <h1>🎤 Lecture Voice-to-Notes Generator</h1>
        <p>Record your lecture and get automatic transcriptions with notes</p>
      </header>

      <div className="container">
        {error && (
          <div className="error-message">
            ⚠️ {error}
          </div>
        )}

        {/* Recording Section */}
        <div className="section recording-section">
          <h2>🎙️ Record Audio</h2>
          <div className="button-group">
            {!recording ? (
              <button 
                onClick={startRecording} 
                className="btn btn-primary"
                disabled={loading}
              >
                🎤 Start Recording
              </button>
            ) : (
              <button 
                onClick={stopRecording} 
                className="btn btn-stop"
              >
                ⏹️ Stop Recording
              </button>
            )}
            
            <button 
              onClick={transcribeAudio} 
              className="btn btn-secondary"
              disabled={recording || !audioBlob || loading}
            >
              {loading ? '🔄 Processing...' : '📝 Transcribe Audio'}
            </button>
          </div>

          {recording && (
            <div className="recording-indicator">
              <div className="pulse"></div>
              <span>Recording... Speak now</span>
            </div>
          )}

          {audioBlob && !recording && (
            <div className="audio-preview">
              <h3>Audio Preview:</h3>
              <audio controls src={URL.createObjectURL(audioBlob)} />
            </div>
          )}
        </div>

        {/* Transcript Section */}
        {transcript && (
          <div className="section transcript-section">
            <div className="section-header">
              <h2>📄 Transcript</h2>
              <button 
                onClick={() => copyToClipboard(transcript)}
                className="btn btn-outline"
              >
                📋 Copy
              </button>
            </div>
            <div className="transcript-content">
              {transcript}
            </div>
          </div>
        )}

        {/* Notes Section */}
        {notes && (
          <div className="section notes-section">
            <div className="section-header">
              <h2>📝 Generated Notes</h2>
              <button 
                onClick={downloadNotes}
                className="btn btn-primary"
              >
                💾 Download Notes
              </button>
            </div>
            
            <div className="notes-grid">
              <div className="note-card">
                <h3>📋 Summary</h3>
                <p>{notes.summary}</p>
                <button 
                  onClick={() => copyToClipboard(notes.summary)}
                  className="btn btn-small"
                >
                  Copy
                </button>
              </div>
              
              <div className="note-card">
                <h3>🎯 Key Points</h3>
                <ul>
                  {notes.keyPoints.map((point, index) => (
                    <li key={index}>{point}</li>
                  ))}
                </ul>
                <button 
                  onClick={() => copyToClipboard(notes.keyPoints.join('\n• '))}
                  className="btn btn-small"
                >
                  Copy
                </button>
              </div>
              
              <div className="note-card">
                <h3>📊 Statistics</h3>
                <div className="stats">
                  <div className="stat">
                    <span className="stat-label">Words:</span>
                    <span className="stat-value">{notes.wordCount}</span>
                  </div>
                  <div className="stat">
                    <span className="stat-label">Characters:</span>
                    <span className="stat-value">{transcript.length}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tips Section */}
        <div className="section tips-section">
          <h3>💡 Tips for Better Results</h3>
          <ul>
            <li>Speak clearly and at a moderate pace</li>
            <li>Record in a quiet environment</li>
            <li>Keep recordings under 5 minutes for best performance</li>
            <li>Use a good quality microphone if possible</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

export default App;