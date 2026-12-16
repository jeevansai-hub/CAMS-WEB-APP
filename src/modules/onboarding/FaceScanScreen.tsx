import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  detectFacePoseFromCanvas,
  type PoseDetectionResult,
} from '@/services/facePoseDetector';
import {
  uploadFaceFrameToStorage,
  uploadRecordingToStorage,
} from '@/services/storageService';
import type { CapturedFaceFrame, FaceAngle, FaceExtractionRecord } from '@/state/types';

type CaptureWorkflow = 'photo3' | 'videokyc';
type CameraFacing = 'user' | 'environment';

const ANGLES: Array<{ angle: FaceAngle; label: string; shortLabel: string }> = [
  { angle: 'left', label: 'Left Profile', shortLabel: 'Left' },
  { angle: 'front', label: 'Front Pose', shortLabel: 'Front' },
  { angle: 'right', label: 'Right Profile', shortLabel: 'Right' },
];

const CAPTURE_ORDER: Array<{ angle: FaceAngle; label: string }> = [
  { angle: 'front', label: 'Front Pose' },
  { angle: 'left', label: 'Left Profile' },
  { angle: 'right', label: 'Right Profile' },
];

export const FaceScanScreen: React.FC = () => {
  const { selectedEcapStudent, completeStudentOnboarding } = useAppState();
  const { navigate, goBack } = useRouter();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  const [workflow, setWorkflow] = useState<CaptureWorkflow>('photo3');
  const [facing, setFacing] = useState<CameraFacing>('user');
  const [cameraMode, setCameraMode] = useState<'loading' | 'camera' | 'synthetic'>('loading');
  const [frames, setFrames] = useState<Partial<Record<FaceAngle, CapturedFaceFrame>>>({});
  const [activeAngleIdx, setActiveAngleIdx] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  // Real-time face placement & angle detection state
  const [poseState, setPoseState] = useState<PoseDetectionResult>({
    faceDetected: false,
    detectedAngle: 'none',
    isCentered: false,
    isAligned: false,
    yawOffset: 0,
    guidanceText: 'Place your face inside the oval guide',
    directionIcon: 'center_focus_strong',
    confidence: 0,
  });

  // Video KYC guided recording state
  const [kycRunning, setKycRunning] = useState(false);
  const [kycStep, setKycStep] = useState(0);

  const student = selectedEcapStudent;
  const currentTarget = CAPTURE_ORDER[activeAngleIdx];
  const targetAngle: FaceAngle = kycRunning
    ? CAPTURE_ORDER[Math.min(2, kycStep)].angle
    : currentTarget.angle;

  const capturedCount = CAPTURE_ORDER.filter((a) => Boolean(frames[a.angle])).length;
  const allCaptured = capturedCount === 3;

  const stopActiveStream = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  // Initialize WebRTC camera with selected facingMode ('user' = Front, 'environment' = Back)
  useEffect(() => {
    let active = true;
    setCameraMode('loading');
    stopActiveStream();

    async function initCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (active) setCameraMode('synthetic');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 480 }, height: { ideal: 540 } },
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
      stopActiveStream();
    };
  }, [facing, stopActiveStream]);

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
      targetAngle,
      student.name,
      student.regNumber
    );
  }, [cameraMode, targetAngle, student]);

  // Real-time face placement & head-angle detection loop (~220ms)
  useEffect(() => {
    if (cameraMode === 'loading' || allCaptured) return;
    let cancelled = false;

    const runDetection = async () => {
      if (cancelled) return;
      if (!analysisCanvasRef.current) {
        analysisCanvasRef.current = document.createElement('canvas');
        analysisCanvasRef.current.width = 160;
        analysisCanvasRef.current.height = 180;
      }
      const ac = analysisCanvasRef.current;
      const ctx = ac.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      if (cameraMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
        if (facing === 'user') {
          ctx.translate(ac.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(videoRef.current, 0, 0, ac.width, ac.height);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else if (cameraMode === 'synthetic' && previewCanvasRef.current) {
        ctx.drawImage(previewCanvasRef.current, 0, 0, ac.width, ac.height);
      } else {
        return;
      }

      const result = await detectFacePoseFromCanvas(ac, targetAngle);
      if (!cancelled) setPoseState(result);
    };

    void runDetection();
    const interval = window.setInterval(() => void runDetection(), 240);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [cameraMode, facing, targetAngle, allCaptured]);

  const dept = student?.department || 'CSE';
  const folderPath = student
    ? buildStudentFolderPath(dept, student.batch, student.regNumber)
    : '';

  const captureAngle = useCallback(
    (angleIdx: number) => {
      if (!student) return;
      const target = CAPTURE_ORDER[angleIdx];
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 360;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      if (cameraMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
        if (facing === 'user') {
          ctx.translate(canvas.width, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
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
        const nextMissing = CAPTURE_ORDER.findIndex((a) => !next[a.angle]);
        if (nextMissing !== -1) setActiveAngleIdx(nextMissing);
        return next;
      });
    },
    [cameraMode, facing, folderPath, student]
  );

  // Guided Video KYC automatic 3-step capture sequence
  useEffect(() => {
    if (!kycRunning) return;
    if (kycStep >= 3) {
      setKycRunning(false);
      return;
    }
    const timer = window.setTimeout(() => {
      captureAngle(kycStep);
      setKycStep((s) => s + 1);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [kycRunning, kycStep, captureAngle]);

  if (!student) return null;

  const handleStartVideoKyc = () => {
    setFrames({});
    setKycStep(0);
    setKycRunning(true);
  };

  const handleAutoCaptureRemaining = () => {
    CAPTURE_ORDER.forEach((a, idx) => {
      if (!frames[a.angle]) captureAngle(idx);
    });
  };

  const handleSaveAndComplete = async () => {
    if (!allCaptured || isSaving) return;
    setIsSaving(true);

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

    const orderedFrames = CAPTURE_ORDER.map((a) => frames[a.angle]!).filter(Boolean);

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
      recordingDurationSec: Math.max(3, recordSeconds),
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

  const guideBorderClass = allCaptured
    ? 'border-success shadow-[0_0_0_2px_rgba(22,135,89,0.28)]'
    : poseState.isAligned
    ? 'border-success shadow-[0_0_0_3px_rgba(22,135,89,0.32)]'
    : poseState.faceDetected
    ? 'border-warning shadow-[0_0_0_2px_rgba(165,106,0,0.22)]'
    : 'border-primary-blue/75 border-dashed';

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Face capture & Video KYC"
        mode="onboarding"
        onBack={() => goBack('onboarding-consent')}
        backLabel="Back to Consent"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-20 pb-12 flex flex-col gap-md">
        <Stepper currentStep={4} />

        {/* Student Context & Live Status */}
        <section className="flex items-center justify-between gap-sm">
          <div className="flex flex-col min-w-0">
            <h1 className="font-title text-title-lg text-on-surface truncate">
              {student.name}
            </h1>
            <span className="font-mono text-label-sm text-primary tabular-nums">
              {student.regNumber} · {student.section}
            </span>
          </div>
          <Badge
            variant={allCaptured ? 'success' : poseState.isAligned ? 'success' : 'status'}
            icon={workflow === 'videokyc' ? 'videocam' : 'photo_camera'}
          >
            {allCaptured
              ? '3/3 PNGs ready'
              : poseState.isAligned
              ? 'Pose aligned ✓'
              : kycRunning
              ? `KYC ${kycStep + 1}/3`
              : cameraMode === 'camera'
              ? `REC ${recordSeconds}s`
              : 'Studio feed'}
          </Badge>
        </section>

        {/* Capture Mode Switcher: 3-Angle Photo | Video KYC */}
        <div
          role="tablist"
          aria-label="Capture mode"
          className="grid grid-cols-2 gap-xs bg-surface border border-outline rounded-lg p-xs shadow-[0_2px_8px_rgba(18,48,71,0.04)]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workflow === 'photo3'}
            onClick={() => {
              setKycRunning(false);
              setWorkflow('photo3');
            }}
            className={`min-h-[44px] rounded-md font-label text-label-sm inline-flex items-center justify-center gap-xs transition-colors ${
              workflow === 'photo3'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-variant'
            }`}
          >
            <Icon name="photo_camera" className="text-[18px]" />
            <span>3-Angle Photo</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workflow === 'videokyc'}
            onClick={() => setWorkflow('videokyc')}
            className={`min-h-[44px] rounded-md font-label text-label-sm inline-flex items-center justify-center gap-xs transition-colors ${
              workflow === 'videokyc'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-variant'
            }`}
          >
            <Icon name="videocam" className="text-[18px]" />
            <span>Video KYC</span>
          </button>
        </div>

        {/* Viewfinder Card with Live Head-Angle Detection & Front/Back Switch */}
        <article className="bg-surface border border-outline rounded-lg p-md shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center gap-md">
          <div className="relative w-full max-w-[300px] aspect-[8/9] rounded-xl overflow-hidden bg-primary-container border border-outline flex items-center justify-center">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`w-full h-full object-cover ${
                facing === 'user' ? '-scale-x-100' : ''
              } ${cameraMode === 'camera' ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={previewCanvasRef}
              width={320}
              height={360}
              className={`w-full h-full object-cover ${
                cameraMode === 'synthetic' ? 'block' : 'hidden'
              }`}
            />

            {/* Dynamic Color-Coded Face Alignment Guide Ring */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-10 inset-y-8 rounded-[999px] border-2 transition-all duration-200 ${guideBorderClass}`}
            />

            {/* Top Viewfinder Controls: Target Pose + Front/Back Switch */}
            <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-xs">
              <span className="px-sm py-1 rounded-full bg-[#123047]/85 text-white font-label text-[11px] truncate">
                Target: {allCaptured ? 'Complete' : currentTarget.label}
              </span>

              <button
                type="button"
                onClick={() =>
                  setFacing((prev) => (prev === 'user' ? 'environment' : 'user'))
                }
                aria-label={`Switch camera (currently ${
                  facing === 'user' ? 'Front' : 'Back'
                })`}
                className="min-h-[36px] px-sm rounded-full bg-surface/95 border border-outline text-on-surface font-label text-[11px] inline-flex items-center gap-1 shadow-sm hover:bg-primary-container shrink-0"
              >
                <Icon name="flip_camera_android" className="text-[16px] text-primary" />
                <span>{facing === 'user' ? 'Front' : 'Back'}</span>
              </button>
            </div>

            {/* Bottom Live Directional Guidance Pill */}
            {!allCaptured && (
              <div
                aria-live="polite"
                className={`absolute bottom-2.5 left-2.5 right-2.5 px-sm py-1.5 rounded-lg backdrop-blur-sm flex items-center justify-center gap-xs shadow-sm ${
                  poseState.isAligned
                    ? 'bg-success/95 text-white'
                    : poseState.faceDetected
                    ? 'bg-[#123047]/90 text-white'
                    : 'bg-[#123047]/80 text-white'
                }`}
              >
                <Icon name={poseState.directionIcon} className="text-[16px] shrink-0" />
                <span className="font-label text-[12px] truncate">
                  {poseState.guidanceText}
                </span>
              </div>
            )}

            {cameraMode === 'loading' && (
              <div className="absolute inset-0 bg-surface/80 flex items-center justify-center">
                <span className="font-label text-label-sm text-primary">
                  Switching to {facing === 'user' ? 'Front' : 'Back'} camera…
                </span>
              </div>
            )}
          </div>

          {/* Live 3-Segment Head Angle Indicator (Left | Front | Right) */}
          <div
            aria-label="Detected head angle indicator"
            className="w-full grid grid-cols-3 gap-xs bg-surface-variant border border-outline rounded-md p-xs"
          >
            {ANGLES.map((seg) => {
              const isDetected = poseState.detectedAngle === seg.angle;
              const isTarget = targetAngle === seg.angle && !allCaptured;
              return (
                <div
                  key={seg.angle}
                  className={`py-1 px-xs rounded-sm text-center font-caption text-[11px] flex items-center justify-center gap-1 transition-colors ${
                    isDetected && isTarget
                      ? 'bg-success-container text-success font-semibold border border-success/40'
                      : isDetected
                      ? 'bg-warning-container text-warning font-semibold'
                      : isTarget
                      ? 'bg-primary-container text-primary font-medium'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {isTarget && (
                    <Icon
                      name={isDetected ? 'check_circle' : 'radio_button_checked'}
                      className="text-[13px]"
                    />
                  )}
                  <span>{seg.shortLabel}</span>
                </div>
              );
            })}
          </div>

          {/* 3-Angle PNG Extraction Slots */}
          <div className="w-full grid grid-cols-3 gap-sm">
            {CAPTURE_ORDER.map((item, idx) => {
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
            <span className="font-mono text-[11px] text-on-surface-variant truncate">
              {folderPath}/
            </span>
            <span className="font-label text-label-sm text-primary tabular-nums shrink-0">
              {capturedCount}/3 PNG
            </span>
          </div>
        </article>

        {/* Actions */}
        <section className="flex flex-col gap-sm">
          {!allCaptured ? (
            workflow === 'videokyc' ? (
              <button
                type="button"
                disabled={kycRunning}
                onClick={handleStartVideoKyc}
                className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 disabled:opacity-75"
              >
                <Icon name="videocam" className="text-[20px]" />
                <span>
                  {kycRunning
                    ? `Recording Video KYC (${kycStep + 1}/3)…`
                    : 'Start Guided Video KYC'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => captureAngle(activeAngleIdx)}
                  className={`w-full min-h-[52px] px-xl rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 transition-colors ${
                    poseState.isAligned
                      ? 'bg-success text-on-primary'
                      : 'bg-primary text-on-primary'
                  }`}
                >
                  <Icon name="photo_camera" className="text-[20px]" />
                  <span>
                    {poseState.isAligned
                      ? `Capture Aligned ${currentTarget.label} PNG`
                      : `Capture ${currentTarget.label} PNG`}
                  </span>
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
            )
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
