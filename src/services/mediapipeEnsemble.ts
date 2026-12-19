import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export interface MediaPipePoseResult {
  faceCount: number;
  yawDeg: number; // Smoothed: Negative = left (-45°), 0 = front (0°), Positive = right (+45°)
  pitchDeg: number;
  rollDeg: number;
  yawVelocityDegPerSec: number;
  eyesOpen: boolean;
  faceBox?: { x: number; y: number; width: number; height: number };
  landmarkSignature: number[] | null;
}

class OneEuroFilter {
  private minCutOff: number;
  private beta: number;
  private dCutOff: number;
  private xPrev: number;
  private dxPrev = 0;
  private tPrev: number;

  constructor(t0: number, x0: number, minCutOff = 1.0, beta = 0.015, dCutOff = 1.0) {
    this.tPrev = t0;
    this.xPrev = x0;
    this.minCutOff = minCutOff;
    this.beta = beta;
    this.dCutOff = dCutOff;
  }

  private alpha(cutoff: number, dtSec: number): number {
    const tau = 1.0 / (2.0 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / dtSec);
  }

  filter(tMs: number, x: number): { value: number; velocity: number } {
    const dtSec = (tMs - this.tPrev) / 1000;
    if (dtSec <= 0.001) return { value: this.xPrev, velocity: this.dxPrev };
    const aD = this.alpha(this.dCutOff, dtSec);
    const dx = (x - this.xPrev) / dtSec;
    const dxHat = aD * dx + (1.0 - aD) * this.dxPrev;
    const cutoff = this.minCutOff + this.beta * Math.abs(dxHat);
    const a = this.alpha(cutoff, dtSec);
    const xHat = a * x + (1.0 - a) * this.xPrev;
    this.xPrev = xHat;
    this.dxPrev = dxHat;
    this.tPrev = tMs;
    return { value: xHat, velocity: dxHat };
  }
}

let yawFilter: OneEuroFilter | null = null;
let pitchFilter: OneEuroFilter | null = null;
let rollFilter: OneEuroFilter | null = null;

export function resetPoseFilters(): void {
  yawFilter = null;
  pitchFilter = null;
  rollFilter = null;
}

const WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const FACE_LANDMARKER_MODEL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

let landmarkerInstance: FaceLandmarker | null = null;
let loadPromise: Promise<FaceLandmarker | null> | null = null;
let loadFailed = false;
let lastVideoTimestamp = -1;

/**
 * Lazily initializes MediaPipe FaceLandmarker in VIDEO mode (WASM + GPU delegate)
 * so cold start happens once in the background without blocking UI rendering.
 */
export function preloadMediaPipeEnsemble(): Promise<FaceLandmarker | null> {
  if (landmarkerInstance) return Promise.resolve(landmarkerInstance);
  if (loadFailed) return Promise.resolve(null);
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
      const instance = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: FACE_LANDMARKER_MODEL,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numFaces: 2,
        minFaceDetectionConfidence: 0.50,
        minFacePresenceConfidence: 0.42,
        minTrackingConfidence: 0.42,
        outputFacialTransformationMatrixes: true,
      });
      landmarkerInstance = instance;
      return instance;
    } catch {
      // Retry once with CPU delegate if WebGL/GPU delegate is unavailable
      try {
        const vision = await FilesetResolver.forVisionTasks(WASM_CDN);
        const cpuInstance = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: FACE_LANDMARKER_MODEL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numFaces: 2,
          minFaceDetectionConfidence: 0.50,
          minFacePresenceConfidence: 0.42,
          minTrackingConfidence: 0.42,
          outputFacialTransformationMatrixes: true,
        });
        landmarkerInstance = cpuInstance;
        return cpuInstance;
      } catch {
        loadFailed = true;
        return null;
      }
    }
  })();

  return loadPromise;
}

export function isMediaPipeReady(): boolean {
  return landmarkerInstance !== null;
}

/**
 * Extracts a scale- and translation-invariant geometric ratio vector from key
 * 3D facial landmarks (eyes, nose bridge/tip, cheekbones, mouth, chin) for fast
 * same-student identity verification across -30°, 0°, and +30° poses.
 */
function extractGeometricSignature(
  landmarks: Array<{ x: number; y: number; z: number }>
): number[] | null {
  if (landmarks.length < 468) return null;
  const dist = (aIdx: number, bIdx: number) => {
    const a = landmarks[aIdx];
    const b = landmarks[bIdx];
    if (!a || !b) return 0;
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    const dz = (a.z - b.z) * 0.5;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  };

  // Inter-ocular outer width (left outer 33 <-> right outer 263) normalizes scale
  const iod = Math.max(0.01, dist(33, 263));
  const raw = [
    dist(133, 362) / iod, // inner eye distance
    dist(1, 168) / iod,   // nose length (bridge 168 -> tip 1)
    dist(61, 291) / iod,  // mouth width
    dist(1, 152) / iod,   // nose tip to chin (152)
    dist(234, 454) / iod, // cheek width
    dist(10, 152) / iod,  // face height (forehead 10 -> chin 152)
    dist(33, 61) / iod,   // left eye outer to left mouth
    dist(263, 291) / iod, // right eye outer to right mouth
  ];
  const norm = Math.sqrt(raw.reduce((s, v) => s + v * v, 0)) || 1;
  return raw.map((v) => Number((v / norm).toFixed(4)));
}

/**
 * Runs real-time MediaPipe FaceLandmarker inference on the lightweight analysis canvas.
 * Returns null while the WASM/model is still loading so the caller uses instant fallback.
 */
export function detectWithMediaPipe(
  canvas: HTMLCanvasElement
): MediaPipePoseResult | null {
  if (!landmarkerInstance) {
    void preloadMediaPipeEnsemble();
    return null;
  }

  try {
    const nowMs = Math.max(lastVideoTimestamp + 1, Math.round(performance.now()));
    lastVideoTimestamp = nowMs;

    const results = landmarkerInstance.detectForVideo(canvas, nowMs);
    const faceCount = results.faceLandmarks?.length ?? 0;
    if (faceCount === 0) {
      resetPoseFilters();
      return {
        faceCount: 0,
        yawDeg: 0,
        pitchDeg: 0,
        rollDeg: 0,
        yawVelocityDegPerSec: 0,
        eyesOpen: true,
        landmarkSignature: null,
      };
    }

    const landmarks = results.faceLandmarks[0];
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (let i = 0; i < landmarks.length; i += 2) {
      const lm = landmarks[i];
      if (lm.x < minX) minX = lm.x;
      if (lm.x > maxX) maxX = lm.x;
      if (lm.y < minY) minY = lm.y;
      if (lm.y > maxY) maxY = lm.y;
    }

    let yawDeg = 0;
    let pitchDeg = 0;
    let rollDeg = 0;

    const mat = results.facialTransformationMatrixes?.[0]?.data;
    if (mat && mat.length >= 12) {
      // Column-major 4x4 matrix from MediaPipe: R is upper-left 3x3
      const r02 = mat[8];
      const r12 = mat[9];
      const r20 = mat[2];
      const r21 = mat[6];
      const r22 = mat[10];

      // Yaw around Y axis (turning head left/right)
      const yawRad = Math.atan2(r02, r22);
      const pitchRad = Math.asin(Math.max(-1, Math.min(1, -r12)));
      const rollRad = Math.atan2(r21, r20);

      yawDeg = Number(((yawRad * 180) / Math.PI).toFixed(1));
      pitchDeg = Number(((pitchRad * 180) / Math.PI).toFixed(1));
      rollDeg = Number(((rollRad * 180) / Math.PI).toFixed(1));
    } else if (landmarks.length >= 468) {
      // Geometric nose-to-cheek ratio fallback if matrix absent
      const nose = landmarks[1];
      const leftCheek = landmarks[234];
      const rightCheek = landmarks[454];
      const midX = (leftCheek.x + rightCheek.x) / 2;
      const halfSpan = Math.max(0.05, Math.abs(rightCheek.x - leftCheek.x) / 2);
      yawDeg = Number((((nose.x - midX) / halfSpan) * 85).toFixed(1));
    }

    if (!yawFilter) {
      yawFilter = new OneEuroFilter(nowMs, yawDeg, 1.2, 0.025, 1.0);
      pitchFilter = new OneEuroFilter(nowMs, pitchDeg, 1.2, 0.018, 1.0);
      rollFilter = new OneEuroFilter(nowMs, rollDeg, 1.2, 0.018, 1.0);
    }
    const yOut = yawFilter.filter(nowMs, yawDeg);
    const pOut = pitchFilter!.filter(nowMs, pitchDeg);
    const rOut = rollFilter!.filter(nowMs, rollDeg);

    // Lightweight Eye Aspect Ratio (EAR) check using existing 478 landmarks
    let eyesOpen = true;
    if (landmarks.length >= 468) {
      const d2 = (a: number, b: number) => {
        const p1 = landmarks[a];
        const p2 = landmarks[b];
        if (!p1 || !p2) return 0;
        return Math.hypot(p1.x - p2.x, p1.y - p2.y);
      };
      const leftEar = d2(159, 145) / Math.max(0.005, d2(33, 133));
      const rightEar = d2(386, 374) / Math.max(0.005, d2(362, 263));
      eyesOpen = (leftEar + rightEar) / 2 >= 0.13;
    }

    return {
      faceCount,
      yawDeg: Number(yOut.value.toFixed(1)),
      pitchDeg: Number(pOut.value.toFixed(1)),
      rollDeg: Number(rOut.value.toFixed(1)),
      yawVelocityDegPerSec: Number(Math.abs(yOut.velocity).toFixed(1)),
      eyesOpen,
      faceBox: {
        x: Math.max(0, minX),
        y: Math.max(0, minY),
        width: Math.max(0.05, Math.min(1, maxX - minX)),
        height: Math.max(0.05, Math.min(1, maxY - minY)),
      },
      landmarkSignature: extractGeometricSignature(landmarks),
    };
  } catch {
    return null;
  }
}
