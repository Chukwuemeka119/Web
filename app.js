import {fb,configured,esc,CATS,authMsg} from "./firebase.js";
const $=id=>document.getElementById(id);
const CENTER=[9.53101,6.44690]; // approximate reference; verify in the field
const map=L.map("map").setView(CENTER,15);
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
const pin=(k,e)=>L.divIcon({className:"",html:`<div class="pin pin-${k}"><span>${e}</span></div>`,iconSize:[34,34],iconAnchor:[17,34],popupAnchor:[0,-30]});
L.marker(CENTER,{icon:pin("ref","🏫")}).addTo(map).bindPopup("<b>Gidan Kwano Campus</b><br>Approximate starting reference. Verify landmarks during survey.");
let F=null,user=null,places=[],markers=[],cat="all";
$("cats").innerHTML=`<button class="active" data-cat="all">All places</button>`+Object.entries(CATS).map(([k,v])=>`<button data-cat="${k}">${v[1]} ${v[0]}</button>`).join("");
$("category").innerHTML=`<option value="">Choose category</option>`+Object.entries(CATS).map(([k,v])=>`<option value="${k}">${v[1]} ${v[0]}</option>`).join("");
const msg=(t,e=false)=>{$("status").textContent=t;$("status").className=e?"err":""};
const dist=(a,b,c,d)=>{const r=x=>x*Math.PI/180,h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return 12742000*Math.asin(Math.sqrt(h))};
function render(){
  markers.forEach(m=>map.removeLayer(m));markers=[];
  const t=$("search").value.toLowerCase().trim();
  const shown=places.filter(p=>(cat==="all"||p.category===cat)&&`${p.name} ${p.description||""} ${CATS[p.category]?.[0]||""}`.toLowerCase().includes(t));
  $("count").textContent=shown.length+" approved";$("places").innerHTML="";
  if(!shown.length){$("places").innerHTML='<p class="empty">No approved places in this view yet. Help survey and verify Gidan Kwano.</p>';return}
  shown.forEach(p=>{
    const [lbl,ico]=CATS[p.category]||CATS.other,ll=[p.latitude,p.longitude];
    const pop=`<div class="pop"><b>${esc(p.name)}</b><br>${esc(p.description)}<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${ll[0]},${ll[1]}&travelmode=walking">Directions</a><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${ll[0]}&mlon=${ll[1]}#map=19/${ll[0]}/${ll[1]}">OpenStreetMap</a></div>`;
    markers.push(L.marker(ll,{icon:pin(p.category in CATS?p.category:"other",ico)}).addTo(map).bindPopup(pop));
    const b=document.createElement("button");b.className="place";b.innerHTML=`<b>${ico} ${esc(p.name)}</b><small>${lbl} · Verified listing</small>`;
    b.onclick=()=>{map.setView(ll,18);document.getElementById("map").scrollIntoView({behavior:"smooth",block:"center"})};$("places").appendChild(b);
  });
  if(!t&&cat==="all"&&markers.length>1&&!render.fit){map.fitBounds(L.featureGroup(markers).getBounds().pad(.2));render.fit=1}
}
async function loadPlaces(){
  try{const q=F.query(F.collection(F.db,"places"),F.where("campusId","==","gidan-kwano"),F.where("status","==","approved"));
    places=(await F.getDocs(q)).docs.map(d=>({id:d.id,...d.data()})).filter(p=>typeof p.latitude==="number"&&typeof p.longitude==="number");render()}
  catch(e){console.warn(e);$("count").textContent="Could not load places"}
}
(async()=>{
  if(!configured()){$("count").textContent="Firebase not connected";return}
  F=await fb();
  if(!F){$("count").textContent="Offline — map only";return}
  F.onAuthStateChanged(F.auth,u=>{user=u;$("signedout").hidden=!!u;$("signedin").hidden=!u;$("who").textContent=u?.email||""});
  loadPlaces();
})();
$("open").onclick=()=>$("modal").showModal();$("close").onclick=()=>$("modal").close();
$("modal").addEventListener("click",e=>{if(e.target.id==="modal")$("modal").close()});
const need=()=>{if(!F){msg("Connection to Firebase unavailable. Try again later.",true);return false}return true};
const cred=()=>[$("email").value.trim(),$("password").value];
$("signup").onclick=async()=>{if(!need())return;try{await F.createUserWithEmailAndPassword(F.auth,...cred());msg("Account created. You can now submit a place.")}catch(e){msg(authMsg(e),true)}};
$("login").onclick=async()=>{if(!need())return;try{await F.signInWithEmailAndPassword(F.auth,...cred());msg("Signed in. You can submit a place.")}catch(e){msg(authMsg(e),true)}};
$("reset").onclick=async()=>{if(!need())return;const em=$("email").value.trim();if(!em)return msg("Enter your email first.",true);try{await F.sendPasswordResetEmail(F.auth,em);msg("Password reset email sent.")}catch(e){msg(authMsg(e),true)}};
$("logout").onclick=()=>F?.signOut(F.auth);
$("gps").onclick=()=>{
  if(!navigator.geolocation)return $("gpsstatus").textContent="GPS unavailable in this browser.";
  $("gpsstatus").textContent="Requesting permission…";
  navigator.geolocation.getCurrentPosition(p=>{$("lat").value=p.coords.latitude.toFixed(7);$("lng").value=p.coords.longitude.toFixed(7);$("gpsstatus").textContent="GPS captured; accuracy about "+Math.round(p.coords.accuracy)+" metres. Retry outdoors if accuracy is poor."},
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
    msg("Submitted. It stays hidden until an admin verifies it.");$("form").reset()}
  catch(err){msg(err.code==="permission-denied"?"Not allowed: check the coordinates are on campus and fields are valid.":authMsg(err),true)}
  finally{$("submit").disabled=false}
};
$("search").oninput=render;
$("cats").onclick=e=>{const b=e.target.closest("[data-cat]");if(!b)return;cat=b.dataset.cat;document.querySelectorAll("[data-cat]").forEach(x=>x.classList.toggle("active",x===b));render()};
$("locate").onclick=()=>{
  if(!navigator.geolocation)return alert("Location is not supported.");
  navigator.geolocation.getCurrentPosition(p=>{const ll=[p.coords.latitude,p.coords.longitude];map.setView(ll,18);L.circleMarker(ll,{radius:8,color:"#fff",weight:3,fillColor:"#6d28d9",fillOpacity:1}).addTo(map).bindPopup("Your current location").openPopup()},()=>alert("Location unavailable. Check browser permission."),{enableHighAccuracy:true,timeout:12000});
};
