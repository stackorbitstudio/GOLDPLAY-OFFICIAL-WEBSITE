// GoldPlay - Final app.js
const firebaseConfig = {
  apiKey: "AIzaSyC1HBXXbD-pBtd4R_H57xwWQ-TAZPyIGQw",
  authDomain: "goldplay-cceeb.firebaseapp.com",
  projectId: "goldplay-cceeb",
  storageBucket: "goldplay-cceeb.firebasestorage.app",
  messagingSenderId: "881004316851",
  appId: "1:881004316851:web:f797426ee9dcacffc608c6"
};
if (typeof firebase !== "undefined" && !firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = (typeof firebase !== "undefined") ? firebase.auth() : null;
const db = (typeof firebase !== "undefined") ? firebase.firestore() : null;

// ===== SIDEBAR =====
function openSide(){ var s=document.getElementById('sidebar'); if(s) s.classList.add('open'); var o=document.getElementById('overlay'); if(o) o.classList.add('show'); }
function closeSide(){ var s=document.getElementById('sidebar'); if(s) s.classList.remove('open'); var o=document.getElementById('overlay'); if(o) o.classList.remove('show'); }
function askLogout(){ closeSide(); var p=document.getElementById('logoutPopup'); if(p) p.classList.add('show'); }
function closeLogout(){ var p=document.getElementById('logoutPopup'); if(p) p.classList.remove('show'); }
function doLogout(){ closeLogout(); if(auth){ auth.signOut().then(()=>{ window.location.href='index.html'; }); } else { window.location.href='index.html'; } }
var startX=0;
document.addEventListener('touchstart',function(e){ startX=e.touches[0].clientX; });
document.addEventListener('touchend',function(e){ var endX=e.changedTouches[0].clientX; var s=document.getElementById('sidebar'); if(s && s.classList.contains('open') && endX-startX>80){ closeSide(); } });

// ===== SIGNUP / LOGIN =====
function makeReferralCode(name){ const clean=(name||"USER").replace(/[^A-Za-z0-9]/g,"").toUpperCase().slice(0,4); return clean+Math.floor(1000+Math.random()*9000); }
async function handleSignup(e){
  if(e) e.preventDefault();
  const name=document.getElementById("signupName").value.trim();
  const email=document.getElementById("signupEmail").value.trim();
  const password=document.getElementById("signupPassword").value;
  const refBy=document.getElementById("referralInput")?document.getElementById("referralInput").value.trim().toUpperCase():"";
  const btn=document.getElementById("signupBtn");
  if(btn) btn.textContent="Creating Account...";
  try{
    const userCred=await auth.createUserWithEmailAndPassword(email,password);
    const uid=userCred.user.uid;
    const myCode=makeReferralCode(name);
    // Naye user ko referral bonus
    let startCoins = refBy ? 20 : 0;
    await db.collection("users").doc(uid).set({
      name:name,email:email,coins:startCoins,balance:0,
      referralCode:myCode,myReferralCode:myCode,
      referredBy:refBy||null,isAdmin:false,
      createdAt:firebase.firestore.FieldValue.serverTimestamp()
    });
    // Referrer ko +50
    if(refBy){
      const snap=await db.collection("users").where("referralCode","==",refBy).limit(1).get();
      if(!snap.empty){
        await db.collection("users").doc(snap.docs[0].id).update({ coins:firebase.firestore.FieldValue.increment(50) });
      } else {
        const snap2=await db.collection("users").where("myReferralCode","==",refBy).limit(1).get();
        if(!snap2.empty) await db.collection("users").doc(snap2.docs[0].id).update({ coins:firebase.firestore.FieldValue.increment(50) });
      }
    }
    alert("Account Created Successfully");
    window.location.href="dashboard.html";
  }catch(err){ alert(err.message); if(btn) btn.textContent="Create Account"; }
}
async function handleLogin(e){
  if(e) e.preventDefault();
  const email=document.getElementById("loginEmail").value.trim();
  const password=document.getElementById("loginPassword").value;
  try{ await auth.signInWithEmailAndPassword(email,password); window.location.href="dashboard.html"; }
  catch(err){ alert(err.message); }
}
document.addEventListener("DOMContentLoaded",()=>{
  const sForm=document.getElementById("signupForm"); if(sForm) sForm.addEventListener("submit",handleSignup);
  const lForm=document.getElementById("loginForm"); if(lForm) lForm.addEventListener("submit",handleLogin);
});

// ===== DASHBOARD + WALLET + PROFILE + REFERRAL - ONE LISTENER =====
if(auth){
  auth.onAuthStateChanged(async (user)=>{
    const coinEl=document.getElementById("coinBalance");
    const nameEl=document.getElementById("welcomeName");
    const walletCoinsEl=document.getElementById("walletCoins");
    const walletPKREl=document.getElementById("walletPKR");
    const profileNameEl=document.getElementById("profileName");
    const refEl=document.getElementById("refLink");
    const isProtected=coinEl||nameEl||walletCoinsEl||profileNameEl||refEl;
    if(!isProtected) return;
    if(!user){ window.location.href="login.html"; return; }
    try{
      const doc=await db.collection("users").doc(user.uid).get();
      if(!doc.exists) return;
      const d=doc.data();
      const coins=d.coins||0;
      const myCode=d.myReferralCode||d.referralCode||user.uid.slice(0,6).toUpperCase();
      if(nameEl) nameEl.textContent="Welcome back, "+(d.name||"Player");
      if(coinEl) coinEl.textContent=coins;
      if(walletCoinsEl) walletCoinsEl.textContent=coins;
      if(walletPKREl) walletPKREl.textContent=Math.floor(coins/10);
      if(profileNameEl){
        profileNameEl.innerText=d.name||"Player";
        document.getElementById("profileEmail").innerText=user.email||d.email||"...";
        document.getElementById("profilePhone").innerText=d.phone||"Not Added";
        document.getElementById("profileCoins").innerText=coins;
        document.getElementById("profileRefCode").innerText=myCode;
      }
      if(refEl){
        refEl.value=window.location.origin+"/GOLDPLAY-OFFICIAL-WEBSITE/signup.html?ref="+myCode;
        const snap=await db.collection("users").where("referredBy","==",myCode).get();
        const count=snap.size;
        document.getElementById("totalInvites").innerText=count;
        document.getElementById("refEarned").innerText=count*50;
        const listEl=document.getElementById("invitedList");
        if(count>0){ listEl.innerHTML=""; snap.forEach(s=>{ const u=s.data(); listEl.innerHTML+=`<p style="font-size:13px">👤 ${u.name||u.email} - <b style="color:#22C55E">+50 Coins</b></p>`; }); }
      }
    }catch(e){ console.log(e); }
  });
}

// ===== WITHDRAW =====
let currentUserCoins=0;
async function loadWithdrawPage(){
  const coinsEl=document.getElementById("myCoins");
  if(!coinsEl) return;
  auth.onAuthStateChanged(async (user)=>{
    if(!user){ window.location.href="login
