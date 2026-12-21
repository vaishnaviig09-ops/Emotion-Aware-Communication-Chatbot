# EmoSense – Emotion-Aware Communication Chatbot

**Tagline:** *Understand the Emotion. Adapt the Conversation.*

EmoSense is a full-stack web application that estimates emotional cues from text messages and optional voice input, then adapts its tone, wording, response length, and explanation style in **English**, **Telugu**, and **Hindi**.

> **Important Note:** Emotion detection is an estimate based on communication signals, not a guaranteed reading of someone's actual feelings. EmoSense must not be used for medical diagnosis or high-stakes decisions.

## Key Features

- **Context-Aware Emotion Estimation:** Classifies messages alongside recent conversation context into *Happiness, Sadness, Anger, Frustration, Confusion, Stress, Fear,* or *Neutral* with calibrated probability scores and confidence levels.
- **Emotion Correction & Feedback:** Override any estimated emotion inline and rate responses as *Helpful / Not helpful* and *Accurate / Inaccurate*.
- **Emotion-Adaptive Responses:** Adjusts warmth, pacing, length, and structure based on the estimated emotion and your chosen communication style.
- **Adaptive Explanation Mode:** Detects simplification requests (`"I don't understand"`, `"Explain simply"`, `"I'm getting frustrated"`) and repeated confusion to automatically switch to step-by-step or analogy-guided explanations.
- **Emotion Transition Detection:** Highlights shifts in predicted emotional signals across turns in a conversation.
- **Voice Input & Transient Acoustic Analysis:** Converts speech to text in English (`en-US`), Telugu (`te-IN`), or Hindi (`hi-IN`) and measures temporary in-browser acoustic cues (pitch proxy, pitch variation, speech rate, pause count) after explicit microphone permission. **Raw voice recordings are never stored.**
- **Supportive Wording Evaluation:** Rates each generated reply for supportive phrasing and relevance (explicitly not a measure of genuine human empathy).
- **Emotion Dashboard:** Interactive Recharts visualizations for emotion distribution, tone trajectory over time, adaptive performance metrics, searchable history, and AI-summarized communication insights derived strictly from your real conversation data.
- **Privacy & Local Persistence:** Conversation history, corrections, feedback, and settings are stored locally in your browser with JSON export and one-click deletion.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend:** Express (`server.ts`) with Zod request validation
- **AI Engine:** Server-side `@google/genai` Interactions API (`gemini-helium`) for structured context-aware emotion classification, adaptive multilingual response generation, and dashboard insights
- **Voice:** Web Speech API + in-memory Web Audio API acoustic cue estimation
- **Storage:** Browser `localStorage` (no audio recordings persisted)

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and set your Gemini API key:
   ```env
   GEMINI_API_KEY="your_api_key_here"
   ```

3. **Run in development**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Type-check & build for production**
   ```bash
   npm run lint
   npm run build
   ```

## Suggested Test Messages

Try these prompts from the Home screen or inside Chat to observe adaptive tone, explanation mode, and dashboard updates:

1. `"I'm really happy today!"`
2. `"I don't understand this topic."`
3. `"I'm frustrated because nothing is working."`
4. `"I feel stressed about my exams."`
5. `"Can you explain this in simple words?"`
6. `"Everything is going great!"`
