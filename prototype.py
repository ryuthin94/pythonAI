"""
 - Key controls:
     q : quit
     d : toggle diagnostic mode
     s : save a screenshot
     c : start a multi-frame calibration (3s by default)
     r : reset/remove saved calibration
     + : increase required fraction (stricter)
     - : decrease required fraction (looser)
"""

import math
import os
import time
import json
from collections import deque
from datetime import datetime

import cv2
import mediapipe as mp

# ---- Configurable parameters ----
CALIBRATION_DURATION = 3.0         # seconds to record for calibration
CALIBRATION_PERCENTILE = 0.90      # percentile used to select robust "max" (90th percentile)
CALIBRATED_MAX_FRACTION = 0.85    # default fraction of calibrated max required to consider "max open"
FIXED_MAX_OPEN_THRESHOLD = 0.60   # fallback fixed threshold if not calibrated
MOUTH_SMOOTHING_WINDOW = 5        # moving-average window for mouth ratio
SUSTAIN_FRAMES_REQUIRED = 6       # how many consecutive frames meet threshold to flip to green
CALIBRATION_SAVE_PATH = "mouth_calibration.json"

# visualization & behavior
MIRROR_DISPLAY = True
DEACTIVATE_FINGERS = 10

# Colors (BGR)
COLOR_BOX_MOUTH_MAX = (0, 255, 0)
COLOR_BOX_MOUTH_OTHER = (0, 0, 255)
COLOR_BOX_FALLBACK = (255, 0, 0)
COLOR_TEXT = (230, 230, 230)
COLOR_HUD_BG = (40, 40, 40)
COLOR_HUD_BAR = (60, 180, 75)

# -------------------------------

os.environ["GLOG_minloglevel"] = "2"

profile_cascade_path = cv2.data.haarcascades + "haarcascade_profileface.xml"
profile_cascade = cv2.CascadeClassifier(profile_cascade_path)
if profile_cascade.empty():
    raise RuntimeError(f"Failed to load Haar cascade at: {profile_cascade_path}")

mp_face_mesh = mp.solutions.face_mesh
mp_hands = mp.solutions.hands

FACE_POINTS = [1, 33, 61, 199, 263]


def save_calibration(value, path=CALIBRATION_SAVE_PATH):
    try:
        with open(path, "w") as f:
            json.dump({"calibrated_max": value, "timestamp": time.time()}, f)
    except Exception as e:
        print("Failed to save calibration:", e)


def load_calibration(path=CALIBRATION_SAVE_PATH):
    if not os.path.exists(path):
        return None
    try:
        with open(path, "r") as f:
            data = json.load(f)
            return float(data.get("calibrated_max"))
    except Exception:
        return None


def percentile(data, p):
    """Simple percentile implementation (p in [0,1])."""
    if not data:
        return None
    s = sorted(data)
    n = len(s)
    if n == 1:
        return s[0]
    # linear interpolation
    pos = p * (n - 1)
    lo = int(math.floor(pos))
    hi = int(math.ceil(pos))
    if lo == hi:
        return s[lo]
    frac = pos - lo
    return s[lo] * (1 - frac) + s[hi] * frac


def get_mouth_ratio(landmarks, frame_w, frame_h):
    """Return vertical/horizontal mouth ratio or None if not computable."""
    try:
        upper_lip = landmarks[13]
        lower_lip = landmarks[14]
        left_mouth = landmarks[61]
        right_mouth = landmarks[291]

        vertical = math.hypot((upper_lip.x - lower_lip.x) * frame_w,
                              (upper_lip.y - lower_lip.y) * frame_h)
        horizontal = math.hypot((left_mouth.x - right_mouth.x) * frame_w,
                                (left_mouth.y - right_mouth.y) * frame_h)
        if horizontal <= 1e-6:
            return None
        return vertical / horizontal
    except Exception:
        return None


def count_extended_fingers(hand_landmarks, hand_label):
    finger_tips = [8, 12, 16, 20]
    finger_pips = [6, 10, 14, 18]
    raised = 0
    try:
        for tip, pip in zip(finger_tips, finger_pips):
            if hand_landmarks.landmark[tip].y < hand_landmarks.landmark[pip].y:
                raised += 1
        thumb_tip = hand_landmarks.landmark[4]
        thumb_ip = hand_landmarks.landmark[3]
        if hand_label == "Right":
            if thumb_tip.x > thumb_ip.x:
                raised += 1
        else:
            if thumb_tip.x < thumb_ip.x:
                raised += 1
    except Exception:
        pass
    return raised


def draw_face_dots(frame, landmarks, frame_w, frame_h):
    for idx in FACE_POINTS:
        try:
            lm = landmarks[idx]
            x = int(lm.x * frame_w)
            y = int(lm.y * frame_h)
            cv2.circle(frame, (x, y), 4, (0, 0, 255), -1)
        except Exception:
            pass


def draw_hud_calibration(frame, progress, samples_collected, duration, pct_done):
    """Draw a small HUD at the top-right showing calibration progress."""
    h, w, _ = frame.shape
    bar_w = 220
    bar_h = 18
    x0 = w - bar_w - 20
    y0 = 18
    # background
    cv2.rectangle(frame, (x0, y0), (x0 + bar_w, y0 + bar_h), COLOR_HUD_BG, -1)
    # fill
    filled = int(bar_w * pct_done)
    cv2.rectangle(frame, (x0, y0), (x0 + filled, y0 + bar_h), COLOR_HUD_BAR, -1)
    cv2.putText(frame, f"Calibrating: {samples_collected} samples", (x0, y0 - 6),
                cv2.FONT_HERSHEY_SIMPLEX, 0.5, COLOR_TEXT, 1)
    cv2.putText(frame, f"{progress:.1f}s / {duration:.1f}s", (x0, y0 + bar_h + 16),
                cv2.FONT_HERSHEY_SIMPLEX, 0.45, COLOR_TEXT, 1)


def main(camera_index=0):
    cap = cv2.VideoCapture(camera_index, cv2.CAP_DSHOW)
    if not cap.isOpened():
        raise RuntimeError(f"Cannot open camera index {camera_index}")

    # Load saved calibration if present
    calibrated_max = load_calibration()

    diag_active = False
    mouth_window = deque(maxlen=MOUTH_SMOOTHING_WINDOW)

    # calibration state
    calibrating = False
    calib_start = 0.0
    calib_samples = []

    # sustain counter for max-open recognition
    sustain_counter = 0
    required_fraction = CALIBRATED_MAX_FRACTION

    prev_time = time.time()
    fps = 0.0

    with mp_face_mesh.FaceMesh(
        max_num_faces=1,
        refine_landmarks=True,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5) as face_mesh, mp_hands.Hands(
            max_num_hands=2,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5) as hands:

        print("Controls: q=quit, d=toggle diag, s=save screenshot, c=calibrate (3s), r=reset cal, +/- adjust fraction")
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if MIRROR_DISPLAY:
                frame = cv2.flip(frame, 1)

            frame_h, frame_w, _ = frame.shape
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)

            frame_rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            frame_rgb.flags.writeable = False
            results = face_mesh.process(frame_rgb)
            hand_results = hands.process(frame_rgb)
            frame_rgb.flags.writeable = True

            detected = False
            face_landmarks = None
            direction = None
            mouth_current_ratio = None
            mouth_open_basic = None
            mouth_max_open = False

            # Gesture control: detect open hands
            total_fingers = 0
            hand_with_five = False
            if hand_results and hand_results.multi_hand_landmarks:
                handedness_list = hand_results.multi_handedness or []
                for hand_landmarks, handedness in zip(hand_results.multi_hand_landmarks, handedness_list):
                    hand_label = handedness.classification[0].label if handedness and handedness.classification else "Unknown"
                    fingers = count_extended_fingers(hand_landmarks, hand_label)
                    total_fingers += fingers
                    if fingers >= 5:
                        hand_with_five = True
            if hand_with_five:
                diag_active = True
            if total_fingers >= DEACTIVATE_FINGERS:
                diag_active = False

            # FaceMesh primary detection
            if results and results.multi_face_landmarks:
                detected = True
                face_landmarks = results.multi_face_landmarks[0].landmark

                # direction estimation (adaptive)
                nose = face_landmarks[1]
                left_cheek = face_landmarks[234]
                right_cheek = face_landmarks[454]
                mid_x = (left_cheek.x + right_cheek.x) / 2.0
                cheek_dist = abs(left_cheek.x - right_cheek.x)
                threshold = max(0.02, 0.18 * cheek_dist)
                offset = nose.x - mid_x
                if offset < -threshold:
                    direction = "LEFT"
                elif offset > threshold:
                    direction = "RIGHT"
                else:
                    direction = "CENTER"

                # mouth ratio
                mouth_current_ratio = get_mouth_ratio(face_landmarks, frame_w, frame_h)
                if mouth_current_ratio is not None:
                    mouth_window.append(mouth_current_ratio)
                    # moving average smoothing
                    smoothed = sum(mouth_window) / len(mouth_window)
                    mouth_open_basic = smoothed > 0.35  # basic open detection (visual)
                    # if calibrating, record the smoothed ratio
                    if calibrating:
                        calib_samples.append(smoothed)

                    # Determine "max open" if we have a calibration or fallback
                    if calibrated_max and calibrated_max > 1e-6:
                        threshold_value = calibrated_max * required_fraction
                        if smoothed >= threshold_value:
                            sustain_counter += 1
                        else:
                            sustain_counter = 0
                        mouth_max_open = sustain_counter >= SUSTAIN_FRAMES_REQUIRED
                    else:
                        # fallback absolute check
                        if smoothed >= FIXED_MAX_OPEN_THRESHOLD:
                            sustain_counter += 1
                        else:
                            sustain_counter = 0
                        mouth_max_open = sustain_counter >= SUSTAIN_FRAMES_REQUIRED

                # bounding box from landmarks
                xs = [lm.x for lm in face_landmarks]
                ys = [lm.y for lm in face_landmarks]
                x_min = max(0, int(min(xs) * frame_w))
                x_max = min(frame_w - 1, int(max(xs) * frame_w))
                y_min = max(0, int(min(ys) * frame_h))
                y_max = min(frame_h - 1, int(max(ys) * frame_h))

                box_color = COLOR_BOX_MOUTH_MAX if mouth_max_open else COLOR_BOX_MOUTH_OTHER
                cv2.rectangle(frame, (x_min, y_min), (x_max, y_max), box_color, 2)

            else:
                # fallback to side-profile cascade
                side_faces = profile_cascade.detectMultiScale(gray, scaleFactor=1.3, minNeighbors=5)
                if len(side_faces) > 0:
                    detected = True
                    x, y, box_w, box_h = side_faces[0]
                    if x + box_w // 2 < frame_w // 2:
                        direction = "RIGHT"
                    else:
                        direction = "LEFT"
                    cv2.rectangle(frame, (x, y), (x + box_w, y + box_h), COLOR_BOX_FALLBACK, 2)

            # Calibration handling
            if calibrating:
                elapsed = time.time() - calib_start
                pct_done = min(1.0, elapsed / CALIBRATION_DURATION)
                draw_hud_calibration(frame, elapsed, len(calib_samples), CALIBRATION_DURATION, pct_done)
                if elapsed >= CALIBRATION_DURATION:
                    # finish calibration
                    calibrating = False
                    if calib_samples:
                        cal_val = percentile(calib_samples, CALIBRATION_PERCENTILE)
                        calibrated_max = float(cal_val)
                        save_calibration(calibrated_max)
                        print(f"Calibration complete: calibrated_max = {calibrated_max:.3f}")
                    else:
                        print("Calibration failed: no samples collected.")
                    calib_samples = []

            # Overlays and status
            if detected and direction:
                cv2.putText(frame, f"DIR: {direction}", (20, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.9, COLOR_TEXT, 2)

            if detected and mouth_open_basic is not None:
                state_text = "MOUTH OPEN" if mouth_open_basic else "MOUTH CLOSED"
                cv2.putText(frame, state_text, (20, 60), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (200, 200, 50), 2)

            if detected and diag_active and face_landmarks:
                draw_face_dots(frame, face_landmarks, frame_w, frame_h)
                cv2.putText(frame, "DIAG MODE", (20, 100), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 165, 255), 2)

            # show live ratio + calibration
            if mouth_current_ratio is not None:
                smoothed_val = sum(mouth_window) / len(mouth_window)
                cv2.putText(frame, f"ratio: {smoothed_val:.3f}", (20, frame_h - 60),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, COLOR_TEXT, 2)
            if calibrated_max is not None:
                cv2.putText(frame, f"cal_max: {calibrated_max:.3f}", (20, frame_h - 35),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, COLOR_TEXT, 2)
                cv2.putText(frame, f"req_frac: {required_fraction:.2f}", (20, frame_h - 12),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, COLOR_TEXT, 2)
            else:
                cv2.putText(frame, f"cal_max: (none)", (20, frame_h - 35),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (160, 160, 160), 2)
                cv2.putText(frame, f"req_frac: {required_fraction:.2f}", (20, frame_h - 12),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, (160, 160, 160), 2)

            # Visual progress towards max (if calibrated)
            if mouth_current_ratio is not None:
                if calibrated_max and calibrated_max > 1e-6:
                    progress_pct = min(1.0, (sum(mouth_window) / len(mouth_window)) / (calibrated_max + 1e-9))
                else:
                    progress_pct = min(1.0, (sum(mouth_window) / len(mouth_window)) / (FIXED_MAX_OPEN_THRESHOLD + 1e-9))
                # small progress bar at bottom
                bar_w = 200
                x0 = 20
                y0 = frame_h - 90
                cv2.rectangle(frame, (x0, y0), (x0 + bar_w, y0 + 12), COLOR_HUD_BG, -1)
                cv2.rectangle(frame, (x0, y0), (x0 + int(bar_w * progress_pct), y0 + 12), COLOR_HUD_BAR, -1)
                cv2.putText(frame, f"{int(progress_pct*100)}%", (x0 + bar_w + 8, y0 + 11),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.6, COLOR_TEXT, 1)

            # FPS
            now = time.time()
            fps = 0.9 * fps + 0.1 * (1.0 / (now - prev_time)) if prev_time else 0.0
            prev_time = now
            cv2.putText(frame, f"FPS: {fps:.1f}", (frame_w - 120, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (200, 200, 200), 2)

            cv2.imshow("Full + Side Face Detector", frame)

            key = cv2.waitKey(1) & 0xFF
            if key == ord("q"):
                break
            elif key == ord("d"):
                diag_active = not diag_active
                print(f"Diag mode manually set to: {diag_active}")
            elif key == ord("s"):
                screenshot_dir = "screenshots"
                os.makedirs(screenshot_dir, exist_ok=True)
                filename = f"screenshot_{datetime.now().strftime('%Y%m%d_%H%M%S')}.png"
                filepath = os.path.join(screenshot_dir, filename)
                cv2.imwrite(filepath, frame)
                print(f"Saved {filepath}")
            elif key == ord("c"):
                # start multi-frame calibration
                calibrating = True
                calib_start = time.time()
                calib_samples = []
                print("Calibration started: please open your mouth as wide as you can for the next "
                      f"{CALIBRATION_DURATION:.1f} seconds...")
            elif key == ord("r"):
                calibrated_max = None
                if os.path.exists(CALIBRATION_SAVE_PATH):
                    try:
                        os.remove(CALIBRATION_SAVE_PATH)
                    except Exception:
                        pass
                print("Calibration reset.")
            elif key == ord('+') or key == ord('='):
                required_fraction = min(0.99, required_fraction + 0.02)
                print(f"Required fraction increased to {required_fraction:.2f}")
            elif key == ord('-') or key == ord('_'):
                required_fraction = max(0.5, required_fraction - 0.02)
                print(f"Required fraction decreased to {required_fraction:.2f}")

    cap.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()