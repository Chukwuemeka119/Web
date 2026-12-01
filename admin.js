import {fb,esc,CATS,authMsg} from "./firebase.js";
const $=id=>document.getElementById(id);let F,me;
const say=t=>$("msg").textContent=t;
F=await fb();
if(!F)say("Firebase unavailable.");
else F.onAuthStateChanged(F.auth,async u=>{
  me=u;$("out").hidden=!u;
  if(!u){$("login").hidden=false;$("panel").hidden=true;return}
  say("Signed in. Checking admin access…");
  try{
    const a=await Promise.race([F.getDoc(F.doc(F.db,"admins",u.uid)),new Promise((_,r)=>setTimeout(()=>r({code:"timeout"}),10000))]);
    if(!a.exists()){say(`Signed in as ${u.email}, but this account is not an admin yet. In Firestore create collection "admins" with document ID: ${u.uid}`);console.log("Admin UID:",u.uid);return}
    $("login").hidden=true;$("panel").hidden=false;load()}
  catch(e){
    say(e.code==="permission-denied"?"Firestore blocked the admin check. Deploy the rules: run  firebase deploy  from the project folder."
      :e.code==="timeout"||e.code==="unavailable"?"Cannot reach Firestore. Make sure the Firestore database is created (Firebase console → Firestore Database → Create database) and you are online."
      :authMsg(e));
    console.error(e)}
});
$("go").onclick=async()=>{if(!F)return;try{say("Signing in…");await F.signInWithEmailAndPassword(F.auth,$("email").value.trim(),$("password").value)}catch(e){say(authMsg(e))}};
$("out").onclick=()=>F.signOut(F.auth);
const card=(p,btns)=>`<div class="row"><div><b>${(CATS[p.category]||CATS.other)[1]} ${esc(p.name)}</b><p>${esc(p.description)||"No description"}</p><p>${p.latitude}, ${p.longitude} · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=19/${p.latitude}/${p.longitude}">view on map</a></p></div><div class="btns">${btns}</div></div>`;
async function load(){
  const sub=await F.getDocs(F.query(F.collection(F.db,"placeSubmissions"),F.where("status","==","pending")));
  const rows=sub.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.createdAt?.seconds||0)-(b.createdAt?.seconds||0));
  $("pending").innerHTML=rows.length?rows.map(p=>card(p,`<button class="ok" data-a="approve" data-id="${p.id}">Approve</button><button class="no" data-a="reject" data-id="${p.id}">Reject</button>`)).join(""):'<p class="muted">Nothing waiting for review.</p>';
  $("pending")._rows=Object.fromEntries(rows.map(r=>[r.id,r]));
  const pl=await F.getDocs(F.query(F.collection(F.db,"places"),F.where("campusId","==","gidan-kwano")));
  $("live").innerHTML=pl.docs.length?pl.docs.map(d=>card(d.data(),`<button class="no" data-a="remove" data-id="${d.id}">Remove</button>`)).join(""):'<p class="muted">No published places yet.</p>';
}
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-a]");if(!b)return;const id=b.dataset.id,a=b.dataset.a;b.disabled=true;
  try{
    const sref=F.doc(F.db,"placeSubmissions",id);
    if(a==="approve"){const p=$("pending")._rows[id],w=F.writeBatch(F.db);
      w.set(F.doc(F.db,"places",id),{name:p.name,category:p.category,description:p.description||"",latitude:p.latitude,longitude:p.longitude,campusId:"gidan-kwano",status:"approved",approvedBy:me.uid,approvedAt:F.serverTimestamp()});
      w.update(sref,{status:"approved",reviewedBy:me.uid,reviewedAt:F.serverTimestamp()});await w.commit()}
    else if(a==="reject"){await F.updateDoc(sref,{status:"rejected",reviewedBy:me.uid,reviewedAt:F.serverTimestamp()})}
    else if(a==="remove"&&confirm("Remove this place from the public map?")){await F.deleteDoc(F.doc(F.db,"places",id))}
    load()}
  catch(err){alert(err.message);b.disabled=false}
});
