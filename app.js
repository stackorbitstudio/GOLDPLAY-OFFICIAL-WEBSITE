// GoldPlay - Shared JS - Sidebar + Firebase Auth - English Only

// ========== FIREBASE CONFIG ==========
const firebaseConfig = {
  apiKey: "AIzaSyC1HBXXbD-pBtd4R_H57xwWQ-TAZPyIGQw",
  authDomain: "goldplay-cceeb.firebaseapp.com",
  projectId: "goldplay-cceeb",
  storageBucket: "goldplay-cceeb.firebasestorage.app",
  messagingSenderId: "881004316851",
  appId: "1:881004316851:web:f797426ee9dcacffc608c6"
};

if (typeof firebase !== "undefined" && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const auth = (typeof firebase !== "undefined") ? firebase.auth() : null;
const db = (typeof firebase !== "undefined") ? firebase.firestore() : null;

// ========== SIDEBAR - OLD CODE - DO NOT DELETE ==========
function openSide(){
  var s=document.getElementById('sidebar');
  if(s) s.classList.add('open');
  var o=document.getElementById('overlay');
  if(o) o.classList.add('show');
}
function closeSide(){
  var s=document.getElementById('sidebar');
  if(s) s.classList.remove('open');
  var o=document.getElementById('overlay');
  if(o) o.classList.remove('show');
}
function askLogout(){
  closeSide();
  var p=document.getElementById('logoutPopup');
  if(p) p.classList.add('show');
}
function closeLogout(){
  var p=document.getElementById('logoutPopup');
  if(p) p.classList.remove('show');
}
function doLogout(){
  closeLogout();
  if(auth){
    auth.signOut().then(()=>{ window.location.href='index.html'; });
  } else {
    window.location.href='index.html';
  }
}
// Swipe to close Sidebar
var startX=0;
document.addEventListener('touchstart',function(e){ startX=e.touches[0].clientX; });
document.addEventListener('touchend',function(e){
  var endX=e.changedTouches[0].clientX;
  var s=document.getElementById('sidebar');
  if(s && s.classList.contains('open') && endX-startX>80){ closeSide(); }
});

// ========== AUTH - NEW CODE ==========
function makeReferralCode(name){
  const clean = (name || "USER").replace(/[^A-Za-z0-9]/g,"").toUpperCase().slice(0,4);
  return clean + Math.floor(1000 + Math.random()*9000);
}

async function handleSignup(e){
  if(e) e.preventDefault();
  const name = document.getElementById("signupName").value.trim();
  const email = document.getElementById("signupEmail").value.trim();
  const password = document.getElementById("signupPassword").value;
  const refBy = document.getElementById("referralInput") ? document.getElementById("referralInput").value.trim().toUpperCase() : "";
  const btn = document.getElementById("signupBtn");
  if(btn) btn.textContent = "Creating Account...";
  try{
    const userCred = await auth.createUserWithEmailAndPassword(email, password);
    const uid = userCred.user.uid;
    const myCode = makeReferralCode(name);
    await db.collection("users").doc(uid).set({
      name: name,
      email: email,
      coins: 0,
      balance: 0,
      referralCode: myCode,
      referredBy: refBy || null,
      isAdmin: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    alert("Account Created Successfully");
    window.location.href = "dashboard.html";
  } catch(err){
    alert(err.message);
    if(btn) btn.textContent = "Create Account";
  }
}

async function handleLogin(e){
  if(e) e.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  try{
    await auth.signInWithEmailAndPassword(email, password);
    window.location.href = "dashboard.html";
  } catch(err){
    alert(err.message);
  }
}

document.addEventListener("DOMContentLoaded", ()=>{
  const sForm = document.getElementById("signupForm");
  if(sForm) sForm.addEventListener("submit", handleSignup);
  const lForm = document.getElementById("loginForm");
  if(lForm) lForm.addEventListener("submit", handleLogin);
});
// ========== DASHBOARD - LOAD REAL DATA ==========
auth.onAuthStateChanged(async (user)=>{
  const coinEl = document.getElementById("coinBalance");
  const nameEl = document.getElementById("welcomeName");
  if(!coinEl && !nameEl) return;

  if(!user){
    window.location.href = "login.html";
    return;
  }
  try{
    const doc = await db.collection("users").doc(user.uid).get();
    if(doc.exists){
      const d = doc.data();
      if(nameEl) nameEl.textContent = "Welcome back, " + (d.name || "Player");
      if(coinEl) coinEl.textContent = d.coins || 0;
    }
  } catch(e){ console.log(e); }
});
