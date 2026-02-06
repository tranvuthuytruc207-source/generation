
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { generatePronunciationAudio } from './services/geminiService';
import { decodeBase64, decodePcmToAudioBuffer, audioBufferToWavBlob, blobToDataUrl } from './utils/audioUtils';
import { DownloadIcon, CopyIcon, SparklesIcon, AlertTriangleIcon } from './components/icons';
import { Spinner } from './components/Spinner';

interface AudioData {
  blobUrl: string;
  dataUrl: string;
}

export default function App() {
  const [text, setText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [audioData, setAudioData] = useState<AudioData | null>(null);
  const [copySuccess, setCopySuccess] = useState<boolean>(false);
  
  const audioBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    // Cleanup blob URL to prevent memory leaks
    return () => {
      if (audioBlobUrlRef.current) {
        URL.revokeObjectURL(audioBlobUrlRef.current);
      }
    };
  }, []);

  const handleGenerate = useCallback(async () => {
    if (!text.trim()) {
      setError('Please enter some text to generate pronunciation.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setAudioData(null);
    setCopySuccess(false);

    if (audioBlobUrlRef.current) {
      URL.revokeObjectURL(audioBlobUrlRef.current);
      audioBlobUrlRef.current = null;
    }

    try {
      const base64Audio = await generatePronunciationAudio(text);
      
      if (!base64Audio) {
        throw new Error('Received empty audio data from the API.');
      }

      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const rawAudioData = decodeBase64(base64Audio);
      const audioBuffer = await decodePcmToAudioBuffer(rawAudioData, audioContext);
      const wavBlob = audioBufferToWavBlob(audioBuffer);
      
      const newBlobUrl = URL.createObjectURL(wavBlob);
      audioBlobUrlRef.current = newBlobUrl;
      
      const newDataUrl = await blobToDataUrl(wavBlob);
      
      setAudioData({ blobUrl: newBlobUrl, dataUrl: newDataUrl });

    } catch (err) {
      console.error('Error generating audio:', err);
      setError(err instanceof Error ? err.message : 'An unknown error occurred. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, [text]);

  const handleCopy = () => {
    if (audioData?.dataUrl) {
      navigator.clipboard.writeText(audioData.dataUrl);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4 font-sans">
      <div className="w-full max-w-2xl mx-auto bg-gray-800 rounded-2xl shadow-2xl p-6 md:p-8 space-y-6 border border-gray-700">
        <header className="text-center">
          <h1 className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-indigo-500">
            UK Pronunciation Generator
          </h1>
          <p className="text-gray-400 mt-2">
            Get instant British English audio for any text.
          </p>
        </header>

        <main className="space-y-4">
          <div className="flex flex-col">
            <label htmlFor="text-input" className="mb-2 font-semibold text-gray-300">
              Enter Text
            </label>
            <textarea
              id="text-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="e.g., How are you doing today?"
              className="w-full p-3 bg-gray-700 border-2 border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors duration-200 text-white min-h-[100px] resize-y"
              rows={4}
              disabled={isLoading}
              aria-label="Text to generate pronunciation for"
            />
          </div>

          <button
            onClick={handleGenerate}
            disabled={isLoading || !text.trim()}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-700 disabled:bg-gray-500 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105 disabled:scale-100"
          >
            {isLoading ? (
              <>
                <Spinner />
                <span>Generating...</span>
              </>
            ) : (
              <>
                <SparklesIcon className="w-5 h-5" />
                <span>Generate Pronunciation</span>
              </>
            )}
          </button>
        </main>

        {error && (
          <div role="alert" className="bg-red-900/50 border border-red-700 text-red-300 px-4 py-3 rounded-lg flex items-center gap-3">
            <AlertTriangleIcon className="w-5 h-5" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {audioData && (
          <section aria-labelledby="results-heading" className="bg-gray-700/50 p-4 rounded-lg space-y-4">
            <h2 id="results-heading" className="text-lg font-semibold text-gray-200">Result</h2>
            <audio controls src={audioData.blobUrl} className="w-full rounded-md">
              Your browser does not support the audio element.
            </audio>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <a
                href={audioData.blobUrl}
                download="pronunciation.wav"
                className="flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white font-semibold rounded-lg hover:bg-green-700 transition-colors duration-200"
              >
                <DownloadIcon className="w-5 h-5" />
                Download .wav
              </a>
              <button
                onClick={handleCopy}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white font-semibold rounded-lg hover:bg-purple-700 transition-colors duration-200"
              >
                <CopyIcon className="w-5 h-5" />
                {copySuccess ? 'Copied!' : 'Copy Link for Anki'}
              </button>
            </div>
          </section>
        )}
      </div>
       <footer className="text-center mt-8 text-gray-500 text-sm">
        <p>Powered by Google Gemini. Designed for language learners.</p>
      </footer>
    </div>
  );
}
