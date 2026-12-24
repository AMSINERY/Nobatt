'use strict';
const SERVICES=['کاشت','ژل پولیش','لمینت','کاور','ریموو','ترمیم','تعویض لاک','خدمات پا'];
const METHODS=['کارت به کارت','دستگاه پوز','نقد'];
const SOURCES=['معرفی از طرف سالن','معرفی از طرف مشتری','پیج اینستاگرام','ارتباط شخصی'];
const STATUSES=['رزرو','انجام شد','لغو','نیامد'];
const $=(s,e=document)=>e.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const en=v=>String(v??'').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
const num=n=>Number(n||0).toLocaleString('fa-IR');
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const date=s=>new Date(s+'T12:00:00');
const add=(s,n)=>{const d=date(s);d.setDate(d.getDate()+n);return iso(d)};
// تاریخ شمسی با تقویم داخلی مرورگر
const jf=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',day:'numeric'});
const J=s=>{const p=Object.fromEntries(jf.formatToParts(date(s)).map(x=>[x.type,x.value]));return{y:+p.year,m:+p.month,d:+p.day}};
const MONTHS=['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const WD=['یک','دو','سه','چهار','پنج','جمعه','شنبه'];
const jstr=s=>{const j=J(s);return`${j.y}/${String(j.m).padStart(2,'0')}/${String(j.d).padStart(2,'0')}`};
function fromJ(str){
  const m=en(str).match(/^(1[34]\d\d)[\/\-](\d{1,2})[\/\-](\d{1,2})$/);if(!m)return null;
  const[y,mo,d]=m.slice(1).map(Number);
  let s=add(`${y+621}-03-15`,(mo<=7?(mo-1)*31:(mo-1)*30+6)+d-1);
  for(let i=0;i<15;i++){const t=add(s,i),j=J(t);if(j.y===y&&j.m===mo&&j.d===d)return t}
  return null;
}
const fa=n=>String(n).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
const sel=(name,from,to,v,text=fa)=>`<select name="${name}" data-jd>${Array.from({length:to-from+1},(_,i)=>from+i).map(x=>`<option value="${x}" ${x===v?'selected':''}>${text(x)}</option>`).join('')}</select>`;
const mlen=m=>m<=6?31:30;
const jsel=s=>{const j=J(s);return`<div class="jd">${sel('jd',1,mlen(j.m),j.d)}${sel('jm',1,12,j.m,x=>MONTHS[x-1])}${sel('jy',Math.min(1403,j.y),Math.max(1408,j.y),j.y)}</div>`};
// روز ۳۱ یا ۳۰ اسفند اگر وجود نداشته باشد، به روز قبل برمی‌گردد
function pick(y,m,d){for(;d>0;d--){const s=fromJ(`${y}/${m}/${d}`);if(s)return s}}
const debtors=()=>db.appts.filter(a=>a.debt>0&&a.status==='انجام شد');
const sum=(l,k)=>l.reduce((t,a)=>t+a[k],0);
let db={customers:[],appts:[]},me='',tab='day',day=iso(new Date()),query='',month=J(day),snapshot='';

const sb=supabase.createClient(CONFIG.url,CONFIG.key);
const ok=({data,error})=>{if(!error)return data;throw Error(error.code==='23505'?'این شماره قبلاً ثبت شده است':error.code==='23503'?'این مشتری سابقه مراجعه دارد. اول وقت‌هایش را حذف کنید.':error.message)};
async function all(table){
  let rows=[];
  for(let i=0;;i+=1000){const d=ok(await sb.from(table).select('*').order('id').range(i,i+999));rows=rows.concat(d);if(d.length<1000)return rows}
}
async function save(table,row,id,version){
  if(!id)return ok(await sb.from(table).insert(row).select().single());
  const d=ok(await sb.from(table).update(row).eq('id',id).eq('version',version).select());
  if(!d.length)throw Error('این مورد را نفر دیگر تغییر داده یا حذف کرده است. پنجره را ببندید و دوباره باز کنید.');
  return d[0];
}
async function api(a,b){
  if(a==='status'){
    const{data:{session}}=await sb.auth.getSession();
    if(!session)return{user:null};
    const u=ok(await sb.from('staff').select('name').eq('user_id',session.user.id).maybeSingle());
    if(!u){await sb.auth.signOut();throw Error('این حساب اجازه دسترسی ندارد')}
    return{user:u.name};
  }
  if(a==='login'){const{error}=await sb.auth.signInWithPassword({email:b.email,password:b.password});if(error)throw Error(error.message==='Invalid login credentials'?'ایمیل یا رمز اشتباه است':error.message);return{}}
  if(a==='logout'){await sb.auth.signOut();return{}}
  if(a==='data'){
    const[customers,appts]=await Promise.all([all('customers'),all('appts')]);
    customers.forEach(c=>c.phone||='');
    customers.sort((x,y)=>x.name.localeCompare(y.name,'fa'));
    appts.sort((x,y)=>(x.date+x.start).localeCompare(y.date+y.start));
    return{customers,appts};
  }
  if(a==='delete'){ok(await sb.from(b.type==='customer'?'customers':'appts').delete().eq('id',b.id));return{}}
  if(a==='customer'){
    const name=b.name.trim();
    if(!name)throw Error('نام لازم است');
    if(!/^09\d{9}$/.test(b.phone))throw Error('موبایل باید ۱۱ رقم باشد و با 09 شروع شود');
    const row={name,phone:b.phone,birth:b.birth,job:b.job,source:b.source,rating:b.rating,note:b.note,referrer_id:+b.referrer_id||null};
    return{id:(await save('customers',row,b.id,b.version)).id};
  }
  if(a==='appt'){
    if(b.end<=b.start)throw Error('ساعت پایان باید بعد از شروع باشد');
    if(b.status==='انجام شد'&&(!b.service||b.amount<=0))throw Error('برای «انجام شد»، نوع خدمت و مبلغ لازم است');
    const busy=['رزرو','انجام شد'];
    if(!b.force&&busy.includes(b.status)){
      const same=ok(await sb.from('appts').select('*').eq('date',b.date));
      const o=same.find(x=>x.id!==b.id&&busy.includes(x.status)&&x.start<b.end&&x.end>b.start);
      if(o)return{conflict:`تداخل با وقت «${cust(o.customer_id).name}» از ${o.start} تا ${o.end}`};
    }
    const row={customer_id:b.customer_id,date:b.date,start:b.start,end:b.end,service:b.service,design:!!b.design,effect:!!b.effect,status:b.status,amount:b.amount,deposit:b.deposit,method:b.method,note:b.note,debt:b.status==='انجام شد'?b.debt:0};
    return{id:(await save('appts',row,b.id,b.version)).id};
  }
}
function toast(m){const t=$('#toast');t.textContent=m;t.style.display='block';clearTimeout(t._t);t._t=setTimeout(()=>t.style.display='none',3500)}
async function load(force){
  const d=await api('data'),s=JSON.stringify(d);
  if(force||s!==snapshot){snapshot=s;db=d;render()}
}
const cust=id=>db.customers.find(c=>c.id==id)||{name:'؟',phone:''};

function loginView(){
  $('#app').innerHTML=`<div class="brand"><img src="icon.svg" alt=""><h1>دفتر نوبت</h1></div><form class="card"><label>ایمیل<input name="email" type="email" autocomplete="username" dir="ltr" required></label><label>رمز<input name="password" type="password" autocomplete="current-password" required></label><p class="err"></p><button class="primary">ورود</button></form>`;
  submit($('#app form'),async f=>{await api('login',f);await start()});
}
function submit(form,fn){
  form.onsubmit=async e=>{e.preventDefault();const b=$('button.primary',form);b.disabled=true;$('.err',form).textContent='';
    try{await fn(Object.fromEntries(new FormData(form)))}catch(x){$('.err',form).textContent=x.message}b.disabled=false};
}

function apptCard(a,withDate){
  const c=cust(a.customer_id),rest=a.amount-a.deposit;
  return`<div class="card" data-appt="${a.id}" tabindex="0"><div class="row between"><b>${esc(withDate?jstr(a.date):c.name)}</b><span dir="ltr">${a.start} – ${a.end}</span></div>
  <div class="row between"><span class="mute">${esc(a.service||'خدمت نامشخص')}${a.design?' + طراحی':''}${a.effect?' + افکت':''}</span><span class="tag ${a.status==='انجام شد'?'ok':a.status==='رزرو'?'':'bad'}">${a.status}</span></div>
  ${a.amount?`<div class="mute">${num(a.amount)} تومان${a.status==='رزرو'&&a.deposit?` · مانده ${num(rest)}`:''}</div>`:''}${a.debt>0&&a.status==='انجام شد'?`<div class="bad">بدهی: ${num(a.debt)} تومان</div>`:''}</div>`;
}
const views={
  day(){
    const offset=(date(day).getDay()+1)%7,first=add(day,-offset);
    const week=[...Array(7)].map((_,i)=>{const s=add(first,i),n=db.appts.filter(a=>a.date===s&&a.status!=='لغو').length;
      return`<button data-day="${s}" class="${s===day?'on':''}">${WD[date(s).getDay()]}<br><b>${num(J(s).d)}</b><br>${n?'● '+num(n):'–'}</button>`}).join('');
    const list=db.appts.filter(a=>a.date===day);
    const j=J(day);
    return`<div class="row between"><button data-day="${add(day,-7)}">هفته قبل</button><button data-day="${iso(new Date())}">امروز</button><button data-day="${add(day,7)}">هفته بعد</button></div>
    <div data-cal>${jsel(day)}</div><h1>${WD[date(day).getDay()]}${[5,6].includes(date(day).getDay())?'':'‌شنبه'}، ${num(j.d)} ${MONTHS[j.m-1]}</h1><div class="week">${week}</div>
    <p><button class="primary" data-new="appt">+ وقت جدید</button></p>${list.map(a=>apptCard(a)).join('')||'<p class="mute">وقتی برای این روز ثبت نشده است.</p>'}`;
  },
  customers(){
    return`<h1>مشتریان</h1><div class="row"><input id="q" placeholder="جستجوی نام یا موبایل" value="${esc(query)}"></div><p><button class="primary" data-new="customer">+ مشتری جدید</button></p><div id="list">${custList()}</div>`;
  },
  debts(){
    const g={};debtors().forEach(a=>(g[a.customer_id]??=[]).push(a));
    return`<h1>بدهی‌ها</h1><div class="stats"><div class="full">جمع طلب (تومان)<b>${num(sum(debtors(),'debt'))}</b></div></div>`+
    (Object.entries(g).map(([id,l])=>{const c=cust(id);return`<h2>${esc(c.name)}: ${num(sum(l,'debt'))} تومان</h2><a class="call" href="tel:${esc(c.phone)}">تماس با ${esc(c.phone)}</a>`+
      l.map(a=>apptCard(a,true)+`<button data-settle="${a.id}">تسویه شد</button>`).join('')}).join('')||'<p class="mute">کسی بدهکار نیست.</p>');
  },
  report(){
    const inM=(a,y,m)=>{const j=J(a.date);return j.y===y&&j.m===m};
    const done=db.appts.filter(a=>a.status==='انجام شد');
    const rows=db.appts.filter(a=>inM(a,month.y,month.m)),list=rows.filter(a=>a.status==='انجام شد');
    const total=sum(list,'amount'),debt=sum(list,'debt'),people=new Set(list.map(a=>a.customer_id));
    const pm=month.m===1?12:month.m-1,py=month.m===1?month.y-1:month.y;
    const prev=sum(done.filter(a=>inM(a,py,pm)),'amount'),diff=prev?Math.round((total-prev)/prev*100):null;
    const first={};done.forEach(a=>first[a.customer_id]??=a.date);
    const fresh=[...people].filter(id=>inM({date:first[id]},month.y,month.m)).length;
    const bar=(label,value,max,extra='')=>`<div class="bar"><div class="row between"><span>${esc(label)}</span><b>${num(value)}</b></div><i style="width:${max?value/max*100:0}%"></i>${extra?`<small class="mute">${extra}</small>`:''}</div>`;
    const group=(key,title,name=k=>k||'نامشخص',limit=20)=>{const g={};list.forEach(a=>{const k=a[key]||'';g[k]??=[0,0];g[k][0]++;g[k][1]+=a.amount});
      const l=Object.entries(g).sort((x,y)=>y[1][1]-x[1][1]).slice(0,limit);
      return`<section class="panel"><h2>${title}</h2>${l.map(([k,v])=>bar(name(k),v[1],l[0][1][1],`${num(v[0])} مراجعه، ${num(Math.round(v[1]/total*100))}٪ درآمد`)).join('')||'<p class="mute">در این ماه کار انجام‌شده‌ای ثبت نشده است.</p>'}</section>`};
    const year=MONTHS.map((_,i)=>sum(done.filter(a=>inM(a,month.y,i+1)),'amount')),max=Math.max(...year);
    return`<h1>گزارش</h1><div class="row"><button data-month="-1">ماه قبل</button><div class="jd" data-rep>${sel('jm',1,12,month.m,x=>MONTHS[x-1])}${sel('jy',Math.min(1403,month.y),Math.max(1408,month.y),month.y)}</div><button data-month="1">ماه بعد</button></div>
    <div class="hero"><span>درآمد ${MONTHS[month.m-1]} (تومان)</span><b>${num(total)}</b><span>${diff===null?'ماه قبل درآمدی ثبت نشده':`${num(Math.abs(diff))}٪ ${diff<0?'کمتر':'بیشتر'} از ${MONTHS[pm-1]}`}</span></div>
    <div class="stats"><div>دریافت‌شده<b>${num(total-debt)}</b></div><div>پرداخت‌نشده<b class="bad">${num(debt)}</b></div><div>مراجعه<b>${num(list.length)}</b></div><div>مشتری (جدید)<b>${num(people.size)} (${num(fresh)})</b></div><div>میانگین هر مراجعه<b>${num(list.length?Math.round(total/list.length):0)}</b></div><div>لغو یا نیامدن<b>${num(rows.filter(a=>['لغو','نیامد'].includes(a.status)).length)}</b></div></div>
    <section class="panel"><h2>درآمد سال ${fa(month.y)}: ${num(year.reduce((x,y)=>x+y,0))} تومان</h2>${year.map((v,i)=>bar(MONTHS[i],v,max)).join('')}</section>
    ${group('service','خدمات')}${group('method','روش پرداخت')}${group('customer_id','پنج مشتری برتر ماه',k=>cust(+k).name,5)}
    <p class="row"><button data-csv>پشتیبان وقت‌ها</button><button data-csv="c">پشتیبان مشتریان</button><button data-logout>خروج</button></p>`;
  }
};
function custList(){
  const q=en(query);
  return db.customers.filter(c=>!q||c.name.includes(query.trim())||c.phone.includes(q)).map(c=>{
    const v=db.appts.filter(a=>a.customer_id===c.id&&a.status==='انجام شد');
    return`<div class="card" data-cust="${c.id}" tabindex="0"><div class="row between"><b>${esc(c.name)}</b><span dir="ltr" class="mute">${c.phone}</span></div><div class="mute">${num(v.length)} مراجعه · ${num(v.reduce((s,a)=>s+a.amount,0))} تومان</div></div>`}).join('')||'<p class="mute">مشتری‌ای پیدا نشد.</p>';
}
function render(){
  if(!me)return;
  $('#app').innerHTML=`<div class="row between"><span class="brand small"><img src="icon.svg" alt=""><b>دفتر نوبت</b></span><span class="mute">کاربر: ${esc(me)}</span></div>${views[tab]()}<nav>${[['day','تقویم'],['customers','مشتریان'],['debts','بدهی‌ها'],['report','گزارش']].map(([k,t])=>`<button data-tab="${k}" class="${tab===k?'on':''}">${t}</button>`).join('')}</nav>`;
}

const opts=(list,v,empty)=>(empty!==undefined?`<option value="">${empty}</option>`:'')+list.map(x=>`<option ${x===v?'selected':''}>${esc(x)}</option>`).join('');
const inp=(label,name,v,extra='')=>`<label>${label}<input name="${name}" value="${esc(v)}" ${extra}></label>`;
function open(title,body,del){
  const d=$('#dlg');
  d.innerHTML=`<form><h2>${title}</h2><div class="grid">${body}</div><p class="err"></p><div class="row between"><span class="row"><button class="primary">ذخیره</button><button type="button" data-close>بستن</button></span>${del?'<button type="button" class="danger" data-del>حذف</button>':''}</div></form>`;
  d.showModal();$('[data-close]',d).onclick=()=>d.close();
  if(del)$('[data-del]',d).onclick=async()=>{if(!confirm('حذف شود؟ قابل بازگشت نیست.'))return;try{await api('delete',del);d.close();await load()}catch(x){$('.err',d).textContent=x.message}};
  return $('form',d);
}
function customerForm(c={},after){
  const refs=db.customers.filter(x=>x.id!==c.id).map(x=>`<option value="${x.id}" ${x.id===c.referrer_id?'selected':''}>${esc(x.name)} – ${x.phone}</option>`).join('');
  const history=c.id?db.appts.filter(a=>a.customer_id===c.id).reverse():[];
  const referred=db.customers.filter(x=>c.id&&x.referrer_id===c.id).length;
  const f=open(c.id?'پرونده مشتری':'مشتری جدید',
    inp('نام و نام خانوادگی','name',c.name,'required')+inp('موبایل','phone',c.phone,'required inputmode="tel" dir="ltr"')+
    inp('تاریخ تولد (مثلاً 1375/06/20)','birth',c.birth,'dir="ltr"')+inp('شغل','job',c.job)+
    `<label>نحوه آشنایی<select name="source">${opts(SOURCES,c.source,'—')}</select></label><label>معرف<select name="referrer_id"><option value="">—</option>${refs}</select></label>
    <label>وضعیت<select name="rating">${opts(['خوب','متوسط','بد'],c.rating,'—')}</select></label><label class="full">توضیحات<textarea name="note" rows="2">${esc(c.note)}</textarea></label>`+
    (c.id?`<div class="full"><div class="mute">تعداد معرفی: ${num(referred)}</div>${history.map(a=>apptCard(a,true)).join('')}</div>`:''),
    c.id&&{type:'customer',id:c.id});
  submit(f,async v=>{v.phone=en(v.phone);const r=await api('customer',{...v,id:c.id,version:c.version});$('#dlg').close();await load();after?.(r.id)});
}
function apptForm(a){
  a??={date:day,start:'11:00',end:'13:00',status:'رزرو'};
  const label=c=>`${c.name} - ${c.phone}`;
  const f=open(a.id?'ویرایش وقت':'وقت جدید',
    `<label class="full">مشتری<input name="who" autocomplete="off" placeholder="نام یا موبایل" value="${a.customer_id?esc(label(cust(a.customer_id))):''}"></label><input type="hidden" name="cid" value="${a.customer_id||''}"><div class="full found"></div>
    <button type="button" class="full" data-addc>+ مشتری جدید</button>`+
    `<div class="full"><span class="mute">تاریخ</span>${jsel(a.date)}</div>`+`<label>وضعیت<select name="status">${opts(STATUSES,a.status)}</select></label>`+
    inp('شروع','start',a.start,'type="time" required')+inp('پایان','end',a.end,'type="time" required')+
    `<label>خدمت<select name="service">${opts(SERVICES,a.service,'—')}</select></label><details class="full" ${a.status==='انجام شد'||a.amount?'open':''}><summary>مبلغ و پرداخت</summary><div class="grid"><label>روش پرداخت<select name="method">${opts(METHODS,a.method,'—')}</select></label>`+
    inp('مبلغ کل (تومان)','amount',a.amount?num(a.amount):'','data-money inputmode="numeric" dir="ltr"')+inp('بیعانه (تومان)','deposit',a.deposit?num(a.deposit):'','data-money inputmode="numeric" dir="ltr"')+
    inp('پرداخت‌نشده (بدهی)','debt',a.debt?num(a.debt):'','data-money inputmode="numeric" dir="ltr" placeholder="۰ یعنی تسویه"')+`<button type="button" class="full" data-all>هیچ مبلغی پرداخت نشده</button></div></details>`+
    `<label><input type="checkbox" name="design" ${a.design?'checked':''}> طراحی</label><label><input type="checkbox" name="effect" ${a.effect?'checked':''}> افکت</label>
    <label class="full">توضیحات<textarea name="note" rows="2">${esc(a.note)}</textarea></label>`+(a.by_name?`<div class="full mute">آخرین تغییر: ${esc(a.by_name)}</div>`:''),
    a.id&&{type:'appt',id:a.id});
  $('[data-addc]',f).onclick=()=>{
    const keep=Object.fromEntries(new FormData(f));
    const draft={...a,...keep,date:pick(+keep.jy,+keep.jm,+keep.jd)||a.date,design:!!keep.design,effect:!!keep.effect};
    customerForm({},id=>apptForm({...draft,customer_id:id}));
  };
  f.who.oninput=()=>{
    f.cid.value='';const t=f.who.value.trim(),p=en(t);
    $('.found',f).innerHTML=t?db.customers.filter(c=>c.name.includes(t)||c.phone.includes(p)).slice(0,5).map(c=>`<button type="button" data-pick="${c.id}">${esc(label(c))}</button>`).join('')||'<span class="mute">پیدا نشد. «مشتری جدید» را بزنید.</span>':'';
  };
  $('.found',f).onclick=e=>{const id=e.target.dataset.pick;if(!id)return;f.cid.value=id;f.who.value=label(cust(+id));$('.found',f).innerHTML=''};
  f.status.addEventListener('change',()=>{if(f.status.value==='انجام شد')$('details',f).open=true});
  $('[data-all]',f).onclick=()=>{f.debt.value=f.amount.value};
  f.start.onchange=()=>{const[h,m]=f.start.value.split(':');if(h)f.end.value=String(Math.min(+h+2,23)).padStart(2,'0')+':'+m};
  submit(f,async v=>{
    const c=db.customers.find(c=>c.id===+v.cid);
    if(!c)throw Error('مشتری را از فهرست انتخاب کنید یا «مشتری جدید» را بزنید');
    const d=pick(+v.jy,+v.jm,+v.jd);if(!d)throw Error('تاریخ نامعتبر است');
    const money=x=>{const t=en(x).replace(/[,٬،\s]/g,'');if(t&&!/^\d+$/.test(t))throw Error('مبلغ فقط عدد باشد');return+t};
    const body={...v,id:a.id,version:a.version,customer_id:c.id,date:d,amount:money(v.amount),deposit:money(v.deposit),debt:money(v.debt)};
    if(body.debt>body.amount)throw Error('بدهی نمی‌تواند از مبلغ کل بیشتر باشد');
    let r=await api('appt',body);
    if(r.conflict){if(!confirm(r.conflict+'\nبا این حال ثبت شود؟'))return;r=await api('appt',{...body,force:true})}
    $('#dlg').close();day=d;await load(true);toast('ذخیره شد');
  });
}
function csv(customers){
  const cell=v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return'"'+s.replace(/"/g,'""')+'"'};
  let rows=[['تاریخ','شروع','پایان','نام','موبایل','خدمت','طراحی','افکت','وضعیت','مبلغ','بیعانه','بدهی','روش پرداخت','توضیحات'],
    ...db.appts.map(a=>{const c=cust(a.customer_id);return[jstr(a.date),a.start,a.end,c.name,'\t'+c.phone,a.service,a.design?'بله':'',a.effect?'بله':'',a.status,a.amount,a.deposit,a.debt,a.method,a.note]})];
  if(customers)rows=[['نام','موبایل','تاریخ تولد','شغل','نحوه آشنایی','معرف','وضعیت','توضیحات'],
    ...db.customers.map(c=>[c.name,'\t'+c.phone,c.birth,c.job,c.source,c.referrer_id?cust(c.referrer_id).name:'',c.rating,c.note])];
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));
  link.download=(customers?'customers-':'appointments-')+iso(new Date())+'.csv';link.click();
}
document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-tab],[data-day],[data-month],[data-new],[data-appt],[data-cust],[data-csv],[data-logout],[data-settle]');if(!t)return;
  const d=t.dataset;
  if(d.tab){tab=d.tab;render()}
  else if(d.day){day=d.day;render()}
  else if(d.month){let m=month.m+ +d.month,y=month.y;if(m<1){m=12;y--}if(m>12){m=1;y++}month={y,m};render()}
  else if(d.new==='appt')apptForm();
  else if(d.new==='customer')customerForm();
  else if(d.appt)apptForm(db.appts.find(a=>a.id==d.appt));
  else if(d.cust)customerForm(db.customers.find(c=>c.id==d.cust));
  else if(d.settle){
    const a=db.appts.find(a=>a.id==d.settle);
    if(!confirm(`بدهی ${num(a.debt)} تومان تسویه شد؟`))return;
    try{await save('appts',{debt:0},a.id,a.version);await load(true);toast('تسویه شد')}catch(x){toast(x.message)}
  }
  else if('csv'in d)csv(d.csv==='c');
  else if('logout'in d){await api('logout',{});me='';loginView()}
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('.card[tabindex]'))e.target.click()});
document.addEventListener('input',e=>{
  if(e.target.matches('[data-money]')){const d=en(e.target.value).replace(/\D/g,'');e.target.value=d?num(d):''}
if(e.target.id==='q'){query=e.target.value;$('#list').innerHTML=custList()}});
async function start(){
  try{const s=await api('status');if(!s.user)return loginView();me=s.user;await load(true)}
  catch(x){const e=$('#app .err');if(e)e.textContent=x.message;else $('#app').textContent=x.message}
}
document.addEventListener('change',e=>{
  const box=e.target.closest('.jd');if(!box)return;
  const v=n=>+$(`[name=${n}]`,box).value;
  if(box.matches('[data-rep]')){month={y:v('jy'),m:v('jm')};render()}
  else if(box.parentElement.matches('[data-cal]')){day=pick(v('jy'),v('jm'),v('jd'))||day;render()}
  else{const s=pick(v('jy'),v('jm'),v('jd'));if(s)box.outerHTML=jsel(s)}
});
// دریافت تغییرات نفر دیگر: فقط وقتی چیزی عوض شده
let dirty=false,timer;
function refresh(){
  dirty=true;clearTimeout(timer);
  timer=setTimeout(()=>{
    if(!me||$('#dlg').open||document.hidden||['q','SELECT'].some(x=>document.activeElement?.id===x||document.activeElement?.tagName===x))return;
    dirty=false;load().catch(()=>{dirty=true});
  },600);
}
sb.channel('changes').on('postgres_changes',{event:'*',schema:'public'},refresh).subscribe();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
setInterval(()=>{if(dirty)refresh()},3000);
setInterval(refresh,300000);
start();
