import React, { useEffect, useRef, useState } from 'react';
import { TopAppBar } from '@/design-system/TopAppBar';
import { Stepper } from '@/design-system/Stepper';
import { Badge } from '@/design-system/Badge';
import { Icon } from '@/design-system/Icon';
import { useAppState } from '@/state/AppStateContext';
import { useRouter } from '@/app/router';
import {
  analyzeCanvasMetrics,
  buildStudentFolderPath,
  drawSyntheticFacePose,
} from '@/services/faceCaptureUtils';
import {
  uploadFaceFrameToStorage,
  uploadRecordingToStorage,
} from '@/services/storageService';
import type { CapturedFaceFrame, FaceAngle, FaceExtractionRecord } from '@/state/types';

const ANGLES: Array<{ angle: FaceAngle; label: string; prompt: string }> = [
  { angle: 'front', label: 'Front Pose', prompt: '1/3 · Look straight at the camera' },
  { angle: 'left', label: 'Left Profile', prompt: '2/3 · Turn head slightly left' },
  { angle: 'right', label: 'Right Profile', prompt: '3/3 · Turn head slightly right' },
];

export const FaceScanScreen: React.FC = () => {
  const { selectedEcapStudent, completeStudentOnboarding } = useAppState();
  const { navigate, goBack } = useRouter();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraMode, setCameraMode] = useState<'loading' | 'camera' | 'synthetic'>('loading');
  const [frames, setFrames] = useState<Partial<Record<FaceAngle, CapturedFaceFrame>>>({});
  const [activeAngleIdx, setActiveAngleIdx] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const student = selectedEcapStudent;
  const currentAngle = ANGLES[activeAngleIdx];
  const capturedCount = ANGLES.filter((a) => Boolean(frames[a.angle])).length;
  const allCaptured = capturedCount === 3;

  // Initialize WebRTC camera + MediaRecorder, fallback cleanly to studio test feed
  useEffect(() => {
    let active = true;

    async function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (active) setCameraMode('synthetic');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 540 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (typeof MediaRecorder !== 'undefined') {
          try {
            const recorder = new MediaRecorder(stream);
            recordedChunksRef.current = [];
            recorder.ondataavailable = (e) => {
              if (e.data.size > 0) recordedChunksRef.current.push(e.data);
            };
            recorder.start(500);
            mediaRecorderRef.current = recorder;
          } catch {
            // MediaRecorder optional
          }
        }
        setCameraMode('camera');
      } catch {
        if (active) setCameraMode('synthetic');
      }
    }

    void initCamera();

    return () => {
      active = false;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  // Recording duration timer
  useEffect(() => {
    if (cameraMode === 'loading' || allCaptured) return;
    const t = window.setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [cameraMode, allCaptured]);

  // Draw synthetic studio preview when in synthetic mode
  useEffect(() => {
    if (cameraMode !== 'synthetic' || !previewCanvasRef.current || !student) return;
    drawSyntheticFacePose(
      previewCanvasRef.current,
      currentAngle.angle,
      student.name,
      student.regNumber
    );
  }, [cameraMode, activeAngleIdx, currentAngle.angle, student]);

  if (!student) return null;

  const dept = student.department || 'CSE';
  const folderPath = buildStudentFolderPath(dept, student.batch, student.regNumber);

  const captureAngle = (angleIdx: number) => {
    const target = ANGLES[angleIdx];
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 360;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (cameraMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    } else {
      drawSyntheticFacePose(canvas, target.angle, student.name, student.regNumber);
    }

    const dataUrl = canvas.toDataURL('image/png');
    const sizeBytes = Math.round((dataUrl.length * 3) / 4);
    const { brightnessScore, qualityScore } = analyzeCanvasMetrics(canvas);
    const nowTime = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const captured: CapturedFaceFrame = {
      angle: target.angle,
      label: target.label,
      fileName: `${student.regNumber}_${target.angle}.png`,
      storagePath: `${folderPath}/${target.angle}.png`,
      dataUrl,
      sizeBytes,
      qualityScore,
      brightnessScore,
      capturedAt: nowTime,
    };

    setFrames((prev) => {
      const next = { ...prev, [target.angle]: captured };
      // Advance to next uncaptured angle automatically
      const nextMissing = ANGLES.findIndex((a) => !next[a.angle]);
      if (nextMissing !== -1) setActiveAngleIdx(nextMissing);
      return next;
    });
  };

  const handleAutoCaptureRemaining = () => {
    ANGLES.forEach((a, idx) => {
      if (!frames[a.angle]) {
        captureAngle(idx);
      }
    });
  };

  const handleSaveAndComplete = async () => {
    if (!allCaptured || isSaving) return;
    setIsSaving(true);

    // Stop active MediaRecorder if running
    let recordingBlob: Blob | null = null;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
        if (recordedChunksRef.current.length > 0) {
          recordingBlob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        }
      } catch {
        // ignore
      }
    }

    const orderedFrames = ANGLES.map((a) => frames[a.angle]!).filter(Boolean);

    // Attempt Firebase Cloud Storage upload for each PNG (falls back to dataUrl cleanly)
    const uploadedFrames = await Promise.all(
      orderedFrames.map(async (f) => {
        const storageUrl = await uploadFaceFrameToStorage(f);
        return storageUrl ? { ...f, storageUrl } : f;
      })
    );

    const recordingPath = `${folderPath}/${student.regNumber}_scan.webm`;
    const recordingUrl = recordingBlob
      ? await uploadRecordingToStorage(recordingPath, recordingBlob)
      : undefined;

    const avgQuality = Math.round(
      uploadedFrames.reduce((acc, f) => acc + f.qualityScore, 0) / uploadedFrames.length
    );

    const extraction: FaceExtractionRecord = {
      folderPath,
      embeddingHash: `EMB-${student.regNumber}-${Date.now().toString(36).toUpperCase()}`,
      livenessScore: avgQuality,
      captureMode: cameraMode === 'camera' ? 'camera' : 'synthetic',
      recordingFileName: `${student.regNumber}_scan.webm`,
      recordingDurationSec: Math.max(2, recordSeconds),
      recordingMimeType: 'video/webm',
      recordingUrl,
      extractedAt: new Date().toLocaleString([], {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      frames: uploadedFrames,
    };

    completeStudentOnboarding(student.regNumber, extraction);
    setIsSaving(false);
    navigate('onboarding-complete', { replace: true });
  };

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="3-angle face capture"
        mode="onboarding"
        onBack={() => goBack('onboarding-consent')}
        backLabel="Back to Consent"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-20 pb-12 flex flex-col gap-lg">
        <Stepper currentStep={4} />

        <section className="flex items-center justify-between gap-sm">
          <div className="flex flex-col min-w-0">
            <h1 className="font-title text-title-lg text-on-surface truncate">
              {student.name}
            </h1>
            <span className="font-label text-label-sm text-primary tabular-nums">
              {student.regNumber} · {student.section}
            </span>
          </div>
          <Badge
            variant={allCaptured ? 'success' : 'status'}
            icon={cameraMode === 'camera' ? 'videocam' : 'photo_camera'}
          >
            {allCaptured
              ? '3/3 PNGs ready'
              : cameraMode === 'camera'
              ? `REC ${recordSeconds}s`
              : 'Studio capture'}
          </Badge>
        </section>

        {/* Live Camera / Studio Frame */}
        <article className="bg-surface border border-outline rounded-lg p-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center gap-md">
          <div className="relative w-full max-w-[280px] aspect-[8/9] rounded-lg overflow-hidden bg-primary-container border-2 border-dashed border-primary-blue flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full h-full object-cover ${
                cameraMode === 'camera' ? 'block' : 'hidden'
              }`}
            />
            <canvas
              ref={previewCanvasRef}
              width={320}
              height={360}
              className={`w-full h-full object-cover ${
                cameraMode === 'synthetic' ? 'block' : 'hidden'
              }`}
            />
            {cameraMode === 'loading' && (
              <span className="font-label text-label-sm text-primary">
                Initializing camera…
              </span>
            )}
            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-xs">
              <span className="px-sm py-0.5 rounded-full bg-[#123047]/80 text-white font-caption text-[11px]">
                {allCaptured ? 'All 3 angles captured' : currentAngle.prompt}
              </span>
            </div>
          </div>

          {/* 3-Angle PNG Slots */}
          <div className="w-full grid grid-cols-3 gap-sm">
            {ANGLES.map((item, idx) => {
              const captured = frames[item.angle];
              const isSelected = activeAngleIdx === idx && !allCaptured;
              return (
                <button
                  key={item.angle}
                  type="button"
                  onClick={() => setActiveAngleIdx(idx)}
                  className={`rounded-md border p-xs flex flex-col items-center gap-xs transition-colors ${
                    captured
                      ? 'border-success bg-success-container/40'
                      : isSelected
                      ? 'border-primary-blue bg-primary-container/50'
                      : 'border-outline bg-surface-variant'
                  }`}
                >
                  {captured ? (
                    <img
                      src={captured.dataUrl}
                      alt={item.label}
                      className="w-full aspect-square object-cover rounded-sm"
                    />
                  ) : (
                    <div className="w-full aspect-square rounded-sm bg-surface flex items-center justify-center border border-dashed border-muted-blue">
                      <Icon name="add_a_photo" className="text-[20px] text-primary" />
                    </div>
                  )}
                  <span className="font-caption text-[11px] text-on-surface truncate w-full text-center">
                    {captured ? `${item.label.split(' ')[0]} ✓` : item.label.split(' ')[0]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="w-full bg-surface-variant border border-outline rounded-md px-md py-xs flex items-center justify-between gap-sm">
            <span className="font-caption text-caption text-on-surface-variant truncate">
              Folder: {folderPath}/
            </span>
            <span className="font-label text-label-sm text-primary tabular-nums shrink-0">
              {capturedCount}/3 PNG
            </span>
          </div>
        </article>

        {/* Capture & Save Actions */}
        <section className="flex flex-col gap-sm">
          {!allCaptured ? (
            <>
              <button
                type="button"
                onClick={() => captureAngle(activeAngleIdx)}
                className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95"
              >
                <Icon name="photo_camera" className="text-[20px]" />
                <span>Capture {currentAngle.label} PNG</span>
              </button>

              <button
                type="button"
                onClick={handleAutoCaptureRemaining}
                className="w-full min-h-[48px] px-xl bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:bg-soft-cyan"
              >
                <Icon name="burst_mode" className="text-[18px]" />
                <span>Auto-capture all 3 angles</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveAndComplete}
              className="w-full min-h-[52px] px-xl bg-success text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 disabled:opacity-70"
            >
              <Icon name="cloud_upload" className="text-[20px]" />
              <span>
                {isSaving
                  ? 'Uploading PNGs & extracting…'
                  : 'Extract & save 3 PNGs to Cloud'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => goBack('onboarding-consent')}
            className="w-full min-h-[44px] px-xl bg-surface border border-outline text-on-surface rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs"
          >
            <Icon name="close" className="text-[18px]" />
            <span>Cancel scan</span>
          </button>
        </section>
      </main>
    </div>
  );
};
