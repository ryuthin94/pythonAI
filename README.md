# FaceTrackingPrototype

A robust face detection and training utility combining MediaPipe Face Mesh (frontal/partial faces) with OpenCV Haar Cascade fallback for side/profile faces. The system uses MediaPipe Hands for gesture-based UI controls and supports mouth open detection with visual feedback for patient rehabilitation exercises.

This repository contains both a Python desktop application (`prototype.py`) and a web-based version deployable to GitHub Pages for cross-platform accessibility.

---

## Features

### Core Functionality

- **Dual Detection System**: MediaPipe Face Mesh (primary) + OpenCV Haar Cascade (side profile fallback)
- **Mouth Exercise Tracking**: Real-time detection with visual feedback (Red box = closed, Green box = open)
- **Head Direction Monitoring**: Tracks LEFT/CENTER/RIGHT orientation
- **Gesture Controls**: Hand detection for UI control (5 fingers = enable diagnostics, 10 fingers = disable)
- **Diagnostic Mode**: Displays key facial landmarks with red dots for analysis
- **Statistics Tracking**: Persistent storage of training sessions and progress

### Platform Support

- **Python Desktop Application**: Full-featured OpenCV-based tracker with webcam support
- **Web Application**: Browser-based version with mobile support and GitHub Pages deployment
- **Cross-Platform**: Works on Windows, macOS, Linux (Python) and all modern browsers (Web)
- **Mobile Responsive**: Touch-friendly interface for phones and tablets
- **Privacy-First**: All data stored locally (localStorage for web, no server required)

---

## Resources

### Face Landmarks / Face Mesh

- MediaPipe Face Landmarker (Python guide, new API): https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker
- MediaPipe Face Mesh (original solution docs, landmark indices, parameters): https://mediapipe.readthedocs.io/en/latest/solutions/face_mesh.html
- Real-time Face Mesh detection with MediaPipe and OpenCV (GitHub project): https://github.com/suryasidh/Real-time-Face-Mesh-Detection-with-MediaPipe-and-OpenCV
- Facial landmark detection with OpenCV + MediaPipe (YouTube tutorial): https://www.youtube.com/watch?v=8gPONnGIPgw
- 468 Face Landmarks with MediaPipe (GitHub example/explanation): https://github.com/sachinruk/468-Face-Landmarks-of-Face-with-MediaPippe-Google-s
- Face Mesh with MediaPipe (Google Colab notebook): https://colab.research.google.com/github/google/mediapipe/blob/master/mediapipe/examples/colab/face_mesh.ipynb

### Hands / Finger Counting

- MediaPipe Hands (solution docs, landmarks, configuration): https://mediapipe.readthedocs.io/en/latest/solutions/hands.html
- Hand Landmarker task (Python guide, new API): https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker
- Hand Landmark Recognition using MediaPipe (GitHub; webcam, landmarks, drawing): https://github.com/akshaybahadur21/HandTracking
- Face and Hand Landmarks Detection using Python (Holistic example article): https://www.geeksforgeeks.org/face-and-hand-landmarks-detection-using-python-mediapipe/
- Hand Tracking with MediaPipe and OpenCV (YouTube; shows finger counting logic): https://www.youtube.com/watch?v=01sAkU_NvOY
- Thai hand-tracking article with MediaPipe: https://daydev.com/2020/11/mediapipe-hand-tracking.html
- Short Thai tutorial on hand landmarks with MediaPipe (Webcam, Python): https://www.expert-programming-tutor.com/post/ai105-hand-landmarks-detection-using-mediapipe

### OpenCV Face Detection (Haar Cascades)

- Face Detection using Haar Cascades (official OpenCV Python tutorial): https://opencv24-python-tutorials.readthedocs.io/en/latest/py_tutorials/py_objdetect/py_face_detection/py_face_detection.html
- Face Detection using Haar Cascades (OpenCV main documentation): https://docs.opencv.org/4.x/d7/d8b/tutorial_py_face_detection.html
- Face Detection using Haar Cascades (OpenCV docs – conceptual explanation & code): https://docs.opencv.org/4.x/db/d28/tutorial_cascade_classifier.html
- Face Detection using Cascade Classifier in OpenCV with Python (article): https://www.geeksforgeeks.org/face-detection-using-cascade-classifier-using-opencv-python/
- OpenCV Face detection with Haar cascades (PyImageSearch tutorial): https://pyimagesearch.com/2021/04/05/opencv-face-detection-with-haar-cascades/
- Quick demo of face detection with OpenCV and Python (blog with example code): https://tsaith.github.io/opencv-face-detection-in-python.html

### Combined Face + Face Mesh Tutorials

- Python Face Detection and Face Mesh (OpenCV & MediaPipe) – YouTube: https://www.youtube.com/watch?v=6TEcQufcF9M
- Face and Hand Landmarks with MediaPipe Holistic (article showing multiple models in one script): https://www.geeksforgeeks.org/face-and-hand-landmarks-detection-using-python-mediapipe/

---

## Requirements

### Python Desktop Application

- Python 3.8+ (tested)
- OpenCV (cv2)
- MediaPipe
- NumPy (usually installed with OpenCV)
- Optional: Windows users may use CAP_DSHOW optimizations (script uses cv2.CAP_DSHOW by default)

Install dependencies using pip:

```bash
pip install opencv-python mediapipe numpy
```

### Web Application

- Modern web browser (Chrome/Edge recommended)
- HTTPS connection (required for camera access)
- No installation required - runs entirely in browser

---

## Files Structure

```
.
├── prototype.py        # Python desktop application
├── index.html          # Web application main page
├── styles.css          # Responsive CSS styling
├── app.js              # Web application logic
└── README.md           # This documentation
```

---

## Usage

### Python Desktop Application

### Python Desktop Application

1. Connect a webcam and ensure it's accessible (default camera index = 0)
2. Run the application:

```bash
python prototype.py
```

3. The window will display the live feed with overlays

**Keyboard Controls:**

- `q` - Quit application
- `d` - Toggle diagnostic mode
- `5 fingers` (gesture) - Enable diagnostic dots
- `10 fingers` (gesture) - Disable diagnostic mode

**Notes:**

- MediaPipe expects RGB frames; the script converts frames internally
- By default uses CAP_DSHOW on Windows for optimized camera access
- Suppresses MediaPipe warnings via GLOG_minloglevel environment variable

### Web Application

#### Local Testing

1. Open `index.html` in a modern browser (Chrome/Edge recommended)
2. Allow camera permissions when prompted
3. Click "Start Camera" to begin

#### Deploy to GitHub Pages

1. **Create a GitHub repository**

   ```bash
   git init
   git add index.html styles.css app.js README.md
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/face-training-assistant.git
   git push -u origin main
   ```

2. **Enable GitHub Pages**

   - Go to your repository on GitHub
   - Click "Settings" → "Pages"
   - Under "Source", select "main" branch
   - Click "Save"
   - Your app will be live at: `https://YOUR_USERNAME.github.io/face-training-assistant/`

#### Deploy to GitHub Pages

1. **Create a GitHub repository**

   ```bash
   git init
   git add index.html styles.css app.js README.md
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/face-training-assistant.git
   git push -u origin main
   ```

2. **Enable GitHub Pages**

   - Go to your repository on GitHub
   - Click "Settings" → "Pages"
   - Under "Source", select "main" branch
   - Click "Save"
   - Your app will be live at: `https://YOUR_USERNAME.github.io/face-training-assistant/`

3. **Access from any device**
   - Desktop: Use the GitHub Pages URL
   - Mobile: Same URL works on phones/tablets
   - **Note**: HTTPS required for camera access

---

## Detection Methods

### Face Detection Pipeline

1. **Primary: MediaPipe Face Mesh**

   - Detects frontal and partial profile faces
   - Returns 468 facial landmarks
   - Enables mouth open/close detection
   - Provides head direction tracking
   - Configuration: `max_num_faces=1`, `refine_landmarks=True`, confidence thresholds at 0.5

2. **Fallback: OpenCV Haar Cascade**
   - Activates when Face Mesh fails to detect
   - Uses `haarcascade_profileface.xml` for side profiles
   - Direction inferred from bounding box position
   - Draws blue box (vs yellow/green/red for Face Mesh)

### Mouth Open Detection

The system uses lip aspect ratio (LAR) calculation:

```
LAR = vertical_distance / horizontal_distance
```

Where:

- `vertical_distance`: Distance between upper lip (landmark 13) and lower lip (landmark 14)
- `horizontal_distance`: Distance between left mouth corner (landmark 61) and right mouth corner (landmark 291)
- Default threshold: 0.35 (configurable)

**Visual Feedback:**

- Red bounding box: Mouth closed or below threshold
- Green bounding box: Mouth open above threshold (training success indicator)

### Head Direction Detection

Compares nose tip (landmark 1) position relative to:

- Left cheek contour (landmark 234)
- Right cheek contour (landmark 454)

**Logic:**

- `nose.x < left_cheek.x` → LEFT
- `nose.x > right_cheek.x` → RIGHT
- Otherwise → CENTER

### Gesture Recognition

**Finger Counting Algorithm:**

- For fingers 2-5 (index, middle, ring, pinky): tip Y < PIP Y
- For thumb: tip X comparison varies by handedness (Right/Left)
- Supports up to 2 hands simultaneously

**Gesture Controls:**

- 5+ extended fingers on one hand → Enable diagnostic mode
- 10+ extended fingers (both hands) → Disable diagnostic mode
- Diagnostic mode persists until 10-finger gesture detected

---

## Data Storage

### Web Application (localStorage)

**Tracked Statistics:**

- Total training sessions
- Successful mouth opens (lifetime and per-session)
- Best consecutive streak
- Head movement counts (left/right/center)
- Session duration

**Storage Implementation:**

- All data stored in browser's localStorage
- No database or server required
- Privacy-preserved (data never leaves device)
- Persistent across browser restarts
- Can be reset via "Reset Stats" button

**Data Structure:**

```javascript
{
    totalSessions: number,
    mouthOpens: number,
    bestStreak: number,
    leftTurns: number,
    rightTurns: number
}
```

### Python Application

- Currently no persistent storage implemented
- Session stats tracked in memory during runtime
- Can be extended to save to JSON file (similar to web version)

---

## Platform Compatibility

### Python Desktop Application

### Python Desktop Application

| Platform | Support | Notes                                   |
| -------- | ------- | --------------------------------------- |
| Windows  | Full    | CAP_DSHOW optimization enabled          |
| macOS    | Full    | Standard OpenCV camera access           |
| Linux    | Full    | Requires appropriate V4L/camera drivers |

**Requirements:**

- Python 3.8+
- Webcam with standard drivers
- OpenCV, MediaPipe, NumPy installed

### Web Application

| Browser | Desktop | Mobile  | Notes                                  |
| ------- | ------- | ------- | -------------------------------------- |
| Chrome  | Full    | Full    | Recommended for best performance       |
| Edge    | Full    | Full    | Chromium-based, excellent support      |
| Safari  | Full    | Full    | iOS/macOS native support               |
| Firefox | Full    | Limited | MediaPipe may have reduced performance |

**Requirements:**

- Modern browser with ES6+ support
- HTTPS connection (camera access requirement)
- getUserMedia API support
- localStorage API support

**Mobile Support:**

- Responsive design adapts to screen size
- Touch-friendly controls
- Portrait and landscape orientation support
- Works on iOS Safari, Chrome, Android Chrome

---

## Technical Implementation

### Python Application (`prototype.py`)

**Architecture:**

- OpenCV for video capture and display
- MediaPipe Face Mesh (468 landmarks, refined)
- MediaPipe Hands (21 landmarks per hand, max 2 hands)
- Haar Cascade fallback for profile detection
- Math library for distance calculations
- Environment variable control for warning suppression

**Key Functions:**

- `get_direction_from_mesh(landmarks)`: Head orientation from nose/cheek positions
- `get_mouth_state(landmarks, w, h, threshold)`: LAR-based mouth detection
- `count_extended_fingers(hand_landmarks, hand_label)`: Finger counting for gestures
- `draw_face_dots(frame, landmarks, w, h)`: Diagnostic landmark visualization

**Performance:**

- Processes frames in real-time (30+ FPS on modern hardware)
- Dual model processing (Face Mesh + Hands) in single loop
- Efficient landmark extraction and rendering

### Web Application

**Architecture:**

- Pure HTML/CSS/JavaScript (no build tools required)
- MediaPipe JavaScript SDK (Face Mesh + Hands)
- Canvas API for rendering
- localStorage API for persistence
- getUserMedia API for camera access

**Key Components:**

- `faceMesh`: MediaPipe Face Mesh instance
- `hands`: MediaPipe Hands instance
- `stats`: Global state object with training metrics
- `drawResults(results, handResults)`: Main rendering function
- `saveStats()` / `loadStats()`: Persistence layer

**Performance Optimizations:**

- Results caching to reduce redundant processing
- RequestAnimationFrame for smooth rendering
- Mirrored video display for natural UX
- Efficient canvas operations

---

## Diagnostic Mode

When enabled (via gesture or keyboard), diagnostic mode displays:

**Visual Overlays:**

- Red dots on key facial landmarks (indices: 1, 33, 61, 199, 263)
  - 1: Nose tip
  - 33: Right eyebrow
  - 61: Left mouth corner
  - 199: Chin
  - 263: Left eyebrow
- "DIAG MODE" text indicator (orange color)
- Maintains all standard detection features

**Use Cases:**

- Verify landmark detection accuracy
- Debug tracking issues
- Analyze facial feature positioning
- Educational/demonstration purposes

---

## Troubleshooting

### Python Application

**"No camera detected" or camera fails to open:**

- Ensure camera index is correct (default 0)
- Check if another application is using the camera
- On Linux, verify V4L permissions and drivers
- Try different CAP\_ flags (remove CAP_DSHOW on non-Windows)

**MediaPipe installation errors:**

- Ensure Python 3.8+ is installed
- Use: `pip install --upgrade mediapipe`
- Check platform compatibility (x86_64 typically required)
- Consider using conda if pip fails

**Face mesh failing on profile faces:**

- Expected behavior - Haar cascade fallback should activate
- Verify `haarcascade_profileface.xml` loads correctly
- Check console for cascade loading errors

**Landmark indices errors:**

- Ensure MediaPipe Face Mesh version matches (468 landmarks)
- Update MediaPipe if using older version
- Verify landmark indexing in documentation

**Warning messages on startup:**

- `GLOG_minloglevel=2` suppresses most MediaPipe warnings
- Safe to ignore projection calculator warnings
- Check for actual errors vs informational logs

### Web Application

**Camera not working:**

- Ensure HTTPS connection (required for getUserMedia)
- Check browser permissions for camera access
- Reload page and allow camera when prompted
- Try different browser (Chrome/Edge recommended)

**Stats not saving:**

- Check if browser allows localStorage
- Avoid private/incognito mode (localStorage disabled)
- Clear cache and try again
- Check browser console for storage errors

**Poor performance on mobile:**

- Close other apps to free memory
- Reduce number of browser tabs
- Ensure good lighting (reduces processing load)
- Consider using desktop for intensive sessions

**MediaPipe models not loading:**

- Check internet connection (CDN-hosted models)
- Verify no content blockers interfering
- Check browser console for 404 errors
- Try clearing browser cache

---

## Alternative Deployment Options

### Netlify (Free Tier)

### Netlify (Free Tier)

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Deploy
netlify deploy --prod
```

### Vercel (Free Tier)

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel --prod
```

### Firebase Hosting (Free Tier)

```bash
# Install Firebase CLI
npm install -g firebase-tools

# Initialize and deploy
firebase init hosting
firebase deploy
```

---

## Contributing

Contributions are welcome. Please follow these guidelines:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Make your changes and add appropriate tests
4. Ensure code follows existing style conventions
5. Update documentation as needed
6. Open a pull request describing the changes

**Areas for Contribution:**

- Additional landmark visualizations
- Calibration system improvements
- Performance optimizations
- Mobile UX enhancements
- Localization/internationalization
- Automated testing

---

## License

This project is licensed under the MIT License - a permissive free software license that allows anyone to use, copy, modify, and distribute the software.

See [LICENSE](LICENSE) for full license text.

---

## Acknowledgments

**Technologies:**

- MediaPipe (Google) - Face Mesh and Hands solutions
- OpenCV - Computer vision library and Haar Cascades
- MDN Web Docs - Web API references

**Resources:**

- MediaPipe documentation and examples
- OpenCV tutorials and documentation
- Community contributions and feedback

---

**Note**: This application prioritizes privacy and performance. The Python version runs entirely locally with no network requirements. The web version processes everything in-browser with optional CDN for MediaPipe models. No user data is transmitted to external servers.
