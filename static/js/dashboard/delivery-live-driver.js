/* Consent-based GPS sharing for the assigned driver. Only one delivery at a time. */
(function(){
"use strict";
const activeStatuses=new Set(["out for delivery","delivering","arrived"]);
const tr=(km,en)=>document.documentElement.lang==="en"?en:km;
let current=null,busy=false,step=0,errored="";
function token(){try{return localStorage.getItem("of_access_token")||"";}catch(_){return "";}}
function hasOrder(id){return [...document.querySelectorAll("[data-track-order]")].some(el=>el.dataset.trackOrder===id);}
function reflect(){
 for(const btn of document.querySelectorAll("[data-track-order]")){
   const sharing=current&&btn.dataset.trackOrder===current.orderId;
   const label=sharing?tr("បញ្ឈប់ផ្ញើ GPS","Stop GPS sharing"):tr("ចែករំលែកទីតាំងអ្នកដឹក","Share driver GPS");
   if(btn.textContent!==label)btn.textContent=label;
   const pressed=sharing?"true":"false";if(btn.getAttribute("aria-pressed")!==pressed)btn.setAttribute("aria-pressed",pressed);
   btn.disabled=busy;
   const stat=btn.parentElement.querySelector("[data-track-state]");
   if(stat){const value=sharing?current.message:(errored||tr("ចែករំលែកតែពេលកំពុងដឹក","Share only during delivery"));if(stat.textContent!==value)stat.textContent=value;}
 }
}
async function request(id,path,method,body,keepalive=false,auth=token()){
 const res=await fetch("/api/delivery-tracking/"+encodeURIComponent(id)+"/"+path,{method,cache:"no-store",headers:{"Content-Type":"application/json",Authorization:"Bearer "+auth},body:JSON.stringify(body),keepalive});
 if(!res.ok){const err=Error("tracking failed");err.status=res.status;throw err;}
 return res.json();
}
function stop(reason="",quiet=false){
 const old=current;++step;current=null;busy=false;errored=reason;
 if(old){clearTimeout(old.timer);if(old.session)request(old.orderId,"stop","POST",{session_id:old.session},true,old.auth).catch(()=>{});}
 if(!quiet)reflect();
}
function next(s,ms=10000){if(current===s)s.timer=setTimeout(()=>sample(s),ms);}
function sample(s){
 if(current!==s)return;
 if(token()!==s.auth){stop(tr("សូមចូលគណនីម្តងទៀត","Sign in again"));return;}
 if(!hasOrder(s.orderId)){stop(tr("Order លែងកំពុងដឹក","Order no longer in delivery"));return;}
 if(document.hidden){s.message=tr("ផ្អាកពេលបិទផ្ទាំងនេះ","Paused while this page is hidden");reflect();next(s);return;}
 if(Date.now()-s.lastSent>85000&&s.lastSent){stop(tr("GPS ឈប់អាប់ដេត សូមបើកម្តងទៀត","GPS expired; share again"));return;}
 navigator.geolocation.getCurrentPosition(async position=>{
   if(current!==s)return;
   if(Date.now()-Number(position.timestamp||0)>40000){s.message=tr("កំពុងរង់ចាំ GPS ថ្មី","Waiting for a fresh GPS fix");reflect();next(s);return;}
   const {latitude,longitude,accuracy}=position.coords;
   if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||!Number.isFinite(accuracy)){next(s);return;}
   try{
       await request(s.orderId,"position","PUT",{session_id:s.session,latitude,longitude,accuracy},false,s.auth);
       if(current!==s)return;s.lastSent=Date.now();s.message=tr("កំពុងផ្ញើទីតាំងពិត • GPS បន្តផ្ទាល់","Sharing live GPS");reflect();next(s);
   }catch(e){if(current!==s)return;if([401,403,404,409].includes(e.status)){stop(tr("បានបញ្ឈប់ GPS។ ពិនិត្យ Order ឬចូលគណនីម្តងទៀត។","GPS stopped. Check your order or sign in again."));return;}s.message=tr("ការតភ្ជាប់យឺត កំពុងសាកម្តងទៀត","Connection interrupted; retrying");reflect();next(s);}
 },err=>{if(current!==s)return;if(err.code===1){stop(tr("មិនបានអនុញ្ញាត Location","Location permission denied"));return;}s.message=tr("រកទីតាំងមិនទាន់បាន សូមបើក Location","Waiting for GPS. Enable location.");reflect();next(s);},{enableHighAccuracy:true,timeout:10000,maximumAge:0});
}
async function start(id){
 if(!navigator.geolocation||!token()){errored=tr("ត្រូវការ GPS និងការចូលគណនី","GPS and signed-in account required");reflect();return;}
 if(!window.confirm(tr("អនុញ្ញាតឱ្យម្ចាស់ Order នេះមើលទីតាំងអ្នក ខណៈពេលកំពុងដឹកឬ? អាចបញ្ឈប់គ្រប់ពេល។ ទីតាំងអាប់ដេតពេលទំព័រនេះបើក។","Share your location with this order's customer while delivering? You can stop at any time. Updates run while this page is open.")))return;
 stop("",true);const generation=++step;busy=true;reflect();const auth=token();
 try{
  const data=await request(id,"start","POST",{},false,auth);
  if(generation!==step){if(data.session_id)request(id,"stop","POST",{session_id:data.session_id},true,auth).catch(()=>{});return;}
  if(!data.session_id)throw Error("session missing");
  current={orderId:id,session:data.session_id,auth,lastSent:0,message:tr("កំពុងស្នើ GPS...","Finding GPS..."),timer:null};busy=false;reflect();sample(current);
 }catch(_){if(generation===step){busy=false;errored=tr("មិនអាចបើក GPS បាន។ ពិនិត្យស្ថានភាព Order។","Could not start GPS. Check delivery status.");reflect();}}
}
document.addEventListener("click",event=>{const btn=event.target.closest("[data-track-order]");if(!btn||busy)return;event.preventDefault();if(current?.orderId===btn.dataset.trackOrder)stop(tr("បានបញ្ឈប់ការផ្ញើទីតាំង","GPS sharing stopped"));else start(btn.dataset.trackOrder);});
const observer=new MutationObserver(()=>{if(current&&!hasOrder(current.orderId))stop(tr("Order ឈប់ដឹកជូន","Delivery ended"));else reflect();});
observer.observe(document.body,{childList:true,subtree:true});
window.addEventListener("pagehide",()=>stop("",true));
document.addEventListener("visibilitychange",()=>{if(current&&!document.hidden){clearTimeout(current.timer);next(current,250);}});
reflect();
})();
