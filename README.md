# Lecture Voice-to-Notes Generator

This is a simple React app that allows you to record lecture audio, transcribe it using OpenAI Whisper API, and generate study notes, quizzes, or flashcards using OpenAI GPT API.

## Setup

1. Navigate to the project directory: `cd lecture-voice-to-notes-generator`

2. Install dependencies: `npm install`

3. Open `src/App.js` and set your OpenAI API key in the `OPENAI_API_KEY` variable.

4. Start the development server: `npm start`

5. Open your browser to `http://localhost:3000`

## Usage

- Click "Start Recording" to begin recording audio from your microphone.
- Click "Stop Recording" to end the recording.
- Click "Transcribe Audio" to convert the audio to text using OpenAI Whisper.
- Once transcribed, use the buttons to generate study notes, a quiz, or flashcards using OpenAI GPT.

## Requirements

- Node.js and npm installed.
- OpenAI API key (sign up at https://platform.openai.com/).
- Microphone access in your browser.

## Note

This app calls OpenAI APIs directly from the frontend, so your API key will be exposed in the browser. For production use, consider using a backend to keep the key secure.
