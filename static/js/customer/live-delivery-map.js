/* Owner-only delivery map. No simulated positions and no automatic location sharing. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const panel=$("liveDeliveryPanel");if(!panel)return;
const tr=(km,en)=>document.documentElement.lang==="en"?en:km;
const orderId = new URLSearchParams(location.search).get("order_id") || localStorage.getItem("of_last_success_order_id");
if(!orderId)return;
let latest=null,map=null,driverMarker=null,destinationMarker=null,mapLayer=null,mapOpen=false,loading=null,pollTimer=null,fetching=false,terminated=false,hasFitted=false,requestGeneration=0;
const stateText=$("liveDeliveryStatus"),distanceText=$("liveDeliveryDistance"),stamp=$("liveDeliveryTime"),mapButton=$("openLiveDeliveryMap"),stage=$("liveDeliveryMapStage");
function t(node,value){if(node)node.textContent=String(value||"");}
function token(){try{return localStorage.getItem("of_access_token")||"";}catch(_){return "";}}
function isPoint(p){return p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;}
function resetDriver(){if(driverMarker){driverMarker.remove();driverMarker=null;}}
function showData(data){latest=data;panel.hidden=false;let s=String(data.status||"").toLowerCase();const d=data.driver, live=data.state==="live"&&isPoint(d)&&Number(d.age_seconds)<90;
 if(!live){resetDriver();$("liveDeliveryBadge").classList.remove("is-live");t($("liveDeliveryBadge"),tr("មិនទាន់ផ្សាយ GPS","GPS unavailable"));t(distanceText,"—");t(stamp,"");}
 if(data.state==="finished"){terminated=true;clearInterval(pollTimer);t(stateText,s==="cancelled"?tr("Order បានបោះបង់។","Order cancelled."):s==="delivery failed"?tr("ការដឹកជូនមិនជោគជ័យ។","Delivery unsuccessful."):tr("ការដឹកជូនបានបញ្ចប់។","Delivery completed."));mapButton.hidden=true;closeMap();return;}
 if(s==="arrived"){t(stateText,tr("អ្នកដឹកបានមកដល់ទីតាំង។","Driver has arrived."));}
 else if(live&&data.nearby){t(stateText,tr("អ្នកដឹកនៅជិតទីតាំងអ្នក!","Driver is near your location!"));}
 else if(live){t(stateText,tr("អ្នកដឹកកំពុងចែករំលែកទីតាំងពិត។","Driver is sharing a live location."));}
 else if(data.state==="awaiting_gps"){t(stateText,tr("កំពុងដឹកជូន។ រង់ចាំអ្នកដឹកបើក GPS។","On the way. Waiting for driver GPS."));}
 else{t(stateText,tr("កំពុងរៀបចំ Order ឬរង់ចាំអ្នកដឹក។","Preparing your order or waiting for a driver."));}
 if(live){$("liveDeliveryBadge").classList.add("is-live");t($("liveDeliveryBadge"),tr("GPS បន្តផ្ទាល់","Live GPS"));t(stamp,tr("អាប់ដេត "+d.age_seconds+" វិនាទីមុន","Updated "+d.age_seconds+" seconds ago"));t(distanceText,Number.isFinite(data.distance_m)?(data.distance_m<1000?data.distance_m+" m":(data.distance_m/1000).toFixed(1)+" km"):"—");}
 if(!isPoint(data.destination)&&!live){mapButton.hidden=true;closeMap();}else{mapButton.hidden=mapOpen;}
 if(mapOpen)refreshMarkers();
}
function clearMapData(){latest=null;resetDriver();if(destinationMarker){destinationMarker.remove();destinationMarker=null;}closeMap();}
function notAvailable(message,login=false){clearMapData();panel.hidden=false;t(stateText,message);t(distanceText,"—");t(stamp,"");t($("liveDeliveryBadge"),tr("មិនទាន់ផ្សាយ GPS","GPS unavailable"));$("liveDeliveryBadge").classList.remove("is-live");mapButton.hidden=true;$("liveDeliveryLogin").hidden=!login;}
async function poll(){
 if(terminated||fetching||document.hidden)return;
 // Receipt supports guests; location sharing is reserved for a signed-in order owner.
 const auth=token();
 if(!auth){const orderType=$("successOrderType")?.textContent||"";if(orderType.toLowerCase()==="pickup"||orderType.toLowerCase()==="dine in")return;notAvailable(tr("សូមចូលគណនីម្ចាស់ Order ដើម្បីមើលទីតាំងផ្ទាល់។","Sign in as the order owner to view live tracking."),true);return;}
 fetching=true;const gen=++requestGeneration;
 try{
  const res=await fetch("/api/delivery-tracking/"+encodeURIComponent(orderId),{headers:{Authorization:"Bearer "+auth},cache:"no-store"});
  if(gen!==requestGeneration||auth!==token()){clearMapData();return;}
  if(res.status===404){panel.hidden=true;clearMapData();terminated=true;clearInterval(pollTimer);return;}
  if(res.status===401||res.status===403){notAvailable(tr("មិនមានសិទ្ធិមើលទីតាំង Order នេះ។","Live tracking is available only to the order owner."),true);terminated=true;clearInterval(pollTimer);return;}
  if(!res.ok)throw Error("tracking unavailable");
  const data=await res.json();if(gen!==requestGeneration||auth!==token())return;$("liveDeliveryLogin").hidden=true;showData(data);
 }catch(_){if(gen===requestGeneration)notAvailable(tr("មិនអាចទាញ GPS បាន។ ប្រព័ន្ធនឹងពិនិត្យម្តងទៀត។","GPS temporarily unavailable. Retrying."));}
 finally{fetching=false;}
}
function leaflet(){
 if(window.L)return Promise.resolve(window.L);
 if(loading)return loading;
 loading=new Promise((resolve,reject)=>{const css=document.createElement("link"),js=document.createElement("script");css.rel="stylesheet";css.href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";css.integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";css.crossOrigin="anonymous";js.src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";js.integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=";js.crossOrigin="anonymous";let a=false,b=false;function done(){if(a&&b&&window.L)resolve(window.L)}css.onload=()=>{a=true;done()};js.onload=()=>{b=true;done()};css.onerror=js.onerror=()=>{css.remove();js.remove();reject(Error("map unavailable"))};document.head.append(css,js);}).catch(e=>{loading=null;throw e;});return loading;
}
function refreshMarkers(){if(!map||!latest||!mapOpen)return;
 const d=latest.driver,dest=latest.destination,points=[];
 if(isPoint(dest)){const p=[dest.latitude,dest.longitude];points.push(p);if(!destinationMarker)destinationMarker=L.circleMarker(p,{radius:9,color:"#fff",weight:3,fillColor:"#16934e",fillOpacity:1}).addTo(map).bindTooltip(tr("ទីតាំងទទួលទំនិញ","Delivery destination"),{permanent:true,direction:"top"});else destinationMarker.setLatLng(p);}
 else if(destinationMarker){destinationMarker.remove();destinationMarker=null;}
 if(latest.state==="live"&&isPoint(d)&&Number(d.age_seconds)<90){const p=[d.latitude,d.longitude];points.push(p);if(!driverMarker)driverMarker=L.circleMarker(p,{radius:10,color:"#fff",weight:3,fillColor:"#2457dc",fillOpacity:1}).addTo(map).bindTooltip(tr("អ្នកដឹកជញ្ជូន","Courier"),{permanent:true,direction:"top"});else driverMarker.setLatLng(p);}
 else resetDriver();
 if(points.length&&(!hasFitted||points.some(p=>!map.getBounds().pad(-0.1).contains(p)))){if(points.length===2){map.fitBounds(points,{padding:[35,35],maxZoom:16,animate:false});}else map.setView(points[0],15,{animate:false});hasFitted=true;}
}
async function openMap(){if(mapOpen||!latest)return;mapOpen=true;stage.hidden=false;mapButton.hidden=true;$("closeLiveDeliveryMap").hidden=false;t($("liveDeliveryMapNotice"),tr("កំពុងផ្ទុកផែនទី...","Loading map..."));$("liveDeliveryMapNotice").hidden=false;try{
 const L=await leaflet();if(!mapOpen||!latest)return;const point=isPoint(latest.driver)?latest.driver:latest.destination;if(!isPoint(point)){closeMap();return;}
 map=L.map("liveDeliveryMap",{scrollWheelZoom:false,maxZoom:19}).setView([point.latitude,point.longitude],15);map.attributionControl.setPrefix(false);
 mapLayer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',maxZoom:19,referrerPolicy:"strict-origin-when-cross-origin",updateWhenIdle:true,keepBuffer:1});
 let loaded=false;mapLayer.on("tileload",()=>{loaded=true;$("liveDeliveryMapNotice").hidden=true;});mapLayer.on("tileerror",()=>{if(!loaded){$("liveDeliveryMapNotice").hidden=false;t($("liveDeliveryMapNotice"),tr("មិនអាចផ្ទុកផែនទីបាន","Map unavailable"));}});mapLayer.addTo(map);hasFitted=false;refreshMarkers();requestAnimationFrame(()=>{if(map)map.invalidateSize({pan:false});});
 }catch(_){if(mapOpen){t($("liveDeliveryMapNotice"),tr("មិនអាចផ្ទុកផែនទីបាន","Map unavailable"));$("liveDeliveryMapNotice").hidden=false;}}
}
function closeMap(){if(map){map.remove();map=null;}driverMarker=destinationMarker=null;mapOpen=false;hasFitted=false;stage.hidden=true;$("closeLiveDeliveryMap").hidden=true;mapButton.hidden=!(latest&&latest.state!=="finished"&&(isPoint(latest.destination)||isPoint(latest.driver)));}
mapButton.onclick=openMap;$("closeLiveDeliveryMap").onclick=closeMap;
document.addEventListener("visibilitychange",()=>{if(!document.hidden)poll();else {closeMap();}});
window.addEventListener("pagehide",()=>{++requestGeneration;clearInterval(pollTimer);closeMap();});
poll();pollTimer=setInterval(poll,12000);
})();
