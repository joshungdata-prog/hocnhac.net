'use strict';
let xmlDocument=null, originalXml='', editorDirty=false, omrDisplay=null;
const el=id=>document.getElementById(id);
const children=(node,name)=>Array.from(node?.children||[]).filter(n=>n.localName===name);
const child=(node,name)=>children(node,name)[0];
const textOf=(node,name)=>child(node,name)?.textContent||'';
function make(name,text){const n=xmlDocument.createElementNS(xmlDocument.documentElement.namespaceURI,name);if(text!==undefined)n.textContent=text;return n}
function setText(node,name,value){let n=child(node,name);if(!n){n=make(name);node.appendChild(n)}n.textContent=value}
function serializedXml(){
  if(!xmlDocument)throw Error('Hãy mở một MusicXML trước.');
  const copy=xmlDocument.cloneNode(true);if(copy.doctype)copy.removeChild(copy.doctype);
  return new XMLSerializer().serializeToString(copy).replace(/^<\?xml[^?]*\?>\s*/,'').replace(/^\uFEFF/,'');
}
function markDirty(){editorDirty=true}
window.addEventListener('beforeunload',e=>{if(editorDirty){e.preventDefault();e.returnValue=''}});
function fillSelect(select,values){select.replaceChildren();for(const [value,label] of values){const option=document.createElement('option');option.value=value;option.textContent=label;select.appendChild(option)}}
function selectedPart(){return children(xmlDocument?.documentElement,'part')[Number(el('editPart').value)]}
function selectedMeasure(){return children(selectedPart(),'measure')[Number(el('editMeasure').value)]}
function setupEditor(){
  if(xmlDocument.documentElement.localName!=='score-partwise'){el('editRows').textContent='Chỉ hỗ trợ sửa score-partwise.';return}
  el('editTitle').value=textOf(child(xmlDocument.documentElement,'work'),'work-title')||textOf(xmlDocument.documentElement,'movement-title');
  fillSelect(el('editPart'),children(xmlDocument.documentElement,'part').map((p,i)=>[i,'Bè '+(i+1)+' ('+(p.getAttribute('id')||'')+')']));
  populateMeasures();
  const lyrics=Array.from(xmlDocument.getElementsByTagNameNS('*','lyric')).filter(n=>Array.from(n.getElementsByTagNameNS('*','text')).some(t=>t.textContent.trim()));
  el('lyricStatus').textContent=lyrics.length?'XML có '+lyrics.length+' cụm lời. Hãy đối chiếu dấu tiếng Việt và vị trí với PDF.':'XML CHƯA CÓ LỜI CA. Kiểm tra engine-error.log, cài lại dữ liệu OCR V4 và quét lại; hoặc nhập lời dưới từng nốt tại đây.';
}
function populateMeasures(){
  fillSelect(el('editMeasure'),children(selectedPart(),'measure').map((m,i)=>[i,'Ô '+(m.getAttribute('number')||i+1)]));
  populateRows();
}
function populateRows(){
  const box=el('editRows');box.replaceChildren();
  const verse=String(Math.min(20,Math.max(1,parseInt(el('editVerse').value)||1)));el('editVerse').value=verse;
  children(selectedMeasure(),'note').forEach((note,index)=>{
    const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid #ddd';
    const label=document.createElement('span');
    label.textContent='Nốt '+(index+1)+' · bè '+(textOf(note,'voice')||'1')+' · khuông '+(textOf(note,'staff')||'1')+(child(note,'chord')?' · hợp âm':'');
    row.appendChild(label);
    const pitch=child(note,'pitch');
    if(pitch){
      const step=document.createElement('select');fillSelect(step,['C','D','E','F','G','A','B'].map(x=>[x,x]));step.value=textOf(pitch,'step');
      const alter=document.createElement('select');fillSelect(alter,[[-2,'♭♭'],[-1,'♭'],[0,'♮'],[1,'♯'],[2,'𝄪']]);alter.value=textOf(pitch,'alter')||'0';
      const octave=document.createElement('input');octave.type='number';octave.min=0;octave.max=9;octave.value=textOf(pitch,'octave');octave.style.width='60px';
      const tied=children(note,'tie').length>0||note.getElementsByTagNameNS('*','tied').length>0;
      step.disabled=alter.disabled=octave.disabled=tied;
      const change=()=>{
        if(!octave.checkValidity())return;
        setText(pitch,'step',step.value);setText(pitch,'octave',String(Number(octave.value)));
        let a=child(pitch,'alter');if(!a){a=make('alter');pitch.insertBefore(a,child(pitch,'octave'))}a.textContent=alter.value;
        let accidental=child(note,'accidental');if(!accidental){
          accidental=make('accidental');const before=Array.from(note.children).find(n=>['time-modification','stem','notehead','notehead-text','staff','beam','notations','lyric','play','listen'].includes(n.localName));
          note.insertBefore(accidental,before||null);
        }
        accidental.textContent={'-2':'flat-flat','-1':'flat','0':'natural','1':'sharp','2':'double-sharp'}[alter.value];
        markDirty();
      };
      step.onchange=alter.onchange=octave.onchange=change;row.append(step,alter,octave);
      if(tied){const warning=document.createElement('small');warning.textContent='Nốt nối: sửa cao độ bằng MuseScore';row.appendChild(warning)}
      const input=document.createElement('input');input.className='input';input.style.cssText='width:180px;margin:0';input.placeholder='Nhập lời tiếng Việt';
      const lyric=()=>children(note,'lyric').find(n=>(n.getAttribute('number')||'1')===verse);
      input.value=children(lyric(),'text').map(n=>n.textContent).join(' ');
      input.onchange=()=>{
        const value=input.value.normalize('NFC');let l=lyric();
        if(!value.trim()){if(l)l.remove();markDirty();return}
        if(!l){
          l=make('lyric');l.setAttribute('number',verse);
          note.insertBefore(l,Array.from(note.children).find(n=>['play','listen'].includes(n.localName))||null);
          l.appendChild(make('syllabic','single'));
        }
        children(l,'text').forEach(n=>n.remove());children(l,'elision').forEach(n=>n.remove());
        const text=make('text',value);text.setAttribute('font-family','Arial');
        l.insertBefore(text,Array.from(l.children).find(n=>['extend','end-line','end-paragraph'].includes(n.localName))||null);
        markDirty();
      };
      row.appendChild(input);
    }else{const span=document.createElement('span');span.textContent=child(note,'rest')?'Dấu lặng':'Nốt không cao độ';row.appendChild(span)}
    box.appendChild(row);
  });
}
el('editPart').onchange=populateMeasures;el('editMeasure').onchange=populateRows;el('editVerse').onchange=populateRows;
el('editTitle').onchange=()=>{
  if(!xmlDocument)return;
  const root=xmlDocument.documentElement;let work=child(root,'work');
  if(!work){work=make('work');root.insertBefore(work,root.firstChild)}
  setText(work,'work-title',el('editTitle').value.normalize('NFC'));
  const movement=child(root,'movement-title');if(movement)movement.textContent=el('editTitle').value.normalize('NFC');
  markDirty();
};
async function renderDocument(){
  switchTab('xml');const score=el('score');score.textContent='Đang tải bản nhạc...';
  try{
    await loadOSMD();if(omrDisplay)omrDisplay.clear();score.replaceChildren();
    omrDisplay=new opensheetmusicdisplay.OpenSheetMusicDisplay(score,{autoResize:true,backend:'svg',drawTitle:true,drawPartNames:true,drawLyrics:true,newSystemFromXML:false});
    await omrDisplay.load(serializedXml());omrDisplay.render();
  }catch(e){score.textContent=e.message}
}
async function previewEdits(){if(!xmlDocument)return msg('Hãy mở MusicXML trước.',true);await renderDocument()}
async function saveEdits(){
  try{
    const snapshot=serializedXml();const form=new FormData();form.append('action','save_edited_xml');form.append('csrf',csrf);form.append('source_url',currentXml);form.append('xml_text',snapshot);
    const response=await fetch('omr.php',{method:'POST',body:form});const result=await response.json();
    if(!result.success)throw Error(result.data?.message||'Không lưu được.');
    currentXml=result.data.xml_url;originalXml=snapshot;editorDirty=serializedXml()!==snapshot;setupEditor();msg(result.data.message);
  }catch(e){msg(e.message,true)}
}
function discardEdits(){if(!originalXml)return;if(editorDirty&&!confirm('Bỏ toàn bộ sửa chưa lưu?'))return;xmlDocument=new DOMParser().parseFromString(originalXml,'application/xml');editorDirty=false;setupEditor();renderDocument()}
function downloadBlob(text,name,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function downloadXml(){try{downloadBlob('<?xml version="1.0" encoding="UTF-8"?>\n'+serializedXml(),'hocnhac-edited.musicxml','application/vnd.recordare.musicxml+xml;charset=utf-8')}catch(e){msg(e.message,true)}}
async function pairEngine(){
  try{const form=new FormData();form.append('action','pair_engine');form.append('csrf',csrf);
    const response=await fetch('omr.php',{method:'POST',body:form});const result=await response.json();
    if(!result.success)throw Error(result.data?.message||'Không ghép nối được.');
    downloadBlob(JSON.stringify(result.data,null,2),'omr-pairing.json','application/json');
    msg('Đặt omr-pairing.json vào thư mục OMR-PC V4 rồi mở START-OMR.bat.');
  }catch(e){msg(e.message,true)}
}
