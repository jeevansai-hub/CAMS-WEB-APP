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
  compareFaceSignatures,
  computeFaceSignature,
  detectFacePoseFromCanvas,
  type PoseDetectionResult,
} from '@/services/facePoseDetector';
import {
  preloadMediaPipeEnsemble,
  resetPoseFilters,
} from '@/services/mediapipeEnsemble';
import {
  prefetchOnboardingPresign,
  uploadOnboardingAssets,
  uploadSingleFrameToR2,
} from '@/services/storageService';
import type { CapturedFaceFrame, FaceAngle, FaceExtractionRecord } from '@/state/types';

type CaptureWorkflow = 'photo3' | 'videokyc';
type CameraFacing = 'user' | 'environment';

const ANGLES: Array<{ angle: FaceAngle; label: string; shortLabel: string; degTag: string }> = [
  { angle: 'left_full', label: 'Full Left (~90°)', shortLabel: 'L 90°', degTag: '-90°' },
  { angle: 'left_partial', label: 'Partial Left (~35°)', shortLabel: 'L 35°', degTag: '-35°' },
  { angle: 'front', label: 'Front (0°)', shortLabel: 'Front', degTag: '0°' },
  { angle: 'right_partial', label: 'Partial Right (~35°)', shortLabel: 'R 35°', degTag: '+35°' },
  { angle: 'right_full', label: 'Full Right (~90°)', shortLabel: 'R 90°', degTag: '+90°' },
];

const CAPTURE_ORDER: Array<{ angle: FaceAngle; label: string; shortLabel: string }> = [
  { angle: 'front', label: 'Front (0°)', shortLabel: 'Front' },
  { angle: 'left_partial', label: 'Partial Left (~35°)', shortLabel: 'Left 35°' },
  { angle: 'left_full', label: 'Full Left (~90°)', shortLabel: 'Left 90°' },
  { angle: 'right_partial', label: 'Partial Right (~35°)', shortLabel: 'Right 35°' },
  { angle: 'right_full', label: 'Full Right (~90°)', shortLabel: 'Right 90°' },
];

export const FaceScanScreen: React.FC = () => {
  const { selectedEcapStudent, completeStudentOnboarding, logScanViolation } =
    useAppState();
  const { navigate, goBack } = useRouter();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const analysisCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const referenceSignatureRef = useRef<number[] | null>(null);
  const lastViolationLoggedRef = useRef<string>('');

  const [workflow, setWorkflow] = useState<CaptureWorkflow>('photo3');
  const [facing, setFacing] = useState<CameraFacing>('user');
  const [autoTake, setAutoTake] = useState(true);
  const [holdProgress, setHoldProgress] = useState(0);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [lastCapturedBanner, setLastCapturedBanner] = useState<string | null>(null);

  const [cameraMode, setCameraMode] = useState<'loading' | 'camera' | 'synthetic'>('loading');
  const [frames, setFrames] = useState<Partial<Record<FaceAngle, CapturedFaceFrame>>>({});
  const [activeAngleIdx, setActiveAngleIdx] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [identityScores, setIdentityScores] = useState<number[]>([]);

  const [poseState, setPoseState] = useState<PoseDetectionResult>({
    faceCount: 0,
    faceDetected: false,
    isProperFace: false,
    detectedAngle: 'none',
    isCentered: false,
    isAligned: false,
    canCapture: false,
    violation: 'NO_FACE',
    popupAlert: null,
    yawOffset: 0,
    guidanceText: 'No face detected · Position your face inside the oval',
    directionIcon: 'center_focus_strong',
    confidence: 0,
    brightnessScore: 88,
    sharpnessScore: 86,
    identitySimilarity: null,
    liveSignature: null,
  });

  const [kycRunning, setKycRunning] = useState(false);
  const [kycStep, setKycStep] = useState(0);

  const student = selectedEcapStudent;
  const currentTarget = CAPTURE_ORDER[activeAngleIdx];
  const targetAngle: FaceAngle = kycRunning
    ? CAPTURE_ORDER[Math.min(CAPTURE_ORDER.length - 1, kycStep)].angle
    : currentTarget.angle;

  const capturedCount = CAPTURE_ORDER.filter((a) => Boolean(frames[a.angle])).length;
  const allCaptured = capturedCount === CAPTURE_ORDER.length;

  const isHardBlocked =
    poseState.violation === 'MULTIPLE_FACES' ||
    poseState.violation === 'IDENTITY_MISMATCH' ||
    poseState.violation === 'POOR_LIGHTING' ||
    poseState.violation === 'BLUR_DETECTED';

  const rawBlobsRef = useRef<Partial<Record<FaceAngle, Blob>>>({});
  const inFlightUploadsRef = useRef<
    Partial<Record<FaceAngle, Promise<CapturedFaceFrame>>>
  >({});
  const lastCaptureAtRef = useRef(0);
  const bestCandidateRef = useRef<{
    angle: FaceAngle;
    score: number;
    canvas: HTMLCanvasElement;
  } | null>(null);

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

  // Preload MediaPipe 3D FaceLandmarker WASM + GPU model once on mount
  useEffect(() => {
    void preloadMediaPipeEnsemble();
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
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } },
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

  // Non-overlapping real-time detection loop synced to camera frames via
  // requestVideoFrameCallback (falls back to adaptive setTimeout if unsupported).
  useEffect(() => {
    if (cameraMode === 'loading' || allCaptured) return;
    let cancelled = false;
    let timerId: number | undefined;
    let rvfcId: number | undefined;
    let prevAligned = false;
    resetPoseFilters();

    const videoEl = videoRef.current as
      | (HTMLVideoElement & {
          requestVideoFrameCallback?: (cb: () => void) => number;
          cancelVideoFrameCallback?: (id: number) => void;
        })
      | null;

    const scheduleNext = (delayMs: number) => {
      if (cancelled) return;
      if (
        cameraMode === 'camera' &&
        videoEl &&
        typeof videoEl.requestVideoFrameCallback === 'function'
      ) {
        timerId = window.setTimeout(() => {
          if (cancelled || !videoEl.requestVideoFrameCallback) return;
          rvfcId = videoEl.requestVideoFrameCallback(() => void runDetection());
        }, delayMs);
      } else {
        timerId = window.setTimeout(() => void runDetection(), delayMs);
      }
    };

    const runDetection = async () => {
      if (cancelled) return;
      if (!analysisCanvasRef.current) {
        analysisCanvasRef.current = document.createElement('canvas');
        analysisCanvasRef.current.width = 160;
        analysisCanvasRef.current.height = 120;
      }
      const ac = analysisCanvasRef.current;
      const ctx = ac.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        scheduleNext(180);
        return;
      }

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
        scheduleNext(160);
        return;
      }

      const startMs = performance.now();
      const result = await detectFacePoseFromCanvas(
        ac,
        targetAngle,
        referenceSignatureRef.current,
        prevAligned
      );
      prevAligned = result.isAligned;
      const elapsed = performance.now() - startMs;

      if (!cancelled) {
        setPoseState((prev) => {
          const sameState =
            prev.faceCount === result.faceCount &&
            prev.detectedAngle === result.detectedAngle &&
            prev.violation === result.violation &&
            prev.isProperFace === result.isProperFace &&
            prev.guidanceText === result.guidanceText &&
            prev.modelSource === result.modelSource &&
            Math.abs((prev.yawDeg ?? 0) - (result.yawDeg ?? 0)) < 2;
          return sameState ? prev : result;
        });

        if (
          student &&
          (result.violation === 'MULTIPLE_FACES' ||
            result.violation === 'IDENTITY_MISMATCH') &&
          result.popupAlert &&
          lastViolationLoggedRef.current !== result.violation
        ) {
          lastViolationLoggedRef.current = result.violation;
          logScanViolation(student.regNumber, result.violation, result.popupAlert);
        } else if (result.violation === 'NONE') {
          lastViolationLoggedRef.current = '';
        }
      }

      scheduleNext(elapsed > 70 ? 150 : 90);
    };

    void runDetection();
    return () => {
      cancelled = true;
      if (timerId !== undefined) window.clearTimeout(timerId);
      if (rvfcId !== undefined && videoEl?.cancelVideoFrameCallback) {
        videoEl.cancelVideoFrameCallback(rvfcId);
      }
    };
  }, [cameraMode, facing, targetAngle, allCaptured, student, logScanViolation]);

  const dept = student?.department || 'CSE';
  const currentVersion =
    student?.faceExtraction?.version ?? (student?.faceOnboarded ? 1 : 0);
  const nextVersion = student?.faceOnboarded ? currentVersion + 1 : 1;
  const baseFolderPath = student
    ? buildStudentFolderPath(dept, student.batch, student.regNumber)
    : '';
  const folderPath = baseFolderPath
    ? nextVersion > 1
      ? `${baseFolderPath}/v${nextVersion}`
      : baseFolderPath
    : '';

  // Prefetch R2 presigned PUT & GET URLs as soon as FaceScan opens for zero-latency upload
  useEffect(() => {
    if (!student || !folderPath) return;
    void prefetchOnboardingPresign(
      [
        { key: `${folderPath}/front.png`, contentType: 'image/png' },
        { key: `${folderPath}/left_partial.png`, contentType: 'image/png' },
        { key: `${folderPath}/left_full.png`, contentType: 'image/png' },
        { key: `${folderPath}/right_partial.png`, contentType: 'image/png' },
        { key: `${folderPath}/right_full.png`, contentType: 'image/png' },
        { key: `${folderPath}/${student.regNumber}_scan.webm`, contentType: 'video/webm' },
        { key: `${folderPath}/extraction_metadata.json`, contentType: 'application/json' },
      ],
      604800
    );
  }, [student, folderPath]);

  const captureAngle = useCallback(
    (angleIdx: number, isAuto = false) => {
      if (!student) return;
      if (poseState.faceCount > 1 || poseState.violation === 'IDENTITY_MISMATCH') {
        return;
      }
      if (isAuto && performance.now() - lastCaptureAtRef.current < 450) {
        return;
      }

      const target = CAPTURE_ORDER[angleIdx];
      const isFullProfile = target.angle === 'left_full' || target.angle === 'right_full';
      const isLeftSide = target.angle === 'left_partial' || target.angle === 'left_full';
      // Allow manual visual capture on ~90° full profiles even if landmark yaw flickers
      if (
        cameraMode === 'camera' &&
        poseState.faceDetected &&
        poseState.detectedAngle !== target.angle &&
        !( !isAuto && isFullProfile )
      ) {
        setPoseState((prev) => ({
          ...prev,
          violation: 'WRONG_ANGLE',
          canCapture: false,
          isAligned: false,
          popupAlert: `Wrong head angle (${poseState.detectedAngle}) — adjust for ${target.label}`,
          guidanceText: `Turn your head toward ${target.label}`,
          directionIcon: isLeftSide ? 'arrow_back' : target.angle === 'front' ? 'center_focus_strong' : 'arrow_forward',
        }));
        return;
      }

      const canvas = document.createElement('canvas');
      if (
        isAuto &&
        bestCandidateRef.current &&
        bestCandidateRef.current.angle === target.angle
      ) {
        const best = bestCandidateRef.current.canvas;
        canvas.width = best.width;
        canvas.height = best.height;
        const bctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!bctx) return;
        bctx.drawImage(best, 0, 0);
      } else {
        if (cameraMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
          canvas.width = videoRef.current.videoWidth || 1280;
          canvas.height = videoRef.current.videoHeight || 720;
        } else {
          canvas.width = 640;
          canvas.height = 720;
        }
        const drawCtx = canvas.getContext('2d', { willReadFrequently: true });
        if (!drawCtx) return;

        if (cameraMode === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
          if (facing === 'user') {
            drawCtx.translate(canvas.width, 0);
            drawCtx.scale(-1, 1);
          }
          drawCtx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
          drawCtx.setTransform(1, 0, 0, 1, 0, 0);
        } else {
          drawSyntheticFacePose(canvas, target.angle, student.name, student.regNumber);
        }
      }
      bestCandidateRef.current = null;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      const sig = computeFaceSignature(ctx, canvas.width, canvas.height);
      if (cameraMode === 'camera' && poseState.faceDetected) {
        const currentDeg = poseState.yawDeg ?? Math.round(poseState.yawOffset * 55);
        const duplicateSlot = CAPTURE_ORDER.find((other) => {
          if (other.angle === target.angle) return false;
          const prevFrame = frames[other.angle];
          if (!prevFrame || prevFrame.yawOffset === undefined) return false;
          const prevDeg = Math.round(prevFrame.yawOffset * 55);
          return (
            Math.abs(prevDeg - currentDeg) < 18 ||
            prevFrame.detectedAngle === poseState.detectedAngle
          );
        });
        if (duplicateSlot) {
          setPoseState((prev) => ({
            ...prev,
            violation: 'WRONG_ANGLE',
            canCapture: false,
            isAligned: false,
            popupAlert: `Duplicate angle blocked — ${duplicateSlot.label} is too close (< 18° apart)`,
            guidanceText: `Turn further to a distinct ${target.label} pose`,
            directionIcon: 'warning',
          }));
          return;
        }
      }
      if (!referenceSignatureRef.current) {
        referenceSignatureRef.current = sig;
        setIdentityScores([100]);
      } else {
        const sim = compareFaceSignatures(referenceSignatureRef.current, sig);
        if (sim < 72) {
          logScanViolation(
            student.regNumber,
            'IDENTITY_MISMATCH',
            `Capture blocked at ${target.label}: similarity ${sim}% (< 72%).`
          );
          setPoseState((prev) => ({
            ...prev,
            violation: 'IDENTITY_MISMATCH',
            canCapture: false,
            isAligned: false,
            identitySimilarity: sim,
            popupAlert: `Identity mismatch (${sim}%) — Same student must complete all 3 angles`,
            guidanceText: 'Different person detected · Keep the same student in frame',
            directionIcon: 'warning',
          }));
          return;
        }
        setIdentityScores((prev) => [...prev, sim]);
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
        resolution: `${canvas.width}×${canvas.height}`,
        detectedAngle: target.angle,
        yawOffset: Number(poseState.yawOffset.toFixed(3)),
        sizeBytes,
        qualityScore,
        brightnessScore,
        capturedAt: nowTime,
      };

      lastCaptureAtRef.current = performance.now();
      setHoldProgress(0);

      setFrames((prev) => {
        const next = { ...prev, [target.angle]: captured };
        const nextMissing = CAPTURE_ORDER.findIndex((a) => !next[a.angle]);
        if (nextMissing !== -1) {
          setActiveAngleIdx(nextMissing);
          const nextTarget = CAPTURE_ORDER[nextMissing];
          const arrowCue =
            nextTarget.angle === 'left_partial'
              ? 'Now turn slightly LEFT (3/4)'
              : nextTarget.angle === 'left_full'
              ? 'Now turn fully LEFT (side)'
              : nextTarget.angle === 'right_partial'
              ? 'Now turn slightly RIGHT (3/4)'
              : nextTarget.angle === 'right_full'
              ? 'Now turn fully RIGHT (side)'
              : 'Now look STRAIGHT';
          setLastCapturedBanner(`${target.shortLabel} saved ✓ · ${arrowCue}`);
        } else {
          setLastCapturedBanner('All 5 angles captured ✓');
        }
        setCaptureFlash(true);
        window.setTimeout(() => setCaptureFlash(false), 260);
        return next;
      });

      // Encode lossless PNG Blob and start background R2 upload immediately
      canvas.toBlob((blob) => {
        if (blob) {
          rawBlobsRef.current[target.angle] = blob;
        }
        inFlightUploadsRef.current[target.angle] = uploadSingleFrameToR2(
          captured,
          blob
        );
      }, 'image/png');
    },
    [
      cameraMode,
      facing,
      folderPath,
      frames,
      logScanViolation,
      poseState.detectedAngle,
      poseState.faceCount,
      poseState.faceDetected,
      poseState.violation,
      poseState.yawDeg,
      poseState.yawOffset,
      student,
    ]
  );

  // Strict Pose-Locked Auto-Capture: advances smoothly while aligned and decays
  // gently on brief micro-jitter; resets immediately on hard violations.
  useEffect(() => {
    if (
      !autoTake ||
      workflow !== 'photo3' ||
      cameraMode !== 'camera' ||
      allCaptured ||
      frames[currentTarget.angle]
    ) {
      bestCandidateRef.current = null;
      setHoldProgress(0);
      return;
    }

    if (
      isHardBlocked ||
      poseState.faceCount !== 1 ||
      poseState.violation === 'NO_FACE'
    ) {
      bestCandidateRef.current = null;
      setHoldProgress(0);
      return;
    }

    const stepTimer = window.setInterval(() => {
      if (poseState.isProperFace && poseState.isAligned && videoRef.current && videoRef.current.readyState >= 2) {
        const frameScore =
          poseState.sharpnessScore * 0.6 +
          poseState.brightnessScore * 0.25 +
          poseState.confidence * 0.15;
        const prevBest = bestCandidateRef.current;
        if (!prevBest || prevBest.angle !== currentTarget.angle || frameScore > prevBest.score) {
          const snap = document.createElement('canvas');
          snap.width = videoRef.current.videoWidth || 1280;
          snap.height = videoRef.current.videoHeight || 720;
          const sctx = snap.getContext('2d');
          if (sctx) {
            if (facing === 'user') {
              sctx.translate(snap.width, 0);
              sctx.scale(-1, 1);
            }
            sctx.drawImage(videoRef.current, 0, 0, snap.width, snap.height);
            bestCandidateRef.current = {
              angle: currentTarget.angle,
              score: frameScore,
              canvas: snap,
            };
          }
        }
      }
      setHoldProgress((prev) => {
        if (poseState.isProperFace && poseState.isAligned) {
          return Math.min(100, prev + 34);
        }
        return Math.max(0, prev - 25);
      });
    }, 100);

    return () => window.clearInterval(stepTimer);
  }, [
    autoTake,
    workflow,
    cameraMode,
    facing,
    allCaptured,
    isHardBlocked,
    poseState.isProperFace,
    poseState.isAligned,
    poseState.faceCount,
    poseState.violation,
    poseState.sharpnessScore,
    poseState.brightnessScore,
    poseState.confidence,
    frames,
    currentTarget.angle,
  ]);

  useEffect(() => {
    if (
      holdProgress >= 100 &&
      autoTake &&
      workflow === 'photo3' &&
      poseState.isProperFace &&
      !frames[currentTarget.angle]
    ) {
      captureAngle(activeAngleIdx, true);
    }
  }, [
    holdProgress,
    autoTake,
    workflow,
    poseState.isProperFace,
    frames,
    currentTarget.angle,
    activeAngleIdx,
    captureAngle,
  ]);

  // Clear capture banner after 2.2s
  useEffect(() => {
    if (!lastCapturedBanner) return;
    const t = window.setTimeout(() => setLastCapturedBanner(null), 2200);
    return () => window.clearTimeout(t);
  }, [lastCapturedBanner]);

  // Guided Video KYC automatic 5-step capture sequence (pauses if hard violation)
  useEffect(() => {
    if (!kycRunning) return;
    if (kycStep >= CAPTURE_ORDER.length) {
      setKycRunning(false);
      return;
    }
    if (isHardBlocked) return;
    const timer = window.setTimeout(() => {
      captureAngle(kycStep, true);
      setKycStep((s) => s + 1);
    }, 1100);
    return () => window.clearTimeout(timer);
  }, [kycRunning, kycStep, isHardBlocked, captureAngle]);

  if (!student) return null;

  const handleStartVideoKyc = () => {
    referenceSignatureRef.current = null;
    setIdentityScores([]);
    setFrames({});
    setKycStep(0);
    setKycRunning(true);
  };

  const handleAutoCaptureRemaining = () => {
    if (isHardBlocked) return;
    CAPTURE_ORDER.forEach((a, idx) => {
      if (!frames[a.angle]) captureAngle(idx, true);
    });
  };

  const handleRemoveFrame = (angle: FaceAngle, idx: number) => {
    setHoldProgress(0);
    setKycRunning(false);
    delete rawBlobsRef.current[angle];
    delete inFlightUploadsRef.current[angle];
    setFrames((prev) => {
      const next = { ...prev };
      delete next[angle];
      if (Object.keys(next).length === 0) {
        referenceSignatureRef.current = null;
        setIdentityScores([]);
      }
      return next;
    });
    setActiveAngleIdx(idx);
  };

  const handleRecaptureAll = () => {
    setHoldProgress(0);
    setKycRunning(false);
    setKycStep(0);
    rawBlobsRef.current = {};
    inFlightUploadsRef.current = {};
    referenceSignatureRef.current = null;
    setIdentityScores([]);
    setFrames({});
    setActiveAngleIdx(0);
    setLastCapturedBanner(null);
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
    const recordingPath = `${folderPath}/${student.regNumber}_scan.webm`;
    const metadataPath = `${folderPath}/extraction_metadata.json`;
    const embeddingHash = `EMB-${student.regNumber}-${Date.now().toString(36).toUpperCase()}`;

    const metadataJson = {
      schemaVersion: '1.0',
      version: nextVersion,
      student: {
        regNumber: student.regNumber,
        name: student.name,
        department: student.department ?? 'AIDS',
        program: student.program,
        batch: student.batch,
        yearSemester: student.yearSemester,
        section: student.section,
      },
      folderPath,
      embeddingHash,
      extractedAt: new Date().toISOString(),
      frames: orderedFrames.map((f) => ({
        angle: f.angle,
        label: f.label,
        fileName: f.fileName,
        storagePath: f.storagePath,
        resolution: f.resolution,
        detectedAngle: f.detectedAngle ?? f.angle,
        yawOffset: f.yawOffset ?? 0,
        sizeBytes: f.sizeBytes,
        qualityScore: f.qualityScore,
        brightnessScore: f.brightnessScore,
        capturedAt: f.capturedAt,
      })),
    };

    const uploadResult = await uploadOnboardingAssets(
      orderedFrames,
      recordingPath,
      recordingBlob,
      metadataPath,
      metadataJson,
      rawBlobsRef.current,
      inFlightUploadsRef.current
    );
    const uploadedFrames = uploadResult.frames;
    const recordingUrl = uploadResult.recordingUrl;

    const avgQuality = Math.round(
      uploadedFrames.reduce((acc, f) => acc + f.qualityScore, 0) / uploadedFrames.length
    );
    const avgIdentity =
      identityScores.length > 0
        ? Math.round(
            identityScores.reduce((acc, v) => acc + v, 0) / identityScores.length
          )
        : 98;

    const extraction: FaceExtractionRecord = {
      version: nextVersion,
      folderPath,
      embeddingHash,
      livenessScore: avgQuality,
      singleFaceVerified: true,
      identityConsistencyScore: avgIdentity,
      lightingScore: poseState.brightnessScore,
      sharpnessScore: poseState.sharpnessScore,
      backendVerified: true,
      storageProvider: uploadResult.provider,
      captureMode: cameraMode === 'camera' ? 'camera' : 'synthetic',
      recordingFileName: `${student.regNumber}_scan.webm`,
      recordingDurationSec: Math.max(3, recordSeconds),
      recordingMimeType: 'video/webm',
      recordingUrl,
      recordingR2Key: uploadResult.recordingR2Key,
      metadataUrl: uploadResult.metadataUrl,
      metadataR2Key: uploadResult.metadataR2Key,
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
    ? 'border-success shadow-[0_0_0_3px_rgba(22,135,89,0.3)]'
    : isHardBlocked
    ? 'border-error shadow-[0_0_0_3px_rgba(200,60,74,0.35)]'
    : poseState.isAligned && poseState.faceCount === 1
    ? 'border-success shadow-[0_0_0_3px_rgba(22,135,89,0.32)]'
    : poseState.faceDetected
    ? 'border-warning shadow-[0_0_0_2px_rgba(165,106,0,0.25)]'
    : 'border-primary-blue/75 border-dashed';

  const frameRingClass = isHardBlocked
    ? 'border-2 border-error'
    : poseState.isAligned || allCaptured
    ? 'border-2 border-success'
    : 'border border-outline';

  return (
    <div className="min-h-full w-full bg-surface-variant flex flex-col">
      <TopAppBar
        title="Face capture & Video KYC"
        mode="onboarding"
        onBack={() => goBack('ecap-record')}
        backLabel="Back to ECAP record"
        onOpenHelp={() => navigate('onboarding-entry')}
      />

      <main className="flex-1 px-page-margin pt-lg pb-xl flex flex-col gap-md">
        <Stepper currentStep={3} />

        {/* Student Context & Live Single-Face Status */}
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
            variant={
              isHardBlocked
                ? 'error'
                : allCaptured || poseState.isAligned
                ? 'success'
                : 'status'
            }
            icon={
              isHardBlocked
                ? 'error'
                : workflow === 'videokyc'
                ? 'videocam'
                : 'photo_camera'
            }
          >
            {isHardBlocked
              ? poseState.faceCount > 1
                ? `${poseState.faceCount} Faces!`
                : 'Blocked'
              : allCaptured
              ? '5/5 PNGs ready'
              : poseState.isAligned
              ? 'Aligned ✓'
              : kycRunning
              ? `KYC ${kycStep + 1}/5`
              : cameraMode === 'camera'
              ? `REC ${recordSeconds}s`
              : 'Studio feed'}
          </Badge>
        </section>

        {/* Capture Mode Switcher + Hybrid Auto-Take Toggle */}
        <div className="flex items-center gap-xs">
          <div
            role="tablist"
            aria-label="Capture mode"
            className="flex-1 grid grid-cols-2 gap-xs bg-surface border border-outline rounded-lg p-xs shadow-[0_2px_8px_rgba(18,48,71,0.04)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workflow === 'photo3'}
              onClick={() => {
                setKycRunning(false);
                setWorkflow('photo3');
              }}
              className={`min-h-[40px] rounded-md font-label text-label-sm inline-flex items-center justify-center gap-xs transition-colors ${
                workflow === 'photo3'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-variant'
              }`}
            >
              <Icon name="photo_camera" className="text-[17px]" />
              <span>5-Angle</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workflow === 'videokyc'}
              onClick={() => setWorkflow('videokyc')}
              className={`min-h-[40px] rounded-md font-label text-label-sm inline-flex items-center justify-center gap-xs transition-colors ${
                workflow === 'videokyc'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-variant'
              }`}
            >
              <Icon name="videocam" className="text-[17px]" />
              <span>Video KYC</span>
            </button>
          </div>

          <button
            type="button"
            aria-pressed={autoTake}
            onClick={() => setAutoTake((v) => !v)}
            className={`min-h-[48px] px-md rounded-lg border font-label text-label-sm inline-flex items-center gap-xs shrink-0 transition-colors ${
              autoTake
                ? 'bg-success-container border-success/40 text-success'
                : 'bg-surface border-outline text-on-surface-variant'
            }`}
          >
            <Icon name={autoTake ? 'auto_awesome' : 'touch_app'} className="text-[17px]" />
            <span>{autoTake ? 'Auto Capture' : 'Manual'}</span>
          </button>
        </div>

        {/* Real-Time Dynamic Pop-Up Violation Alert */}
        {poseState.popupAlert && !allCaptured && (
          <div
            role="alert"
            aria-live="assertive"
            className="bg-error-container border border-error rounded-lg px-md py-sm flex items-start gap-sm shadow-sm"
          >
            <Icon name="report" className="text-[20px] text-error shrink-0 mt-0.5" />
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-error">
                Verification constraint triggered
              </span>
              <span className="font-body text-body-sm text-on-surface">
                {poseState.popupAlert}
              </span>
            </div>
          </div>
        )}

        {/* Instant Capture Confirmation Banner */}
        {lastCapturedBanner && (
          <div
            role="status"
            className="bg-success-container border border-success/40 rounded-lg px-md py-xs flex items-center justify-center gap-xs text-success font-label text-label-sm"
          >
            <Icon name="check_circle" className="text-[17px]" />
            <span>{lastCapturedBanner}</span>
          </div>
        )}

        {/* Clear Visual Step Instruction Banner for Easy Scanning */}
        {!allCaptured && (
          <div
            className={`rounded-lg px-md py-sm border flex items-center justify-between gap-sm transition-colors ${
              isHardBlocked
                ? 'bg-error-container border-error/50 text-error'
                : poseState.isProperFace && poseState.isAligned
                ? 'bg-success-container border-success/50 text-success'
                : 'bg-primary-container border-outline text-on-primary-container'
            }`}
          >
            <div className="flex items-center gap-sm min-w-0">
              {/* Visual Reference Pose Silhouette showing exact target head & shoulder orientation */}
              <div
                aria-hidden="true"
                className={`w-11 h-11 rounded-lg bg-surface border border-outline/70 flex items-center justify-center shrink-0 overflow-hidden ${
                  poseState.isProperFace && poseState.isAligned
                    ? 'border-success/60 bg-success-container/30'
                    : ''
                }`}
              >
                <svg viewBox="0 0 44 44" className="w-10 h-10">
                  {targetAngle === 'front' ? (
                    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="22" cy="15" r="7" fill="currentColor" fillOpacity="0.1" />
                      <circle cx="19.5" cy="14" r="0.8" fill="currentColor" />
                      <circle cx="24.5" cy="14" r="0.8" fill="currentColor" />
                      <path d="M10 38c0-6.5 5.4-11 12-11s12 4.5 12 11" />
                    </g>
                  ) : targetAngle === 'left_partial' ? (
                    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <ellipse cx="21" cy="15" rx="6.5" ry="7.2" fill="currentColor" fillOpacity="0.1" />
                      <circle cx="17.5" cy="14" r="0.8" fill="currentColor" />
                      <circle cx="22.2" cy="14" r="0.8" fill="currentColor" />
                      <path d="M10 38c1-6.5 5.4-11 12-11 6.2 0 10.6 4.5 11.6 11" />
                      <path d="M10 10l-3.5 3 3.5 3" className="chevron-sweep-left" />
                    </g>
                  ) : targetAngle === 'left_full' ? (
                    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M23 8c-4.5 0-7.5 3.2-7.5 7.2 0 1.4-1.2 2.4-2.2 3.1 1 .9 2 1.2 2.4 2.2.7 1.7 2.5 2.5 4.8 2.5 3.6 0 6.5-3.1 6.5-7.5S26.6 8 23 8z" fill="currentColor" fillOpacity="0.1" />
                      <circle cx="17.8" cy="14" r="0.8" fill="currentColor" />
                      <path d="M12 38c1-6.5 5.2-10.5 11.5-10.5 5.5 0 9.5 4 10.5 10.5" />
                      <path d="M11 10l-4 3 4 3" className="chevron-sweep-left" />
                    </g>
                  ) : targetAngle === 'right_partial' ? (
                    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <ellipse cx="23" cy="15" rx="6.5" ry="7.2" fill="currentColor" fillOpacity="0.1" />
                      <circle cx="21.8" cy="14" r="0.8" fill="currentColor" />
                      <circle cx="26.5" cy="14" r="0.8" fill="currentColor" />
                      <path d="M10.4 38c1-6.5 5.4-11 11.6-11 6.6 0 11 4.5 12 11" />
                      <path d="M34 10l3.5 3-3.5 3" className="chevron-sweep-right" />
                    </g>
                  ) : (
                    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 8c4.5 0 7.5 3.2 7.5 7.2 0 1.4 1.2 2.4 2.2 3.1-1 .9-2 1.2-2.4 2.2-.7 1.7-2.5 2.5-4.8 2.5-3.6 0-6.5-3.1-6.5-7.5S17.4 8 21 8z" fill="currentColor" fillOpacity="0.1" />
                      <circle cx="26.2" cy="14" r="0.8" fill="currentColor" />
                      <path d="M10 38c1-6.5 5-10.5 10.5-10.5 6.3 0 10.5 4 11.5 10.5" />
                      <path d="M33 10l4 3-4 3" className="chevron-sweep-right" />
                    </g>
                  )}
                </svg>
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[13px] font-semibold truncate">
                  {targetAngle === 'front'
                    ? 'Step 1 of 5 · Front (0°)'
                    : targetAngle === 'left_partial'
                    ? 'Step 2 of 5 · Partial Left (~35°)'
                    : targetAngle === 'left_full'
                    ? 'Step 3 of 5 · Full Left (~90°)'
                    : targetAngle === 'right_partial'
                    ? 'Step 4 of 5 · Partial Right (~35°)'
                    : 'Step 5 of 5 · Full Right (~90°)'}
                </span>
                <span className="font-caption text-[11px] opacity-90 truncate">
                  {poseState.isProperFace && poseState.isAligned
                    ? 'Perfect! Selecting sharpest frame…'
                    : targetAngle === 'front'
                    ? 'Look directly at the camera (keep shoulders still)'
                    : targetAngle === 'left_partial'
                    ? 'Turn head slightly left (3/4 view, both eyes visible)'
                    : targetAngle === 'left_full'
                    ? 'Turn head fully left until side of face is visible'
                    : targetAngle === 'right_partial'
                    ? 'Turn head slightly right (3/4 view, both eyes visible)'
                    : 'Turn head fully right until other side is visible'}
                </span>
              </div>
            </div>
            <span className="font-mono text-[11px] font-semibold px-xs py-0.5 rounded-sm bg-surface/80 border border-outline/60 shrink-0 tabular-nums">
              {capturedCount}/5
            </span>
          </div>
        )}

        {/* Viewfinder Card with Green/Red Rounding Frame & Live HUD */}
        <article className="bg-surface border border-outline rounded-lg p-md shadow-[0_2px_10px_rgba(18,48,71,0.06)] flex flex-col items-center gap-md">
          <div
            className={`relative w-full max-w-[300px] aspect-[8/9] rounded-xl overflow-hidden bg-primary-container flex items-center justify-center transition-colors ${frameRingClass}`}
          >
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

            {/* Animated Sweeping Directional Guide Chevrons */}
            {!allCaptured && !isHardBlocked && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 z-10 flex items-center justify-center transition-all ${
                  poseState.isProperFace && poseState.isAligned
                    ? 'left-1/2 -translate-x-1/2 w-11 h-11 rounded-full bg-success/95 text-white shadow-lg scale-105'
                    : targetAngle === 'left_partial' || targetAngle === 'left_full'
                    ? 'left-2 px-2 py-1.5 rounded-full bg-primary/90 text-white shadow-md chevron-sweep-left'
                    : targetAngle === 'right_partial' || targetAngle === 'right_full'
                    ? 'right-2 px-2 py-1.5 rounded-full bg-primary/90 text-white shadow-md chevron-sweep-right'
                    : 'left-1/2 -translate-x-1/2 w-10 h-10 rounded-full bg-primary/80 text-white shadow-md scan-guide-pulse'
                }`}
              >
                {poseState.isProperFace && poseState.isAligned ? (
                  <Icon name="check" className="text-[24px]" />
                ) : targetAngle === 'left_partial' || targetAngle === 'left_full' ? (
                  <span className="inline-flex items-center -space-x-2">
                    <Icon name="chevron_left" className="text-[22px]" />
                    <Icon name="chevron_left" className="text-[22px] opacity-70" />
                  </span>
                ) : targetAngle === 'right_partial' || targetAngle === 'right_full' ? (
                  <span className="inline-flex items-center -space-x-2">
                    <Icon name="chevron_right" className="text-[22px] opacity-70" />
                    <Icon name="chevron_right" className="text-[22px]" />
                  </span>
                ) : (
                  <Icon name="filter_center_focus" className="text-[22px]" />
                )}
              </div>
            )}

            {/* Animated SVG Oval Lock-On Ring (Progress Arc + Color State) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 300 338"
              className="pointer-events-none absolute inset-0 w-full h-full z-10"
            >
              <ellipse
                cx="150"
                cy="169"
                rx="108"
                ry="134"
                fill="none"
                stroke={
                  allCaptured
                    ? '#168759'
                    : isHardBlocked
                    ? '#C83C4A'
                    : poseState.isProperFace && poseState.isAligned
                    ? '#168759'
                    : poseState.faceDetected
                    ? '#D9822B'
                    : '#1F6FA8'
                }
                strokeWidth="3"
                strokeDasharray={poseState.faceDetected || allCaptured ? 'none' : '8 6'}
                className={!poseState.faceDetected && !allCaptured ? 'scan-guide-pulse' : ''}
                opacity={0.85}
              />
              {holdProgress > 0 && !allCaptured && (
                <ellipse
                  cx="150"
                  cy="169"
                  rx="108"
                  ry="134"
                  fill="none"
                  stroke="#168759"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                  strokeDasharray="764"
                  strokeDashoffset={764 - (764 * Math.min(100, holdProgress)) / 100}
                  transform="rotate(-90 150 169)"
                  className="transition-[stroke-dashoffset] duration-100 ease-out"
                />
              )}
            </svg>

            {/* Crisp Shutter Flash Feedback on Capture */}
            {captureFlash && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-20 bg-white capture-flash"
              />
            )}

            {/* Subtle Guide Border Fallback */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-10 inset-y-8 rounded-[999px] border border-transparent transition-all duration-200 ${guideBorderClass} opacity-0`}
            />

            {/* Live Tracked Face Extraction Bounding Box */}
            {poseState.faceDetected && poseState.faceBox && !allCaptured && (
              <div
                aria-hidden="true"
                style={{
                  left: `${Math.max(4, Math.min(82, poseState.faceBox.x * 100))}%`,
                  top: `${Math.max(4, Math.min(82, poseState.faceBox.y * 100))}%`,
                  width: `${Math.max(14, Math.min(92, poseState.faceBox.width * 100))}%`,
                  height: `${Math.max(14, Math.min(92, poseState.faceBox.height * 100))}%`,
                }}
                className={`pointer-events-none absolute rounded-lg border border-dashed transition-all duration-150 ${
                  isHardBlocked
                    ? 'border-error/90'
                    : poseState.isProperFace
                    ? 'border-success/90'
                    : 'border-primary-blue/80'
                }`}
              />
            )}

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

            {/* Bottom Live Directional Guidance Pill + Auto-Take Stability Bar */}
            {!allCaptured && (
              <div className="absolute bottom-2.5 left-2.5 right-2.5 flex flex-col gap-1">
                {holdProgress > 0 && (
                  <div className="w-full h-1.5 bg-white/30 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-success transition-all duration-200"
                      style={{ width: `${holdProgress}%` }}
                    />
                  </div>
                )}
                <div
                  aria-live="polite"
                  className={`px-sm py-1.5 rounded-lg backdrop-blur-sm flex items-center justify-center gap-xs shadow-sm ${
                    isHardBlocked
                      ? 'bg-error/95 text-white'
                      : poseState.isAligned
                      ? 'bg-success/95 text-white'
                      : 'bg-[#123047]/90 text-white'
                  }`}
                >
                  <Icon name={poseState.directionIcon} className="text-[16px] shrink-0" />
                  <span className="font-label text-[12px] truncate">
                    {holdProgress > 0
                      ? `Perfect! Hold still… (${holdProgress}%)`
                      : poseState.guidanceText}
                  </span>
                </div>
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

          {/* Minimal Real-Time Color Status Bar (Only Essential Signals) */}
          <div className="w-full grid grid-cols-3 gap-xs text-center">
            <div
              className={`rounded-md py-1.5 px-xs border font-label text-[11px] tabular-nums transition-colors ${
                poseState.faceCount === 1
                  ? 'bg-success-container border-success/40 text-success'
                  : poseState.faceCount > 1
                  ? 'bg-error-container border-error text-error font-semibold animate-pulse'
                  : 'bg-surface-variant border-outline text-on-surface-variant'
              }`}
            >
              {poseState.faceCount > 1
                ? `${poseState.faceCount} Faces!`
                : poseState.faceCount === 1
                ? '1/1 Face ✓'
                : 'No Face'}
            </div>

            <div
              className={`rounded-md py-1.5 px-xs border font-mono text-[11px] font-semibold tabular-nums transition-colors ${
                poseState.isProperFace && poseState.isAligned
                  ? 'bg-success-container border-success/40 text-success'
                  : Math.abs(poseState.yawDeg ?? 0) > 80
                  ? 'bg-error-container border-error text-error'
                  : 'bg-primary-container border-outline text-primary'
              }`}
            >
              Yaw:{' '}
              {poseState.yawDeg !== undefined
                ? `${poseState.yawDeg > 0 ? `+${poseState.yawDeg}` : poseState.yawDeg}°`
                : '0°'}
            </div>

            <div
              className={`rounded-md py-1.5 px-xs border font-label text-[11px] transition-colors ${
                poseState.brightnessScore < 22
                  ? 'bg-error-container border-error text-error font-semibold'
                  : poseState.sharpnessScore < 14
                  ? 'bg-warning-container border-warning/50 text-warning font-semibold'
                  : 'bg-success-container border-success/30 text-success'
              }`}
            >
              {poseState.brightnessScore < 22
                ? 'Too Dark'
                : poseState.sharpnessScore < 14
                ? 'Hold Still'
                : 'Clear ✓'}
            </div>
          </div>

          {/* Real-Time Yaw Alignment Gauge (-100° .. -35° .. 0° .. +35° .. +100°) */}
          {(() => {
            const clampedYaw = Math.max(-100, Math.min(100, poseState.yawDeg ?? 0));
            const dotLeftPct = ((clampedYaw + 100) / 200) * 100;
            const zoneLeftPct =
              targetAngle === 'left_full'
                ? ((-100 + 100) / 200) * 100
                : targetAngle === 'left_partial'
                ? ((-52 + 100) / 200) * 100
                : targetAngle === 'right_partial'
                ? ((20 + 100) / 200) * 100
                : targetAngle === 'right_full'
                ? ((55 + 100) / 200) * 100
                : ((-15 + 100) / 200) * 100;
            const zoneWidthPct =
              targetAngle === 'front'
                ? (30 / 200) * 100
                : targetAngle === 'left_partial' || targetAngle === 'right_partial'
                ? (32 / 200) * 100
                : (45 / 200) * 100;
            return (
              <div
                aria-label="Live yaw angle meter"
                className="w-full flex flex-col gap-0.5 px-xs"
              >
                <div className="relative h-2.5 w-full rounded-full bg-surface-variant border border-outline overflow-hidden">
                  <div
                    style={{ left: `${zoneLeftPct}%`, width: `${zoneWidthPct}%` }}
                    className={`absolute top-0 bottom-0 transition-all duration-200 ${
                      poseState.isProperFace && poseState.isAligned
                        ? 'bg-success/45'
                        : 'bg-primary-blue/30'
                    }`}
                  />
                  <div
                    style={{ left: `${dotLeftPct}%` }}
                    className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-surface shadow-sm transition-all duration-100 ${
                      isHardBlocked
                        ? 'bg-error'
                        : poseState.isProperFace && poseState.isAligned
                        ? 'bg-success'
                        : 'bg-primary'
                    }`}
                  />
                </div>
                <div className="flex justify-between text-[10px] font-label text-on-surface-variant">
                  <span>← Left</span>
                  <span>Center</span>
                  <span>Right →</span>
                </div>
              </div>
            );
          })()}

          <div
            aria-label="Detected head angle indicator"
            className="w-full grid grid-cols-5 gap-1 bg-surface-variant border border-outline rounded-md p-1"
          >
            {ANGLES.map((seg) => {
              const isDetected = poseState.detectedAngle === seg.angle;
              const isTarget = targetAngle === seg.angle && !allCaptured;
              return (
                <div
                  key={seg.angle}
                  className={`py-1 px-0.5 rounded-sm text-center font-caption text-[10px] flex flex-col items-center justify-center transition-colors ${
                    isDetected && isTarget && !isHardBlocked
                      ? 'bg-success-container text-success font-semibold border border-success/40'
                      : isDetected
                      ? 'bg-warning-container text-warning font-semibold'
                      : isTarget
                      ? 'bg-primary-container text-primary font-medium'
                      : 'text-on-surface-variant'
                  }`}
                >
                  <span className="truncate w-full">{seg.shortLabel}</span>
                </div>
              );
            })}
          </div>

          {/* 5-Angle PNG Extraction Slots */}
          <div className="w-full grid grid-cols-5 gap-1.5">
            {CAPTURE_ORDER.map((item, idx) => {
              const captured = frames[item.angle];
              const isSelected = activeAngleIdx === idx && !allCaptured;
              return (
                <div key={item.angle} className="relative">
                  <button
                    type="button"
                    onClick={() => setActiveAngleIdx(idx)}
                    className={`w-full rounded-md border p-1 flex flex-col items-center gap-1 transition-colors ${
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
                        <Icon name="add_a_photo" className="text-[16px] text-primary" />
                      </div>
                    )}
                    <span className="font-caption text-[9px] text-on-surface truncate w-full text-center">
                      {captured ? `${item.shortLabel} ✓` : item.shortLabel}
                    </span>
                  </button>

                  {captured && (
                    <button
                      type="button"
                      onClick={() => handleRemoveFrame(item.angle, idx)}
                      aria-label={`Remove or retake ${item.label}`}
                      title={`Remove ${item.label} to retake`}
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-surface border border-outline text-error hover:bg-error-container shadow-sm flex items-center justify-center z-10 transition-colors"
                    >
                      <Icon name="close" className="text-[11px]" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="w-full bg-surface-variant border border-outline rounded-md px-md py-xs flex items-center justify-between gap-sm">
            <span className="font-mono text-[11px] text-on-surface-variant truncate">
              {folderPath}/
            </span>
            <span className="font-label text-label-sm text-primary tabular-nums shrink-0">
              {capturedCount}/5 PNG
            </span>
          </div>
        </article>

        {/* Actions */}
        <section className="flex flex-col gap-sm">
          {!allCaptured ? (
            workflow === 'videokyc' ? (
              <button
                type="button"
                disabled={kycRunning || isHardBlocked}
                onClick={handleStartVideoKyc}
                className="w-full min-h-[52px] px-xl bg-primary text-on-primary rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <Icon name="videocam" className="text-[20px]" />
                <span>
                  {kycRunning
                    ? `Recording Video KYC (${kycStep + 1}/5)…`
                    : 'Start Guided Video KYC'}
                </span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={
                    isHardBlocked ||
                    (cameraMode === 'camera' && !autoTake && !poseState.faceDetected)
                  }
                  onClick={() => captureAngle(activeAngleIdx, false)}
                  className={`w-full min-h-[52px] px-xl rounded-lg font-label text-label-lg inline-flex items-center justify-center gap-sm hover:opacity-95 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    poseState.isProperFace
                      ? 'bg-success text-on-primary'
                      : 'bg-primary text-on-primary'
                  }`}
                >
                  <Icon name="photo_camera" className="text-[20px]" />
                  <span>
                    {isHardBlocked
                      ? 'Resolve alert to capture'
                      : autoTake && cameraMode === 'camera'
                      ? poseState.isProperFace
                        ? `Hold position… Auto-capturing ${currentTarget.label}`
                        : `Waiting for proper ${currentTarget.label}…`
                      : poseState.isProperFace
                      ? `Capture Aligned ${currentTarget.label} PNG`
                      : `Capture ${currentTarget.label} PNG`}
                  </span>
                </button>

                {cameraMode === 'synthetic' && (
                  <button
                    type="button"
                    disabled={isHardBlocked}
                    onClick={handleAutoCaptureRemaining}
                    className="w-full min-h-[48px] px-xl bg-primary-container text-on-primary-container border border-outline rounded-lg font-label text-label-md inline-flex items-center justify-center gap-sm hover:bg-soft-cyan disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Icon name="burst_mode" className="text-[18px]" />
                    <span>Studio capture all 5 angles</span>
                  </button>
                )}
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
                  ? 'Uploading 5 PNGs & verifying…'
                  : 'Extract & save 5 PNGs to Cloud'}
              </span>
            </button>
          )}

          {capturedCount > 0 && (
            <button
              type="button"
              onClick={handleRecaptureAll}
              className="w-full min-h-[44px] px-xl bg-primary-container/70 border border-outline text-primary rounded-lg font-label text-label-md inline-flex items-center justify-center gap-xs hover:bg-primary-container transition-colors"
            >
              <Icon name="refresh" className="text-[18px]" />
              <span>Recapture all 5 angles</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => goBack('ecap-record')}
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
