(() => {
  "use strict";
  const byId=id=>document.getElementById(id);
  if(!byId("telegramAdminPanel"))return;
  const linkStatus=byId("tgAdminLinkStatus"),linkNote=byId("tgAdminLinkNote"),open=byId("tgOpenAdminLink"),create=byId("tgCreateAdminLink"),revoke=byId("tgRevokeAdminLink");
  const lotStatus=byId("tgLotStatus"),food=byId("tgLotFood"),existing=byId("tgLotExisting");let lots=[],linkTimer;
  open.style.display="none";revoke.style.display="none";
  async function req(path,options={}){
    const token=localStorage.getItem("of_access_token");if(!token)throw Error("សូមចូលគណនី Admin មុន។");
    const res=await fetch("/api/telegram/"+path,{...options,headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json",...(options.headers||{})},cache:"no-store"});
    const data=await res.json().catch(()=>({}));
    if(!res.ok)throw Error(typeof data.detail==="string"?data.detail:"មិនអាចដំណើរការបាន។");
    return data;
  }
  async function status(){
    try{const d=await req("admin-link");linkStatus.textContent=d.linked?"✅ Telegram Admin បានភ្ជាប់":"មិនទាន់ភ្ជាប់ Telegram Admin";revoke.hidden=!d.linked;revoke.style.display=d.linked?"":"none";}
    catch(e){linkStatus.textContent=e.message;}
  }
  create.addEventListener("click",async()=>{
    create.disabled=true;open.hidden=true;open.style.display="none";linkNote.textContent="កំពុងបង្កើតតំណ…";
    try{const d=await req("admin-link",{method:"POST"});const u=new URL(d.url);if(u.origin!=="https://t.me"||!u.searchParams.get("start")?.startsWith("sales_"))throw Error("Invalid link");open.href=u.href;open.hidden=false;open.style.display="inline-flex";linkNote.textContent="តំណប្រើបាន 5 នាទី។ បើក Telegram ក្នុងគណនីរបស់បង ហើយចុច Start។ កុំផ្ញើតំណនេះទៅអ្នកផ្សេង។";clearTimeout(linkTimer);linkTimer=setTimeout(()=>{open.hidden=true;open.style.display="none";open.removeAttribute("href");linkNote.textContent="តំណផុតកំណត់។ បង្កើតថ្មីប្រសិនបើមិនទាន់ភ្ជាប់។";status();},300000);await status();}
    catch(e){linkNote.textContent=e.message;}finally{create.disabled=false;}
  });
  revoke.addEventListener("click",async()=>{if(!confirm("ផ្ដាច់សិទ្ធិ Telegram Admin មែនទេ?"))return;try{await req("admin-link",{method:"DELETE"});open.hidden=true;open.style.display="none";open.removeAttribute("href");linkNote.textContent="ផ្ដាច់រួច។";await status();}catch(e){linkNote.textContent=e.message;}});
  open.addEventListener("click",()=>{setTimeout(status,5000);});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)status();});
  async function loadLots(){
    try{
      const d=await req("inventory-lots");lots=d.lots||[];const labels=new Map();food.replaceChildren(new Option("ជ្រើសទំនិញ",""));
      (d.foods||[]).sort((a,b)=>a.name.localeCompare(b.name,"km")).forEach(p=>{labels.set(p.id,p.name);food.add(new Option(p.name+" · "+p.stock+" "+p.unit,p.id));});
      existing.replaceChildren(new Option("ជ្រើស Lot",""));
      lots.forEach((p,i)=>existing.add(new Option((labels.get(p.food_id)||p.food_id)+" · "+p.lot_code+" · "+p.expiry_date,String(i))));
      lotStatus.textContent="កំណត់ត្រា Lot: "+lots.length;
    }catch(e){lotStatus.textContent=e.message;}
  }
  existing.addEventListener("change",()=>{if(existing.value==="")return;const l=lots[Number(existing.value)];if(!l)return;food.value=l.food_id;byId("tgLotCode").value=l.lot_code;byId("tgLotExpiry").value=l.expiry_date;byId("tgLotRemaining").value=l.remaining_qty;byId("tgLotDisposed").value=l.disposed_qty;byId("tgLotCost").value=l.cost_per_unit??"";});
  byId("tgLotForm").addEventListener("submit",async(e)=>{
    e.preventDefault();const btn=byId("tgLotSave");btn.disabled=true;const value=id=>byId(id).value;
    try{await req("inventory-lots",{method:"POST",body:JSON.stringify({food_id:food.value,lot_code:value("tgLotCode"),expiry_date:value("tgLotExpiry"),remaining_qty:Number(value("tgLotRemaining")),disposed_qty:Number(value("tgLotDisposed")),cost_per_unit:value("tgLotCost")===""?null:Number(value("tgLotCost"))})});await loadLots();lotStatus.textContent="✅ រក្សាទុក Lot រួច។ ស្តុកលក់មិនបានកែប្រែ។";}
    catch(e){lotStatus.textContent=e.message;}finally{btn.disabled=false;}
  });
  status();loadLots();
})();
