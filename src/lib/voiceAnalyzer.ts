import type { AcousticFeatures } from '../types/emosense';

interface AcousticSession {
  sampleRate: number;
  startTimeMs: number;
  frameEnergies: number[];
  pitchEstimates: number[];
  pauseCount: number;
  inSilence: boolean;
  silenceFrames: number;
  stop: () => AcousticFeatures;
}

function estimatePitchHz(buffer: Float32Array, sampleRate: number): number | null {
  const size = buffer.length;
  let rms = 0;
  for (let i = 0; i < size; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / size);
  if (rms < 0.015) return null;

  const minLag = Math.floor(sampleRate / 400); // ~400 Hz upper speech fundamental
  const maxLag = Math.floor(sampleRate / 70); // ~70 Hz lower speech fundamental
  let bestOffset = -1;
  let bestCorrelation = 0;

  for (let lag = minLag; lag < Math.min(maxLag, size / 2); lag++) {
    let correlation = 0;
    for (let i = 0; i < size - lag; i++) {
      correlation += buffer[i] * buffer[i + lag];
    }
    if (correlation > bestCorrelation) {
      bestCorrelation = correlation;
      bestOffset = lag;
    }
  }

  if (bestOffset > 0 && bestCorrelation > 0.02) {
    const hz = sampleRate / bestOffset;
    if (hz >= 75 && hz <= 380) return hz;
  }
  return null;
}

export function startAcousticCapture(stream: MediaStream): AcousticSession | null {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  const audioCtx = new AudioCtx();
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);

  const timeData = new Float32Array(analyser.fftSize);
  const frameEnergies: number[] = [];
  const pitchEstimates: number[] = [];
  const startTimeMs = performance.now();
  let pauseCount = 0;
  let inSilence = true;
  let silenceFrames = 0;
  let activeSpeechStarted = false;

  const intervalId = window.setInterval(() => {
    analyser.getFloatTimeDomainData(timeData);
    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      sumSq += timeData[i] * timeData[i];
    }
    const rms = Math.sqrt(sumSq / timeData.length);
    frameEnergies.push(Math.min(1, rms * 4.5));

    if (rms >= 0.02) {
      activeSpeechStarted = true;
      if (inSilence && silenceFrames >= 5) {
        pauseCount += 1;
      }
      inSilence = false;
      silenceFrames = 0;
      const pitch = estimatePitchHz(timeData, audioCtx.sampleRate);
      if (pitch) pitchEstimates.push(pitch);
    } else if (activeSpeechStarted) {
      silenceFrames += 1;
      if (silenceFrames >= 5) {
        inSilence = true;
      }
    }
  }, 100);

  return {
    sampleRate: audioCtx.sampleRate,
    startTimeMs,
    frameEnergies,
    pitchEstimates,
    pauseCount,
    inSilence,
    silenceFrames,
    stop: (): AcousticFeatures => {
      window.clearInterval(intervalId);
      source.disconnect();
      analyser.disconnect();
      void audioCtx.close().catch(() => {});

      const durationSec = Math.max(0.5, (performance.now() - startTimeMs) / 1000);
      const averageEnergy =
        frameEnergies.length > 0
          ? frameEnergies.reduce((a, b) => a + b, 0) / frameEnergies.length
          : 0;

      let estimatedPitchHz: number | null = null;
      let pitchVariation: AcousticFeatures['pitchVariation'] = 'unavailable';

      if (pitchEstimates.length >= 2) {
        const mean = pitchEstimates.reduce((a, b) => a + b, 0) / pitchEstimates.length;
        const variance =
          pitchEstimates.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / pitchEstimates.length;
        const stdDev = Math.sqrt(variance);
        estimatedPitchHz = Math.round(mean);
        if (stdDev < 18) pitchVariation = 'low';
        else if (stdDev < 42) pitchVariation = 'moderate';
        else pitchVariation = 'high';
      } else if (pitchEstimates.length === 1) {
        estimatedPitchHz = Math.round(pitchEstimates[0]);
        pitchVariation = 'low';
      }

      const summaryParts: string[] = [];
      if (estimatedPitchHz) {
        summaryParts.push(`~${estimatedPitchHz} Hz (${pitchVariation} pitch variation)`);
      }
      summaryParts.push(`${pauseCount} pause${pauseCount === 1 ? '' : 's'}`);
      summaryParts.push(
        averageEnergy > 0.35
          ? 'elevated vocal intensity'
          : averageEnergy > 0.14
            ? 'moderate vocal intensity'
            : 'soft vocal intensity'
      );

      return {
        durationSec: Number(durationSec.toFixed(1)),
        estimatedPitchHz,
        pitchVariation,
        speechRateWpm: null, // Filled after transcript word count is known
        pauseCount,
        averageEnergy: Number(Math.min(1, averageEnergy).toFixed(2)),
        signalSummary: summaryParts.join(', '),
      };
    },
  };
}

export function attachSpeechRate(
  features: AcousticFeatures,
  transcript: string
): AcousticFeatures {
  const words = transcript.trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(features.durationSec / 60, 0.05);
  const wpm = words > 0 ? Math.min(350, Math.round(words / minutes)) : null;
  const paceNote = wpm
    ? wpm > 165
      ? 'fast pace'
      : wpm < 105
        ? 'slow pace'
        : 'steady pace'
    : null;
  return {
    ...features,
    speechRateWpm: wpm,
    signalSummary: paceNote ? `${features.signalSummary}, ${paceNote}` : features.signalSummary,
  };
}
