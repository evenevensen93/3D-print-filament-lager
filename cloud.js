import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const {url,publishableKey}=window.SPOLE_CONFIG;
const db=createClient(url,publishableKey);
const $=id=>document.getElementById(id);
let session=null,products=[],spools=[],activeBarcode='',camera=null,scanTimer=null,activeMaterial='',editingProductId=null;
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function error(e){$('message').textContent=e?.message||String(e)}
function view(){const logged=!!session;$('authPanel').hidden=logged;$('appPanel').hidden=!logged;$('logout').hidden=!logged;$('userLabel').textContent=logged?session.user.email:'';if(logged)load()}
async function load(){const [p,s]=await Promise.all([db.from('filament_products').select('*').order('brand'),db.from('user_spools').select('*,filament_products(*)').order('created_at',{ascending:false})]);if(p.error||s.error){error(p.error||s.error);return}products=p.data;spools=s.data;render()}
function render(){
 const q=$('search').value.trim().toLocaleLowerCase('no');
 const list=spools.filter(s=>[s.filament_products?.brand,s.filament_products?.color_name,s.filament_products?.material,s.filament_products?.variant,s.location].join(' ').toLocaleLowerCase('no').includes(q));
 $('summary').textContent=`${spools.length} spoler · ${(spools.reduce((n,s)=>n+s.remaining_weight,0)/1000).toLocaleString('nb-NO',{maximumFractionDigits:2})} kg igjen`;
 const counts=new Map();for(const s of spools){const m=s.filament_products?.material||'Annet';counts.set(m,(counts.get(m)||0)+1)}
 const order=['PLA','PETG','ASA','ABS','TPU','PA','PC','Annet'];
 const sorted=[...counts.keys()].sort((a,b)=>(order.indexOf(a)<0?999:order.indexOf(a))-(order.indexOf(b)<0?999:order.indexOf(b))||a.localeCompare(b,'no'));
 if(activeMaterial&&!counts.has(activeMaterial))activeMaterial='';
 $('materialTabs').innerHTML=`<button type="button" data-material="" class="${activeMaterial===''?'active':''}" aria-pressed="${activeMaterial===''}">Alle (${spools.length})</button>`+sorted.map(m=>`<button type="button" data-material="${safe(m)}" class="${activeMaterial===m?'active':''}" aria-pressed="${activeMaterial===m}">${safe(m)} (${counts.get(m)})</button>`).join('');
 const groups=new Map();
 for(const s of list){if(activeMaterial&&s.filament_products?.material!==activeMaterial)continue;const material=s.filament_products?.material||'Annet';const variant=s.filament_products?.variant?.trim()||'Standard';if(!groups.has(material))groups.set(material,new Map());const variants=groups.get(material);if(!variants.has(variant))variants.set(variant,[]);variants.get(variant).push(s)}
 const priority=['PLA','PETG','ASA','ABS','TPU','PA','PC','Annet'];
 const ordered=[...groups.entries()].sort(([a],[b])=>{const ai=priority.indexOf(a),bi=priority.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b,'no')});
 const card=items=>{const p=items[0].filament_products;const total=items.reduce((n,s)=>n+s.total_weight,0);const remaining=items.reduce((n,s)=>n+s.remaining_weight,0);const pct=Math.max(0,Math.min(100,Math.round(100*remaining/total)));const kg=(remaining/1000).toLocaleString('nb-NO',{maximumFractionDigits:2});const spoolRows=items.map((s,i)=>`<div class="spool-row"><span>Spole ${i+1} · ${safe(s.location||'Ingen plassering')} · ${s.remaining_weight} / ${s.total_weight} g</span><span class="actions"><button data-action="use" data-id="${s.id}">− Bruk</button><button data-action="delete" data-id="${s.id}">Slett</button></span></div>`).join('');return `<article class="card product-card"><div class="swatch" style="background:${safe(p.color_hex)}"></div><div class="cardinfo"><button type="button" class="product-edit-title" data-action="edit-product" data-product="${p.id}" aria-label="Rediger ${safe(p.brand)} ${safe(p.color_name)}">${safe(p.brand)} · ${safe(p.material)} · ${safe(p.color_name)} <span>✎</span></button><p class="aggregate-weight">${kg} kg igjen <small>(${items.length} ${items.length===1?'spole':'spoler'})</small></p><div class="progress"><span style="width:${pct}%"></span></div><div class="quick-actions"><button type="button" class="quick-plus" data-action="add-product" data-product="${p.id}" aria-label="Legg til én ny spole">＋ Legg til spole</button><button type="button" class="quick-minus" data-action="remove-product" data-product="${p.id}" aria-label="Fjern én spole">− Fjern spole</button></div><button type="button" class="consume-product" data-action="consume-product" data-product="${p.id}">− Registrer forbruk (gram)</button></div></article>`};
 $('cards').innerHTML=ordered.map(([material,variants])=>{const all=[...variants.values()].flat();const grams=all.reduce((n,s)=>n+s.remaining_weight,0);const variantHTML=[...variants.entries()].sort(([a],[b])=>a.localeCompare(b,'no')).map(([variant,items])=>`<details class="variant-group" open><summary><span>${safe(variant)}</span><small>${items.length} spoler</small></summary><div class="spool-grid">${[...items.reduce((m,s)=>{if(!m.has(s.product_id))m.set(s.product_id,[]);m.get(s.product_id).push(s);return m},new Map()).values()].map(card).join('')}</div></details>`).join('');return `<details class="material-group" open><summary><span class="material-label">${safe(material)}</span><span class="group-stats">${all.length} spoler · ${(grams/1000).toLocaleString('nb-NO',{maximumFractionDigits:2})} kg igjen</span></summary><div class="variants">${variantHTML}</div></details>`}).join('')||'<p>Ingen spoler funnet. Skann en strekkode for å komme i gang.</p>';
}
async function lookup(code){stopCamera();$('barcode').value=code;activeBarcode=code;const {data,error:err}=await db.from('filament_products').select('*').eq('barcode',code).maybeSingle();if(err){error(err);return}const existing=data||products.find(p=>p.barcode===code);$('newProduct').hidden=!!existing;$('foundProduct').hidden=!existing;$('productName').textContent=existing?`${existing.brand} · ${existing.material} · ${existing.color_name}`:'';$('quantity').value=1;$('productDialog').showModal()}
$('barcodeForm').addEventListener('submit',async e=>{e.preventDefault();const code=$('barcode').value.trim();if(code)await lookup(code)});
$('productForm').addEventListener('submit',async e=>{e.preventDefault();$('message').textContent='';const count=Number($('quantity').value);if(!Number.isInteger(count)||count<1||count>100){error('Antall må være mellom 1 og 100.');return}let p=products.find(x=>x.barcode===activeBarcode);if(!p){const weight=Number($('weight').value);if(!Number.isInteger(weight)||weight<1||weight>100000){error('Ugyldig vekt.');return}const row={barcode:activeBarcode,brand:$('brand').value.trim(),material:$('material').value,variant:$('variant').value.trim()||'Standard',color_name:$('colorName').value.trim(),color_hex:$('color').value,standard_weight:weight};if(!row.brand||!row.color_name){error('Fyll ut merke og farge.');return}const result=await db.from('filament_products').insert(row).select().single();if(result.error){if(result.error.code==='23505'){const existing=await db.from('filament_products').select('*').eq('barcode',activeBarcode).single();if(existing.error){error(existing.error);return}p=existing.data}else{error(result.error);return}}else p=result.data}const rows=Array.from({length:count},()=>({product_id:p.id,total_weight:p.standard_weight,remaining_weight:p.standard_weight,location:$('location').value.trim()}));const result=await db.from('user_spools').insert(rows);if(result.error){error(result.error);return}$('productDialog').close();$('barcode').value='';await load()});
$('cards').addEventListener('click',async e=>{const b=e.target.closest('button[data-action]');if(!b)return;
 if(b.dataset.action==='edit-product'){
 const p=products.find(x=>x.id===b.dataset.product);if(!p)return;editingProductId=p.id;
 const rows=spools.filter(x=>x.product_id===p.id);
 $('editProductTitle').textContent=`Rediger ${p.brand} · ${p.color_name}`;
 const locs=[...new Set(rows.map(x=>x.location||''))];const notes=[...new Set(rows.map(x=>x.notes||''))];
 $('editLocation').value=locs.length===1?locs[0]:'';
 $('editNotes').value=notes.length===1?notes[0]:'';
 $('editProductDialog').showModal();return;
 }
 if(b.dataset.action==='add-product'){const p=products.find(x=>x.id===b.dataset.product);if(!p)return;b.disabled=true;const r=await db.from('user_spools').insert({product_id:p.id,total_weight:p.standard_weight,remaining_weight:p.standard_weight});b.disabled=false;if(r.error)error(r.error);else await load();return}
 if(b.dataset.action==='consume-product'){
 const candidates=spools.filter(x=>x.product_id===b.dataset.product&&x.remaining_weight>0).sort((a,b)=>a.remaining_weight-b.remaining_weight);
 const available=candidates.reduce((n,x)=>n+x.remaining_weight,0);
 if(!available){error('Ingen filament igjen av dette produktet.');return}
 const input=prompt(`Hvor mange gram har du brukt? (${available} g tilgjengelig totalt)`);
 if(input===null)return;const grams=Number(input);
 if(!Number.isSafeInteger(grams)||grams<1||grams>available){error('Oppgi et helt antall gram innenfor tilgjengelig mengde.');return}
 let left=grams;const changes=[];
 for(const spool of candidates){if(left<=0)break;const used=Math.min(left,spool.remaining_weight);changes.push({id:spool.id,remaining_weight:spool.remaining_weight-used});left-=used}
 b.disabled=true;
 for(const change of changes){const r=await db.from('user_spools').update({remaining_weight:change.remaining_weight}).eq('id',change.id);if(r.error){error('Kunne ikke fullføre hele forbruket: '+r.error.message);b.disabled=false;await load();return}}
 b.disabled=false;await load();return;
 }
 if(b.dataset.action==='remove-product'){const candidates=spools.filter(x=>x.product_id===b.dataset.product).sort((a,b)=>a.remaining_weight-b.remaining_weight);const target=candidates[0];if(!target)return;const desc=target.remaining_weight===0?'en tom spole':`en spole med ${target.remaining_weight} g igjen`;if(!confirm(`Fjerne ${desc} fra lageret?\n\nSpolen med minst filament blir valgt først.`))return;b.disabled=true;const r=await db.from('user_spools').delete().eq('id',target.id);b.disabled=false;if(r.error)error(r.error);else await load();return}
 const s=spools.find(x=>x.id===b.dataset.id);if(!s)return;if(b.dataset.action==='delete'){if(!confirm('Slette denne spolen?'))return;const r=await db.from('user_spools').delete().eq('id',s.id);if(r.error)error(r.error);else load()}else{const input=prompt(`Hvor mange gram har du brukt? (${s.remaining_weight} g igjen)`);if(input===null)return;const n=Number(input);if(!Number.isInteger(n)||n<1||n>s.remaining_weight){error('Ugyldig antall gram.');return}const r=await db.from('user_spools').update({remaining_weight:s.remaining_weight-n}).eq('id',s.id);if(r.error)error(r.error);else load()}});
$('search').addEventListener('input',render);
$('materialTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-material]');if(!b)return;activeMaterial=b.dataset.material;render()});
$('closeProduct').addEventListener('click',()=>$('productDialog').close());
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('message').textContent='';const email=$('email').value,password=$('password').value;const r=await db.auth.signInWithPassword({email,password});if(r.error)error(r.error)});
$('signup').addEventListener('click',async()=>{const email=$('email').value,password=$('password').value;if(!email||password.length<6){error('Oppgi e-post og passord på minst 6 tegn.');return}const r=await db.auth.signUp({email,password});if(r.error)error(r.error);else $('message').textContent='Konto opprettet. Sjekk e-posten din for bekreftelseslenke hvis nødvendig.'});
$('logout').addEventListener('click',async()=>{stopCamera();await db.auth.signOut()});
function stopCamera(){if(scanTimer)clearTimeout(scanTimer);scanTimer=null;if(camera){camera.getTracks().forEach(t=>t.stop());camera=null}$('video').srcObject=null;$('cameraPanel').hidden=true}
$('scan').addEventListener('click',async()=>{$('cameraPanel').hidden=false;$('scanStatus').textContent='Hold strekkoden foran kameraet.';if(!('BarcodeDetector' in window)){ $('scanStatus').textContent='Nettleseren støtter ikke automatisk skanning. Skriv inn koden i feltet over.';return}try{const wanted=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code'];const supported=typeof BarcodeDetector.getSupportedFormats==='function'?await BarcodeDetector.getSupportedFormats():wanted;const formats=wanted.filter(f=>supported.includes(f));if(!formats.length)throw Error('Ingen støttede kodeformater');const detector=new BarcodeDetector({formats});camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});$('video').srcObject=camera;async function tick(){if(!camera)return;try{if($('video').readyState>=2){const found=await detector.detect($('video'));if(found.length){lookup(found[0].rawValue);return}}}catch(e){error(e)}if(camera)scanTimer=setTimeout(tick,300)}tick()}catch(e){error('Kamera eller kodeformat ikke tilgjengelig. Du kan skrive inn strekkoden eller QR-innholdet manuelt.')}});
$('stopScan').addEventListener('click',stopCamera);
db.auth.onAuthStateChange((_event,s)=>{session=s;view()});const {data:{session:initial}}=await db.auth.getSession();session=initial;view();

$('color').addEventListener('input',()=>{$('colorPreview').style.background=$('color').value;$('colorHex').textContent=$('color').value.toUpperCase()});

$('closeEditProduct').addEventListener('click',()=>$('editProductDialog').close());
$('editProductForm').addEventListener('submit',async e=>{e.preventDefault();if(!editingProductId)return;
 const location=$('editLocation').value.trim(),notes=$('editNotes').value.trim();
 const rows=spools.filter(s=>s.product_id===editingProductId);
 const submit=e.currentTarget.querySelector('button[type=submit]');submit.disabled=true;
 const r=await db.from('user_spools').update({location,notes}).eq('product_id',editingProductId).eq('user_id',session.user.id);
 submit.disabled=false;if(r.error){error(r.error);return}
 $('editProductDialog').close();editingProductId=null;await load();
});
