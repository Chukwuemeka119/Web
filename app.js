import {firebaseConfig} from "./firebase-config.js";

// Lazy Firebase loader: the map keeps working even if Firebase fails to load.
import {firebaseConfig as c} from "./firebase-config.js";
const B="https://www.gstatic.com/firebasejs/10.12.2/";
let p;
const configured=()=>!/PASTE/.test(c.apiKey+c.projectId);
function fb(){
  if(!configured()) return Promise.resolve(null);
  return p??=(async()=>{
    const [a,au,fs]=await Promise.all([import(B+"firebase-app.js"),import(B+"firebase-auth.js"),import(B+"firebase-firestore.js")]);
    const app=a.initializeApp(c);
    return {auth:au.getAuth(app),db:fs.getFirestore(app),...au,...fs};
  })().catch(e=>{console.error("Firebase failed to load",e);return null});
}
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const CATS={academic:["Academic","🎓"],hostel:["Hostels","🏠"],food:["Food","🍴"],services:["Services","🏛"],transport:["Transport","🚌"],other:["Other","📍"]};
function authMsg(e){return ({"auth/email-already-in-use":"Account exists. Please sign in.","auth/invalid-credential":"Email or password is incorrect.","auth/weak-password":"Use at least 6 characters.","auth/invalid-email":"Enter a valid email.","auth/too-many-requests":"Too many attempts. Try again later.","auth/network-request-failed":"Network problem. Check your connection."})[e.code]||e.message}

const $=id=>document.getElementById(id);
const CENTER=[9.53101,6.44690]; // approximate reference; verify in the field
const map=L.map("map").setView(CENTER,15);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,crossOrigin:true,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const pin=(k,e)=>L.divIcon({className:"",html:`<div class="pin pin-${k}"><span>${e}</span></div>`,iconSize:[34,34],iconAnchor:[17,34],popupAnchor:[0,-30]});
L.marker(CENTER,{icon:pin("ref","🏫")}).addTo(map).bindPopup("<b>Gidan Kwano Campus</b><br>Approximate starting reference. Verify landmarks during survey.");
let F=null,user=null,places=[],markers=[],cat="all",pickM=null,picking=false,pv=["",""];
$("cats").innerHTML=`<button class="active" data-cat="all">All places</button>`+Object.entries(CATS).map(([k,v])=>`<button data-cat="${k}">${v[1]} ${v[0]}</button>`).join("");
$("category").innerHTML=`<option value="">Choose category</option>`+Object.entries(CATS).map(([k,v])=>`<option value="${k}">${v[1]} ${v[0]}</option>`).join("");
const msg=(t,e=false)=>{$("status").textContent=t;$("status").className=e?"err":""};
const dist=(a,b,c,d)=>{const r=x=>x*Math.PI/180,h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return 12742000*Math.asin(Math.sqrt(h))};
function render(){
  markers.forEach(m=>map.removeLayer(m));markers=[];fillRoute();
  const t=$("search").value.toLowerCase().trim();
  const shown=places.filter(p=>(cat==="all"||p.category===cat)&&`${p.name} ${p.description||""} ${CATS[p.category]?.[0]||""}`.toLowerCase().includes(t));
  $("count").textContent=shown.length+" approved";$("places").innerHTML="";
  if(!shown.length){$("places").innerHTML='<p class="empty">No approved places in this view yet. Help survey and verify Gidan Kwano.</p>';return}
  shown.forEach(p=>{
    const [lbl,ico]=CATS[p.category]||CATS.other,ll=[p.latitude,p.longitude];
    const pop=`<div class="pop"><b>${esc(p.name)}</b><br>${esc(p.description)}<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ll[0]},${ll[1]}&travelmode=walking">Directions</a><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${ll[0]}&mlon=${ll[1]}#map=19/${ll[0]}/${ll[1]}">OpenStreetMap</a><br><a href="#" data-routeto="${p.id}">Walk here</a><a href="#" data-share="${p.id}" data-name="${esc(p.name)}">Share</a></div>`;
    {const mk=L.marker(ll,{icon:pin(p.category in CATS?p.category:"other",ico)}).addTo(map).bindPopup(pop);mk.pid=p.id;markers.push(mk)}
    const b=document.createElement("button");b.className="place";b.innerHTML=`<b>${ico} ${esc(p.name)}</b><small>${lbl} · Verified listing</small>`;
    b.onclick=()=>{map.setView(ll,18);document.getElementById("map").scrollIntoView({behavior:"smooth",block:"center"})};$("places").appendChild(b);
  });
  if(!t&&cat==="all"&&markers.length>1&&!render.fit){map.fitBounds(L.featureGroup(markers).getBounds().pad(.2));render.fit=1}
  openShared();
}
const cached=()=>{try{return JSON.parse(localStorage.getItem("fm-places")||"[]")}catch{return[]}};
const saveCache=()=>{try{localStorage.setItem("fm-places",JSON.stringify(places.map(({id,name,category,description,latitude,longitude})=>({id,name,category,description,latitude,longitude}))))}catch{}};
const useCache=txt=>{const c=cached();if(c.length){places=c;render();$("count").textContent=c.length+" saved places (offline)"}else $("count").textContent=txt};
async function loadPlaces(){
  try{const q=F.query(F.collection(F.db,"places"),F.where("campusId","==","gidan-kwano"),F.where("status","==","approved"));
    places=(await F.getDocs(q)).docs.map(d=>({id:d.id,...d.data()})).filter(p=>typeof p.latitude==="number"&&typeof p.longitude==="number");saveCache();render()}
  catch(e){console.warn(e);useCache("Could not load places")}
}
(async()=>{
  places=cached();if(places.length)render();
  if(!configured()){$("count").textContent="Firebase not connected";return}
  F=await fb();
  if(!F){useCache("Offline — map only");return}
  F.onAuthStateChanged(F.auth,u=>{user=u;if(u?.email)F.setDoc(F.doc(F.db,"users",u.uid),{email:u.email.toLowerCase(),updatedAt:F.serverTimestamp()}).catch(()=>{});$("signedout").hidden=!!u;$("signedin").hidden=!u;$("who").textContent=u?.email||"";$("mine").hidden=!u;if(u)loadMine()});
  loadPlaces();
})();
$("open").onclick=()=>$("modal").showModal();$("close").onclick=()=>$("modal").close();
$("modal").addEventListener("click",e=>{if(e.target.id==="modal")$("modal").close()});
const need=()=>{if(!F){msg("Connection to Firebase unavailable. Try again later.",true);return false}return true};
const cred=()=>[$("email").value.trim(),$("password").value];
$("signup").onclick=async()=>{if(!need())return;try{await F.createUserWithEmailAndPassword(F.auth,...cred());msg("Account created. You can now submit a place.")}catch(e){msg(authMsg(e),true)}};
$("login").onclick=async()=>{if(!need())return;try{await F.signInWithEmailAndPassword(F.auth,...cred());msg("Signed in. You can submit a place.")}catch(e){msg(authMsg(e),true)}};
$("forgot").onclick=async()=>{if(!need())return;const em=$("email").value.trim();if(!em)return msg("Enter your email first.",true);try{await F.sendPasswordResetEmail(F.auth,em);msg("Password reset email sent.")}catch(e){msg(authMsg(e),true)}};
$("logout").onclick=()=>F?.signOut(F.auth);
$("gps").onclick=()=>{
  if(!navigator.geolocation)return $("gpsstatus").textContent="GPS unavailable in this browser.";
  $("gpsstatus").textContent="Requesting permission…";
  navigator.geolocation.getCurrentPosition(p=>{$("lat").value=p.coords.latitude.toFixed(7);$("lng").value=p.coords.longitude.toFixed(7);$("gpsstatus").textContent="GPS captured; accuracy about "+Math.round(p.coords.accuracy)+" metres."+(p.coords.accuracy>40?" That is rough — tap “Pick on map” to set the exact spot.":"")},
  ()=>{$("gpsstatus").textContent="Could not get GPS. Check permission and try outdoors."},{enableHighAccuracy:true,timeout:15000,maximumAge:0});
};
$("form").onsubmit=async e=>{
  e.preventDefault();if(!need())return;if(!user)return msg("Create an account or sign in first.",true);
  const lat=Number($("lat").value),lng=Number($("lng").value),name=$("name").value.trim();
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)return msg("Enter valid coordinates.",true);
  const dup=places.find(p=>dist(lat,lng,p.latitude,p.longitude)<30&&p.name.toLowerCase()===name.toLowerCase());
  if(dup&&!confirm(`“${dup.name}” is already mapped within 30 m. Submit anyway?`))return;
  try{$("submit").disabled=true;
    await F.addDoc(F.collection(F.db,"placeSubmissions"),{name,category:$("category").value,description:$("description").value.trim(),latitude:lat,longitude:lng,campusId:"gidan-kwano",status:"pending",submittedBy:user.uid,createdAt:F.serverTimestamp()});
    msg("Submitted. It stays hidden until an admin verifies it.");$("form").reset();loadMine()}
  catch(err){msg(err.code==="permission-denied"?"Not allowed: check the coordinates are on campus and fields are valid.":authMsg(err),true)}
  finally{$("submit").disabled=false}
};

// ---- My submissions (status feedback for contributors)
async function loadMine(){
  if(!F||!user)return;
  try{const s=await F.getDocs(F.query(F.collection(F.db,"placeSubmissions"),F.where("submittedBy","==",user.uid)));
    const rows=s.docs.map(d=>d.data()).sort((x,y)=>(y.createdAt?.seconds||0)-(x.createdAt?.seconds||0));
    $("minelist").innerHTML=rows.length?rows.map(r=>`<div class="mine"><span>${esc(r.name)}${r.status==="rejected"&&r.reviewNote?`<small class="why">${esc(r.reviewNote)}</small>`:""}</span><b class="st st-${esc(r.status)}">${esc(r.status)}</b></div>`).join(""):'<p class="muted">Nothing submitted yet.</p>'}
  catch(e){console.warn(e)}
}
// ---- Pick a precise spot by tapping the map (GPS indoors is often 50-100 m off)
const setPick=ll=>{$("lat").value=ll.lat.toFixed(7);$("lng").value=ll.lng.toFixed(7)};
$("pick").onclick=()=>{
  pv=[$("lat").value,$("lng").value];$("modal").close();picking=true;$("pickbar").hidden=false;
  const la=parseFloat(pv[0]),ln=parseFloat(pv[1]),start=Number.isFinite(la)&&Number.isFinite(ln)?L.latLng(la,ln):map.getCenter();
  if(pickM)map.removeLayer(pickM);
  pickM=L.marker(start,{draggable:true,icon:pin("ref","📍"),zIndexOffset:1000}).addTo(map);
  pickM.on("dragend",()=>setPick(pickM.getLatLng()));setPick(start);
  map.setView(start,Math.max(map.getZoom(),17));$("map").scrollIntoView({behavior:"smooth",block:"center"});
};
map.on("click",e=>{if(picking&&pickM){pickM.setLatLng(e.latlng);setPick(e.latlng)}});
function endPick(){picking=false;$("pickbar").hidden=true;if(pickM){map.removeLayer(pickM);pickM=null}$("modal").showModal()}
$("pickdone").onclick=()=>{$("gpsstatus").textContent="Spot chosen on the map.";endPick()};
$("pickcancel").onclick=()=>{$("lat").value=pv[0];$("lng").value=pv[1];endPick()};
// ---- Install as an app + offline shell
let dp;addEventListener("beforeinstallprompt",e=>{e.preventDefault();dp=e;$("install").hidden=false});
$("install").onclick=async()=>{if(!dp)return;dp.prompt();await dp.userChoice;dp=null;$("install").hidden=true};
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));

// ---- Share a place + walking routes
const toast=t=>{const e=$("toast");e.textContent=t;e.hidden=false;clearTimeout(toast.t);toast.t=setTimeout(()=>e.hidden=true,2600)};
function openShared(){
  if(openShared.done)return;const id=new URLSearchParams(location.search).get("place");if(!id)return;
  const m=markers.find(x=>x.pid===id);if(m){openShared.done=1;map.setView(m.getLatLng(),18);m.openPopup()}
}
async function share(id,name){
  const url=location.origin+location.pathname+"?place="+encodeURIComponent(id);
  try{if(navigator.share){await navigator.share({title:name,text:"Find "+name+" on FUTMINNA Map",url})}else{await navigator.clipboard.writeText(url);toast("Link copied")}}
  catch(e){if(e.name!=="AbortError")toast(url)}
}
function fillRoute(){
  const f=$("rfrom"),t=$("rto"),fv=f.value,tv=t.value,o=places.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
  f.innerHTML='<option value="me">📍 My location</option>'+o;t.innerHTML=o||'<option value="">No places yet</option>';
  if(fv)f.value=fv;if(tv)t.value=tv;
}
let routeL=null;
const here=()=>new Promise((res,rej)=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>res([p.coords.latitude,p.coords.longitude]),()=>rej(new Error("Location unavailable. Allow location access or pick a place.")),{enableHighAccuracy:true,timeout:12000}):rej(new Error("Location is not supported.")));
const pt=async v=>{if(v==="me")return here();const p=places.find(x=>x.id===v);if(!p)throw new Error("Choose a place first.");return[p.latitude,p.longitude]};
$("rgo").onclick=async()=>{
  const info=$("rinfo");
  try{if($("rfrom").value===$("rto").value){info.textContent="Choose two different places.";return}
    info.textContent="Finding route…";const A=await pt($("rfrom").value),B=await pt($("rto").value);
    let pts=[A,B],d=dist(A[0],A[1],B[0],B[1]),note="straight-line estimate";
    try{const r=await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${A[1]},${A[0]};${B[1]},${B[0]}?overview=full&geometries=geojson`,{signal:AbortSignal.timeout(8000)});
      const rt=(await r.json()).routes?.[0];if(rt){pts=rt.geometry.coordinates.map(c=>[c[1],c[0]]);d=rt.distance;note="walking route from OpenStreetMap paths"}}catch{}
    if(routeL)map.removeLayer(routeL);
    routeL=L.polyline(pts,{color:"#6d28d9",weight:5,opacity:.85,dashArray:note.startsWith("straight")?"8 8":null}).addTo(map);
    map.fitBounds(routeL.getBounds().pad(.25));$("map").scrollIntoView({behavior:"smooth",block:"center"});
    info.textContent=`${d>=1000?(d/1000).toFixed(2)+" km":Math.round(d)+" m"} · about ${Math.max(1,Math.round(d/80))} min on foot (${note}). Verify on the ground.`}
  catch(e){info.textContent=e.message}
};
$("rclear").onclick=()=>{if(routeL){map.removeLayer(routeL);routeL=null}$("rinfo").textContent="Route cleared."};
document.addEventListener("click",e=>{
  const s=e.target.closest("[data-share]");if(s){e.preventDefault();share(s.dataset.share,s.dataset.name);return}
  const r=e.target.closest("[data-routeto]");if(r){e.preventDefault();$("rto").value=r.dataset.routeto;$("rfrom").value="me";map.closePopup();document.querySelector(".route").scrollIntoView({behavior:"smooth",block:"center"})}
});
$("search").oninput=render;
$("cats").onclick=e=>{const b=e.target.closest("[data-cat]");if(!b)return;cat=b.dataset.cat;document.querySelectorAll("[data-cat]").forEach(x=>x.classList.toggle("active",x===b));render()};
$("locate").onclick=()=>{
  if(!navigator.geolocation)return alert("Location is not supported.");
  navigator.geolocation.getCurrentPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];map.setView(ll,18);L.circleMarker(ll,{radius:8,color:"#fff",weight:3,fillColor:"#6d28d9",fillOpacity:1}).addTo(map).bindPopup("Your current location").openPopup()},()=>alert("Location unavailable. Check browser permission."),{enableHighAccuracy:true,timeout:12000});
};

const OWNERS=["michaelweb030@gmail.com"]; // keep in sync with isSuper() in firestore.rules
let adminInit=false;
async function initAdmin(){
if(adminInit)return;adminInit=true;
const $=id=>document.getElementById(id);let F,me;
const say=t=>$("a-msg").textContent=t;
const isOwner=()=>OWNERS.includes((me?.email||"").toLowerCase());
F=await fb();
if(!F){say("Firebase unavailable.");return}
F.onAuthStateChanged(F.auth,async u=>{
  me=u;$("a-out").hidden=!u;
  if(!u){$("a-login").hidden=false;$("a-panel").hidden=true;return}
  say("Signed in. Checking admin access…");
  try{
    await Promise.race([F.getDocs(F.collection(F.db,"admins")),new Promise((_,r)=>setTimeout(()=>r({code:"timeout"}),10000))]);
    $("a-login").hidden=true;$("a-panel").hidden=false;$("a-owner").hidden=!isOwner();load()}
  catch(e){
    $("a-login").hidden=false;$("a-panel").hidden=true;
    say(e.code==="permission-denied"?`Signed in as ${u.email}, but this account is not an admin. Ask the owner to add you, or deploy the latest rules with: firebase deploy`
      :e.code==="timeout"||e.code==="unavailable"?"Cannot reach Firestore. Make sure the Firestore database is created and you are online."
      :authMsg(e));
    console.error(e)}
});
$("a-go").onclick=async()=>{try{say("Signing in…");await F.signInWithEmailAndPassword(F.auth,$("a-email").value.trim(),$("a-password").value)}catch(e){say(authMsg(e))}};
$("a-out").onclick=()=>F.signOut(F.auth);
const card=(p,btns)=>`<div class="row"><div><b>${(CATS[p.category]||CATS.other)[1]} ${esc(p.name)}</b><p>${esc(p.description)||"No description"}</p><p>${p.latitude}, ${p.longitude} · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=19/${p.latitude}/${p.longitude}">view on map</a></p></div><div class="btns">${btns}</div></div>`;
const pcard=p=>`<div class="row prow"><div class="pf"><input class="f-name" value="${esc(p.name)}" maxlength="90" aria-label="Name"><select class="f-cat" aria-label="Category">${Object.entries(CATS).map(([k,v])=>`<option value="${k}"${k===p.category?" selected":""}>${v[1]} ${v[0]}</option>`).join("")}</select><input class="f-desc" value="${esc(p.description||"")}" maxlength="300" placeholder="Description" aria-label="Description"><div class="coords"><input class="f-lat" type="number" step="any" value="${p.latitude}" aria-label="Latitude"><input class="f-lng" type="number" step="any" value="${p.longitude}" aria-label="Longitude"></div><p><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.latitude}&mlon=${p.longitude}#map=19/${p.latitude}/${p.longitude}">check on map</a> · edit anything above before approving</p></div><div class="btns"><button class="ok" data-a="approve" data-id="${p.id}">Approve</button><button class="no" data-a="reject" data-id="${p.id}">Reject</button></div></div>`;
async function loadAdmins(){
  const s=await F.getDocs(F.collection(F.db,"admins"));
  $("a-admins").innerHTML=s.docs.length?s.docs.map(d=>{const x=d.data();return `<div class="row"><div><b>${esc(x.email||"(no email)")}</b><p>${esc(d.id)}</p></div>${isOwner()?`<div class="btns"><button class="no" data-a="deladmin" data-id="${d.id}">Remove</button></div>`:""}</div>`}).join(""):'<p class="muted">No extra admins yet. The owner account always has access.</p>';
}
async function load(){
  const sub=await F.getDocs(F.query(F.collection(F.db,"placeSubmissions"),F.where("status","==","pending")));
  const rows=sub.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.createdAt?.seconds||0)-(b.createdAt?.seconds||0));
  $("a-pending").innerHTML=rows.length?rows.map(pcard).join(""):'<p class="muted">Nothing waiting for review.</p>';
  $("a-pending")._rows=Object.fromEntries(rows.map(r=>[r.id,r]));
  const pl=await F.getDocs(F.query(F.collection(F.db,"places"),F.where("campusId","==","gidan-kwano")));
  $("a-live").innerHTML=pl.docs.length?pl.docs.map(d=>card(d.data(),`<button class="no" data-a="remove" data-id="${d.id}">Remove</button>`)).join(""):'<p class="muted">No published places yet.</p>';
  loadAdmins();
}
$("a-addbtn").onclick=async()=>{
  const em=$("a-newadmin").value.trim().toLowerCase(),m=$("a-adminmsg");
  if(!em){m.textContent="Enter an email.";return}
  try{m.textContent="Looking up…";
    const r=await F.getDocs(F.query(F.collection(F.db,"users"),F.where("email","==",em)));
    if(r.empty){m.textContent="No account found for that email. They must open the site and sign in (or create an account) once first.";return}
    await F.setDoc(F.doc(F.db,"admins",r.docs[0].id),{email:em,role:"admin",addedBy:me.uid,addedAt:F.serverTimestamp()});
    m.textContent=em+" is now an admin.";$("a-newadmin").value="";loadAdmins()}
  catch(e){m.textContent=e.code==="permission-denied"?"Only the owner can add admins.":authMsg(e)}
};
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-a]");if(!b||$("a-panel").hidden)return;const id=b.dataset.id,a=b.dataset.a;b.disabled=true;
  try{
    const sref=F.doc(F.db,"placeSubmissions",id);
    if(a==="approve"){const row=b.closest(".prow"),v=s=>row.querySelector(s).value.trim(),w=F.writeBatch(F.db);
      const d={name:v(".f-name"),category:v(".f-cat"),description:v(".f-desc"),latitude:Number(v(".f-lat")),longitude:Number(v(".f-lng"))};
      if(d.name.length<2||!Number.isFinite(d.latitude)||!Number.isFinite(d.longitude))throw new Error("Check the name and coordinates.");
      w.set(F.doc(F.db,"places",id),{...d,campusId:"gidan-kwano",status:"approved",approvedBy:me.uid,approvedAt:F.serverTimestamp()});
      w.update(sref,{status:"approved",reviewedBy:me.uid,reviewedAt:F.serverTimestamp()});await w.commit()}
    else if(a==="reject"){const note=prompt("Reason for rejecting (shown to the contributor, optional):","");if(note===null){b.disabled=false;return}
      await F.updateDoc(sref,{status:"rejected",reviewedBy:me.uid,reviewedAt:F.serverTimestamp(),...(note.trim()?{reviewNote:note.trim().slice(0,200)}:{})})}
    else if(a==="remove"&&confirm("Remove this place from the public map?")){await F.deleteDoc(F.doc(F.db,"places",id))}
    else if(a==="deladmin"&&confirm("Remove this admin?")){await F.deleteDoc(F.doc(F.db,"admins",id))}
    load()}
  catch(err){alert(err.message);b.disabled=false}
});
}

function route(){const a=location.hash==="#admin";document.getElementById("pubview").hidden=a;document.getElementById("adminview").hidden=!a;
document.title=a?"FUTMINNA Map — Admin review":"FUTMINNA Map — Gidan Kwano Campus Guide";if(a)initAdmin();else map.invalidateSize()}
addEventListener("hashchange",route);route();
