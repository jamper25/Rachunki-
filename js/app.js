const KEY = "rachunki_demo_v2";
const $ = id => document.getElementById(id);
const money = n => new Intl.NumberFormat("pl-PL", {style:"currency",currency:"PLN"}).format(Number(n)||0);
const today = () => new Date().toISOString().slice(0,10);
const escapeHtml = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const monthNames = ["01-Styczeń","02-Luty","03-Marzec","04-Kwiecień","05-Maj","06-Czerwiec","07-Lipiec","08-Sierpień","09-Wrzesień","10-Październik","11-Listopad","12-Grudzień"];
let bills = [];
try { bills = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { bills = []; }
let editingId = null;
let archiveRoot = null;

function openHandleDb(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("rachunki-archive",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("handles");
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
async function rememberArchiveHandle(handle){
  const db=await openHandleDb();
  await new Promise((resolve,reject)=>{
    const tx=db.transaction("handles","readwrite");
    tx.objectStore("handles").put(handle,"root");
    tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error);
  });
  db.close();
}
async function getRememberedArchiveHandle(){
  const db=await openHandleDb();
  const handle=await new Promise((resolve,reject)=>{
    const tx=db.transaction("handles","readonly");
    const req=tx.objectStore("handles").get("root");
    req.onsuccess=()=>resolve(req.result||null); req.onerror=()=>reject(req.error);
  });
  db.close(); return handle;
}

function persist(){ localStorage.setItem(KEY, JSON.stringify(bills)); render(); }
function isLate(b){ return !b.paid && b.due < today(); }
function fmtDate(s){ return s ? new Date(s+"T12:00:00").toLocaleDateString("pl-PL") : "—"; }
function render(){
  const unpaid=bills.filter(b=>!b.paid), paid=bills.filter(b=>b.paid), late=unpaid.filter(isLate);
  $("sumUnpaid").textContent=money(unpaid.reduce((s,b)=>s+Number(b.amount),0));
  $("sumPaid").textContent=money(paid.reduce((s,b)=>s+Number(b.amount),0));
  $("countUnpaid").textContent=unpaid.length+" rachunków"; $("countPaid").textContent=paid.length+" rachunków"; $("countLate").textContent=late.length+" rachunków";
  const q=$("search").value.toLowerCase(), f=$("filter").value, c=$("categoryFilter").value;
  const shown=bills.filter(b=>(!q||(b.provider+" "+b.category+" "+(b.invoice||"")+" "+(b.note||"")).toLowerCase().includes(q))&&(f==="all"||(f==="paid"?b.paid:f==="late"?isLate(b):!b.paid))&&(c==="all"||b.category===c)).sort((a,b)=>(a.due||"").localeCompare(b.due||""));
  $("billRows").innerHTML=shown.map(b=>`<tr><td><span class="kind">${escapeHtml(b.category)} · ${escapeHtml(b.provider)}</span><span class="sub">${escapeHtml(b.invoice||"Bez numeru faktury")}</span></td><td class="amount">${money(b.amount)}</td><td>${fmtDate(b.due)}</td><td><span class="pill ${b.paid?'paid':isLate(b)?'late':'unpaid'}">${b.paid?'Opłacony':isLate(b)?'Po terminie':'Nieopłacony'}</span></td><td>${b.archivePath?'<span class="sub">📎 PDF zapisany</span>':b.pdfName?'<span class="sub">PDF: '+escapeHtml(b.pdfName)+'</span>':'—'}</td><td><div class="row-actions">${b.paid?`<button class="secondary" data-act="paid" data-id="${b.id}">Cofnij</button>`:`<button data-act="paid" data-id="${b.id}">Opłacono</button>`}<button class="outline" data-act="edit" data-id="${b.id}">Edytuj</button><button class="danger" data-act="delete" data-id="${b.id}">Usuń</button></div></td></tr>`).join("");
  $("empty").style.display=shown.length?"none":"block";
}
function cleanName(s){return String(s||"Dokument").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"").slice(0,50)||"Dokument";}
async function chooseFolder(){
  if(!window.showDirectoryPicker){$("folderStatus").textContent="Ta przeglądarka nie obsługuje wyboru folderu w HTML. W wersji Android użyjemy systemowego wyboru folderu (SAF).";return;}
  try{archiveRoot=await window.showDirectoryPicker({mode:"readwrite"});let p=await archiveRoot.requestPermission({mode:"readwrite"});if(p!=="granted")throw Error("Brak zgody na zapis.");await rememberArchiveHandle(archiveRoot);$("folderStatus").textContent="Wybrany folder: "+archiveRoot.name+". PDF będą zapisywane w strukturze rok / miesiąc / rodzaj rachunku.";}
  catch(e){if(e.name!=="AbortError")$("folderStatus").textContent=e.message;}
}
async function savePdf(file,bill){
  if(!archiveRoot)throw Error("Najpierw wybierz folder archiwum.");
  if(file.type!=="application/pdf")throw Error("Załącznik musi być plikiem PDF.");
  let permission=await archiveRoot.queryPermission({mode:"readwrite"});if(permission!=="granted")permission=await archiveRoot.requestPermission({mode:"readwrite"});if(permission!=="granted")throw Error("Brak uprawnień do zapisu w folderze.");
  const date=bill.archiveDate||bill.due;const [year,month]=date.split("-");const monthFolder=monthNames[Number(month)-1]||month;
  const amount=Number(bill.amount).toFixed(2).replace(".",",");const filename=`${date}_${cleanName(bill.provider)}_${amount}_${cleanName(bill.invoice||"bez-numeru")}.pdf`;
  const y=await archiveRoot.getDirectoryHandle(year,{create:true});const m=await y.getDirectoryHandle(monthFolder,{create:true});const cat=await m.getDirectoryHandle(bill.category,{create:true});const fh=await cat.getFileHandle(filename,{create:true});const w=await fh.createWritable();await w.write(file);await w.close();return `${year}/${monthFolder}/${bill.category}/${filename}`;
}
function openAdd(){editingId=null;$("billForm").reset();$("dialogTitle").textContent="Dodaj rachunek";$("due").value=today();$("archiveDate").value=today();$("billDialog").showModal();}
function openEdit(id){const b=bills.find(x=>x.id===id);if(!b)return;editingId=id;$("dialogTitle").textContent="Edytuj rachunek";$("category").value=b.category;$("amount").value=b.amount;$("provider").value=b.provider;$("due").value=b.due;$("archiveDate").value=b.archiveDate||b.due;$("invoice").value=b.invoice||"";$("note").value=b.note||"";$("pdf").value="";$("billDialog").showModal();}
async function submitBill(e){
  e.preventDefault();const old=bills.find(x=>x.id===editingId);const b={id:editingId||crypto.randomUUID(),category:$("category").value,amount:Number($("amount").value),provider:$("provider").value.trim(),due:$("due").value,archiveDate:$("archiveDate").value,invoice:$("invoice").value.trim(),note:$("note").value.trim(),paid:old?.paid||false,paidDate:old?.paidDate||"",pdfName:old?.pdfName||"",archivePath:old?.archivePath||""};
  const file=$("pdf").files[0];const submit=e.submitter; if(submit){submit.disabled=true;submit.textContent="Zapisywanie…";}
  try{if(file){b.archivePath=await savePdf(file,b);b.pdfName=file.name;}if(old)bills=bills.map(x=>x.id===editingId?b:x);else bills.push(b);persist();$("billDialog").close();}
  catch(err){alert(err.message||"Nie udało się zapisać rachunku.");}
  finally{if(submit){submit.disabled=false;submit.textContent="Zapisz rachunek";}}
}
function tableAction(e){const btn=e.target.closest("button[data-act]");if(!btn)return;const b=bills.find(x=>x.id===btn.dataset.id);if(!b)return;switch(btn.dataset.act){case"paid":b.paid=!b.paid;b.paidDate=b.paid?today():"";break;case"edit":openEdit(b.id);return;case"delete":if(!confirm("Usunąć rachunek z rejestru? Plik PDF w folderze nie zostanie automatycznie usunięty."))return;bills=bills.filter(x=>x.id!==b.id);break;}persist();}
function exportData(){const blob=new Blob([JSON.stringify({format:"rachunki-backup-v1",bills},null,2)],{type:"application/json"});const a=document.createElement("a");const u=URL.createObjectURL(blob);a.href=u;a.download=`rachunki-kopia-${today()}.json`;a.click();URL.revokeObjectURL(u);}
async function importData(file){const d=JSON.parse(await file.text());if(!Array.isArray(d.bills))throw Error("Nieprawidłowy plik kopii.");if(confirm("Import zastąpi bieżącą listę rachunków. Kontynuować?")){bills=d.bills;persist();}}
$("addBtn").onclick=openAdd;$("cancelBtn").onclick=()=>$("billDialog").close();$("billForm").onsubmit=submitBill;$("billRows").onclick=tableAction;$("chooseFolderBtn").onclick=chooseFolder;
["search","filter","categoryFilter"].forEach(id=>$(id).addEventListener(id==="search"?"input":"change",render));
$("exportBtn").onclick=exportData;$("importBtn").onclick=()=>$("importFile").click();$("importFile").onchange=async e=>{if(!e.target.files[0])return;try{await importData(e.target.files[0]);}catch(err){alert(err.message);}e.target.value="";};
$("syncBtn").onclick=()=>$("syncStatus").textContent="Integracja z Pocztą WP nie jest jeszcze podłączona. Nie wykonano połączenia ani synchronizacji w tle.";
async function restoreFolder(){
  try{
    archiveRoot=await getRememberedArchiveHandle();
    if(archiveRoot){
      const permission=await archiveRoot.queryPermission({mode:"readwrite"});
      $("folderStatus").textContent=permission==="granted"?"Wybrany folder: "+archiveRoot.name+". Archiwum jest gotowe.":"Zapamiętano folder: "+archiveRoot.name+". Kliknij „Wybierz folder telefonu”, aby ponownie przyznać dostęp.";
    }
  }catch{}
}
render(); restoreFolder();
