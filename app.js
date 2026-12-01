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

// ===== ADMIN SETTINGS - Website ab Admin se chalegi =====
let APP_SETTINGS = { minWithdrawCoins: 1000, coinRate: 0.1, referralBonus: 50, signupBonus: 20, withdrawEnabled: true, maintenance: false };

async function loadAppSettings(){
  try{
    const doc = await db.collection("settings").doc("app").get();
    if(doc.exists){
      const d = doc.data();
      APP_SETTINGS = {
        minWithdrawCoins: d.minWithdrawCoins || 1000,
        coinRate: d.coinRate || d.pkrRate || 0.1,
        referralBonus: d.referralBonus ?? 50,
        signupBonus: d.signupBonus ?? 20,
        withdrawEnabled: d.withdrawEnabled !== false,
        maintenance: d.maintenance === true
      };
    }
  }catch(e){ console.log("settings load", e); }
  return APP_SETTINGS;
}
function coinsToPKR(coins){ return Math.floor((coins || 0) * APP_SETTINGS.coinRate); }
// Live suno - Admin kuch badle to Website khud update ho jaye
if(db){
  db.collection("settings").doc("app").onSnapshot((doc)=>{
    if(doc.exists){
      const d = doc.data();
      APP_SETTINGS = {
        minWithdrawCoins: d.minWithdrawCoins || 1000,
        coinRate: d.coinRate || d.pkrRate || 0.1,
        referralBonus: d.referralBonus ?? 50,
        signupBonus: d.signupBonus ?? 20,
        withdrawEnabled: d.withdrawEnabled !== false,
        maintenance: d.maintenance === true
      };
      const walletPKREl = document.getElementById("walletPKR");
      const walletCoinsEl = document.getElementById("walletCoins");
      if(walletPKREl && walletCoinsEl) walletPKREl.textContent = coinsToPKR(parseInt(walletCoinsEl.textContent||"0"));
      const rateEl = document.getElementById("coinRateText");
      if(rateEl) rateEl.textContent = "1000 Coins = Rs " + coinsToPKR(1000);
      const minEl = document.getElementById("minWithdrawText");
      if(minEl) minEl.textContent = "Min Withdraw: " + APP_SETTINGS.minWithdrawCoins + " Coins";
    }
  });
}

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
function makeReferralCode(name){ const clean=(name||"USER").replace(/[^A-Za-z0-9]/g,"").toUpperCase().slice(0,4); return clean+Math.floor(1000+Math.random()*9000); }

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
    await loadAppSettings();
    const userCred=await auth.createUserWithEmailAndPassword(email,password);
    const uid=userCred.user.uid;
    const myCode=makeReferralCode(name);
    let startCoins = APP_SETTINGS.signupBonus || 0;
    await db.collection("users").doc(uid).set({
      name:name, email:email, coins:startCoins, balance:0,
      referralCode:myCode, myReferralCode:myCode,
      referredBy:refBy||null, isAdmin:false, tasksDone:[],
      referralCount:0,
      createdAt:firebase.firestore.FieldValue.serverTimestamp()
    });
    if(refBy){
      const snap=await db.collection("users").where("referralCode","==",refBy).limit(1).get();
      if(!snap.empty){
        const inviterId = snap.docs[0].id;
        const bonus = APP_SETTINGS.referralBonus || 0;
        if(bonus > 0){
          await db.collection("users").doc(inviterId).update({
            coins:firebase.firestore.FieldValue.increment(bonus),
            referralCount: firebase.firestore.FieldValue.increment(1)
          });
        }
      }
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

function togglePass(id,btn){ const f=document.getElementById(id); if(!f) return; if(f.type==="password"){ f.type="text"; btn.innerText="🙈"; } else{ f.type="password"; btn.innerText="👁️"; } }
async function doSignup(){ await handleSignup(); }
async function doLogin(){ await handleLogin(); }
function goForgot(){ const e=document.getElementById("loginEmail") ? document.getElementById("loginEmail").value.trim() : ""; window.location.href="forgot.html" + (e ? "?email="+encodeURIComponent(e) : ""); }

document.addEventListener("DOMContentLoaded",()=>{
  loadAppSettings();
  const sForm=document.getElementById("signupForm"); if(sForm) sForm.addEventListener("submit",handleSignup);
  const lForm=document.getElementById("loginForm"); if(lForm) lForm.addEventListener("submit",handleLogin);
});

// ===== TASK / GAME COINS =====
async function completeTask(taskId, reward){
  const user = auth ? auth.currentUser : null;
  if(!user){ showMsg("Please login first"); return; }
  try{
    const ref = db.collection("users").doc(user.uid);
    const doc = await ref.get();
    const d = doc.data() || {};
    const done = d.tasksDone || [];
    if(done.includes(taskId)){ showMsg("Already completed"); return; }
    await ref.update({ coins: firebase.firestore.FieldValue.increment(reward), tasksDone: firebase.firestore.FieldValue.arrayUnion(taskId) });
    showMsg("+" + reward + " Coins Added!");
    const coinEl=document.getElementById("coinBalance"); if(coinEl) coinEl.textContent = (parseInt(coinEl.textContent||"0") + reward);
  }catch(e){ showMsg(e.message); }
}

// ===== REFERRAL TASK - Sirf Ek Task, Alag System Nahi =====
// Tasks page par "Invite 5 Friends" wala button isko call karega
async function completeReferralTask(reward){
  const user = auth ? auth.currentUser : null;
  if(!user){ showMsg("Please login first"); return; }
  try{
    const ref = db.collection("users").doc(user.uid);
    const doc = await ref.get();
    const d = doc.data() || {};
    if((d.tasksDone || []).includes("invite_5_friends")){ showMsg("Already completed"); return; }
    const myCode = d.myReferralCode || d.referralCode;
    let count = d.referralCount || 0;
    if(count < 5){
      const snap = await db.collection("users").where("referredBy","==",myCode).get();
      count = snap.size;
    }
    if(count < 5){ showMsg("Abhi " + count + "/5 Friends aaye hain. " + (5-count) + " aur lao."); return; }
    await ref.update({ coins: firebase.firestore.FieldValue.increment(reward), tasksDone: firebase.firestore.FieldValue.arrayUnion("invite_5_friends") });
    showMsg("+" + reward + " Coins Added! 5 Friends Task Complete!");
  }catch(e){ showMsg(e.message); }
}

// ===== WITHDRAW - Admin Settings se Check ke Saath =====
async function requestWithdraw(){
  const user = auth ? auth.currentUser : null;
  if(!user){ showMsg("Please login first"); return; }
  await loadAppSettings();
  if(APP_SETTINGS.maintenance){ showMsg("Website Maintenance me hai. Thodi der baad try karo."); return; }
  if(!APP_SETTINGS.withdrawEnabled){ showMsg("Withdraw abhi band hai."); return; }
  const coinsInput = document.getElementById("withdrawCoins");
  const methodEl = document.getElementById("withdrawMethod");
  const accountEl = document.getElementById("withdrawAccount");
  const coins = coinsInput ? parseInt(coinsInput.value) : 0;
  const method = methodEl ? methodEl.value : "JazzCash";
  const account = accountEl ? accountEl.value.trim() : "";
  if(!coins || coins <= 0){ showMsg("Coins likho"); return; }
  if(coins < APP_SETTINGS.minWithdrawCoins){ showMsg("Min " + APP_SETTINGS.minWithdrawCoins + " Coins chahiye"); return; }
  if(!account){ showMsg("Account Number likho"); return; }
  try{
    const ref = db.collection("users").doc(user.uid);
    const doc = await ref.get();
    const d = doc.data() || {};
    if((d.coins || 0) < coins){ showMsg("Itne Coins nahi hain"); return; }
    await ref.update({ coins: firebase.firestore.FieldValue.increment(-coins) });
    await db.collection("withdrawals").add({
      userId: user.uid, userName: d.name || "", userEmail: d.email || "",
      coins: coins, pkr: coinsToPKR(coins),
      method: method, account: account,
      status: "pending",
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    showMsg("Withdraw Request bhej di! Rs " + coinsToPKR(coins));
    if(coinsInput) coinsInput.value = "";
    const walletCoinsEl = document.getElementById("walletCoins");
    if(walletCoinsEl) walletCoinsEl.textContent = (d.coins || 0) - coins;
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
      await loadAppSettings();
      if(APP_SETTINGS.maintenance && !window.location.href.includes("dashboard.html")){
        // Maintenance me bhi dashboard khula rehne do, bas msg dikhao
      }
      const doc=await db.collection("users").doc(user.uid).get();
      if(!doc.exists) return;
      const d=doc.data();
      const coins=d.coins||0;
      const myCode=d.myReferralCode||d.referralCode||user.uid.slice(0,6).toUpperCase();
      if(nameEl) nameEl.textContent="Welcome, "+(d.name||"Player");
      if(coinEl) coinEl.textContent=coins;
      if(walletCoinsEl) walletCoinsEl.textContent=coins;
      if(walletPKREl) walletPKREl.textContent=coinsToPKR(coins);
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
        const re=document.getElementById("refEarned"); if(re) re.innerText=count*(APP_SETTINGS.referralBonus||0);
        const listEl=document.getElementById("invitedList");
        if(listEl && count>0){
          listEl.innerHTML="";
          snap.forEach(s=>{ const u=s.data(); listEl.innerHTML+=`<p style="font-size:13px">👤 ${u.name||u.email} - <b style="color:#22C55E">+${APP_SETTINGS.referralBonus||0} Coins</b></p>`; });
        }
        // Referral Task ki progress - Tasks page ke liye
        const prog = document.getElementById("referralTaskProgress");
        if(prog) prog.innerText = count + "/5 Friends";
        const progBar = document.getElementById("referralTaskBar");
        if(progBar) progBar.style.width = Math.min(100, (count/5)*100) + "%";
      }
    }catch(e){ console.log(e); }
  });
  }
