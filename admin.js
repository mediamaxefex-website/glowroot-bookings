import{URL as url,KEY as key}from"./config.js";const $=id=>document.getElementById(id);let token="";const h=()=>({apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json"});async function api(path,opts={}){const r=await fetch(url+path,{...opts,headers:opts.headers||h()});if(!r.ok)throw Error("Access denied or request failed");return r.status===204?null:r.json()}$("login").onsubmit=async e=>{e.preventDefault();try{const r=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email:$("email").value,password:$("password").value})});if(!r.ok)throw Error("Invalid credentials");const d=await r.json();if(d.user?.app_metadata?.role!=="owner")throw Error("Owner permission required");token=d.access_token;$("msg").textContent="";$("password").value="";$("login").hidden=true;$("logout").hidden=false;await Promise.all([load(),loadStays()])}catch(err){$("msg").textContent=err.message}};$("logout").onclick=()=>location.reload();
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
function el(tag,text){
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 return node;
}
async function loadStays(){
 const panel=el('section');
 $('records').before(panel);
 panel.append(el('h2','Rooms & homestays'));
 const link=el('a','View room booking page');link.href='rooms.html';panel.append(link);
 const reload=el('button','Refresh requests');reload.style.margin='10px';
 const requests=el('section'),settings=el('details');
 settings.append(el('summary','Manage room types, availability & rates'),el('p','Edit the initial Any room entry first. Use separate inventory for each type. Blank capacity accepts enquiries only. Set total rooms before confirmation. Zero closes new requests.'));
 panel.append(reload,requests,settings,el('h2','Spa bookings & rates'));
 const units=await api('/rest/v1/stay_units?select=*&order=property,category');
 function editor(x){
  const form=el('form');form.append(el('h3',x.property+' · '+(x.category||'Add room type')));
  const fields={};
  for(const [name,title,type,max] of [['category','Room type','text',60],['capacity','Total rooms','number',1000],['rate','Nightly rate per room (₹)','number',1000000],['details','Facilities and occupancy','text',400],['photo','Photo URL (https://)','url',2000]]){
   const lab=el('label',title),input=el('input');input.type=type;
   if(type==='number'){input.min=name==='rate'?1:0;input.max=max}else input.maxLength=max;
   input.required=name==='category';input.value=x[name]??'';lab.append(input);form.append(lab);fields[name]=input;
  }
  const save=el('button','Save room'),note=el('p');form.append(save,note);
  form.onsubmit=async e=>{
   e.preventDefault();save.disabled=true;
   const data={};for(const [name,input] of Object.entries(fields))data[name]=input.value.trim()||null;
   if(!x.id)data.property=x.property;
   try{
    const [saved]=await api('/rest/v1/stay_units'+(x.id?'?id=eq.'+x.id:''),{method:x.id?'PATCH':'POST',headers:{...h(),Prefer:'return=representation'},body:JSON.stringify(data)});
    if(!saved)throw Error();
    if(!x.id){units.push(saved);form.before(editor(saved));form.reset()}else Object.assign(x,saved);
    note.textContent='Room saved';await refresh();
   }catch{note.textContent='Could not save. Check room type, HTTPS link and owner session.'}finally{save.disabled=false}
  };return form;
 }
 for(const property of new Set(units.map(x=>x.property))){
  for(const x of units.filter(u=>u.property===property))settings.append(editor(x));
  settings.append(editor({property}));
 }
 async function refresh(){
  reload.disabled=true;
  try{
   const rows=await api('/rest/v1/stay_requests?select=*&order=created_at.desc');
   requests.replaceChildren(el('p',rows.length?rows.length+' room requests':'No room requests yet.'));
   for(const r of rows){
    const x=units.find(y=>y.id===r.unit);if(!x)continue;
    const item=el('article'),select=el('select'),note=el('p');
    const nights=(Date.parse(r.departure)-Date.parse(r.arrival))/86400000;
    item.append(el('strong',x.property+' · '+x.category),el('p',r.guest+' · '+r.phone),el('p',r.arrival+' → '+r.departure+' · Rooms '+r.rooms+' · Adults '+r.adults+' · Children '+r.children),el('p',r.rate?'Estimated ₹'+r.rooms*nights*r.rate:'Rate on request • agree price before confirming'));
    for(const v of ['pending','confirmed','rejected','cancelled'])select.add(new Option(v,v));
    select.value=r.status;
    function contact(){
     note.replaceChildren();
     if(r.status!=='confirmed')return;
     const a=el('a','WhatsApp confirmation · '+r.phone);
     a.href='https://wa.me/'+whatsappNumber(r.phone)+'?text='+encodeURIComponent('Your stay at '+x.property+' is confirmed. Check-in '+r.arrival+', check-out '+r.departure+'. Rooms: '+r.rooms+'. Thank you!');
     a.target='_blank';a.rel='noopener noreferrer';note.append(a);
    }
    contact();
    select.onchange=async()=>{
     select.disabled=true;note.replaceChildren();
     try{
      const [saved]=await api('/rest/v1/stay_requests?id=eq.'+r.id+'&status=eq.'+r.status,{method:'PATCH',headers:{...h(),Prefer:'return=representation'},body:JSON.stringify({status:select.value})});
      if(!saved)throw Error();r.status=saved.status;contact();
     }catch{select.value=r.status;note.textContent='Could not update. Check total rooms and availability, then refresh requests.'}finally{select.disabled=false}
    };
    item.append(select,note);requests.append(item);
   }
  }catch{requests.replaceChildren(el('p','Unable to load requests. Sign in again.'))}finally{reload.disabled=false}
 }
 reload.onclick=refresh;await refresh();
}
