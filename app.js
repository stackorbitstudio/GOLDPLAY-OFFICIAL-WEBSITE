// GoldPlay - Shared JS for Sidebar and Logout
function openSide(){
  var s=document.getElementById('sidebar'); if(s) s.classList.add('open');
  var o=document.getElementById('overlay'); if(o) o.classList.add('show');
}
function closeSide(){
  var s=document.getElementById('sidebar'); if(s) s.classList.remove('open');
  var o=document.getElementById('overlay'); if(o) o.classList.remove('show');
}
function askLogout(){
  closeSide();
  var p=document.getElementById('logoutPopup'); if(p) p.classList.add('show');
}
function closeLogout(){
  var p=document.getElementById('logoutPopup'); if(p) p.classList.remove('show');
}
function doLogout(){
  closeLogout();
  window.location.href='index.html';
}
// Swipe to close Sidebar
var startX=0;
document.addEventListener('touchstart',function(e){ startX=e.touches[0].clientX; });
document.addEventListener('touchend',function(e){
  var endX=e.changedTouches[0].clientX;
  var s=document.getElementById('sidebar');
  if(s && s.classList.contains('open') && endX-startX>80){ closeSide(); }
});
