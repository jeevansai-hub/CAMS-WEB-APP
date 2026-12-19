import type { FaceAngle } from '@/state/types';
import { detectWithMediaPipe } from './mediapipeEnsemble';

export type ScanViolationCode =
  | 'NONE'
  | 'NO_FACE'
  | 'MULTIPLE_FACES'
  | 'IDENTITY_MISMATCH'
  | 'POOR_LIGHTING'
  | 'OVEREXPOSED'
  | 'BLUR_DETECTED'
  | 'OFF_CENTER'
  | 'WRONG_ANGLE';

export interface PoseDetectionResult {
  faceCount: number;
  faceDetected: boolean;
  isProperFace: boolean;
  detectedAngle: FaceAngle | 'none';
  isCentered: boolean;
  isAligned: boolean;
  canCapture: boolean;
  violation: ScanViolationCode;
  popupAlert: string | null;
  yawOffset: number; // -1 (left) to +1 (right)
  yawDeg?: number; // Exact head yaw in degrees (-30° Left, 0° Front, +30° Right)
  modelSource?: 'mediapipe' | 'native' | 'heuristic';
  fusedModelsLabel?: string;
  guidanceText: string;
  directionIcon:
    | 'arrow_back'
    | 'arrow_forward'
    | 'center_focus_strong'
    | 'check_circle'
    | 'warning'
    | 'group_off'
    | 'wb_sunny';
  confidence: number;
  brightnessScore: number;
  sharpnessScore: number;
  identitySimilarity: number | null;
  liveSignature: number[] | null;
  faceBox?: { x: number; y: number; width: number; height: number };
  acceptanceScore?: number; // 0-100 live readiness percentage for Manual & Auto modes
  eyesOpen?: boolean;
}

interface NativeDetectedFace {
  boundingBox: DOMRectReadOnly;
  landmarks?: Array<{ type: string; locations: Array<{ x: number; y: number }> }>;
}

interface NativeFaceDetector {
  detect(image: CanvasImageSource): Promise<NativeDetectedFace[]>;
}

declare global {
  interface Window {
    FaceDetector?: new (options?: {
      fastMode?: boolean;
      maxDetectedFaces?: number;
    }) => NativeFaceDetector;
  }
}

let cachedNativeDetector: NativeFaceDetector | null | undefined;
let fusionCheckCounter = 0;

function getNativeDetector(): NativeFaceDetector | null {
  if (cachedNativeDetector !== undefined) return cachedNativeDetector;
  if (typeof window !== 'undefined' && window.FaceDetector) {
    try {
      cachedNativeDetector = new window.FaceDetector({
        fastMode: true,
        maxDetectedFaces: 5,
      });
      return cachedNativeDetector;
    } catch {
      cachedNativeDetector = null;
      return null;
    }
  }
  cachedNativeDetector = null;
  return null;
}

export function computeFaceSignature(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  box?: { x: number; y: number; width: number; height: number }
): number[] {
  const rx = box ? Math.max(0, Math.floor(box.x)) : Math.floor(w * 0.25);
  const ry = box ? Math.max(0, Math.floor(box.y)) : Math.floor(h * 0.2);
  const rw = box ? Math.max(16, Math.min(w - rx, Math.floor(box.width))) : Math.floor(w * 0.5);
  const rh = box ? Math.max(16, Math.min(h - ry, Math.floor(box.height))) : Math.floor(h * 0.6);

  const img = ctx.getImageData(rx, ry, rw, rh).data;
  const grid = new Array<number>(16).fill(0);
  const counts = new Array<number>(16).fill(0);
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;

  for (let y = 0; y < rh; y += 2) {
    const gy = Math.min(3, Math.floor((y / rh) * 4));
    for (let x = 0; x < rw; x += 2) {
      const gx = Math.min(3, Math.floor((x / rw) * 4));
      const idx = (y * rw + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;
      const cell = gy * 4 + gx;
      grid[cell] += luma;
      counts[cell]++;
      rSum += r;
      gSum += g;
      bSum += b;
    }
  }

  const vec: number[] = grid.map((sum, i) => (counts[i] > 0 ? sum / counts[i] / 255 : 0));
  const rgbTotal = Math.max(1, rSum + gSum + bSum);
  vec.push(rSum / rgbTotal, gSum / rgbTotal, bSum / rgbTotal);

  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0)) || 1;
  return vec.map((v) => Number((v / norm).toFixed(4)));
}

export function compareFaceSignatures(a: number[], b: number[]): number {
  if (a.length !== b.length || a.length === 0) return 100;
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
  }
  return Math.max(0, Math.min(100, Math.round(dot * 100)));
}

function buildPoseDecision(params: {
  targetAngle: FaceAngle;
  faceCount: number;
  detectedAngle: FaceAngle | 'none';
  isCentered: boolean;
  centerShiftX: number;
  brightnessScore: number;
  sharpnessScore: number;
  identitySimilarity: number | null;
}): Pick<
  PoseDetectionResult,
  | 'isAligned'
  | 'isProperFace'
  | 'canCapture'
  | 'violation'
  | 'popupAlert'
  | 'guidanceText'
  | 'directionIcon'
> {
  const {
    targetAngle,
    faceCount,
    detectedAngle,
    isCentered,
    centerShiftX,
    brightnessScore,
    sharpnessScore,
    identitySimilarity,
  } = params;

  if (faceCount > 1) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'MULTIPLE_FACES',
      popupAlert: `Multiple faces detected (${faceCount}) — Only 1 student allowed in frame`,
      guidanceText: 'Ask others to step out of the camera frame',
      directionIcon: 'group_off',
    };
  }

  if (faceCount === 0 || detectedAngle === 'none') {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'NO_FACE',
      popupAlert: null,
      guidanceText: 'No face detected · Position your face inside the oval',
      directionIcon: 'center_focus_strong',
    };
  }

  const isFullProfileTarget = targetAngle === 'left_full' || targetAngle === 'right_full';
  const minIdentity = isFullProfileTarget ? 48 : 72;
  if (identitySimilarity !== null && identitySimilarity < minIdentity) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'IDENTITY_MISMATCH',
      popupAlert: `Identity mismatch (${identitySimilarity}%) — Same student must complete all 3 angles`,
      guidanceText: 'Different person detected · Keep the same student in frame',
      directionIcon: 'warning',
    };
  }

  if (brightnessScore < 18) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'POOR_LIGHTING',
      popupAlert: 'Lighting too dark — Face needs clearer illumination',
      guidanceText: 'Move to a brighter area or face classroom light',
      directionIcon: 'wb_sunny',
    };
  }

  if (brightnessScore > 96) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'OVEREXPOSED',
      popupAlert: 'Too much glare — Reduce direct backlight',
      guidanceText: 'Adjust angle away from bright window or lamp',
      directionIcon: 'wb_sunny',
    };
  }

  if (sharpnessScore < 12) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'BLUR_DETECTED',
      popupAlert: 'Image blur detected — Hold camera steady',
      guidanceText: 'Hold still for clear facial feature extraction',
      directionIcon: 'warning',
    };
  }

  if (!isCentered) {
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'OFF_CENTER',
      popupAlert: null,
      guidanceText:
        centerShiftX < -0.16
          ? 'Move slightly right to center your face'
          : 'Move slightly left to center your face',
      directionIcon: centerShiftX < -0.16 ? 'arrow_forward' : 'arrow_back',
    };
  }

  if (detectedAngle === targetAngle) {
    const labelMap: Record<FaceAngle, string> = {
      front: 'Front (0°)',
      left_partial: 'Partial Left (~35°)',
      left_full: 'Full Left (~90°)',
      right_partial: 'Partial Right (~35°)',
      right_full: 'Full Right (~90°)',
      left: 'Left Profile',
      right: 'Right Profile',
    };
    return {
      isAligned: true,
      isProperFace: true,
      canCapture: true,
      violation: 'NONE',
      popupAlert: null,
      guidanceText: `Hold still · ${labelMap[targetAngle]} aligned`,
      directionIcon: 'check_circle',
    };
  }

  if (targetAngle === 'front') {
    const isTurnedLeft = detectedAngle === 'left_partial' || detectedAngle === 'left_full' || detectedAngle === 'left';
    return {
      isAligned: false,
      isProperFace: false,
      canCapture: false,
      violation: 'WRONG_ANGLE',
      popupAlert: null,
      guidanceText: isTurnedLeft
        ? 'Turn back slightly right to look directly at camera'
        : 'Turn back slightly left to look directly at camera',
      directionIcon: isTurnedLeft ? 'arrow_forward' : 'arrow_back',
    };
  }

  const targetInstructions: Record<FaceAngle, string> = {
    front: 'Look directly at the camera',
    left_partial: 'Turn your head slightly to your left (3/4 view)',
    left_full: 'Turn your head fully to your left (side profile)',
    right_partial: 'Turn your head slightly to your right (3/4 view)',
    right_full: 'Turn your head fully to your right (side profile)',
    left: 'Turn head slowly LEFT',
    right: 'Turn head slowly RIGHT',
  };
  const isLeftTarget = targetAngle === 'left_partial' || targetAngle === 'left_full' || targetAngle === 'left';

  return {
    isAligned: false,
    isProperFace: false,
    canCapture: false,
    violation: 'WRONG_ANGLE',
    popupAlert: null,
    guidanceText: targetInstructions[targetAngle],
    directionIcon: isLeftTarget ? 'arrow_back' : 'arrow_forward',
  };
}

/**
 * Strict real-time single-face, head-pose, identity-consistency, and environment analyzer.
 * Prevents auto-capture when no proper face is present (blank frame, wall, blur, or multiple faces).
 */
/**
 * Unified 3-angle pose classifier used consistently across MediaPipe, Native FaceDetector,
 * and Skin-Cluster fallback paths:
 * - Front: -15° to +15° (exit ±18°)
 * - Left side (left_full): -50° to -110° (exit -44° to -115°)
 * - Right side (right_full): +50° to +110° (exit +44° to +115°)
 */
function classifyYawDeg(
  yawDeg: number,
  targetAngle: FaceAngle,
  prevAligned: boolean
): FaceAngle | 'none' {
  const absYaw = Math.abs(yawDeg);
  const frontMax = prevAligned && targetAngle === 'front' ? 20 : 16;
  const sideMin =
    prevAligned && (targetAngle === 'left_full' || targetAngle === 'right_full') ? 30 : 35;
  const sideMax =
    prevAligned && (targetAngle === 'left_full' || targetAngle === 'right_full') ? 115 : 110;

  if (yawDeg <= -sideMin && yawDeg >= -sideMax) return 'left_full';
  if (yawDeg >= sideMin && yawDeg <= sideMax) return 'right_full';
  if (absYaw <= frontMax) return 'front';
  return 'none';
}

function computeAcceptanceScore(params: {
  faceCount: number;
  targetAngle: FaceAngle;
  yawDeg: number;
  brightnessScore: number;
  sharpnessScore: number;
  isCentered: boolean;
  eyesOpen?: boolean;
}): number {
  const { faceCount, targetAngle, yawDeg, brightnessScore, sharpnessScore, isCentered, eyesOpen } = params;
  if (faceCount !== 1) return 0;

  let posePts = 0;
  if (targetAngle === 'front') {
    const absY = Math.abs(yawDeg);
    posePts = absY <= 10 ? 45 : absY <= 16 ? 40 : Math.max(5, Math.round(40 - (absY - 16) * 1.1));
  } else if (targetAngle === 'left_full' || targetAngle === 'left') {
    if (yawDeg <= -45 && yawDeg >= -100) posePts = 45;
    else if (yawDeg <= -35 && yawDeg > -45) posePts = 40;
    else if (yawDeg < -10 && yawDeg > -35) posePts = Math.round(18 + ((-yawDeg - 10) / 25) * 20);
    else posePts = 6;
  } else {
    if (yawDeg >= 45 && yawDeg <= 100) posePts = 45;
    else if (yawDeg >= 35 && yawDeg < 45) posePts = 40;
    else if (yawDeg > 10 && yawDeg < 35) posePts = Math.round(18 + ((yawDeg - 10) / 25) * 20);
    else posePts = 6;
  }

  const sharpPts = Math.min(25, Math.max(4, Math.round((sharpnessScore / 45) * 25)));
  const lightPts =
    brightnessScore >= 30 && brightnessScore <= 88
      ? 15
      : brightnessScore >= 18 && brightnessScore <= 95
      ? 11
      : 4;
  const framePts = (isCentered ? 10 : 5) + (targetAngle === 'front' && eyesOpen === false ? 0 : 5);

  return Math.min(99, Math.max(8, posePts + sharpPts + lightPts + framePts));
}

export async function detectFacePoseFromCanvas(
  canvas: HTMLCanvasElement,
  targetAngle: FaceAngle,
  referenceSignature: number[] | null = null,
  prevAligned = false
): Promise<PoseDetectionResult> {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  let brightnessScore = 82;
  let sharpnessScore = 76;

  // 0. Primary GPU/WASM Ensemble: MediaPipe 478-point 3D FaceLandmarker (VIDEO mode)
  // Skips full-frame pixel scan for drastically lower mobile CPU/lag.
  const mp = detectWithMediaPipe(canvas);
  const isFullProfileStep = targetAngle === 'left_full' || targetAngle === 'right_full';
  // For ~90° full profiles, if MediaPipe loses landmarks, fall through to our
  // skin-cluster / side-profile silhouette detector below.
  if (mp !== null && !(mp.faceCount === 0 && isFullProfileStep)) {
    if (mp.faceCount === 0) {
      const decision = buildPoseDecision({
        targetAngle,
        faceCount: 0,
        detectedAngle: 'none',
        isCentered: false,
        centerShiftX: 0,
        brightnessScore,
        sharpnessScore,
        identitySimilarity: null,
      });
      return {
        faceCount: 0,
        faceDetected: false,
        detectedAngle: 'none',
        isCentered: false,
        yawOffset: 0,
        yawDeg: 0,
        modelSource: 'mediapipe',
        confidence: 0,
        brightnessScore,
        sharpnessScore,
        identitySimilarity: null,
        liveSignature: null,
        acceptanceScore: 0,
        eyesOpen: true,
        ...decision,
      };
    }

    const box = mp.faceBox ?? { x: 0.2, y: 0.15, width: 0.6, height: 0.7 };
    const boxCenterX = box.x + box.width / 2;
    const boxCenterY = box.y + box.height / 2;
    const centerShiftX = (boxCenterX - 0.5) * 2;
    const centerShiftY = (boxCenterY - 0.5) * 2;
    const isTooFar = box.width < 0.18 || box.height < 0.20;
    const isTooClose = box.width > 0.82 || box.height > 0.86;
    const isCentered =
      Math.abs(centerShiftX) <= 0.36 &&
      Math.abs(centerShiftY) <= 0.36 &&
      !isTooFar &&
      !isTooClose;

    let profileBiasDeg = 0;
    let hasProfileFusion = false;
    if (ctx) {
      const bx = Math.max(0, Math.floor(box.x * w));
      const by = Math.max(0, Math.floor(box.y * h));
      const bw = Math.max(16, Math.min(w - bx, Math.floor(box.width * w)));
      const bh = Math.max(16, Math.min(h - by, Math.floor(box.height * h)));
      const boxData = ctx.getImageData(bx, by, bw, bh).data;
      let bLuma = 0;
      let bEdge = 0;
      let bCnt = 0;
      let prevL = 0;
      let leftEnergy = 0;
      let rightEnergy = 0;
      const midPx = bw / 2;
      for (let py = 0; py < bh; py += 6) {
        for (let px = 0; px < bw; px += 6) {
          const i = (py * bw + px) * 4;
          const l = 0.299 * boxData[i] + 0.587 * boxData[i + 1] + 0.114 * boxData[i + 2];
          bLuma += l;
          if (bCnt > 0) bEdge += Math.abs(l - prevL);
          prevL = l;
          bCnt++;
          const wt = l < 96 ? 1.4 : 1.0;
          if (px < midPx) leftEnergy += wt;
          else rightEnergy += wt;
        }
      }
      if (bCnt > 4) {
        brightnessScore = Math.min(99, Math.max(8, Math.round((bLuma / bCnt / 255) * 100 + 14)));
        sharpnessScore = Math.min(99, Math.max(10, Math.round(30 + Math.min(64, (bEdge / bCnt) * 2.4))));
        const asym = (rightEnergy - leftEnergy) / Math.max(1, leftEnergy + rightEnergy);
        profileBiasDeg = Math.max(-105, Math.min(105, asym * 190));
        hasProfileFusion = Math.abs(mp.yawDeg) >= 28 && Math.sign(profileBiasDeg) === Math.sign(mp.yawDeg);
      }
    }

    // Throttled hardware Native FaceDetector cross-check every 4th frame for 2-face safety
    let fusedFaceCount = mp.faceCount;
    let usedNativeCrossCheck = false;
    fusionCheckCounter = (fusionCheckCounter + 1) % 4;
    if (fusionCheckCounter === 0 && mp.faceCount === 1) {
      const detector = getNativeDetector();
      if (detector) {
        try {
          const nativeFaces = await detector.detect(canvas);
          if (nativeFaces.length > 1) {
            fusedFaceCount = nativeFaces.length;
          }
          usedNativeCrossCheck = true;
        } catch {
          // ignore native cross-check error
        }
      }
    }

    // Fuse MediaPipe 3D yaw with single-pass Profile Asymmetry when turning >= 28°
    const fusedYawDeg = hasProfileFusion
      ? mp.yawDeg * 0.78 + profileBiasDeg * 0.22
      : mp.yawDeg;

    // 3-angle pose gates with natural variation & enter/exit hysteresis:
    // Front: -16°..+16° | Left side: -35°..-110° | Right side: +35°..+110°
    const degRounded = Math.round(fusedYawDeg);
    const absYaw = Math.abs(fusedYawDeg);
    const isTooFast = mp.yawVelocityDegPerSec > 80;

    const detectedAngle = classifyYawDeg(fusedYawDeg, targetAngle, prevAligned);
    const yawOffset = Math.max(-1, Math.min(1, fusedYawDeg / 90));

    const liveSignature =
      mp.landmarkSignature ??
      (ctx
        ? computeFaceSignature(ctx, w, h, {
            x: box.x * w,
            y: box.y * h,
            width: box.width * w,
            height: box.height * h,
          })
        : null);
    const identitySimilarity =
      referenceSignature && liveSignature && referenceSignature.length === liveSignature.length
        ? compareFaceSignatures(referenceSignature, liveSignature)
        : null;

    const decision = buildPoseDecision({
      targetAngle,
      faceCount: fusedFaceCount,
      detectedAngle,
      isCentered,
      centerShiftX,
      brightnessScore,
      sharpnessScore,
      identitySimilarity,
    });

    const fmtDeg = (d: number) => `${d > 0 ? `+${d}` : d}°`;
    let guidedText = decision.guidanceText;
    let overridePopup = decision.popupAlert;
    let isProperFace = decision.isProperFace;
    let isAligned = decision.isAligned;
    let canCapture = decision.canCapture;
    let violation = decision.violation;
    let directionIcon = decision.directionIcon;

    if (mp.faceCount === 1 && violation !== 'IDENTITY_MISMATCH' && violation !== 'POOR_LIGHTING' && violation !== 'OVEREXPOSED' && violation !== 'BLUR_DETECTED') {
      if (isTooFar) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'OFF_CENTER';
        guidedText = 'Move closer to the camera';
        overridePopup = null;
        directionIcon = 'center_focus_strong';
      } else if (isTooClose) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'OFF_CENTER';
        guidedText = 'Step back slightly from camera';
        overridePopup = null;
        directionIcon = 'center_focus_strong';
      } else if (!isCentered && Math.abs(centerShiftY) > 0.36) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'OFF_CENTER';
        guidedText = 'Center your face inside the oval';
        overridePopup = null;
        directionIcon = 'center_focus_strong';
      } else if (absYaw > 115) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'WRONG_ANGLE';
        guidedText = 'Turn back slightly so your side profile is visible';
        overridePopup = `Turned too far (${fmtDeg(degRounded)}) — keep side profile visible`;
        directionIcon = mp.yawDeg < 0 ? 'arrow_forward' : 'arrow_back';
      } else if (Math.abs(mp.pitchDeg) > 35) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'WRONG_ANGLE';
        guidedText = mp.pitchDeg > 0 ? 'Lift chin slightly level' : 'Lower chin slightly level';
        overridePopup = null;
        directionIcon = 'warning';
      } else if (Math.abs(mp.rollDeg) > 32) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'WRONG_ANGLE';
        guidedText = 'Keep head upright & level';
        overridePopup = null;
        directionIcon = 'warning';
      } else if (targetAngle === 'front' && !mp.eyesOpen) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'WRONG_ANGLE';
        guidedText = 'Keep both eyes open & look at camera';
        overridePopup = null;
        directionIcon = 'center_focus_strong';
      } else if (detectedAngle === targetAngle && isCentered && isTooFast) {
        isProperFace = false;
        isAligned = true;
        canCapture = false;
        violation = 'NONE';
        overridePopup = null;
        guidedText = 'Slow down — turn gently';
        directionIcon = 'center_focus_strong';
      } else if (detectedAngle === targetAngle && isCentered) {
        guidedText = 'Perfect! Hold still…';
        isProperFace = true;
        isAligned = true;
        canCapture = true;
        violation = 'NONE';
        overridePopup = null;
        directionIcon = 'check_circle';
      } else if (isCentered) {
        isProperFace = false;
        isAligned = false;
        canCapture = false;
        violation = 'WRONG_ANGLE';
        overridePopup = null;
        if (targetAngle === 'front') {
          guidedText = 'Look directly at the camera';
          directionIcon = mp.yawDeg < 0 ? 'arrow_forward' : 'arrow_back';
        } else if (targetAngle === 'left_full' || targetAngle === 'left') {
          guidedText =
            mp.yawDeg < -16 && mp.yawDeg > -35
              ? 'Turn slightly more left'
              : 'Turn head left until side of face is visible';
          directionIcon = 'arrow_back';
        } else {
          guidedText =
            mp.yawDeg > 16 && mp.yawDeg < 35
              ? 'Turn slightly more right'
              : 'Turn head right until other side is visible';
          directionIcon = 'arrow_forward';
        }
      }
    }

    const acceptanceScore = computeAcceptanceScore({
      faceCount: fusedFaceCount,
      targetAngle,
      yawDeg: fusedYawDeg,
      brightnessScore,
      sharpnessScore,
      isCentered,
      eyesOpen: mp.eyesOpen,
    });

    return {
      faceCount: fusedFaceCount,
      faceDetected: true,
      detectedAngle,
      isCentered,
      yawOffset,
      yawDeg: degRounded,
      modelSource: 'mediapipe',
      fusedModelsLabel: usedNativeCrossCheck
        ? 'MediaPipe + Native'
        : hasProfileFusion
        ? 'MediaPipe + Profile'
        : 'MediaPipe 478-pt',
      confidence: fusedFaceCount === 1 ? 99 : 0,
      brightnessScore,
      sharpnessScore,
      identitySimilarity,
      liveSignature,
      faceBox: box,
      acceptanceScore,
      eyesOpen: mp.eyesOpen,
      isAligned,
      isProperFace,
      canCapture,
      violation,
      popupAlert: overridePopup,
      guidanceText: guidedText,
      directionIcon,
    };
  }

  // Fallback global brightness & sharpness scan (only runs when MediaPipe is unavailable)
  if (ctx) {
    const img = ctx.getImageData(0, 0, w, h).data;
    let lumaSum = 0;
    let edgeSum = 0;
    let prev = 0;
    let cnt = 0;
    for (let i = 0; i < img.length; i += 4 * 16) {
      const l = 0.299 * img[i] + 0.587 * img[i + 1] + 0.114 * img[i + 2];
      lumaSum += l;
      if (cnt > 0) edgeSum += Math.abs(l - prev);
      prev = l;
      cnt++;
    }
    const avgLuma = cnt > 0 ? lumaSum / cnt : 140;
    const avgEdge = cnt > 1 ? edgeSum / (cnt - 1) : 14;
    brightnessScore = Math.min(99, Math.max(8, Math.round((avgLuma / 255) * 100 + 16)));
    sharpnessScore = Math.min(99, Math.max(10, Math.round(32 + Math.min(64, avgEdge * 2.2))));
  }

  // 1. Native Chromium FaceDetector API (strictest hardware/ML face box)
  const nativeDetector = getNativeDetector();
  if (nativeDetector && ctx) {
    try {
      const faces = await nativeDetector.detect(canvas);
      const faceCount = faces.length;
      if (faceCount === 0) {
        const decision = buildPoseDecision({
          targetAngle,
          faceCount: 0,
          detectedAngle: 'none',
          isCentered: false,
          centerShiftX: 0,
          brightnessScore,
          sharpnessScore,
          identitySimilarity: null,
        });
        return {
          faceCount: 0,
          faceDetected: false,
          detectedAngle: 'none',
          isCentered: false,
          yawOffset: 0,
          confidence: 0,
          brightnessScore,
          sharpnessScore,
          identitySimilarity: null,
          liveSignature: null,
          ...decision,
        };
      }

      const primaryFace = faces[0];
      const box = primaryFace.boundingBox;
      const boxCenterX = box.x + box.width / 2;
      const boxCenterY = box.y + box.height / 2;
      const centerShiftX = (boxCenterX - w / 2) / (w / 2);
      const centerShiftY = (boxCenterY - h / 2) / (h / 2);
      const isCentered =
        Math.abs(centerShiftX) <= 0.24 &&
        Math.abs(centerShiftY) <= 0.26 &&
        box.width >= w * 0.18 &&
        box.height >= h * 0.18;

      // Measure face-local brightness & sharpness inside the detected bounding box
      const bx = Math.max(0, Math.floor(box.x));
      const by = Math.max(0, Math.floor(box.y));
      const bw = Math.max(16, Math.min(w - bx, Math.floor(box.width)));
      const bh = Math.max(16, Math.min(h - by, Math.floor(box.height)));
      const boxData = ctx.getImageData(bx, by, bw, bh).data;
      let bLuma = 0;
      let bEdge = 0;
      let bCnt = 0;
      let prevL = 0;
      let leftHalfEnergy = 0;
      let rightHalfEnergy = 0;
      for (let py = 0; py < bh; py += 3) {
        for (let px = 0; px < bw; px += 3) {
          const i = (py * bw + px) * 4;
          const l = 0.299 * boxData[i] + 0.587 * boxData[i + 1] + 0.114 * boxData[i + 2];
          bLuma += l;
          if (bCnt > 0) bEdge += Math.abs(l - prevL);
          prevL = l;
          bCnt++;
          const featureWeight = l < 96 ? 1.4 : 1.0;
          if (px < bw / 2) leftHalfEnergy += featureWeight;
          else rightHalfEnergy += featureWeight;
        }
      }
      if (bCnt > 4) {
        brightnessScore = Math.min(99, Math.max(8, Math.round((bLuma / bCnt / 255) * 100 + 14)));
        sharpnessScore = Math.min(99, Math.max(10, Math.round(30 + Math.min(64, (bEdge / bCnt) * 2.4))));
      }

      // Compute yaw from landmarks (nose + eyes) when available, else internal face symmetry
      let yawOffset =
        ((rightHalfEnergy - leftHalfEnergy) / Math.max(1, leftHalfEnergy + rightHalfEnergy)) * 2.2;
      const nose = primaryFace.landmarks?.find((l) => l.type === 'nose');
      const eyes = primaryFace.landmarks?.filter((l) => l.type === 'eye') ?? [];
      if (nose && nose.locations[0]) {
        const eyeMidX =
          eyes.length >= 2 && eyes[0].locations[0] && eyes[1].locations[0]
            ? (eyes[0].locations[0].x + eyes[1].locations[0].x) / 2
            : boxCenterX;
        yawOffset = (nose.locations[0].x - eyeMidX) / (box.width * 0.42);
      }
      const clampedOffset = Math.max(-1, Math.min(1, yawOffset));
      const estYawDeg = Math.round(clampedOffset * 95);
      const detectedAngle = classifyYawDeg(estYawDeg, targetAngle, prevAligned);

      const liveSignature = computeFaceSignature(ctx, w, h, box);
      const identitySimilarity = referenceSignature
        ? compareFaceSignatures(referenceSignature, liveSignature)
        : null;

      const decision = buildPoseDecision({
        targetAngle,
        faceCount,
        detectedAngle,
        isCentered,
        centerShiftX,
        brightnessScore,
        sharpnessScore,
        identitySimilarity,
      });

      return {
        faceCount,
        faceDetected: true,
        detectedAngle,
        isCentered,
        yawOffset: clampedOffset,
        yawDeg: estYawDeg,
        modelSource: 'native',
        fusedModelsLabel: 'Native + Profile',
        confidence: faceCount === 1 ? 97 : 0,
        brightnessScore,
        sharpnessScore,
        identitySimilarity,
        liveSignature,
        acceptanceScore: computeAcceptanceScore({
          faceCount,
          targetAngle,
          yawDeg: estYawDeg,
          brightnessScore,
          sharpnessScore,
          isCentered,
          eyesOpen: true,
        }),
        eyesOpen: true,
        faceBox: {
          x: box.x / w,
          y: box.y / h,
          width: box.width / w,
          height: box.height / h,
        },
        ...decision,
      };
    } catch {
      // Fall through to strict facial-feature analyzer
    }
  }

  // 2. Universal strict facial-feature & skin-cluster analyzer
  if (!ctx) {
    return {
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
      brightnessScore,
      sharpnessScore,
      identitySimilarity: null,
      liveSignature: null,
    };
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  const cols = 8;
  const colSkinCounts = new Array<number>(cols).fill(0);
  let totalWeight = 0;
  let skinPixels = 0;
  let featurePixels = 0;
  let weightedX = 0;
  let darkPixels = 0;
  let skinMinX = w;
  let skinMaxX = 0;
  let skinMinY = h;
  let skinMaxY = 0;
  let faceLumaSum = 0;
  let faceEdgeSum = 0;
  let prevFaceLuma = 0;

  const xMin = Math.floor(w * 0.12);
  const xMax = Math.floor(w * 0.88);
  const yMin = Math.floor(h * 0.15);
  const yMax = Math.floor(h * 0.8);

  for (let y = yMin; y < yMax; y += 3) {
    for (let x = xMin; x < xMax; x += 3) {
      const idx = (y * w + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      if (luma > 20) {
        // YCbCr chrominance skin model (invariant across lighting & skin tones) + RGB sanity check
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        const isYCbCrSkin = cb >= 76 && cb <= 130 && cr >= 132 && cr <= 176 && r > 55;
        const isRgbSkin = r > 75 && g > 45 && b > 30 && r >= g && r - b > 10;
        const isSkin = isYCbCrSkin || isRgbSkin;
        const isFeature = luma < 94;
        if (isSkin) {
          skinPixels++;
          if (x < skinMinX) skinMinX = x;
          if (x > skinMaxX) skinMaxX = x;
          if (y < skinMinY) skinMinY = y;
          if (y > skinMaxY) skinMaxY = y;
          faceLumaSum += luma;
          if (skinPixels > 1) faceEdgeSum += Math.abs(luma - prevFaceLuma);
          prevFaceLuma = luma;
        }
        if (isFeature) featurePixels++;

        if (isSkin || isFeature) {
          const weight = isFeature ? 1.4 : 1.0;
          totalWeight += weight;
          weightedX += x * weight;
          if (isSkin) {
            const colIdx = Math.min(cols - 1, Math.floor((x / w) * cols));
            colSkinCounts[colIdx]++;
          }
        }
      } else {
        darkPixels++;
      }
    }
  }

  if (skinPixels > 12) {
    brightnessScore = Math.min(99, Math.max(8, Math.round((faceLumaSum / skinPixels / 255) * 100 + 14)));
    sharpnessScore = Math.min(99, Math.max(10, Math.round(30 + Math.min(64, (faceEdgeSum / skinPixels) * 2.4))));
  }

  const sampledPoints = Math.max(1, ((yMax - yMin) / 3) * ((xMax - xMin) / 3));
  const skinRatio = skinPixels / sampledPoints;
  const featureRatio = featurePixels / sampledPoints;

  // Reject blank frames, covered lenses, or flat walls without facial contrast
  const hasRealFaceStructure =
    darkPixels < sampledPoints * 0.8 &&
    skinRatio >= 0.08 &&
    skinRatio <= 0.78 &&
    featureRatio >= 0.03 &&
    totalWeight >= sampledPoints * 0.1;

  if (!hasRealFaceStructure) {
    const decision = buildPoseDecision({
      targetAngle,
      faceCount: 0,
      detectedAngle: 'none',
      isCentered: false,
      centerShiftX: 0,
      brightnessScore,
      sharpnessScore,
      identitySimilarity: null,
    });
    return {
      faceCount: 0,
      faceDetected: false,
      detectedAngle: 'none',
      isCentered: false,
      yawOffset: 0,
      confidence: 0,
      brightnessScore,
      sharpnessScore,
      identitySimilarity: null,
      liveSignature: null,
      ...decision,
    };
  }

  const peakThreshold = Math.max(4, Math.floor(sampledPoints * 0.03));
  let clusters = 0;
  let activeRun = 0;
  let gapRun = 0;
  let inCluster = false;
  for (let c = 0; c < cols; c++) {
    if (colSkinCounts[c] >= peakThreshold) {
      activeRun++;
      gapRun = 0;
      if (!inCluster && activeRun >= 2) {
        clusters++;
        inCluster = true;
      }
    } else if (colSkinCounts[c] <= Math.max(1, Math.floor(peakThreshold * 0.25))) {
      activeRun = 0;
      gapRun++;
      if (gapRun >= 2) {
        inCluster = false;
      }
    }
  }
  const faceCount = Math.max(1, clusters);

  const centroidX = weightedX / totalWeight;
  const centerShiftX = (centroidX - w / 2) / (w / 2);

  // Measure left-vs-right energy relative to the face centroid (not canvas center)
  // so head rotation is detected even if the student is slightly off-center.
  const estBox =
    skinMaxX > skinMinX + 20 && skinMaxY > skinMinY + 20
      ? {
          x: skinMinX,
          y: skinMinY,
          width: skinMaxX - skinMinX,
          height: skinMaxY - skinMinY,
        }
      : {
          x: Math.max(0, Math.floor(centroidX - w * 0.24)),
          y: Math.floor(h * 0.2),
          width: Math.floor(w * 0.48),
          height: Math.floor(h * 0.56),
        };

  let boxLeftEnergy = 0;
  let boxRightEnergy = 0;
  const boxMidX = estBox.x + estBox.width / 2;
  for (let y = estBox.y; y < Math.min(h, estBox.y + estBox.height); y += 4) {
    for (let x = estBox.x; x < Math.min(w, estBox.x + estBox.width); x += 4) {
      const idx = (y * w + x) * 4;
      const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const wt = luma < 94 ? 1.5 : 1.0;
      if (x < boxMidX) boxLeftEnergy += wt;
      else boxRightEnergy += wt;
    }
  }

  const symmetryDiff =
    (boxRightEnergy - boxLeftEnergy) / Math.max(1, boxLeftEnergy + boxRightEnergy);
  const yawOffset = Math.max(-1, Math.min(1, symmetryDiff * 2.1 + centerShiftX * 0.25));
  const estYawDeg = Math.round(yawOffset * 95);
  const isCentered = Math.abs(centerShiftX) <= 0.28;
  const detectedAngle = classifyYawDeg(estYawDeg, targetAngle, prevAligned);

  const liveSignature = computeFaceSignature(ctx, w, h, estBox);
  const identitySimilarity = referenceSignature
    ? compareFaceSignatures(referenceSignature, liveSignature)
    : null;

  const decision = buildPoseDecision({
    targetAngle,
    faceCount,
    detectedAngle,
    isCentered,
    centerShiftX,
    brightnessScore,
    sharpnessScore,
    identitySimilarity,
  });

  return {
    faceCount,
    faceDetected: true,
    detectedAngle,
    isCentered,
    yawOffset,
    yawDeg: estYawDeg,
    modelSource: 'heuristic',
    fusedModelsLabel: 'Profile Heuristic',
    confidence: faceCount === 1 ? 94 : 0,
    brightnessScore,
    sharpnessScore,
    identitySimilarity,
    liveSignature,
    faceBox: {
      x: estBox.x / w,
      y: estBox.y / h,
      width: estBox.width / w,
      height: estBox.height / h,
    },
    acceptanceScore: computeAcceptanceScore({
      faceCount,
      targetAngle,
      yawDeg: estYawDeg,
      brightnessScore,
      sharpnessScore,
      isCentered,
      eyesOpen: true,
    }),
    eyesOpen: true,
    ...decision,
  };
}
