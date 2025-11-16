/**
 * Authentication Module
 * Handles user login, signup, and data synchronization with backend
 */

const API_URL = "http://localhost:5000/api";

// Auth state
let authToken = localStorage.getItem("authToken");
let username = localStorage.getItem("username");
let userRole = localStorage.getItem("userRole");
let isAuthMode = "login"; // 'login' or 'signup'

// Check if user is already logged in
function checkAuthStatus() {
  if (authToken && username) {
    showUserInfo();
    document.getElementById("login-btn").style.display = "none";
  } else {
    // Don't show modal automatically, just show login button
    document.getElementById("login-btn").style.display = "block";
  }
}

// Show auth modal
function showAuthModal() {
  document.getElementById("auth-modal").classList.add("show");
}

// Hide auth modal
function hideAuthModal() {
  document.getElementById("auth-modal").classList.remove("show");
}

// Show user info (logged in state)
function showUserInfo() {
  document.getElementById("auth-form").style.display = "none";
  document.getElementById("user-info").style.display = "block";
  document.getElementById("logged-username").textContent = username;

  // Update header badge and hide login button
  document.getElementById("user-badge").style.display = "flex";
  document.getElementById("badge-username").textContent = username;
  document.getElementById("login-btn").style.display = "none";

  // Enable sync button if logged in
  if (authToken) {
    document.getElementById("sync-btn").style.display = "block";
  }

  // Hide auth modal
  hideAuthModal();
}

// Toggle between login and signup
function toggleAuthMode() {
  isAuthMode = isAuthMode === "login" ? "signup" : "login";

  if (isAuthMode === "login") {
    document.getElementById("auth-title").textContent = "Patient Login";
    document.getElementById("auth-submit-btn").textContent = "Login";
    document.getElementById("auth-toggle-link").textContent = "Sign Up";
  } else {
    document.getElementById("auth-title").textContent = "Patient Signup";
    document.getElementById("auth-submit-btn").textContent = "Sign Up";
    document.getElementById("auth-toggle-link").textContent = "Login";
  }
}

// Handle login/signup submit
async function handleAuthSubmit() {
  const usernameInput = document.getElementById("auth-username").value.trim();
  const passwordInput = document.getElementById("auth-password").value;

  if (!usernameInput || !passwordInput) {
    alert("Please enter username and password");
    return;
  }

  const endpoint = isAuthMode === "login" ? "/auth/login" : "/auth/register";

  try {
    const response = await fetch(`${API_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: usernameInput,
        password: passwordInput,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Authentication failed");
    }

    // Save auth data
    authToken = data.token;
    username = data.username;
    userRole = data.role;

    localStorage.setItem("authToken", authToken);
    localStorage.setItem("username", username);
    localStorage.setItem("userRole", userRole);

    // Redirect admin to dashboard
    if (userRole === "admin") {
      window.location.href = "/admin.html";
      return;
    }

    // Show user info for patients
    showUserInfo();
    alert(`Welcome, ${username}!`);
  } catch (error) {
    alert(error.message);
  }
}

// Skip authentication (use local storage only)
function skipAuth() {
  hideAuthModal();
  alert("You are using local storage mode. Data will not sync to server.");
}

// Sync local data to server
async function syncDataToServer() {
  if (!authToken) {
    alert("Please login first to sync data");
    return;
  }

  try {
    // Get current session stats from localStorage
    const localStats = JSON.parse(
      localStorage.getItem("faceTrainingStats") || "{}"
    );

    const sessionData = {
      sessionDuration: stats.sessionDuration || 0,
      mouthOpens: localStats.mouthOpens || 0,
      bestStreak: localStats.bestStreak || 0,
      leftTurns: localStats.leftTurns || 0,
      rightTurns: localStats.rightTurns || 0,
      centerTime: stats.centerTime || 0,
      calibration: {
        calibratedMax: calibratedMax,
        requiredFraction: requiredFraction,
      },
    };

    const response = await fetch(`${API_URL}/sessions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify(sessionData),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Sync failed");
    }

    alert("✅ Data synced successfully to server!");
  } catch (error) {
    alert("❌ Sync failed: " + error.message);
  }
}

// Logout
function logout() {
  localStorage.removeItem("authToken");
  localStorage.removeItem("username");
  localStorage.removeItem("userRole");

  authToken = null;
  username = null;
  userRole = null;

  // Reset UI
  document.getElementById("auth-form").style.display = "block";
  document.getElementById("user-info").style.display = "none";
  document.getElementById("user-badge").style.display = "none";
  document.getElementById("login-btn").style.display = "block";
  document.getElementById("auth-username").value = "";
  document.getElementById("auth-password").value = "";

  hideAuthModal();
  alert("Logged out successfully");
}

// Event listeners
document.getElementById("login-btn").addEventListener("click", showAuthModal);
document
  .getElementById("auth-submit-btn")
  .addEventListener("click", handleAuthSubmit);
document.getElementById("auth-toggle-link").addEventListener("click", (e) => {
  e.preventDefault();
  toggleAuthMode();
});
document.getElementById("skip-auth-link").addEventListener("click", (e) => {
  e.preventDefault();
  skipAuth();
});
document.getElementById("logout-btn").addEventListener("click", logout);
document.getElementById("badge-logout").addEventListener("click", logout);
document.getElementById("sync-btn").addEventListener("click", syncDataToServer);

// Allow Enter key to submit
document.getElementById("auth-password").addEventListener("keypress", (e) => {
  if (e.key === "Enter") {
    handleAuthSubmit();
  }
});

// Initialize auth on page load
checkAuthStatus();
