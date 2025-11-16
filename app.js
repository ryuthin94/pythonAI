/**
 * Face Training Assistant - Main Application
 *
 * Features:
 * - Real-time face detection with MediaPipe
 * - Mouth open/close detection for training
 * - Head direction tracking
 * - Hand gesture controls (5 fingers = enable diag, 10 = disable)
 * - Local storage for tracking progress
 * - Mobile responsive
 */

// Global state
let faceMesh, hands, camera;
let diagActive = false;
let isRunning = false;

// Calibration state
let calibratedMax = null;
let requiredFraction = 0.85;
let isCalibrating = false;
let calibrationSamples = [];
let calibrationStartTime = null;
const CALIBRATION_DURATION = 3000; // 3 seconds in milliseconds
const FIXED_THRESHOLD = 0.35; // fallback if not calibrated
const MOUTH_SMOOTHING_WINDOW = 5;
let mouthRatioWindow = [];

// Statistics tracking
let stats = {
  totalSessions: 0,
  sessionStartTime: null,
  sessionDuration: 0,
  mouthOpens: 0,
  sessionOpens: 0,
  bestStreak: 0,
  currentStreak: 0,
  leftTurns: 0,
  rightTurns: 0,
  centerTime: 0,
  lastDirection: "CENTER",
  lastMouthState: false,
};

// Check and show mourning modal on first visit
function checkMourningModal() {
  const hasSeenModal = localStorage.getItem("hasSeenMourningModal");
  if (!hasSeenModal) {
    const modal = document.getElementById("mourning-modal");
    modal.classList.add("show");

    // Close button handler
    document
      .getElementById("mourning-close-btn")
      .addEventListener("click", () => {
        modal.classList.remove("show");
        localStorage.setItem("hasSeenMourningModal", "true");
      });
  }
}

// Load saved stats from localStorage
function loadStats() {
  const saved = localStorage.getItem("faceTrainingStats");
  if (saved) {
    const savedStats = JSON.parse(saved);
    stats.totalSessions = savedStats.totalSessions || 0;
    stats.mouthOpens = savedStats.mouthOpens || 0;
    stats.bestStreak = savedStats.bestStreak || 0;
    stats.leftTurns = savedStats.leftTurns || 0;
    stats.rightTurns = savedStats.rightTurns || 0;
    updateStatsDisplay();
  }
}

// Save stats to localStorage
function saveStats() {
  localStorage.setItem(
    "faceTrainingStats",
    JSON.stringify({
      totalSessions: stats.totalSessions,
      mouthOpens: stats.mouthOpens,
      bestStreak: stats.bestStreak,
      leftTurns: stats.leftTurns,
      rightTurns: stats.rightTurns,
    })
  );
}

// Update UI display
function updateStatsDisplay() {
  document.getElementById("total-sessions").textContent = stats.totalSessions;
  document.getElementById("mouth-opens").textContent = stats.mouthOpens;
  document.getElementById("session-opens").textContent = stats.sessionOpens;
  document.getElementById("best-streak").textContent = stats.bestStreak;
  document.getElementById("left-count").textContent = stats.leftTurns;
  document.getElementById("right-count").textContent = stats.rightTurns;
  document.getElementById("center-time").textContent =
    Math.floor(stats.centerTime) + "s";
}

// Update session timer
function updateSessionTimer() {
  if (stats.sessionStartTime) {
    const duration = Math.floor((Date.now() - stats.sessionStartTime) / 1000);
    const minutes = Math.floor(duration / 60);
    const seconds = duration % 60;
    document.getElementById("session-time").textContent = `${String(
      minutes
    ).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
}

// Face mesh landmark indices
const FACE_POINTS = [1, 33, 61, 199, 263]; // For diagnostic visualization

// Get head direction from landmarks
function getDirection(landmarks) {
  const nose = landmarks[1];
  const leftCheek = landmarks[234];
  const rightCheek = landmarks[454];

  if (nose.x < leftCheek.x) return "LEFT";
  if (nose.x > rightCheek.x) return "RIGHT";
  return "CENTER";
}

// Check if mouth is open (with calibration support)
function isMouthOpen(landmarks, width, height) {
  const upperLip = landmarks[13];
  const lowerLip = landmarks[14];
  const leftMouth = landmarks[61];
  const rightMouth = landmarks[291];

  const vertical = Math.hypot(
    (upperLip.x - lowerLip.x) * width,
    (upperLip.y - lowerLip.y) * height
  );
  const horizontal = Math.hypot(
    (leftMouth.x - rightMouth.x) * width,
    (leftMouth.y - rightMouth.y) * height
  );

  if (horizontal === 0) return false;

  const ratio = vertical / horizontal;

  // Add to smoothing window
  mouthRatioWindow.push(ratio);
  if (mouthRatioWindow.length > MOUTH_SMOOTHING_WINDOW) {
    mouthRatioWindow.shift();
  }

  // Use average for stability
  const avgRatio =
    mouthRatioWindow.reduce((a, b) => a + b, 0) / mouthRatioWindow.length;

  // Use calibrated threshold if available, otherwise fixed
  if (calibratedMax !== null) {
    return avgRatio >= calibratedMax * requiredFraction;
  } else {
    return avgRatio > FIXED_THRESHOLD;
  }
}

// Get raw mouth ratio for calibration
function getMouthRatio(landmarks, width, height) {
  const upperLip = landmarks[13];
  const lowerLip = landmarks[14];
  const leftMouth = landmarks[61];
  const rightMouth = landmarks[291];

  const vertical = Math.hypot(
    (upperLip.x - lowerLip.x) * width,
    (upperLip.y - lowerLip.y) * height
  );
  const horizontal = Math.hypot(
    (leftMouth.x - rightMouth.x) * width,
    (leftMouth.y - rightMouth.y) * height
  );

  if (horizontal === 0) return null;
  return vertical / horizontal;
}

// Count extended fingers
function countExtendedFingers(landmarks, handedness) {
  const fingerTips = [8, 12, 16, 20];
  const fingerPips = [6, 10, 14, 18];
  let raised = 0;

  // Check 4 fingers
  for (let i = 0; i < fingerTips.length; i++) {
    if (landmarks[fingerTips[i]].y < landmarks[fingerPips[i]].y) {
      raised++;
    }
  }

  // Check thumb
  const thumbTip = landmarks[4];
  const thumbIp = landmarks[3];

  if (handedness === "Right") {
    if (thumbTip.x > thumbIp.x) raised++;
  } else {
    if (thumbTip.x < thumbIp.x) raised++;
  }

  return raised;
}

// Draw on canvas
function drawResults(results, handResults) {
  const video = document.getElementById("webcam");
  const canvas = document.getElementById("output-canvas");
  const ctx = canvas.getContext("2d");

  // Ensure video has valid dimensions
  if (!video.videoWidth || !video.videoHeight) {
    return;
  }

  // Set canvas size to match video (only if dimensions changed)
  if (
    canvas.width !== video.videoWidth ||
    canvas.height !== video.videoHeight
  ) {
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
  }

  // Draw video frame (mirrored for natural view)
  ctx.save();
  ctx.scale(-1, 1);
  ctx.translate(-canvas.width, 0);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.restore();

  const width = canvas.width;
  const height = canvas.height;

  let direction = null;
  let mouthOpen = false;
  let faceLandmarks = null;

  // Process hand gestures
  let totalFingers = 0;
  let handWithFive = false;

  if (handResults && handResults.multiHandLandmarks) {
    for (let i = 0; i < handResults.multiHandLandmarks.length; i++) {
      const landmarks = handResults.multiHandLandmarks[i];
      const handedness = handResults.multiHandedness[i].label;
      const fingers = countExtendedFingers(landmarks, handedness);
      totalFingers += fingers;
      if (fingers >= 5) handWithFive = true;
    }
  }

  // Update diagnostic mode
  if (handWithFive) diagActive = true;
  if (totalFingers >= 10) diagActive = false;

  // Process face
  if (results.multiFaceLandmarks && results.multiFaceLandmarks.length > 0) {
    faceLandmarks = results.multiFaceLandmarks[0];

    // Get direction and mouth state
    direction = getDirection(faceLandmarks);
    mouthOpen = isMouthOpen(faceLandmarks, width, height);

    // Calibration mode: collect samples
    if (isCalibrating) {
      const ratio = getMouthRatio(faceLandmarks, width, height);
      if (ratio !== null) {
        calibrationSamples.push(ratio);
      }

      const elapsed = Date.now() - calibrationStartTime;
      const progress = elapsed / CALIBRATION_DURATION;

      // Draw calibration HUD
      ctx.fillStyle = "rgba(40, 40, 40, 0.8)";
      ctx.fillRect(width - 240, 10, 220, 60);
      ctx.fillStyle = "#fff";
      ctx.font = "14px Arial";
      ctx.fillText(
        `Calibrating: ${calibrationSamples.length} samples`,
        width - 230,
        30
      );
      ctx.fillText(`${(progress * 100).toFixed(0)}%`, width - 230, 50);

      // Progress bar
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(width - 230, 55, 200 * progress, 10);

      if (elapsed >= CALIBRATION_DURATION) {
        finishCalibration();
      }
    }

    // Track statistics
    if (direction !== stats.lastDirection) {
      if (direction === "LEFT") stats.leftTurns++;
      if (direction === "RIGHT") stats.rightTurns++;
      stats.lastDirection = direction;
    }

    if (direction === "CENTER") {
      stats.centerTime += 0.1; // Approximate frame time
    }

    if (mouthOpen && !stats.lastMouthState) {
      stats.mouthOpens++;
      stats.sessionOpens++;
      stats.currentStreak++;
      if (stats.currentStreak > stats.bestStreak) {
        stats.bestStreak = stats.currentStreak;
      }
      updateStatsDisplay();
      saveStats();
    } else if (!mouthOpen && stats.lastMouthState) {
      stats.currentStreak = 0;
    }
    stats.lastMouthState = mouthOpen;

    // Draw bounding box
    const xs = faceLandmarks.map((lm) => lm.x);
    const ys = faceLandmarks.map((lm) => lm.y);
    const xMin = Math.max(0, Math.min(...xs) * width);
    const xMax = Math.min(width, Math.max(...xs) * width);
    const yMin = Math.max(0, Math.min(...ys) * height);
    const yMax = Math.min(height, Math.max(...ys) * height);

    // Mirror the x-coordinates for the bounding box (since video is flipped)
    const mirroredXMin = width - xMax;
    const mirroredXMax = width - xMin;

    // Color based on mouth state: Green if open, Red if closed
    ctx.strokeStyle = mouthOpen ? "#00FF00" : "#FF0000";
    ctx.lineWidth = 3;
    ctx.strokeRect(
      mirroredXMin,
      yMin,
      mirroredXMax - mirroredXMin,
      yMax - yMin
    );

    // Draw diagnostic dots if active
    if (diagActive) {
      ctx.fillStyle = "#FF0000";
      for (const idx of FACE_POINTS) {
        const lm = faceLandmarks[idx];
        // Mirror the x-coordinate for dots too
        const mirroredX = width - lm.x * width;
        ctx.beginPath();
        ctx.arc(mirroredX, lm.y * height, 4, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }

  // Update status displays
  document.getElementById("direction-status").textContent = direction || "-";
  document.getElementById("mouth-status").textContent = mouthOpen
    ? "✅ OPEN"
    : "❌ CLOSED";
  document.getElementById("mode-status").textContent = diagActive
    ? "🔍 Diagnostic"
    : "Normal";
  document.getElementById("mode-status").style.color = diagActive
    ? "#f56565"
    : "#48bb78";
}

// Initialize MediaPipe Face Mesh
function initializeFaceMesh() {
  faceMesh = new FaceMesh({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`;
    },
  });

  faceMesh.setOptions({
    maxNumFaces: 1,
    refineLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  faceMesh.onResults(onFaceResults);
}

// Initialize MediaPipe Hands
function initializeHands() {
  hands = new Hands({
    locateFile: (file) => {
      return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
    },
  });

  hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });

  hands.onResults(onHandResults);
}

let handResultsCache = null;

function onHandResults(results) {
  handResultsCache = results;
}

function onFaceResults(results) {
  drawResults(results, handResultsCache);
}

// Start camera
async function startCamera() {
  const video = document.getElementById("webcam");
  const canvas = document.getElementById("output-canvas");
  const ctx = canvas.getContext("2d");

  try {
    console.log("Initializing MediaPipe models...");

    // Initialize MediaPipe first
    initializeFaceMesh();
    initializeHands();

    // Small delay to ensure models start loading
    await new Promise((resolve) => setTimeout(resolve, 500));

    console.log("Requesting camera access...");

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    });

    console.log("Camera access granted, starting video...");

    video.srcObject = stream;

    // Wait for video to be fully ready
    await new Promise((resolve) => {
      video.onloadedmetadata = () => {
        console.log(
          `Video dimensions: ${video.videoWidth}x${video.videoHeight}`
        );
        video.play();
        resolve();
      };
    });

    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    console.log("Camera started successfully!");

    // Start session
    stats.sessionStartTime = Date.now();
    stats.totalSessions++;
    stats.sessionOpens = 0;
    saveStats();
    updateStatsDisplay();

    // Update UI
    isRunning = true;
    document.getElementById("start-btn").textContent = "Stop Camera";
    document.getElementById("start-btn").classList.remove("btn-primary");
    document.getElementById("start-btn").classList.add("btn-danger");
    document.getElementById("toggle-diag-btn").disabled = false;
    document.getElementById("calibrate-btn").disabled = false;

    // Start processing loop
    console.log("Starting frame processing...");
    processFrame();

    // Start timer
    setInterval(updateSessionTimer, 1000);
  } catch (error) {
    console.error("Error accessing camera:", error);
    alert(
      "Could not access camera. Please ensure camera permissions are granted and reload the page."
    );
  }
}

// Process each frame
async function processFrame() {
  if (!isRunning) return;

  const video = document.getElementById("webcam");

  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    try {
      await faceMesh.send({ image: video });
      await hands.send({ image: video });
    } catch (error) {
      console.error("Error processing frame:", error);
    }
  }

  requestAnimationFrame(processFrame);
}

// Stop camera
function stopCamera() {
  const video = document.getElementById("webcam");
  const stream = video.srcObject;

  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  }

  isRunning = false;
  stats.sessionStartTime = null;

  document.getElementById("start-btn").textContent = "Start Camera";
  document.getElementById("start-btn").classList.remove("btn-danger");
  document.getElementById("start-btn").classList.add("btn-primary");
  document.getElementById("toggle-diag-btn").disabled = true;
  document.getElementById("calibrate-btn").disabled = true;

  saveStats();
}

// Calibration functions
function loadCalibration() {
  const saved = localStorage.getItem("mouthCalibration");
  if (saved) {
    const data = JSON.parse(saved);
    calibratedMax = data.calibratedMax || null;
    requiredFraction = data.requiredFraction || 0.85;
    updateCalibrationDisplay();
  }
}

function saveCalibration() {
  localStorage.setItem(
    "mouthCalibration",
    JSON.stringify({
      calibratedMax,
      requiredFraction,
    })
  );
  updateCalibrationDisplay();
}

function updateCalibrationDisplay() {
  const statusEl = document.getElementById("calibration-status");
  const thresholdEl = document.getElementById("threshold-value");

  if (calibratedMax !== null) {
    statusEl.textContent = `Calibrated (Max: ${calibratedMax.toFixed(3)})`;
    statusEl.style.color = "#10b981"; // Green
  } else {
    statusEl.textContent = "Not Calibrated";
    statusEl.style.color = "#ef4444"; // Red
  }

  thresholdEl.textContent = `${Math.round(requiredFraction * 100)}%`;
}

function startCalibration() {
  if (!isRunning) {
    alert("Please start the camera first!");
    return;
  }

  isCalibrating = true;
  calibrationSamples = [];
  calibrationStartTime = Date.now();

  document.getElementById("calibrate-btn").disabled = true;
  document.getElementById("calibrate-btn").textContent = "Calibrating...";

  console.log("Calibration started - open your mouth wide!");
}

function finishCalibration() {
  if (calibrationSamples.length === 0) {
    alert("No samples collected during calibration!");
    resetCalibrationState();
    return;
  }

  // Calculate 90th percentile for robust max
  calibrationSamples.sort((a, b) => a - b);
  const index = Math.floor(calibrationSamples.length * 0.9);
  calibratedMax = calibrationSamples[index];

  saveCalibration();
  console.log(
    `Calibration complete! Max: ${calibratedMax.toFixed(3)}, Samples: ${
      calibrationSamples.length
    }`
  );
  alert(
    `Calibration complete!\nMax opening: ${calibratedMax.toFixed(
      3
    )}\nSamples: ${calibrationSamples.length}`
  );

  resetCalibrationState();
}

function resetCalibrationState() {
  isCalibrating = false;
  calibrationSamples = [];
  calibrationStartTime = null;
  document.getElementById("calibrate-btn").disabled = false;
  document.getElementById("calibrate-btn").textContent = "Calibrate Mouth (3s)";
}

function resetCalibration() {
  if (
    confirm(
      "Are you sure you want to reset calibration? You'll need to calibrate again."
    )
  ) {
    calibratedMax = null;
    requiredFraction = 0.85;
    mouthRatioWindow = [];
    localStorage.removeItem("mouthCalibration");
    updateCalibrationDisplay();
    console.log("Calibration reset");
  }
}

function adjustThreshold(delta) {
  requiredFraction = Math.max(0.5, Math.min(1.0, requiredFraction + delta));
  saveCalibration();
  console.log(`Threshold adjusted to ${Math.round(requiredFraction * 100)}%`);
}

// Event listeners
document.getElementById("start-btn").addEventListener("click", () => {
  if (isRunning) {
    stopCamera();
  } else {
    startCamera();
  }
});

document.getElementById("toggle-diag-btn").addEventListener("click", () => {
  diagActive = !diagActive;
});

document.getElementById("reset-stats-btn").addEventListener("click", () => {
  if (confirm("Are you sure you want to reset all statistics?")) {
    localStorage.removeItem("faceTrainingStats");
    stats = {
      totalSessions: 0,
      sessionStartTime: stats.sessionStartTime,
      sessionDuration: 0,
      mouthOpens: 0,
      sessionOpens: 0,
      bestStreak: 0,
      currentStreak: 0,
      leftTurns: 0,
      rightTurns: 0,
      centerTime: 0,
      lastDirection: "CENTER",
      lastMouthState: false,
    };
    updateStatsDisplay();
  }
});

// Calibration event listeners
document.getElementById("calibrate-btn").addEventListener("click", () => {
  startCalibration();
});

document.getElementById("reset-calibration").addEventListener("click", () => {
  resetCalibration();
});

document.getElementById("increase-threshold").addEventListener("click", () => {
  adjustThreshold(0.05);
});

document.getElementById("decrease-threshold").addEventListener("click", () => {
  adjustThreshold(-0.05);
});

// Initialize on load
checkMourningModal();
loadCalibration();
loadStats();
updateStatsDisplay();
