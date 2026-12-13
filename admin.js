import{URL as url,KEY as key}from"./config.js";const $=id=>document.getElementById(id);let token="";const h=()=>({apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json"});async function api(path,opts={}){const r=await fetch(url+path,{...opts,headers:opts.headers||h()});if(!r.ok)throw Error("Access denied or request failed");return r.status===204?null:r.json()}$("login").onsubmit=async e=>{e.preventDefault();try{const r=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email:$("email").value,password:$("password").value})});if(!r.ok)throw Error("Invalid credentials");const d=await r.json();if(d.user?.app_metadata?.role!=="owner")throw Error("Owner permission required");token=d.access_token;$("msg").textContent="";$("password").value="";$("login").hidden=true;$("logout").hidden=false;await load()}catch(err){$("msg").textContent=err.message}};$("logout").onclick=()=>location.reload();
function whatsappNumber(value) {
  const n=String(value||"").replace(/[\s()-]/g,"");
  if (/^\+[1-9]\d{7,14}$/.test(n)) return n.slice(1);
  if (/^0091[6-9]\d{9}$/.test(n)) return n.slice(2);
  if (/^91[6-9]\d{9}$/.test(n)) return n;
  if (/^0?[6-9]\d{9}$/.test(n)) return "91"+n.slice(-10);
  return "";
}
function renderContact(box,r) {
  box.replaceChildren();
  if(r.status!=="confirmed") return;
  const phone=whatsappNumber(r.phone);
  if(!phone) { box.textContent="Check the customer number and country code before messaging."; return; }
  const link=document.createElement("a");
  const message="Hello, your Glowroot booking is confirmed for "+r.appointment_date+" at "+r.appointment_time.slice(0,5)+" (IST). Thank you!";
  link.textContent="WhatsApp confirmation · +"+phone;
  link.href="https://wa.me/"+phone+"?text="+encodeURIComponent(message);
  link.target="_blank";
  link.rel="noopener noreferrer";
  box.append(link);
}
async function load(){const rows=await api("/rest/v1/bookings?select=*,services(name)&order=appointment_date.asc");$("records").replaceChildren();for(const r of rows){const a=document.createElement("article"),p=document.createElement("p"),s=document.createElement("select");p.textContent=[r.guest,r.phone,r.services?.name,r.appointment_date,r.appointment_time].join(" · ");for(const v of ["pending","confirmed","rejected","completed"])s.add(new Option(v,v));s.value=r.status;const box=document.createElement("p");
renderContact(box,r);
s.onchange=async()=>{
  s.disabled=true;
  box.replaceChildren();
  try{
    const saved=await api("/rest/v1/bookings?id=eq."+encodeURIComponent(r.id)+"&select=status,phone,appointment_date,appointment_time",{
      method:"PATCH",headers:{...h(),Prefer:"return=representation"},body:JSON.stringify({status:s.value})
    });
    if(saved?.length!==1 || saved[0].status!==s.value) throw Error("Update not verified. Reload to check.");
    Object.assign(r,saved[0]);
    renderContact(box,r);
    $("msg").textContent="Updated";
  }catch(err){s.value=r.status;$("msg").textContent=err.message}
  finally{s.disabled=false}
};
a.append(p,s,box);$("records").append(a)}const services=await api("/rest/v1/services?select=*&order=id");for(const r of services){const a=document.createElement("article"),p=document.createElement("p"),i=document.createElement("input"),b=document.createElement("button");p.textContent=r.name;i.type="number";i.min="0";i.value=r.price;b.textContent="Save rate";b.onclick=async()=>{try{if(!i.checkValidity())return;await api("/rest/v1/services?id=eq."+r.id,{method:"PATCH",body:JSON.stringify({price:Number(i.value)})});$("msg").textContent="Rate saved"}catch(err){$("msg").textContent=err.message}};a.append(p,i,b);$("records").append(a)}}