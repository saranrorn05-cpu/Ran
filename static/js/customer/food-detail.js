// K&C Store product detail: use only catalog data, preserve attribution and purchasing state.
(function(){
"use strict";
const $=id=>document.getElementById(id), km=()=>document.documentElement.lang!=="en", tr=(a,b)=>km()?a:b;
const money=n=>"$"+Number(n||0).toFixed(2);
const read=(key,fallback)=>{try{const v=JSON.parse(localStorage.getItem(key)||"null");return Array.isArray(v)?v:fallback}catch(_){return fallback}};
let foods=[],food=null,qty=1,cart=read("of_cart",[]),favorites=read("of_favorites",[]);
let toastTimeout;
function setText(id,value){const n=$(id);if(n)n.textContent=String(value??"");}
function toast(message){const n=$("toast");if(!n)return;n.textContent=message;n.classList.add("show");clearTimeout(toastTimeout);toastTimeout=setTimeout(()=>n.classList.remove("show"),2400);}
function same(a,b){return String(a)===String(b);}
function stock(f){return Math.max(0,Math.floor(Number(f.stock)||0));}
function sellable(f){return f&&String(f.status||"").toLowerCase()==="active"&&stock(f)>0&&Number.isFinite(Number(f.price))&&Number(f.price)>=0;}
function inCart(f){return cart.filter(x=>same(x.food_id,f.id)).reduce((n,x)=>n+Math.max(0,Number(x.qty)||0),0);}
function available(f){return sellable(f)?Math.max(0,stock(f)-inCart(f)):0;}
function saveCart(){localStorage.setItem("of_cart",JSON.stringify(cart));updateCart();}
function updateCart(){setText("cartCount",cart.reduce((n,x)=>n+Math.max(0,Number(x.qty)||0),0));}
function addCart(f,q){q=Math.floor(Number(q)||1);if(!sellable(f)||q<1||q>available(f)){toast(tr("បរិមាណលើសស្តុក ឬទំនិញមិនទាន់បើកលក់","Quantity exceeds available stock or item is not for sale"));return false;}
let item=cart.find(x=>same(x.food_id,f.id));if(item)item.qty=(Number(item.qty)||0)+q;else cart.push({food_id:f.id,food_name:f.name,price:Number(f.price),qty:q,image:f.image});saveCart();toast(tr("បានដាក់ទំនិញក្នុងកន្ត្រក","Added to cart"));renderQuantity();return true;}
function productName(f){return window.KCStoreLanguage?.productName(f.name,km()?"km":"en")||f.name||"";}
function unit(f){let u=String(f.unit_type||"");const en={"គ្រឿង":"unit","ក្បាល":"head","ដើម":"plant","កញ្ចប់":"pack","ដប":"bottle","គីឡូ":"kg","ថង់":"bag","គីឡូក្រាម":"kg","ម៉ែត្រ":"m","ដុំ":"piece","ចាន":"plate","កែវ":"cup","ប្រអប់":"box"};const k={"item":"គ្រឿង","unit":"គ្រឿង","animal":"ក្បាល","head":"ក្បាល","plant":"ដើម","pack":"កញ្ចប់","bottle":"ដប","meter":"ម៉ែត្រ","piece":"ដុំ","plate":"ចាន","cup":"កែវ","bag":"ថង់","kg":"គីឡូក្រាម"};return km()?(k[u]||u):(en[u]||u);}
function textWithLinks(node,value){
 node.replaceChildren();const re=/https?:\/\/[^\s·<>]+/g;let last=0;
 for(const m of String(value||"").matchAll(re)){
    node.append(document.createTextNode(value.slice(last,m.index)));
    let url=m[0].replace(/[.,;)]+$/,""),safe;
    try{safe=new URL(url)}catch(_){}
    if(safe&&safe.protocol==="https:"){const a=document.createElement("a");a.href=safe.href;a.target="_blank";a.rel="noopener noreferrer";a.textContent=safe.hostname.includes("creativecommons.org")?tr("អាជ្ញាបណ្ណ","License"):tr("ប្រភព","Source");node.append(a);node.append(document.createTextNode(m[0].slice(url.length)));}else node.append(document.createTextNode(m[0]));
    last=m.index+m[0].length;
 }
 node.append(document.createTextNode(String(value||"").slice(last)));
}
function setBlock(id,textid,value){let el=$(id);el.hidden=!value;if(value)textWithLinks($(textid),String(value));}
function addFact(label,value){if(value===""||value==null)return;let box=document.createElement("div");box.className="kc-fact";let a=document.createElement("span"),b=document.createElement("strong");a.textContent=label;b.textContent=value;box.append(a,b);$("fdFacts").append(box);}
function renderFacts(){
 $("fdFacts").replaceChildren();addFact(tr("ខ្នាតគិត","Unit"),unit(food));addFact(tr("ស្តុកក្នុងឃ្លាំង","Stock"),stock(food)+" "+unit(food));
 if(food.location)addFact(tr("ទីតាំង","Location"),window.KCStoreLanguage?.translateText(food.location,km()?"km":"en")||food.location);
 const description=String(food.description||"").trim(),detail=String(food.detail||"").trim(),all=[description,detail].filter((v,i,a)=>v&&a.indexOf(v)===i).join("\n");
 let normal=[],credits=[];
 for(const line of all.split("\n")){
    if(/https?:\/\/|\bCC BY\b|CC0\b|Public domain|Wikimedia|Creative Commons/i.test(line)){
        const parts=line.split("·").map(t=>t.trim()).filter(Boolean);
        if(parts.length>1){normal.push(parts.shift());credits.push(parts.join(" · "));}else credits.push(line);
    }else normal.push(line);
 }
 const info=normal.join("\n").trim(),credit=credits.join("\n").trim();
 setBlock("fdSubtitle","fdSubtitle",info);setBlock("fdCredit","fdCreditText",credit);
 const summary=$("fdCredit").querySelector("summary");
 if(credit){const p=credit.split("·").map(t=>t.trim());const ci=p.findIndex(x=>/\bCC BY\b|CC0\b|Public domain|Creative Commons/i.test(x));const shown=ci>=0?[p[ci-1],p[ci]].filter(Boolean).join(" · "):"";summary.removeAttribute("data-fd-km");summary.removeAttribute("data-fd-en");summary.textContent=shown?tr("រូបភាព៖ ","Photo: ")+shown:tr("ប្រភពរូបភាព និងអាជ្ញាបណ្ណ","Photo source & license");}
 setBlock("fdUsage","fdUsageText",food.usage_instructions);setBlock("fdSafety","fdSafetyText",food.safety_warnings);
}
function imageFor(f){return window.storeCatalogImages?.source(f)||f.image||window.storeCatalogImages?.empty||"";}
function setupImage(img,f){const src=imageFor(f);img.alt=productName(f);if(src&&img.getAttribute("src")!==src)img.src=src;img.onerror=()=>{img.onerror=null;if(window.storeCatalogImages?.empty)img.src=window.storeCatalogImages.empty;};}
function renderQuantity(){if(!food)return;let left=available(food);qty=Math.min(Math.max(1,qty),Math.max(1,left));setText("detailQty",qty);setText("fdQtyTotal",money(Number(food.price)*qty));$("detailQtyMinus").disabled=qty<=1||left===0;$("detailQtyPlus").disabled=left<=qty;$("detailPageAddBtn").disabled=left===0;$("fdBuyNowBtn").disabled=left===0;}
function renderRelated(){const node=$("relatedFoods");node.replaceChildren();const rel=foods.filter(f=>!same(f.id,food.id)&&same(f.category_id,food.category_id)&&String(f.status||"").toLowerCase()==="active").slice(0,8);
 if(!rel.length){let p=document.createElement("p");p.className="kc-empty";p.textContent=tr("មិនមានទំនិញស្រដៀងគ្នា","No related products");node.append(p);return}
 for(const f of rel){const article=document.createElement("article");article.className="kc-item";const a=document.createElement("a"),img=document.createElement("img");a.href="/food-detail.html?id="+encodeURIComponent(f.id);img.loading="lazy";setupImage(img,f);a.append(img);const info=document.createElement("div");info.className="kc-item-info";const title=document.createElement("a");title.className="kc-item-name";title.href=a.href;title.textContent=productName(f);const buy=document.createElement("div");buy.className="kc-item-buy";const price=document.createElement("strong"),add=document.createElement("button");price.textContent=money(f.price);add.type="button";add.textContent="+";add.disabled=available(f)<=0;add.setAttribute("aria-label",tr("ដាក់កន្ត្រក ","Add to cart ")+productName(f));add.onclick=()=>{addCart(f,1);add.disabled=available(f)<=0;};buy.append(price,add);info.append(title,buy);article.append(a,info);node.append(article);}
}
function refreshLanguage(){document.querySelectorAll("[data-fd-km]").forEach(n=>n.textContent=km()?n.dataset.fdKm:n.dataset.fdEn);if(food)render();}
function render(){if(!food)return;setText("detailPageTitle",productName(food));setText("fdBreadcrumbCategory",window.KCStoreLanguage?.translateText(food.category_name||"",km()?"km":"en")||food.category_name||"");setupImage($("detailPageImage"),food);
 setText("detailPagePrice",money(food.price));let original=$("fdOriginalPrice");original.hidden=!(Number(food.original_price)>Number(food.price));if(!original.hidden)original.textContent=money(food.original_price);
 let st=$("fdStockStatus");st.classList.toggle("unavailable",!sellable(food));st.textContent=String(food.status||"").toLowerCase()!=="active"?tr("មិនទាន់បើកលក់","Not yet for sale"):stock(food)>0?tr("មានក្នុងស្តុក","In stock"):tr("អស់ស្តុក","Out of stock");
 let rc=Math.max(0,Number(food.review_count)||0);setText("fdRatingValue",rc>0?Number(food.rating||0).toFixed(1):tr("មិនទាន់មានការវាយតម្លៃ","No reviews yet"));setText("fdReviewCount",rc>0?"("+rc+" "+tr("ការវាយតម្លៃ","reviews")+")":"");
 let active=favorites.some(x=>same(x,food.id));let fav=$("detailFavoriteBtn");fav.classList.toggle("active",active);fav.setAttribute("aria-pressed",String(active));fav.querySelector("i").className=active?"fas fa-heart":"far fa-heart";
 renderFacts();renderQuantity();renderRelated();$("detailStatus").hidden=true;$("foodDetailPage").hidden=false;
}
async function load(){const id=new URLSearchParams(location.search).get("id");if(!id){setText("detailStatus",tr("រកមិនឃើញទំនិញ","Product not found"));return}try{const r=await fetch("/api/foods?include_inactive=true");if(!r.ok)throw Error("catalog unavailable");const data=await r.json();foods=Array.isArray(data.foods)?data.foods:[];food=foods.find(f=>same(f.id,id));if(!food||String(food.status||"").toLowerCase()==="inactive"){setText("detailStatus",tr("ទំនិញនេះមិនអាចរកបានទេ","Product unavailable"));return}render();}catch(_){setText("detailStatus",tr("មិនអាចទាញទំនិញបាន សូមសាកល្បងម្តងទៀត","Could not load product. Please refresh."));}}
$("detailFavoriteBtn").addEventListener("click",()=>{if(!food)return;const i=favorites.findIndex(x=>same(x,food.id));if(i>=0)favorites.splice(i,1);else favorites.push(String(food.id));localStorage.setItem("of_favorites",JSON.stringify(favorites));render();});
$("detailQtyMinus").onclick=()=>{qty=Math.max(1,qty-1);renderQuantity()};$("detailQtyPlus").onclick=()=>{if(food&&qty<available(food))qty++;renderQuantity()};
$("detailPageAddBtn").onclick=()=>food&&addCart(food,qty);$("fdBuyNowBtn").onclick=()=>{if(food&&addCart(food,qty))location.href="/checkout.html";};
try{if(!JSON.parse(localStorage.getItem("of_user")||"null"))$("accountLink").href="/login";}catch(_){}
updateCart();new MutationObserver(refreshLanguage).observe(document.documentElement,{attributes:true,attributeFilter:["lang"]});refreshLanguage();load();
})();