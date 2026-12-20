'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Check, RefreshCw, Upload } from 'lucide-react';

const PRIMARY_BTN =
  'inline-flex h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-brand-700 px-4 text-[15px] font-medium text-white transition hover:bg-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60';

const SECONDARY_BTN =
  'inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-[14px] font-medium text-ink-950 transition hover:bg-ink-50 focus-within:ring-2 focus-within:ring-brand-700 focus-within:ring-offset-2';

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

  const ovalTone =
    mode === 'preview'
      ? 'border-solid border-[3px] border-success'
      : mode === 'error'
        ? 'border-danger/60'
        : 'border-brand-500';

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <div className="flex flex-col items-center rounded-[24px] bg-[#f1f1f1] px-4 py-6 lg:px-6">
        <div
          className={`relative w-[220px] max-w-full overflow-hidden rounded-[50%] border-2 border-dashed bg-white sm:w-[248px] ${ovalTone}`}
        >
          {mode === 'preview' && preview ? (
            <img
              src={preview}
              alt="Your captured selfie"
              className="aspect-[3/4] w-full object-cover"
            />
          ) : mode === 'camera' ? (
            <video
              ref={videoRef}
              playsInline
              muted
              aria-label="Live camera preview"
              className="aspect-[3/4] w-full scale-x-[-1] object-cover"
            />
          ) : (
            <div className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-white to-brand-50/70 p-5 text-center">
              <span
                className={`grid h-12 w-12 place-items-center rounded-full bg-white shadow-sm ${
                  mode === 'error' ? 'text-danger' : 'text-brand-700'
                }`}
              >
                {mode === 'error' ? (
                  <CameraOff className="h-6 w-6" aria-hidden />
                ) : (
                  <Camera className="h-6 w-6" aria-hidden />
                )}
              </span>
              <p className="text-[12px] leading-snug text-ink-600">
                {mode === 'error'
                  ? 'Camera unavailable'
                  : 'Good light, face centred, no hat or sunglasses.'}
              </p>
            </div>
          )}
        </div>

        <div className="mt-5 text-center">
          <p className="text-[20px] font-semibold leading-tight text-ink-950">
            {mode === 'preview'
              ? 'Selfie captured'
              : mode === 'camera'
                ? 'Checking your Face'
                : mode === 'error'
                  ? 'Camera unavailable'
                  : 'Checking your Face'}
          </p>
          <p className="mx-auto mt-1.5 max-w-[320px] text-[14px] leading-relaxed text-ink-600">
            {mode === 'preview'
              ? 'Retake if your face is not clearly visible.'
              : mode === 'camera'
                ? 'Keep your face within the frame and follow the instructions.'
                : 'Keep your face within the frame and follow the instructions.'}
          </p>
        </div>
      </div>

      <p className="mt-3 text-center text-[13px] font-medium text-ink-950">
        {mode === 'camera'
          ? 'Position your face inside the oval'
          : mode === 'preview'
            ? 'Ready to submit for verification'
            : 'Position your face inside the oval'}
      </p>

      {mode === 'preview' ? (
        <p className="mt-2 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
            <Check className="h-3.5 w-3.5" aria-hidden /> Selfie captured
          </span>
        </p>
      ) : null}

      {error ? (
        <p className="mt-2 rounded-lg bg-danger/5 px-3 py-2 text-sm text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mt-4 space-y-2">
        {mode === 'preview' ? (
          <>
            <button
              type="button"
              className={SECONDARY_BTN}
              onClick={() => {
                setPreview(null);
                onChange(null);
                setMode('idle');
              }}
            >
              <RefreshCw className="h-4 w-4" aria-hidden /> Retake
            </button>
            <label className={SECONDARY_BTN}>
              <Upload className="h-4 w-4" aria-hidden /> Upload a different photo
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
          </>
        ) : mode === 'camera' ? (
          <>
            <button type="button" className={PRIMARY_BTN} onClick={capture}>
              <Camera className="h-4 w-4" aria-hidden /> Take Shot
            </button>
            <button
              type="button"
              className={SECONDARY_BTN}
              onClick={() => {
                stopCamera();
                setMode('idle');
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" className={PRIMARY_BTN} onClick={startCamera}>
              Take Shot
            </button>
            <label className={SECONDARY_BTN}>
              <Upload className="h-4 w-4" aria-hidden /> Upload photo instead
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
          </>
        )}
      </div>
    </div>
  );
}
