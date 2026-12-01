// Lazy Firebase loader: the map keeps working even if Firebase fails to load.
import {firebaseConfig as c} from "./firebase-config.js";
const B="https://www.gstatic.com/firebasejs/10.12.2/";
let p;
export const configured=()=>!/PASTE/.test(c.apiKey+c.projectId);
export function fb(){
  if(!configured()) return Promise.resolve(null);
  return p??=(async()=>{
    const [a,au,fs]=await Promise.all([import(B+"firebase-app.js"),import(B+"firebase-auth.js"),import(B+"firebase-firestore.js")]);
    const app=a.initializeApp(c);
    return {auth:au.getAuth(app),db:fs.getFirestore(app),...au,...fs};
  })().catch(e=>{console.error("Firebase failed to load",e);return null});
}
export const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
export const CATS={academic:["Academic","🎓"],hostel:["Hostels","🏠"],food:["Food","🍴"],services:["Services","🏛"],transport:["Transport","🚌"],other:["Other","📍"]};
export function authMsg(e){return ({"auth/email-already-in-use":"Account exists. Please sign in.","auth/invalid-credential":"Email or password is incorrect.","auth/weak-password":"Use at least 6 characters.","auth/invalid-email":"Enter a valid email.","auth/too-many-requests":"Too many attempts. Try again later.","auth/network-request-failed":"Network problem. Check your connection."})[e.code]||e.message}
