// GoldPlay - Secure Shared Website Functions
// Financial rewards and withdrawals must be processed server-side.

const firebaseConfig = {
  apiKey: "AIzaSyC1HBXXbD-pBtd4R_H57xwWQ-TAZPyIGQw",
  authDomain: "goldplay-cceeb.firebaseapp.com",
  projectId: "goldplay-cceeb",
  storageBucket: "goldplay-cceeb.firebasestorage.app",
  messagingSenderId: "881004316851",
  appId: "1:881004316851:web:f797426ee9dcacffc608c6"
};

if (
  typeof firebase !== "undefined" &&
  (!firebase.apps || firebase.apps.length === 0)
) {
  firebase.initializeApp(firebaseConfig);
}

const auth = typeof firebase !== "undefined" ? firebase.auth() : null;
const db = typeof firebase !== "undefined" ? firebase.firestore() : null;

// ===== APP SETTINGS =====

let APP_SETTINGS = {
  minWithdrawCoins: 1000,
  coinRate: 0.1,
  referralBonus: 50,
  signupBonus: 20,
  withdrawEnabled: true,
  maintenance: false
};

function applyAppSettings(data) {
  const d = data || {};

  APP_SETTINGS = {
    minWithdrawCoins: Number(d.minWithdrawCoins ?? 1000),
    coinRate: Number(d.coinRate ?? d.pkrRate ?? 0.1),
    referralBonus: Number(d.referralBonus ?? 50),
    signupBonus: Number(d.signupBonus ?? 20),
    withdrawEnabled: d.withdrawEnabled !== false,
    maintenance: d.maintenance === true
  };

  updateSettingsUI();
}

async function loadAppSettings() {
  if (!db) return APP_SETTINGS;

  try {
    const doc = await db.collection("settings").doc("app").get();

    if (doc.exists) {
      applyAppSettings(doc.data());
    }
  } catch (error) {
    console.error("Settings load failed:", error);
  }

  return APP_SETTINGS;
}

function coinsToPKR(coins) {
  const amount = Number(coins) || 0;
  return Math.floor(amount * APP_SETTINGS.coinRate);
}

function updateSettingsUI() {
  const walletPKREl = document.getElementById("walletPKR");
  const walletCoinsEl = document.getElementById("walletCoins");

  if (walletPKREl && walletCoinsEl) {
    walletPKREl.textContent = coinsToPKR(walletCoinsEl.textContent);
  }

  const rateEl = document.getElementById("coinRateText");
  if (rateEl) {
    rateEl.textContent = "1000 Coins = Rs " + coinsToPKR(1000);
  }

  const minEl = document.getElementById("minWithdrawText");
  if (minEl) {
    minEl.textContent =
      "Min Withdraw: " + APP_SETTINGS.minWithdrawCoins + " Coins";
  }
}

if (db) {
  db.collection("settings").doc("app").onSnapshot(
    (doc) => {
      if (doc.exists) {
        applyAppSettings(doc.data());
      }
    },
    (error) => {
      console.error("Live settings listener failed:", error);
    }
  );
}

// ===== MESSAGE =====

function showMsg(message) {
  let toast = document.getElementById("toast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.style.cssText =
      "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);" +
      "background:#111;color:#fff;padding:12px 18px;border-radius:10px;" +
      "z-index:9999;font-size:14px;box-shadow:0 4px 20px rgba(0,0,0,0.3);" +
      "text-align:center;max-width:90%";

    document.body.appendChild(toast);
  }

  toast.textContent = String(message || "");
  toast.style.display = "block";

  clearTimeout(toast.hideTimer);

  toast.hideTimer = setTimeout(() => {
    toast.style.display = "none";
  }, 3000);
}

// ===== SIDEBAR =====

function openSide() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("overlay");

  if (sidebar) sidebar.classList.add("open");
  if (overlay) overlay.classList.add("show");
}

function closeSide() {
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("overlay");

  if (sidebar) sidebar.classList.remove("open");
  if (overlay) overlay.classList.remove("show");
}

function askLogout() {
  closeSide();

  const popup = document.getElementById("logoutPopup");
  if (popup) popup.classList.add("show");
}

function closeLogout() {
  const popup = document.getElementById("logoutPopup");
  if (popup) popup.classList.remove("show");
}

async function doLogout() {
  closeLogout();

  try {
    if (auth) {
      await auth.signOut();
    }
  } catch (error) {
    console.error("Logout failed:", error);
    showMsg("Logout failed. Please try again.");
    return;
  }

  window.location.href = "index.html";
}

// ===== REFERRAL CODE =====

function makeReferralCode(name) {
  const clean = String(name || "USER")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase()
    .slice(0, 4);

  return clean + Math.floor(1000 + Math.random() * 9000);
}

// ===== SIGNUP =====
// New signup page has its own signup flow.
// This fallback never awards coins or referral bonuses from the browser.

async function handleSignup(event) {
  if (event) event.preventDefault();

  if (!auth || !db) {
    showMsg("Firebase is not available. Please try again later.");
    return;
  }

  const nameEl = document.getElementById("signupName");
  const emailEl = document.getElementById("signupEmail");
  const passwordEl = document.getElementById("signupPassword");
  const confirmEl = document.getElementById("signupConfirm");
  const referralEl = document.getElementById("referralInput");
  const button = document.getElementById("signupBtn");
  const errorEl = document.getElementById("err");

  const name = nameEl ? nameEl.value.trim() : "";
  const email = emailEl ? emailEl.value.trim() : "";
  const password = passwordEl ? passwordEl.value : "";
  const confirm = confirmEl ? confirmEl.value : password;
  const referredBy = referralEl
    ? referralEl.value.trim().toUpperCase()
    : "";

  const showError = (message) => {
    if (errorEl) errorEl.textContent = message;
    else showMsg(message);
  };

  if (!name || !email || !password) {
    showError("Please complete all required fields.");
    return;
  }

  if (password !== confirm) {
    showError("Passwords do not match!");
    return;
  }

  if (password.length < 6) {
    showError("Password must be at least 6 characters!");
    return;
  }

  if (button) {
    button.disabled = true;
    button.textContent = "Creating Account...";
  }

  try {
    const credential = await auth.createUserWithEmailAndPassword(
      email,
      password
    );

    const user = credential.user;
    const referralCode = makeReferralCode(name);

    await db.collection("users").doc(user.uid).set({
      name: name,
      email: email,
      coins: 0,
      balance: 0,
      referralCode: referralCode,
      myReferralCode: referralCode,
      referredBy: referredBy || null,
      isAdmin: false,
      tasksDone: [],
      referralCount: 0,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    try {
      await user.sendEmailVerification();
    } catch (verificationError) {
      console.error("Verification email failed:", verificationError);
    }

    showMsg("Account created. Please verify your email.");
    window.location.href = "login.html";
  } catch (error) {
    console.error("Signup failed:", error);
    showError(error.message || "Signup failed.");
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "CREATE ACCOUNT";
    }
  }
}

// ===== LOGIN FALLBACK =====

async function handleLogin(event) {
  if (event) event.preventDefault();

  if (!auth) {
    showMsg("Firebase is not available.");
    return;
  }

  const emailEl = document.getElementById("loginEmail");
  const passwordEl = document.getElementById("loginPassword");
  const errorEl = document.getElementById("err");

  const email = emailEl ? emailEl.value.trim() : "";
  const password = passwordEl ? passwordEl.value : "";

  try {
    const credential = await auth.signInWithEmailAndPassword(
      email,
      password
    );

    await credential.user.reload();

    if (!credential.user.emailVerified) {
      await auth.signOut();

      const message = "Please verify your email before logging in.";

      if (errorEl) errorEl.textContent = message;
      else showMsg(message);

      return;
    }

    window.location.href = "dashboard.html";
  } catch (error) {
    console.error("Login failed:", error);

    if (errorEl) errorEl.textContent = error.message;
    else showMsg(error.message);
  }
}

function togglePass(id, button) {
  const field = document.getElementById(id);
  if (!field) return;

  if (field.type === "password") {
    field.type = "text";
    if (button) button.textContent = "🙈";
  } else {
    field.type = "password";
    if (button) button.textContent = "👁️";
  }
}

async function doSignup() {
  return handleSignup();
}

async function doLogin() {
  return handleLogin();
}

function goForgot() {
  const emailEl = document.getElementById("loginEmail");
  const email = emailEl ? emailEl.value.trim() : "";

  window.location.href =
    "forgot.html" +
    (email ? "?email=" + encodeURIComponent(email) : "");
}

// ===== REWARD OPERATIONS =====
// Browser-side coin changes are disabled.
// Rewards must be verified and credited by a trusted backend.

function rewardBackendUnavailable() {
  const message =
    "Rewards are temporarily unavailable until secure server-side verification is installed.";

  showMsg(message);
  return Promise.reject(new Error(message));
}

async function completeTask() {
  return rewardBackendUnavailable();
}

// Optional referral-related tasks are separate from the core referral system.
// They must be configured as normal admin-managed tasks.

async function completeReferralTask() {
  return rewardBackendUnavailable();
}

// ===== WITHDRAWAL =====
// This shared fallback does not deduct coins or create withdrawal records.
// The withdrawal page has a separate inline function that must also be fixed.

async function requestWithdraw() {
  const message =
    "Withdrawals are temporarily unavailable until secure server-side processing is installed.";

  showMsg(message);
  return false;
}

// ===== REFERRAL LINK =====

function buildReferralLink(code) {
  const url = new URL("signup.html", window.location.href);
  url.searchParams.set("ref", String(code || ""));
  return url.href;
}

// ===== SAFE INVITED USERS RENDERING =====

function renderInvitedUsers(listElement, snapshot) {
  if (!listElement) return;

  listElement.replaceChildren();

  snapshot.forEach((userDoc) => {
    const userData = userDoc.data() || {};

    const row = document.createElement("p");
    row.style.fontSize = "13px";

    const name = document.createTextNode(
      "👤 " + String(userData.name || userData.email || "Player") + " - "
    );

    const bonus = document.createElement("b");
    bonus.style.color = "#22C55E";
    bonus.textContent =
      "+" + APP_SETTINGS.referralBonus + " Coins";

    row.appendChild(name);
    row.appendChild(bonus);
    listElement.appendChild(row);
  });
}

// ===== DASHBOARD / WALLET / PROFILE / CORE REFERRALS =====

if (auth && db) {
  auth.onAuthStateChanged(async (user) => {
    const coinEl = document.getElementById("coinBalance");
    const nameEl = document.getElementById("welcomeName");
    const walletCoinsEl = document.getElementById("walletCoins");
    const walletPKREl = document.getElementById("walletPKR");
    const profileNameEl = document.getElementById("profileName");
    const refEl = document.getElementById("refLink");

    const isProtectedPage =
      coinEl || nameEl || walletCoinsEl || profileNameEl || refEl;

    if (!isProtectedPage) return;

    if (!user) {
      window.location.href = "login.html";
      return;
    }

    try {
      await loadAppSettings();

      const userDoc = await db.collection("users").doc(user.uid).get();

      if (!userDoc.exists) {
        showMsg("Your user profile could not be found.");
        await auth.signOut();
        window.location.href = "login.html";
        return;
      }

      const data = userDoc.data() || {};
      const coins = Number(data.coins) || 0;

      const myCode =
        data.myReferralCode ||
        data.referralCode ||
        user.uid.slice(0, 6).toUpperCase();

      if (nameEl) {
        nameEl.textContent = "Welcome, " + (data.name || "Player");
      }

      if (coinEl) {
        coinEl.textContent = coins;
      }

      if (walletCoinsEl) {
        walletCoinsEl.textContent = coins;
      }

      if (walletPKREl) {
        walletPKREl.textContent = coinsToPKR(coins);
      }

      if (profileNameEl) {
        profileNameEl.textContent = data.name || "Player";

        const emailEl = document.getElementById("profileEmail");
        const phoneEl = document.getElementById("profilePhone");
        const profileCoinsEl = document.getElementById("profileCoins");
        const profileRefEl = document.getElementById("profileRefCode");

        if (emailEl) {
          emailEl.textContent = user.email || data.email || "...";
        }

        if (phoneEl) {
          phoneEl.textContent = data.phone || "Not Added";
        }

        if (profileCoinsEl) {
          profileCoinsEl.textContent = coins;
        }

        if (profileRefEl) {
          profileRefEl.textContent = myCode;
        }
      }

      if (refEl) {
        refEl.value = buildReferralLink(myCode);

        const invitedSnapshot = await db
          .collection("users")
          .where("referredBy", "==", myCode)
          .get();

        const count = invitedSnapshot.size;

        const totalInvitesEl = document.getElementById("totalInvites");
        const referralEarnedEl = document.getElementById("refEarned");

        if (totalInvitesEl) {
          totalInvitesEl.textContent = count;
        }

        if (referralEarnedEl) {
          referralEarnedEl.textContent =
            count * APP_SETTINGS.referralBonus;
        }

        const invitedList = document.getElementById("invitedList");

        renderInvitedUsers(invitedList, invitedSnapshot);

        // Referral progress display only.
        // This does not award coins or complete optional tasks.

        const progressEl = document.getElementById(
          "referralTaskProgress"
        );

        if (progressEl) {
          progressEl.textContent = count + "/5 Friends";
        }

        const progressBar = document.getElementById("referralTaskBar");

        if (progressBar) {
          progressBar.style.width =
            Math.min(100, (count / 5) * 100) + "%";
        }
      }
    } catch (error) {
      console.error("Dashboard data load failed:", error);
      showMsg("Some account information could not be loaded.");
    }
  });
}
