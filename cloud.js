import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
const {url,publishableKey}=window.SPOLE_CONFIG;
const db=createClient(url,publishableKey);
const $=id=>document.getElementById(id);
let session=null,products=[],spools=[],activeBarcode='',camera=null,scanTimer=null,activeMaterial='',editingProductId=null,scannedProduct=null,zxingControls=null;
const imageUrls=new Map();let undoRecord=null,undoTimer=null;
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function error(e){$('message').textContent=e?.message||String(e)}
function view(){const logged=!!session;$('authPanel').hidden=logged;$('appPanel').hidden=!logged;$('accountWrap').hidden=!logged;if(!logged){$('accountMenu').hidden=true;$('accountButton').setAttribute('aria-expanded','false')}$('userLabel').textContent=logged?session.user.email:'';if(logged)load()}
async function load(){const [p,s]=await Promise.all([db.from('filament_products').select('*').order('brand'),db.from('user_spools').select('*,filament_products(*)').order('created_at',{ascending:false})]);if(p.error||s.error){error(p.error||s.error);return}products=p.data;spools=s.data;await loadImageUrls();render()}
function render(){
 const q=$('search').value.trim().toLocaleLowerCase('no');
 const list=spools.filter(s=>[s.filament_products?.brand,s.filament_products?.color_name,s.filament_products?.material,s.variant_override,s.filament_products?.variant,s.location].join(' ').toLocaleLowerCase('no').includes(q));
 $('summary').textContent=`${spools.length} spoler · ${(spools.reduce((n,s)=>n+s.remaining_weight,0)/1000).toLocaleString('nb-NO',{maximumFractionDigits:2})} kg igjen`;
 const counts=new Map();for(const s of spools){const m=s.filament_products?.material||'Annet';counts.set(m,(counts.get(m)||0)+1)}
 const order=['PLA','PETG','ASA','ABS','TPU','PA','PC','Annet'];
 const sorted=[...counts.keys()].sort((a,b)=>(order.indexOf(a)<0?999:order.indexOf(a))-(order.indexOf(b)<0?999:order.indexOf(b))||a.localeCompare(b,'no'));
 if(activeMaterial&&!counts.has(activeMaterial))activeMaterial='';
 $('materialTabs').innerHTML=`<button type="button" data-material="" class="${activeMaterial===''?'active':''}" aria-pressed="${activeMaterial===''}">Alle (${spools.length})</button>`+sorted.map(m=>`<button type="button" data-material="${safe(m)}" class="${activeMaterial===m?'active':''}" aria-pressed="${activeMaterial===m}">${safe(m)} (${counts.get(m)})</button>`).join('');
 const groups=new Map();
 for(const s of list){if(activeMaterial&&s.filament_products?.material!==activeMaterial)continue;const material=s.filament_products?.material||'Annet';const variant=s.variant_override?.trim()||s.filament_products?.variant?.trim()||'Standard';if(!groups.has(material))groups.set(material,new Map());const variants=groups.get(material);if(!variants.has(variant))variants.set(variant,[]);variants.get(variant).push(s)}
 const priority=['PLA','PETG','ASA','ABS','TPU','PA','PC','Annet'];
 const ordered=[...groups.entries()].sort(([a],[b])=>{const ai=priority.indexOf(a),bi=priority.indexOf(b);return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b,'no')});
 const card=items=>{const p=items[0].filament_products;const total=items.reduce((n,s)=>n+s.total_weight,0);const remaining=items.reduce((n,s)=>n+s.remaining_weight,0);const pct=Math.max(0,Math.min(100,Math.round(100*remaining/total)));const kg=(remaining/1000).toLocaleString('nb-NO',{maximumFractionDigits:2});const spoolRows=items.map((s,i)=>`<div class="spool-row"><span>Spole ${i+1} · ${safe(s.location||'Ingen plassering')} · ${s.remaining_weight} / ${s.total_weight} g</span><span class="actions"><button data-action="use" data-id="${s.id}">− Bruk</button><button data-action="delete" data-id="${s.id}">Slett</button></span></div>`).join('');return `<article class="card product-card"><div class="swatch" style="background:${safe(p.color_hex)}">${imageUrls.has(p.id)?`<img src="${safe(imageUrls.get(p.id))}" alt="Filamentbilde" loading="lazy">`:``}</div><div class="cardinfo"><button type="button" class="product-edit-title" data-action="edit-product" data-product="${p.id}" aria-label="Rediger ${safe(p.brand)} ${safe(p.color_name)}">${safe(p.brand)} · ${safe(p.material)} · ${safe(p.color_name)} <span>✎</span></button><p class="aggregate-weight">${kg} kg igjen <small>(${items.length} ${items.length===1?'spole':'spoler'})</small></p><div class="progress"><span style="width:${pct}%"></span></div><div class="quick-actions"><button type="button" class="quick-plus" data-action="add-product" data-product="${p.id}" aria-label="Legg til én ny spole">＋ Legg til spole</button><button type="button" class="quick-minus" data-action="remove-product" data-product="${p.id}" aria-label="Fjern én spole">− Fjern spole</button></div></div></article>`};
 $('cards').innerHTML=ordered.map(([material,variants])=>{const all=[...variants.values()].flat();const grams=all.reduce((n,s)=>n+s.remaining_weight,0);const variantHTML=[...variants.entries()].sort(([a],[b])=>a.localeCompare(b,'no')).map(([variant,items])=>`<details class="variant-group" open><summary><span>${safe(variant)}</span><small>${items.length} spoler</small></summary><div class="spool-grid">${[...items.reduce((m,s)=>{if(!m.has(s.product_id))m.set(s.product_id,[]);m.get(s.product_id).push(s);return m},new Map()).values()].map(card).join('')}</div></details>`).join('');return `<details class="material-group" open><summary><span class="material-label">${safe(material)}</span><span class="group-stats">${all.length} spoler · ${(grams/1000).toLocaleString('nb-NO',{maximumFractionDigits:2})} kg igjen</span></summary><div class="variants">${variantHTML}</div></details>`}).join('')||'<p>Ingen spoler funnet. Skann en strekkode for å komme i gang.</p>';
}
async function lookup(code){stopCamera();if($('addDialog').open)$('addDialog').close();$('barcode').value=code;activeBarcode=code;const {data,error:err}=await db.from('filament_products').select('*').eq('barcode',code).maybeSingle();if(err){error(err);return}const existing=data||products.find(p=>p.barcode===code);$('newProduct').hidden=!!existing;$('foundProduct').hidden=!existing;scannedProduct=existing||null;$('productName').textContent=existing?`${existing.brand} · ${existing.material} · ${existing.color_name}`:'';
 const owned=existing?spools.filter(s=>s.product_id===existing.id):[];
 const grams=owned.reduce((n,s)=>n+s.remaining_weight,0);
 $('existingStock').textContent=existing?`Du har allerede ${owned.length} ${owned.length===1?'rull':'ruller'} (${(grams/1000).toLocaleString('nb-NO',{maximumFractionDigits:2})} kg) på lageret.`:'';
 $('newQuantityLabel').hidden=!!existing;$('addUnit').value='spools';$('addAmount').value='1';$('addAmount').min='1';$('addAmount').max='100';$('addAmount').step='1';$('addAmountLabel').firstChild.textContent='Hvor mange ruller?';$('quantity').value=1;$('productDialog').showModal()}
$('barcodeForm').addEventListener('submit',async e=>{e.preventDefault();const code=$('barcode').value.trim();if(code)await lookup(code)});
$('productForm').addEventListener('submit',async e=>{e.preventDefault();$('message').textContent='';const count=Number($('quantity').value);if(!Number.isInteger(count)||count<1||count>100){error('Antall må være mellom 1 og 100.');return}let p=scannedProduct||products.find(x=>x.barcode===activeBarcode);if(!p){const weight=Number($('weight').value);if(!Number.isInteger(weight)||weight<1||weight>100000){error('Ugyldig vekt.');return}const row={barcode:activeBarcode,brand:$('brand').value.trim(),material:$('material').value,variant:$('variant').value.trim()||'Standard',color_name:$('colorName').value.trim(),color_hex:$('color').value,standard_weight:weight};if(!row.brand||!row.color_name){error('Fyll ut merke og farge.');return}const result=await db.from('filament_products').insert(row).select().single();if(result.error){if(result.error.code==='23505'){const existing=await db.from('filament_products').select('*').eq('barcode',activeBarcode).single();if(existing.error){error(existing.error);return}p=existing.data}else{error(result.error);return}}else p=result.data}let weights=[];
 if(scannedProduct){
  const unit=$('addUnit').value,amount=Number($('addAmount').value);
  if(unit==='spools'){if(!Number.isSafeInteger(amount)||amount<1||amount>100){error('Velg mellom 1 og 100 ruller.');return}weights=Array(amount).fill(p.standard_weight)}
  else{const totalGrams=Math.round(amount*1000);if(!Number.isFinite(amount)||amount<=0||totalGrams<1||totalGrams>100000){error('Velg mellom 0,001 og 100 kg.');return}const full=Math.floor(totalGrams/p.standard_weight);const rest=totalGrams%p.standard_weight;if(full>100){error('For stor mengde.');return}weights=Array(full).fill(p.standard_weight);if(rest)weights.push(rest)}
 }else weights=Array(count).fill(p.standard_weight);
 const rows=weights.map(weight=>({product_id:p.id,total_weight:p.standard_weight,remaining_weight:weight,location:$('location').value.trim()}));const result=await db.from('user_spools').insert(rows);if(result.error){error(result.error);return}$('productDialog').close();$('barcode').value='';await load()});
$('cards').addEventListener('click',async e=>{const b=e.target.closest('button[data-action]');if(!b)return;
 if(b.dataset.action==='edit-product'){
 const p=products.find(x=>x.id===b.dataset.product);if(!p)return;editingProductId=p.id;
 const rows=spools.filter(x=>x.product_id===p.id);
 $('editProductTitle').textContent=`Rediger ${p.brand} · ${p.color_name}`;
 const locs=[...new Set(rows.map(x=>x.location||''))];const notes=[...new Set(rows.map(x=>x.notes||''))];
 $('editLocation').value=locs.length===1?locs[0]:'';
 $('editNotes').value=notes.length===1?notes[0]:'';$('editImage').value='';$('removeImage').checked=false;const variants=[...new Set(rows.map(x=>x.variant_override||p.variant||'Standard'))];$('editVariant').value=variants.length===1?variants[0]:'Standard';
 $('editProductDialog').showModal();return;
 }
 if(b.dataset.action==='add-product'){const p=products.find(x=>x.id===b.dataset.product);if(!p)return;b.disabled=true;const r=await db.from('user_spools').insert({product_id:p.id,total_weight:p.standard_weight,remaining_weight:p.standard_weight});b.disabled=false;if(r.error)error(r.error);else await load();return}
 if(b.dataset.action==='remove-product'){const candidates=spools.filter(x=>x.product_id===b.dataset.product).sort((a,b)=>a.remaining_weight-b.remaining_weight);const target=candidates[0];if(!target)return;const desc=target.remaining_weight===0?'en tom spole':`en spole med ${target.remaining_weight} g igjen`;if(!confirm(`Fjerne ${desc} fra lageret?\n\nSpolen med minst filament blir valgt først.`))return;b.disabled=true;const r=await db.from('user_spools').delete().eq('id',target.id);b.disabled=false;if(r.error)error(r.error);else{showUndo(target);await load()}return}
 const s=spools.find(x=>x.id===b.dataset.id);if(!s)return;if(b.dataset.action==='delete'){if(!confirm('Slette denne spolen?'))return;const r=await db.from('user_spools').delete().eq('id',s.id);if(r.error)error(r.error);else load()}else{const input=prompt(`Hvor mange gram har du brukt? (${s.remaining_weight} g igjen)`);if(input===null)return;const n=Number(input);if(!Number.isInteger(n)||n<1||n>s.remaining_weight){error('Ugyldig antall gram.');return}const r=await db.from('user_spools').update({remaining_weight:s.remaining_weight-n}).eq('id',s.id);if(r.error)error(r.error);else load()}});
$('search').addEventListener('input',render);
$('materialTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-material]');if(!b)return;activeMaterial=b.dataset.material;render()});
$('closeProduct').addEventListener('click',()=>$('productDialog').close());
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('message').textContent='';const email=$('email').value,password=$('password').value;const r=await db.auth.signInWithPassword({email,password});if(r.error)error(r.error)});
$('signup').addEventListener('click',async()=>{const email=$('email').value,password=$('password').value;if(!email||password.length<6){error('Oppgi e-post og passord på minst 6 tegn.');return}const r=await db.auth.signUp({email,password});if(r.error)error(r.error);else $('message').textContent='Konto opprettet. Sjekk e-posten din for bekreftelseslenke hvis nødvendig.'});
$('logout').addEventListener('click',async()=>{stopCamera();await db.auth.signOut()});
function stopCamera(){if(zxingControls){zxingControls.stop();zxingControls=null}if(scanTimer)clearTimeout(scanTimer);scanTimer=null;if(camera){camera.getTracks().forEach(t=>t.stop());camera=null}$('video').srcObject=null;$('cameraPanel').hidden=true}
async function nativeScan(){$('cameraPanel').hidden=false;$('scanStatus').textContent='Hold strekkoden foran kameraet.';if(!('BarcodeDetector' in window)){ $('scanStatus').textContent='Nettleseren støtter ikke automatisk skanning. Skriv inn koden i feltet over.';return}try{const wanted=['ean_13','ean_8','upc_a','upc_e','code_128','code_39','itf','qr_code'];const supported=typeof BarcodeDetector.getSupportedFormats==='function'?await BarcodeDetector.getSupportedFormats():wanted;const formats=wanted.filter(f=>supported.includes(f));if(!formats.length)throw Error('Ingen støttede kodeformater');const detector=new BarcodeDetector({formats});camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}});$('video').srcObject=camera;async function tick(){if(!camera)return;try{if($('video').readyState>=2){const found=await detector.detect($('video'));if(found.length){lookup(found[0].rawValue);return}}}catch(e){error(e)}if(camera)scanTimer=setTimeout(tick,300)}tick()}catch(e){error('Kamera eller kodeformat ikke tilgjengelig. Du kan skrive inn strekkoden eller QR-innholdet manuelt.')}}
$('scan').addEventListener('click',async()=>{
 $('cameraPanel').hidden=false;$('scanStatus').textContent='Starter kamera og QR-/strekkodeleser…';
 try{
  const {BrowserMultiFormatReader}=await import('https://esm.sh/@zxing/browser@0.2.1');
  const reader=new BrowserMultiFormatReader();
  zxingControls=await reader.decodeFromConstraints({video:{facingMode:{ideal:'environment'}}},$('video'),(result,err,controls)=>{
   if(result){controls.stop();zxingControls=null;lookup(result.getText())}
  });
  if($('cameraPanel').hidden){zxingControls.stop();zxingControls=null}
  else $('scanStatus').textContent='Hold QR-koden eller strekkoden foran kameraet.';
 }catch(e){stopCamera();$('scanStatus').textContent='Prøver innebygd skanner…';await nativeScan()}
});
$('stopScan').addEventListener('click',stopCamera);
db.auth.onAuthStateChange((_event,s)=>{session=s;view()});const {data:{session:initial}}=await db.auth.getSession();session=initial;view();

$('color').addEventListener('input',()=>{$('colorPreview').style.background=$('color').value;$('colorHex').textContent=$('color').value.toUpperCase()});

$('closeEditProduct').addEventListener('click',()=>$('editProductDialog').close());
$('editProductForm').addEventListener('submit',async e=>{e.preventDefault();if(!editingProductId)return;
 const location=$('editLocation').value.trim(),notes=$('editNotes').value.trim(),variant=$('editVariant').value.trim()||'Standard';
 const rows=spools.filter(s=>s.product_id===editingProductId);
 const submit=e.currentTarget.querySelector('button[type=submit]');submit.disabled=true;
 const patch={location,notes,variant_override:variant};
 const file=$('editImage').files[0];
 if(file){
  if(file.size>3*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){submit.disabled=false;error('Velg JPG, PNG eller WebP på maks 3 MB.');return}
  const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[file.type];
  const path=`${session.user.id}/${editingProductId}-${crypto.randomUUID()}.${ext}`;
  const upload=await db.storage.from('filament-images').upload(path,file,{contentType:file.type});
  if(upload.error){submit.disabled=false;error(upload.error);return}
  patch.image_path=path;
 }else if($('removeImage').checked)patch.image_path=null;
 const r=await db.from('user_spools').update(patch).eq('product_id',editingProductId).eq('user_id',session.user.id);
 submit.disabled=false;if(r.error){error(r.error);return}
 $('editProductDialog').close();editingProductId=null;await load();
});

function toggleAccount(open){$('accountMenu').hidden=!open;$('accountButton').setAttribute('aria-expanded',String(open))}
$('accountButton').addEventListener('click',()=>toggleAccount($('accountMenu').hidden));
document.addEventListener('click',e=>{if(!$('accountWrap').contains(e.target))toggleAccount(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleAccount(false)});

$('addUnit').addEventListener('change',()=>{const kg=$('addUnit').value==='kg';$('addAmount').value='1';$('addAmount').min=kg?'0.001':'1';$('addAmount').max=kg?'100':'100';$('addAmount').step=kg?'0.001':'1';$('addAmountLabel').firstChild.textContent=kg?'Hvor mange kg?':'Hvor mange ruller?'});

$('shareApp').addEventListener('click',async()=>{
 const url=window.location.origin+window.location.pathname;
 $('shareStatus').textContent='';
 if(navigator.share){try{await navigator.share({title:'Spole – Filamentlager',text:'Åpne Spole her:',url});toggleAccount(false);return}catch(e){if(e.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(url);$('shareStatus').textContent='Lenken er kopiert! Lim den inn i en melding.'}
 catch(e){$('shareStatus').textContent='Kopier denne adressen: '+url}
});

async function loadImageUrls(){imageUrls.clear();const unique=new Map();for(const s of spools){if(s.image_path&&!unique.has(s.product_id))unique.set(s.product_id,s.image_path)}
 await Promise.all([...unique].map(async([id,path])=>{const r=await db.storage.from('filament-images').createSignedUrl(path,3600);if(!r.error)imageUrls.set(id,r.data.signedUrl)}))}
function showUndo(row){undoRecord={...row};$('undoText').textContent='Spole fjernet fra lageret.';$('undoToast').hidden=false;if(undoTimer)clearTimeout(undoTimer);undoTimer=setTimeout(hideUndo,20000)}
function hideUndo(){$('undoToast').hidden=true;undoRecord=null;if(undoTimer)clearTimeout(undoTimer);undoTimer=null}
$('dismissUndo').addEventListener('click',hideUndo);
$('undoDelete').addEventListener('click',async()=>{if(!undoRecord)return;const row={id:undoRecord.id,product_id:undoRecord.product_id,total_weight:undoRecord.total_weight,remaining_weight:undoRecord.remaining_weight,location:undoRecord.location,notes:undoRecord.notes,purchased_on:undoRecord.purchased_on,variant_override:undoRecord.variant_override,image_path:undoRecord.image_path};const r=await db.from('user_spools').insert(row);if(r.error){error(r.error);return}hideUndo();await load()});
const themeKey='spole.theme';
function applyTheme(value){document.documentElement.dataset.theme=value==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):value}
const initialTheme=localStorage.getItem(themeKey)||'dark';$('themeSelect').value=initialTheme;applyTheme(initialTheme);
$('themeSelect').addEventListener('change',e=>{localStorage.setItem(themeKey,e.target.value);applyTheme(e.target.value)});
matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if($('themeSelect').value==='system')applyTheme('system')});

$('openAdd').addEventListener('click',()=>{$('barcode').value='';$('addDialog').showModal()});
$('closeAdd').addEventListener('click',()=>{$('addDialog').close();stopCamera()});
$('addDialog').addEventListener('close',stopCamera);
