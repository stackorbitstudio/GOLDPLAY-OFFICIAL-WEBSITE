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

// ===== SMALL MESSAGE - NO POPUP =====
function showMsg(msg){
  let t=document.getElementById("toast");
  if(!t){
    t=document.createElement("div"); t.id="toast";
    t.style.cssText="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:12px 18px;border-radius:10px;z-index:9999;font-size:14px;box-shadow:0 4px 20px rgba(0,0,0,0.3);text-align:center;max-width:90%";
    document.body.appendChild(t);
  }
  t.innerText=msg; t.style.display="block";
  setTimeout(()=>{ t.style.display="none"; },3000);
}

// ===== SIDEBAR =====
function openSide(){ var s=document.getElementById('sidebar'); if(s) s.classList.add('open'); var o=document.getElementById('overlay'); if(o) o.classList.add('show'); }
function closeSide(){ var s=document.getElementById('sidebar'); if(s) s.classList.remove('open'); var o=document.getElementById('overlay'); if(o) o.classList.remove('show'); }
function askLogout(){ closeSide(); var p=document.getElementById('logoutPopup'); if(p) p.classList.add('show'); }
function closeLogout(){ var p=document.getElementById('logoutPopup'); if(p) p.classList.remove('show'); }
function doLogout(){ closeLogout(); if(auth){ auth.signOut().then(()=>{ window.location.href='index.html'; }); } else { window.location.href='index.html'; } }

// ===== SIGNUP / LOGIN =====
function makeReferralCode(name){
  const clean=(name||"USER").replace(/[^A-Za-z0-9]/g,"").toUpperCase().slice(0,4);
  return clean+Math.floor(1000+Math.random()*9000);
}

async function handleSignup(e){
  if(e) e.preventDefault();
  const name=document.getElementById("signupName").value.trim();
  const email=document.getElementById("signupEmail").value.trim();
  const password=document.getElementById("signupPassword").value;
  const confirm=document.getElementById("signupConfirm") ? document.getElementById("signupConfirm").value : password;
  const refBy=document.getElementById("referralInput") ? document.getElementById("referralInput").value.trim().toUpperCase() : "";
  const btn=document.getElementById("signupBtn");
  const err=document.getElementById("err");
  if(password !== confirm){ if(err) err.innerText="Passwords do not match!"; else showMsg("Passwords do not match!"); return; }
  if(password.length < 6){ if(err) err.innerText="Password must be at least 6 characters!"; else showMsg("Password must be at least 6 characters!"); return; }
  if(btn) btn.textContent="Creating Account...";
  try{
    const userCred=await auth.createUserWithEmailAndPassword(email,password);
    const uid=userCred.user.uid;
    const myCode=makeReferralCode(name);
    let startCoins = refBy ? 20 : 0;
    await db.collection("users").doc(uid).set({ name:name,email:email,coins:startCoins,balance:0, referralCode:myCode,myReferralCode:myCode, referredBy:refBy||null,isAdmin:false, tasksDone:[], createdAt:firebase.firestore.FieldValue.serverTimestamp() });
    if(refBy){
      const snap=await db.collection("users").where("referralCode","==",refBy).limit(1).get();
      if(!snap.empty){ await db.collection("users").doc(snap.docs[0].id).update({ coins:firebase.firestore.FieldValue.increment(50) }); }
    }
    window.location.href="dashboard.html";
  }catch(er){ if(err) err.innerText=er.message; else showMsg(er.message); if(btn) btn.textContent="CREATE ACCOUNT"; }
}

async function handleLogin(e){
  if(e) e.preventDefault();
  const email=document.getElementById("loginEmail").value.trim();
  const password=document.getElementById("loginPassword").value;
  const err=document.getElementById("err");
  try{ await auth.signInWithEmailAndPassword(email,password); window.location.href="dashboard.html"; }
  catch(er){ if(err) err.innerText=er.message; else showMsg(er.message); }
}

function togglePass(id,btn){
  const f=document.getElementById(id);
  if(!f) return;
  if(f.type==="password"){ f.type="text"; btn.innerText="🙈"; }
  else{ f.type="password"; btn.innerText="👁️"; }
}

async function doSignup(){ await handleSignup(); }
async function doLogin(){ await handleLogin(); }

function goForgot(){
  const e=document.getElementById("loginEmail") ? document.getElementById("loginEmail").value.trim() : "";
  window.location.href="forgot.html" + (e ? "?email="+encodeURIComponent(e) : "");
}

document.addEventListener("DOMContentLoaded",()=>{
  const sForm=document.getElementById("signupForm");
  if(sForm) sForm.addEventListener("submit",handleSignup);
  const lForm=document.getElementById("loginForm");
  if(lForm) lForm.addEventListener("submit",handleLogin);
});

// ===== TASK / GAME COINS =====
// Koi bhi game / task complete ho to ye call hoga. Dobara same task pe coins nahi milenge.
async function completeTask(taskId, reward){
  const user = auth ? auth.currentUser : null;
  if(!user){ showMsg("Please login first"); return; }
  try{
    const ref = db.collection("users").doc(user.uid);
    const doc = await ref.get();
    const d = doc.data() || {};
    const done = d.tasksDone || [];
    if(done.includes(taskId)){ showMsg("Already completed"); return; }
    await ref.update({
      coins: firebase.firestore.FieldValue.increment(reward),
      tasksDone: firebase.firestore.FieldValue.arrayUnion(taskId)
    });
    showMsg("+" + reward + " Coins Added!");
    const coinEl=document.getElementById("coinBalance");
    if(coinEl) coinEl.textContent = (parseInt(coinEl.textContent||"0") + reward);
  }catch(e){ showMsg(e.message); }
}

// ===== DASHBOARD + WALLET + PROFILE + REFERRAL =====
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
      if(nameEl) nameEl.textContent="Welcome, "+(d.name||"Player");
      if(coinEl) coinEl.textContent=coins;
      if(walletCoinsEl) walletCoinsEl.textContent=coins;
      if(walletPKREl) walletPKREl.textContent=Math.floor(coins/10);
      if(profileNameEl){
        profileNameEl.innerText=d.name||"Player";
        const pe=document.getElementById("profileEmail"); if(pe) pe.innerText=user.email||d.email||"...";
        const pp=document.getElementById("profilePhone"); if(pp) pp.innerText=d.phone||"Not Added";
        const pc=document.getElementById("profileCoins"); if(pc) pc.innerText=coins;
        const pr=document.getElementById("profileRefCode"); if(pr) pr.innerText=myCode;
      }
      if(refEl){
        refEl.value=window.location.origin+"/GOLDPLAY-OFFICIAL-WEBSITE/signup.html?ref="+myCode;
        const snap=await db.collection("users").where("referredBy","==",myCode).get();
        const count=snap.size;
        const ti=document.getElementById("totalInvites"); if(ti) ti.innerText=count;
        const re=document.getElementById("refEarned"); if(re) re.innerText=count*50;
        const listEl=document.getElementById("invitedList");
        if(listEl && count>0){ listEl.innerHTML=""; snap.forEach(s=>{ const u=s.data(); listEl.innerHTML+=`<p style="font-size:13px">👤 ${u.name||u.email} - <b style="color:#22C55E">+50 Coins</b></p>`; }); }
      }
    }catch(e){ console.log(e); }
  });
                          }
