'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Check, RefreshCw, Upload } from 'lucide-react';
import { Button } from './ui';

export function SelfieCapture({ onChange }: { onChange: (base64: string | null) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [mode, setMode] = useState<'idle' | 'camera' | 'preview' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => () => stopCamera(), []);

  const startCamera = async () => {
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera is not available in this browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setMode('camera');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message.includes('Permission')
            ? 'Camera permission was denied. Allow camera access or upload a selfie instead.'
            : err.message
          : 'Could not start the camera. Upload a selfie instead.',
      );
      setMode('error');
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video) return;
    const size = Math.min(video.videoWidth || 720, video.videoHeight || 720);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context) return;
    const sx = ((video.videoWidth || size) - size) / 2;
    const sy = ((video.videoHeight || size) - size) / 2;
    context.drawImage(video, sx, sy, size, size, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    const base64 = dataUrl.split(',')[1] ?? '';
    setPreview(dataUrl);
    onChange(base64);
    stopCamera();
    setMode('preview');
  };

  const readFile = (file: File) => {
    if (file.size > 6 * 1024 * 1024) {
      setError('Choose an image under 6 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      const image = new Image();
      image.onload = () => {
        const size = Math.min(image.width, image.height, 960);
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext('2d');
        if (!context) return;
        context.drawImage(
          image,
          (image.width - size) / 2,
          (image.height - size) / 2,
          size,
          size,
          0,
          0,
          size,
          size,
        );
        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        setPreview(compressed);
        onChange(compressed.split(',')[1] ?? '');
        stopCamera();
        setMode('preview');
        setError(null);
      };
      image.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <div className="relative mx-auto w-full max-w-[360px]">
        <div
          className={`relative overflow-hidden rounded-[50%] border-2 border-dashed ${
            mode === 'preview'
              ? 'border-success'
              : mode === 'error'
                ? 'border-danger/60'
                : 'border-brand-500'
          } bg-white`}
        >
          {mode === 'preview' && preview ? (
            <img src={preview} alt="Your captured selfie" className="aspect-[4/5] w-full object-cover" />
          ) : mode === 'camera' ? (
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Live camera preview"
              className="aspect-[4/5] w-full scale-x-[-1] object-cover"
            />
          ) : (
            <div className="flex aspect-[4/5] w-full flex-col items-center justify-center gap-3 bg-gradient-to-b from-mist-50 to-brand-50/60 p-6 text-center">
              <span
                className={`grid h-14 w-14 place-items-center rounded-full bg-white shadow-sm ${
                  mode === 'error' ? 'text-danger' : 'text-brand-600'
                }`}
              >
                {mode === 'error' ? (
                  <CameraOff className="h-7 w-7" aria-hidden />
                ) : (
                  <Camera className="h-7 w-7" aria-hidden />
                )}
              </span>
              <div>
                <p className="text-sm font-semibold text-ink-950">
                  {mode === 'error' ? 'Camera unavailable' : 'Take a selfie'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-600">
                  Good light, face centred, no hat or sunglasses. Used only for the provider match.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-center text-sm text-ink-600">
        {mode === 'camera'
          ? 'Keep your face within the frame and follow the instructions.'
          : mode === 'preview'
            ? 'Selfie captured. Retake if your face is not clearly visible.'
            : 'Position your face inside the oval.'}
      </p>

      {error ? (
        <p className="mt-2 rounded-lg bg-danger/5 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-3">
        {mode === 'preview' ? (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setPreview(null);
                onChange(null);
                setMode('idle');
              }}
              icon={<RefreshCw className="h-4 w-4" />}
            >
              Retake
            </Button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
              <Check className="h-3.5 w-3.5" aria-hidden /> Selfie captured
            </span>
          </div>
        ) : mode === 'camera' ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              className="w-full"
              onClick={capture}
              icon={<Camera className="h-4 w-4" />}
            >
              Capture
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                stopCamera();
                setMode('idle');
              }}
            >
              Cancel
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              className="w-full"
              onClick={startCamera}
              icon={<Camera className="h-4 w-4" />}
            >
              Take shot
            </Button>
            <label className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink-900 hover:bg-ink-50 focus-within:ring-2 focus-within:ring-brand-700">
              <Upload className="h-4 w-4" aria-hidden /> Upload photo
              <input
                type="file"
                accept="image/jpeg,image/png"
                capture="user"
                className="sr-only"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) readFile(file);
                }}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
