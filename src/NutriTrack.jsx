import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  LineChart, Line, BarChart, Bar,
} from "recharts";

// ─── Themes ───────────────────────────────────────────────────────
const THEMES = {
  dark: {
    bg:"#07090C", card:"#0D1117", border:"#1C2232",
    accent:"#C8FF57", accentDim:"#7DA82E",
    text:"#DCE8D0", muted:"#3D4D3D", sub:"#7A8A6A",
    protein:"#FF7070", carbs:"#47C8D4", fat:"#FFD347",
    kcal:"#FF9B47", fiber:"#90EE90",
    red:"#FF5252", green:"#69FF6E",
    inputBg:"#0D1117", navBg:"#0D1117", btnText:"#000",
  },
  light: {
    bg:"#F2F5EE", card:"#FFFFFF", border:"#D8E4CC",
    accent:"#4A7C1F", accentDim:"#6AAF2E",
    text:"#1A2510", muted:"#A8BCA0", sub:"#5A7050",
    protein:"#C0392B", carbs:"#1A7A8A", fat:"#A07800",
    kcal:"#B05000", fiber:"#2E6B42",
    red:"#C0392B", green:"#1E6B2F",
    inputBg:"#FFFFFF", navBg:"#FFFFFF", btnText:"#fff",
  },
};

// ─── Helpers ─────────────────────────────────────────────────────
function useLS(key, def) {
  const [v, sv] = useState(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : def; } catch { return def; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} }, [key, v]);
  return [v, sv];
}

const todayStr = () => new Date().toISOString().split("T")[0];
const fmtDate  = (d) => new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
const fmtShort = (d) => new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short"});

function calcBMR({gender,weight,height,age}) {
  if(!weight||!height||!age) return 0;
  return gender==="femme" ? 447.593+9.247*weight+3.098*height-4.330*age : 88.362+13.397*weight+4.799*height-5.677*age;
}
const ACT = {sedentaire:1.2,leger:1.375,modere:1.55,actif:1.725,tres_actif:1.9};
const calcTDEE = (bmr,act) => Math.round(bmr*(ACT[act]||1.55));

function sumMacros(arr) {
  return arr.reduce((a,f)=>{
    const r=(f.portion_g||100)/(f.pour_g||100);
    return {kcal:a.kcal+(f.kcal||0)*r, prot:a.prot+(f.proteines_g||0)*r, carbs:a.carbs+(f.glucides_g||0)*r, fat:a.fat+(f.lipides_g||0)*r, fiber:a.fiber+(f.fibres_g||0)*r};
  },{kcal:0,prot:0,carbs:0,fat:0,fiber:0});
}

const MEALS=[
  {id:"breakfast",label:"Petit-déjeuner",icon:"🌅"},
  {id:"lunch",label:"Déjeuner",icon:"☀️"},
  {id:"dinner",label:"Dîner",icon:"🌙"},
  {id:"snacks",label:"Collations",icon:"🍎"},
];

// ─── Smart Number Input — fixes the "0" bug ───────────────────────
function NumInput({value, onChange, style={}, ...props}) {
  const [raw, setRaw] = useState(value===0?"":String(value));
  const ref = useRef();
  useEffect(()=>{
    if(document.activeElement!==ref.current) setRaw(value===0?"":String(value));
  },[value]);
  return (
    <input ref={ref} type="number" value={raw}
      onChange={e=>{setRaw(e.target.value); onChange(e.target.value===""?0:+e.target.value);}}
      onFocus={()=>{if(raw==="0"||raw===0)setRaw("");}}
      onBlur={()=>{if(raw===""||raw==="-"){setRaw("");onChange(0);}}}
      style={style} {...props}/>
  );
}

// ─── Reusable UI ─────────────────────────────────────────────────
function MacroBar({label,val,goal,color,C}) {
  const pct=Math.min((val/(goal||1))*100,100);
  return (
    <div style={{marginBottom:10}}>
      <div style={{display:"flex",justifyContent:"space-between",fontSize:12,marginBottom:4,color:C.sub}}>
        <span>{label}</span>
        <span style={{color:C.text,fontFamily:"'DM Mono',monospace"}}>{Math.round(val)}<span style={{color:C.muted}}>/{goal}g</span></span>
      </div>
      <div style={{height:6,background:C.border,borderRadius:3,overflow:"hidden"}}>
        <div style={{height:"100%",width:`${pct}%`,background:color,borderRadius:3,transition:"width 0.4s ease"}}/>
      </div>
    </div>
  );
}

function KcalRing({val,goal,C}) {
  const size=120,r=48,circ=2*Math.PI*r,pct=Math.min(val/(goal||1),1);
  return (
    <div style={{position:"relative",width:size,height:size}}>
      <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.border} strokeWidth={10}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={C.kcal} strokeWidth={10}
          strokeDasharray={`${pct*circ} ${circ}`} strokeLinecap="round" style={{transition:"stroke-dasharray 0.5s ease"}}/>
      </svg>
      <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center"}}>
        <div style={{fontSize:22,fontWeight:700,fontFamily:"'DM Mono',monospace",color:C.kcal}}>{Math.round(val)}</div>
        <div style={{fontSize:10,color:C.muted}}>/{goal} kcal</div>
      </div>
    </div>
  );
}

function Modal({title,onClose,children,C}) {
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center"}} onClick={onClose}>
      <div style={{background:C.card,borderRadius:"20px 20px 0 0",border:`1px solid ${C.border}`,width:"100%",maxWidth:480,maxHeight:"90vh",overflowY:"auto",padding:"0 0 40px"}}
        onClick={e=>e.stopPropagation()} className="slide-up">
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"18px 20px 14px",borderBottom:`1px solid ${C.border}`,position:"sticky",top:0,background:C.card,zIndex:10}}>
          <div style={{fontWeight:700,fontSize:16,color:C.text}}>{title}</div>
          <button onClick={onClose} style={{background:"none",border:"none",color:C.sub,fontSize:22,lineHeight:1,cursor:"pointer"}}>×</button>
        </div>
        <div style={{padding:"16px 20px"}}>{children}</div>
      </div>
    </div>
  );
}

function GroqBtn({groqKey,setGroqKey,C}) {
  const [open,setOpen]=useState(false);
  const [tmp,setTmp]=useState(groqKey);
  const ok=groqKey&&groqKey.startsWith("gsk_");
  return (
    <>
      <button onClick={()=>{setTmp(groqKey);setOpen(true);}} style={{
        background:ok?`${C.accent}18`:`${C.red}18`,
        border:`1px solid ${ok?C.accentDim:C.red}`,
        borderRadius:8,padding:"6px 12px",fontSize:11,fontFamily:"'DM Mono',monospace",
        color:ok?C.accent:C.red,cursor:"pointer",letterSpacing:0.5,
      }}>{ok?"IA ●":"IA ○"}</button>
      {open&&(
        <Modal title="Clé API Groq" onClose={()=>setOpen(false)} C={C}>
          <p style={{fontSize:13,color:C.sub,marginBottom:12}}>
            Obtiens ta clé sur <a href="https://console.groq.com" target="_blank" rel="noreferrer" style={{color:C.accent}}>console.groq.com</a> — gratuit.
          </p>
          <input type="password" value={tmp} onChange={e=>setTmp(e.target.value)} placeholder="gsk_xxxx" style={{marginBottom:12}}/>
          <button className="btn-primary" style={{width:"100%"}} onClick={()=>{setGroqKey(tmp);setOpen(false);}}>Enregistrer</button>
        </Modal>
      )}
    </>
  );
}

// ─── Add Food Modal ───────────────────────────────────────────────
function AddFoodModal({meal,onAdd,onClose,groqKey,C}) {
  const [mode,setMode]=useState("manual");
  const [loading,setLoading]=useState(false);
  const [err,setErr]=useState("");
  const [preview,setPreview]=useState(null);
  const [portion,setPortion]=useState(100);
  const [barcodeInput,setBarcodeInput]=useState("");
  const [searchQuery,setSearchQuery]=useState("");
  const [searchResults,setSearchResults]=useState([]);
  const [searching,setSearching]=useState(false);
  const fileRef=useRef();

  async function handlePhoto(file) {
    if(!groqKey){setErr("Clé Groq manquante.");return;}
    setLoading(true);setErr("");setMode("photo");
    try {
      const b64=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result.split(",")[1]);r.onerror=rej;r.readAsDataURL(file);});
      const resp=await fetch("https://api.groq.com/openai/v1/chat/completions",{
        method:"POST",headers:{"Authorization":`Bearer ${groqKey}`,"Content-Type":"application/json"},
        body:JSON.stringify({model:"meta-llama/llama-4-scout-17b-16e-instruct",max_tokens:600,temperature:0.1,
          messages:[{role:"user",content:[
            {type:"image_url",image_url:{url:`data:${file.type||"image/jpeg"};base64,${b64}`}},
            {type:"text",text:`Analyse cette étiquette. JSON uniquement:\n{"nom_produit":"","pour_g":100,"kcal":0,"proteines_g":0,"glucides_g":0,"dont_sucres_g":0,"lipides_g":0,"fibres_g":0,"sel_g":0}\nkJ→kcal: /4.184`}
          ]}]})
      });
      const d=await resp.json();
      if(d.error) throw new Error(d.error.message);
      const parsed=JSON.parse(d.choices[0].message.content.replace(/```json|```/g,"").trim());
      setPreview({...parsed,portion_g:parsed.pour_g||100});setPortion(parsed.pour_g||100);
    } catch(e){setErr("Erreur OCR: "+e.message);}
    setLoading(false);
  }

  async function fetchBarcode() {
    if(!barcodeInput.trim()) return;
    setLoading(true);setErr("");
    try {
      const r=await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcodeInput.trim()}.json`);
      const d=await r.json();
      if(d.status!==1) throw new Error("Produit non trouvé");
      const n=d.product.nutriments;
      setPreview({nom_produit:d.product.product_name||"Produit inconnu",pour_g:100,kcal:n["energy-kcal_100g"]||0,proteines_g:n.proteins_100g||0,glucides_g:n.carbohydrates_100g||0,dont_sucres_g:n.sugars_100g||0,lipides_g:n.fat_100g||0,fibres_g:n.fiber_100g||0,sel_g:n.salt_100g||0});
      setPortion(100);
    } catch(e){setErr(e.message);}
    setLoading(false);
  }

  async function searchOFF() {
    if(!searchQuery.trim()) return;
    setSearching(true);setErr("");
    try {
      const r=await fetch(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(searchQuery)}&json=1&page_size=8&fields=product_name,nutriments,code`);
      const d=await r.json();
      setSearchResults((d.products||[]).filter(p=>p.nutriments&&p.product_name));
    } catch{setErr("Recherche impossible");}
    setSearching(false);
  }

  function selectOFF(p) {
    const n=p.nutriments;
    setPreview({nom_produit:p.product_name,pour_g:100,kcal:n["energy-kcal_100g"]||0,proteines_g:n.proteins_100g||0,glucides_g:n.carbohydrates_100g||0,dont_sucres_g:n.sugars_100g||0,lipides_g:n.fat_100g||0,fibres_g:n.fiber_100g||0,sel_g:n.salt_100g||0});
    setPortion(100);setSearchResults([]);
  }

  const ratio=portion/(preview?.pour_g||100);
  const pm=preview?{kcal:Math.round((preview.kcal||0)*ratio),prot:+((preview.proteines_g||0)*ratio).toFixed(1),carbs:+((preview.glucides_g||0)*ratio).toFixed(1),fat:+((preview.lipides_g||0)*ratio).toFixed(1)}:null;
  const tabStyle=(m)=>({flex:1,padding:"8px 4px",background:"none",border:"none",borderBottom:`2px solid ${mode===m?C.accent:"transparent"}`,color:mode===m?C.accent:C.sub,fontSize:11,fontFamily:"'DM Mono',monospace",cursor:"pointer",transition:"all 0.2s"});

  return (
    <Modal title={`Ajouter — ${MEALS.find(m=>m.id===meal)?.label}`} onClose={onClose} C={C}>
      <div style={{display:"flex",marginBottom:16,borderBottom:`1px solid ${C.border}`}}>
        {[["manual","Recherche"],["photo","Photo"],["barcode","Code-barres"],["split","Fractionner"]].map(([m,l])=>(
          <button key={m} style={tabStyle(m)} onClick={()=>{setMode(m);setPreview(null);setErr("");}}>{l}</button>
        ))}
      </div>

      {err&&<div style={{background:`${C.red}18`,border:`1px solid ${C.red}`,color:C.red,borderRadius:8,padding:"8px 12px",fontSize:13,marginBottom:12}}>{err}</div>}

      {mode==="manual"&&!preview&&(
        <div>
          <div style={{display:"flex",gap:8,marginBottom:12}}>
            <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&searchOFF()} placeholder="Ex: yaourt grec…" style={{flex:1}}/>
            <button className="btn-primary" onClick={searchOFF} style={{padding:"10px 16px",whiteSpace:"nowrap"}}>{searching?"…":"Chercher"}</button>
          </div>
          {searchResults.length>0&&(
            <div style={{display:"flex",flexDirection:"column",gap:6,marginBottom:12}}>
              {searchResults.map((p,i)=>(
                <button key={i} onClick={()=>selectOFF(p)} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 14px",cursor:"pointer",textAlign:"left"}}>
                  <div style={{fontSize:14,color:C.text,fontWeight:500}}>{p.product_name}</div>
                  <div style={{fontSize:11,color:C.sub,fontFamily:"'DM Mono'"}}>{Math.round(p.nutriments["energy-kcal_100g"]||0)} kcal · P:{Math.round(p.nutriments.proteins_100g||0)}g</div>
                </button>
              ))}
            </div>
          )}
          <div style={{marginTop:8}}>
            <div style={{fontSize:12,color:C.muted,marginBottom:8}}>Ou saisie manuelle :</div>
            <ManualEntry onSet={p=>{setPreview(p);setPortion(p.pour_g||100);}} C={C}/>
          </div>
        </div>
      )}

      {mode==="photo"&&!preview&&(
        <div>
          <p style={{fontSize:13,color:C.sub,marginBottom:16,lineHeight:1.6}}>Photo de l'étiquette → LLaMA 4 extrait tout automatiquement.</p>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" style={{display:"none"}} onChange={e=>e.target.files[0]&&handlePhoto(e.target.files[0])}/>
          <button className="btn-primary" style={{width:"100%",padding:16,fontSize:16}} onClick={()=>fileRef.current.click()} disabled={loading}>
            {loading?"Analyse en cours…":"📷 Prendre / Choisir une photo"}
          </button>
          {!groqKey&&<div style={{fontSize:12,color:C.red,marginTop:10,textAlign:"center"}}>Configure ta clé Groq (bouton IA)</div>}
        </div>
      )}

      {mode==="barcode"&&!preview&&(
        <div>
          <p style={{fontSize:13,color:C.sub,marginBottom:12}}>Code EAN-13 du produit.</p>
          <div style={{display:"flex",gap:8}}>
            <input value={barcodeInput} onChange={e=>setBarcodeInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&fetchBarcode()} placeholder="3017620422003" style={{flex:1}}/>
            <button className="btn-primary" onClick={fetchBarcode} disabled={loading} style={{padding:"10px 16px",whiteSpace:"nowrap"}}>{loading?"…":"Chercher"}</button>
          </div>
        </div>
      )}

      {mode==="split"&&(
        <SplitMode onAdd={onAdd} onClose={onClose} C={C}/>
      )}

      {preview&&mode!=="split"&&(
        <div className="fade-in">
          <div style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:12,padding:14,marginBottom:16}}>
            <div style={{fontWeight:700,fontSize:16,marginBottom:4,color:C.text}}>{preview.nom_produit}</div>
            <div style={{fontSize:11,color:C.muted,fontFamily:"'DM Mono'",marginBottom:12}}>Pour {preview.pour_g}g</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginBottom:14}}>
              {[["Kcal",pm.kcal,C.kcal],["Prot.",pm.prot+"g",C.protein],["Gluc.",pm.carbs+"g",C.carbs],["Lip.",pm.fat+"g",C.fat]].map(([l,v,col])=>(
                <div key={l} style={{background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 6px",textAlign:"center"}}>
                  <div style={{fontSize:16,fontWeight:700,color:col,fontFamily:"'DM Mono'"}}>{v}</div>
                  <div style={{fontSize:10,color:C.muted,marginTop:2}}>{l}</div>
                </div>
              ))}
            </div>
            <label style={{fontSize:12,color:C.sub,display:"block",marginBottom:6}}>Portion (g)</label>
            <div style={{display:"flex",gap:10,alignItems:"center"}}>
              <input type="range" min={5} max={1000} value={portion} onChange={e=>setPortion(+e.target.value)} style={{flex:1,padding:0,border:"none",background:"none"}}/>
              <NumInput value={portion} onChange={v=>setPortion(v)} style={{width:70,textAlign:"center",fontFamily:"'DM Mono'"}}/>
              <span style={{fontSize:12,color:C.muted}}>g</span>
            </div>
          </div>
          <div style={{display:"flex",gap:10}}>
            <button className="btn-ghost" onClick={()=>{setPreview(null);setErr("");}} style={{flex:1}}>← Retour</button>
            <button className="btn-primary" onClick={()=>{onAdd(meal,{...preview,portion_g:portion});onClose();}} style={{flex:2}}>Ajouter au journal</button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function ManualEntry({onSet,C}) {
  const [f,setF]=useState({nom_produit:"",pour_g:100,kcal:0,proteines_g:0,glucides_g:0,lipides_g:0,fibres_g:0});
  const upd=(k,v)=>setF(x=>({...x,[k]:v}));
  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      <input placeholder="Nom du produit" value={f.nom_produit} onChange={e=>upd("nom_produit",e.target.value)}/>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
        {[["pour_g","Pour (g)"],["kcal","Calories"],["proteines_g","Protéines g"],["glucides_g","Glucides g"],["lipides_g","Lipides g"],["fibres_g","Fibres g"]].map(([k,l])=>(
          <div key={k}>
            <label style={{fontSize:11,color:C.muted,display:"block",marginBottom:3}}>{l}</label>
            <NumInput value={f[k]} onChange={v=>upd(k,v)} style={{padding:"8px 10px"}}/>
          </div>
        ))}
      </div>
      <button className="btn-primary" style={{width:"100%",marginTop:4}} onClick={()=>f.nom_produit&&onSet(f)}>Utiliser ces valeurs</button>
    </div>
  );
}

function SplitMode({onAdd,onClose,C}) {
  const [base,setBase]=useState(null);
  const [parts,setParts]=useState([{meal:"breakfast",g:200},{meal:"lunch",g:300}]);
  const [step,setStep]=useState(1);
  if(step===1) return (
    <div>
      <p style={{fontSize:13,color:C.sub,marginBottom:12}}>Définis le produit de base puis répartis-le.</p>
      <ManualEntry onSet={p=>{setBase(p);setStep(2);}} C={C}/>
    </div>
  );
  return (
    <div className="fade-in">
      <div style={{fontWeight:600,marginBottom:10,fontSize:14,color:C.text}}>{base?.nom_produit} — {parts.reduce((a,p)=>a+p.g,0)}g total</div>
      {parts.map((p,i)=>(
        <div key={i} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:12,marginBottom:8}}>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            <select value={p.meal} onChange={e=>{const np=[...parts];np[i]={...np[i],meal:e.target.value};setParts(np);}} style={{flex:1,padding:"8px 10px"}}>
              {MEALS.map(m=><option key={m.id} value={m.id}>{m.icon} {m.label}</option>)}
            </select>
            <NumInput value={p.g} onChange={v=>{const np=[...parts];np[i]={...np[i],g:v};setParts(np);}} style={{width:70,textAlign:"center",fontFamily:"'DM Mono'"}}/>
            <span style={{color:C.muted,fontSize:13}}>g</span>
            {parts.length>2&&<button onClick={()=>setParts(parts.filter((_,j)=>j!==i))} style={{background:"none",border:"none",color:C.red,fontSize:18,cursor:"pointer"}}>×</button>}
          </div>
        </div>
      ))}
      <button className="btn-ghost" style={{width:"100%",marginBottom:12}} onClick={()=>setParts([...parts,{meal:"snacks",g:100}])}>+ Ajouter</button>
      <button className="btn-primary" style={{width:"100%"}} onClick={()=>{parts.forEach(p=>{if(base&&p.g>0)onAdd(p.meal,{...base,portion_g:p.g});});onClose();}}>Répartir dans le journal</button>
    </div>
  );
}

// ─── Meal Section ─────────────────────────────────────────────────
function MealSection({meal,entries,onAdd,onRemove,profile,groqKey,C}) {
  const [open,setOpen]=useState(true);
  const [showModal,setShowModal]=useState(false);
  const totals=sumMacros(entries);
  return (
    <div style={{marginBottom:12}} className="card">
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer"}} onClick={()=>setOpen(o=>!o)}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <span style={{fontSize:20}}>{meal.icon}</span>
          <div>
            <div style={{fontWeight:600,fontSize:14,color:C.text}}>{meal.label}</div>
            <div style={{fontSize:11,color:C.sub,fontFamily:"'DM Mono'"}}>{Math.round(totals.kcal)} kcal · P:{Math.round(totals.prot)}g · G:{Math.round(totals.carbs)}g · L:{Math.round(totals.fat)}g</div>
          </div>
        </div>
        <span style={{color:C.muted,fontSize:18,transition:"transform 0.2s",transform:open?"rotate(90deg)":"rotate(0deg)"}}>›</span>
      </div>
      {open&&(
        <div style={{marginTop:12}}>
          {entries.length>0&&(
            <div style={{marginBottom:10,borderTop:`1px solid ${C.border}`,paddingTop:10}}>
              {entries.map(f=>(
                <div key={f.id} style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"6px 0",borderBottom:`1px solid ${C.border}`}}>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:500,color:C.text,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{f.nom_produit}</div>
                    <div style={{fontSize:11,color:C.sub,fontFamily:"'DM Mono'"}}>{f.portion_g}g · {Math.round((f.kcal||0)*(f.portion_g/(f.pour_g||100)))} kcal</div>
                  </div>
                  <button onClick={()=>onRemove(meal.id,f.id)} style={{background:"none",border:"none",color:C.red,fontSize:18,cursor:"pointer",padding:"0 4px",flexShrink:0}}>×</button>
                </div>
              ))}
            </div>
          )}
          <button onClick={()=>setShowModal(true)} style={{width:"100%",padding:"10px",background:"none",border:`1px dashed ${C.accentDim}`,borderRadius:10,color:C.accent,fontSize:13,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>+ Ajouter un aliment</button>
        </div>
      )}
      {showModal&&<AddFoodModal meal={meal.id} onAdd={onAdd} onClose={()=>setShowModal(false)} groqKey={groqKey} C={C}/>}
    </div>
  );
}

// ─── Journal Page ─────────────────────────────────────────────────
function JournalPage({entries,totals,profile,addFood,removeFood,groqKey,C}) {
  const goalKcal=profile.goalKcal||2200;
  const remaining=goalKcal-Math.round(totals.kcal);
  return (
    <div style={{padding:"16px 16px 0"}}>
      <div style={{display:"flex",gap:12,marginBottom:16,alignItems:"center"}}>
        <KcalRing val={Math.round(totals.kcal)} goal={goalKcal} C={C}/>
        <div style={{flex:1}}>
          <MacroBar label="Protéines" val={totals.prot} goal={profile.goalProt||150} color={C.protein} C={C}/>
          <MacroBar label="Glucides" val={totals.carbs} goal={profile.goalCarbs||250} color={C.carbs} C={C}/>
          <MacroBar label="Lipides" val={totals.fat} goal={profile.goalFat||70} color={C.fat} C={C}/>
        </div>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:16}}>
        {[{l:"Restant",v:`${remaining>0?remaining:0} kcal`,c:remaining<0?C.red:C.green},{l:"Fibres",v:`${Math.round(totals.fiber)}g`,c:C.fiber},{l:"Repas",v:`${Object.values(entries).flat().length} alim.`,c:C.sub}].map(({l,v,c})=>(
          <div key={l} className="card" style={{textAlign:"center"}}>
            <div style={{fontSize:15,fontWeight:700,fontFamily:"'DM Mono'",color:c}}>{v}</div>
            <div style={{fontSize:10,color:C.muted,marginTop:2}}>{l}</div>
          </div>
        ))}
      </div>
      {MEALS.map(m=>(
        <MealSection key={m.id} meal={m} entries={entries[m.id]||[]} onAdd={addFood} onRemove={removeFood} profile={profile} groqKey={groqKey} C={C}/>
      ))}
    </div>
  );
}

// ─── Dashboard Page ───────────────────────────────────────────────
function DashboardPage({journal,profile,date,C}) {
  const days7=Array.from({length:7},(_,i)=>{
    const d=new Date(date+"T12:00:00");d.setDate(d.getDate()-6+i);
    const ds=d.toISOString().split("T")[0];
    const all=Object.values(journal[ds]||{}).flat();
    const t=sumMacros(all);
    return {date:fmtShort(ds),kcal:Math.round(t.kcal),prot:Math.round(t.prot),carbs:Math.round(t.carbs),fat:Math.round(t.fat)};
  });
  const todayAll=Object.values(journal[date]||{}).flat();
  const tt=sumMacros(todayAll);
  const totalMacroKcal=tt.prot*4+tt.carbs*4+tt.fat*9;
  const macroShare=totalMacroKcal>0?[{name:"Protéines",val:Math.round(tt.prot*4/totalMacroKcal*100),color:C.protein},{name:"Glucides",val:Math.round(tt.carbs*4/totalMacroKcal*100),color:C.carbs},{name:"Lipides",val:Math.round(tt.fat*9/totalMacroKcal*100),color:C.fat}]:[];
  const avgKcal=Math.round(days7.reduce((a,d)=>a+d.kcal,0)/7);
  const ts={fontFamily:"'DM Mono',monospace"};
  const tt2={background:C.card,border:`1px solid ${C.border}`,borderRadius:8,fontSize:12};
  return (
    <div style={{padding:"16px 16px 0"}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16}}>
        {[{l:"Moy. kcal/jour",v:avgKcal,u:"kcal",c:C.kcal},{l:"Objectif",v:profile.goalKcal||2200,u:"kcal/j",c:C.accent},{l:"Protéines auj.",v:Math.round(tt.prot)+"g",u:"/ "+(profile.goalProt||150)+"g",c:C.protein},{l:"Glucides auj.",v:Math.round(tt.carbs)+"g",u:"/ "+(profile.goalCarbs||250)+"g",c:C.carbs}].map(({l,v,u,c})=>(
          <div key={l} className="card">
            <div style={{fontSize:12,color:C.muted,marginBottom:4}}>{l}</div>
            <div style={{fontSize:24,fontWeight:700,color:c,...ts}}>{v}</div>
            <div style={{fontSize:11,color:C.sub,...ts}}>{u}</div>
          </div>
        ))}
      </div>
      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:C.text}}>Calories — 7 jours</div>
        <ResponsiveContainer width="100%" height={140}>
          <AreaChart data={days7} margin={{top:5,right:5,bottom:0,left:-30}}>
            <defs><linearGradient id="kg" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor={C.kcal} stopOpacity={0.3}/><stop offset="95%" stopColor={C.kcal} stopOpacity={0}/></linearGradient></defs>
            <XAxis dataKey="date" tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/>
            <YAxis tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/>
            <Tooltip contentStyle={tt2} labelStyle={{color:C.text}} itemStyle={{color:C.kcal}}/>
            <Area type="monotone" dataKey="kcal" stroke={C.kcal} fill="url(#kg)" strokeWidth={2}/>
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:C.text}}>Macros — 7 jours</div>
        <ResponsiveContainer width="100%" height={140}>
          <BarChart data={days7} margin={{top:5,right:5,bottom:0,left:-30}}>
            <XAxis dataKey="date" tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/>
            <YAxis tick={{fontSize:10,fill:C.muted}} axisLine={false} tickLine={false}/>
            <Tooltip contentStyle={tt2} labelStyle={{color:C.text}}/>
            <Bar dataKey="prot" name="Protéines" stackId="a" fill={C.protein}/>
            <Bar dataKey="carbs" name="Glucides" stackId="a" fill={C.carbs}/>
            <Bar dataKey="fat" name="Lipides" stackId="a" fill={C.fat} radius={[4,4,0,0]}/>
          </BarChart>
        </ResponsiveContainer>
        <div style={{display:"flex",gap:12,justifyContent:"center",marginTop:8}}>
          {[["Protéines",C.protein],["Glucides",C.carbs],["Lipides",C.fat]].map(([l,c])=>(
            <div key={l} style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:C.sub}}>
              <div style={{width:8,height:8,borderRadius:2,background:c}}/>{l}
            </div>
          ))}
        </div>
      </div>
      {macroShare.length>0&&(
        <div className="card" style={{marginBottom:12}}>
          <div style={{fontSize:13,fontWeight:600,marginBottom:12,color:C.text}}>Répartition aujourd'hui</div>
          <div style={{display:"flex",gap:10}}>
            {macroShare.map(m=>(
              <div key={m.name} style={{flex:1,textAlign:"center"}}>
                <div style={{fontSize:24,fontWeight:700,fontFamily:"'DM Mono'",color:m.color}}>{m.val}%</div>
                <div style={{fontSize:11,color:C.muted,marginTop:2}}>{m.name}</div>
                <div style={{height:4,background:C.border,borderRadius:2,marginTop:6,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${m.val}%`,background:m.color,borderRadius:2}}/>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Metabolism Page ──────────────────────────────────────────────
function MetabPage({profile,setProfile,C}) {
  const [local,setLocal]=useState({...profile});
  const upd=(k,v)=>setLocal(x=>({...x,[k]:v}));
  const bmr=calcBMR(local);
  const tdee=calcTDEE(bmr,local.activity);
  const goalByObj={perte_rapide:tdee-750,perte:tdee-500,maintien:tdee,prise:tdee+300,prise_muscu:tdee+500};
  const goalKcal=goalByObj[local.goal]||tdee;
  const protG=Math.round(local.weight*(local.goal?.includes("prise")?2.2:1.8));
  const fatG=Math.round(goalKcal*0.25/9);
  const carbG=Math.round((goalKcal-protG*4-fatG*9)/4);
  const statBox=(label,val,unit,color)=>(
    <div key={label} className="card" style={{textAlign:"center"}}>
      <div style={{fontSize:11,color:C.muted,marginBottom:4}}>{label}</div>
      <div style={{fontSize:26,fontWeight:700,fontFamily:"'DM Mono'",color}}>{Math.round(val)}</div>
      <div style={{fontSize:11,color:C.sub}}>{unit}</div>
    </div>
  );
  return (
    <div style={{padding:"16px 16px 0"}}>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:16}}>
        {statBox("BMR",bmr,"kcal/jour",C.accent)}
        {statBox("TDEE",tdee,"kcal/jour",C.kcal)}
        {statBox("Objectif",goalKcal,"kcal/jour",C.protein)}
        {statBox("IMC",local.weight/((local.height/100)**2),"kg/m²",C.carbs)}
      </div>
      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:14,fontWeight:600,marginBottom:14,color:C.text}}>Profil physique</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <div><label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Genre</label>
            <select value={local.gender} onChange={e=>upd("gender",e.target.value)}><option value="homme">Homme</option><option value="femme">Femme</option></select></div>
          <div><label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Âge</label><NumInput value={local.age} onChange={v=>upd("age",v)}/></div>
          <div><label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Poids (kg)</label><NumInput value={local.weight} onChange={v=>upd("weight",v)}/></div>
          <div><label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Taille (cm)</label><NumInput value={local.height} onChange={v=>upd("height",v)}/></div>
        </div>
      </div>
      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:14,fontWeight:600,marginBottom:14,color:C.text}}>Activité & Objectif</div>
        <div style={{marginBottom:10}}><label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Niveau d'activité</label>
          <select value={local.activity} onChange={e=>upd("activity",e.target.value)}>
            <option value="sedentaire">Sédentaire</option><option value="leger">Légèrement actif (1–3/sem)</option>
            <option value="modere">Modérément actif (3–5/sem)</option><option value="actif">Très actif (6–7/sem)</option><option value="tres_actif">Extrêmement actif</option>
          </select></div>
        <div><label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Objectif</label>
          <select value={local.goal} onChange={e=>upd("goal",e.target.value)}>
            <option value="perte_rapide">Perte rapide (−750 kcal)</option><option value="perte">Perte de poids (−500 kcal)</option>
            <option value="maintien">Maintien</option><option value="prise">Prise légère (+300)</option><option value="prise_muscu">Prise musculaire (+500)</option>
          </select></div>
      </div>
      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:14,fontWeight:600,marginBottom:4,color:C.text}}>Macros suggérées</div>
        <div style={{fontSize:12,color:C.sub,marginBottom:12}}>Harris-Benedict · Protéines = {local.goal?.includes("prise")?2.2:1.8}g/kg</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:14}}>
          {[["Protéines",protG+"g",C.protein],["Glucides",carbG+"g",C.carbs],["Lipides",fatG+"g",C.fat]].map(([l,v,c])=>(
            <div key={l} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 6px",textAlign:"center"}}>
              <div style={{fontSize:18,fontWeight:700,color:c,fontFamily:"'DM Mono'"}}>{v}</div>
              <div style={{fontSize:10,color:C.muted,marginTop:2}}>{l}</div>
            </div>
          ))}
        </div>
        <div style={{display:"flex",gap:10}}>
          <button className="btn-ghost" style={{flex:1}} onClick={()=>setProfile(local)}>Sauver</button>
          <button className="btn-primary" style={{flex:2}} onClick={()=>setProfile({...local,goalKcal,goalProt:protG,goalCarbs:carbG,goalFat:fatG})}>Appliquer ces objectifs →</button>
        </div>
      </div>
    </div>
  );
}

// ─── Carnet Page ──────────────────────────────────────────────────
function CarnetPage({ carnet, setCarnet, profile, setProfile, C }) {

  const [tab, setTab] = useState("mesures");

  const [form, setForm] = useState({
    date: todayStr(),
    weight: "",
    waist: "",
    hips: "",
    chest: "",
    notes: ""
  });

  const updf = (k, v) => setForm(x => ({ ...x, [k]: v }));

  function addEntry() {
    if (!form.date) return;

    const entry = { ...form, id: Date.now() };
    Object.keys(entry).forEach(k => {
      if (entry[k] === "") delete entry[k];
    });

    setCarnet(c =>
      [entry, ...c.filter(e => e.date !== form.date)]
        .sort((a, b) => b.date.localeCompare(a.date))
    );

    setForm(f => ({
      ...f,
      weight: "",
      waist: "",
      hips: "",
      chest: "",
      notes: ""
    }));
  }

  const chartData = [...carnet]
    .reverse()
    .slice(-30)
    .map(e => ({
      date: fmtShort(e.date),
      poids: e.weight ? +e.weight : undefined
    }));

  const lastW = carnet.find(e => e.weight);
  const firstW = [...carnet].reverse().find(e => e.weight);

  const delta =
    lastW && firstW && lastW.id !== firstW.id
      ? (+lastW.weight - +firstW.weight).toFixed(1)
      : null;

  // ✅ FIX IMC (sécurisé)
  const bmi =
    lastW && profile.height
      ? (+lastW.weight / ((profile.height / 100) ** 2)).toFixed(1)
      : null;

  const tt2 = {
    background: C.card,
    border: `1px solid ${C.border}`,
    borderRadius: 8,
    fontSize: 12
  };

  const tabBtn = (id, label) => (
    <button
      onClick={() => setTab(id)}
      style={{
        flex: 1,
        padding: "10px",
        border: "none",
        borderBottom: `2px solid ${tab === id ? C.accent : "transparent"}`,
        background: "none",
        color: tab === id ? C.accent : C.sub,
        fontSize: 12,
        fontFamily: "'DM Mono', monospace",
        cursor: "pointer"
      }}
    >
      {label}
    </button>
  );

  return (
    <div style={{ padding: "16px 16px 0" }}>

      {/* ─── TABS ─── */}
      <div style={{ display: "flex", marginBottom: 16, borderBottom: `1px solid ${C.border}` }}>
        {tabBtn("mesures", "Mesures")}
        {tabBtn("metab", "Métabolisme")}
      </div>

      {/* ───────────────────────────── */}
      {/* 📊 MESURES */}
      {/* ───────────────────────────── */}
      {tab === "mesures" && (
        <>
          {!profile.height && (
            <div style={{ fontSize: 12, color: C.red, marginBottom: 10 }}>
              ⚠️ Ajoute ta taille pour calculer l’IMC
            </div>
          )}

          {lastW && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 14 }}>
              <div className="card" style={{ textAlign: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "'DM Mono'", color: C.accent }}>
                  {lastW.weight}
                </div>
                <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>kg</div>
              </div>

              {bmi && (
                <div className="card" style={{ textAlign: "center" }}>
                  <div style={{
                    fontSize: 22,
                    fontWeight: 700,
                    fontFamily: "'DM Mono'",
                    color:
                      bmi < 18.5 ? C.carbs :
                      bmi < 25 ? C.green :
                      bmi < 30 ? C.kcal : C.red
                  }}>
                    {bmi}
                  </div>
                  <div style={{ fontSize: 10, color: C.muted }}>IMC</div>
                </div>
              )}

              {delta && (
                <div className="card" style={{ textAlign: "center" }}>
                  <div style={{
                    fontSize: 22,
                    fontWeight: 700,
                    fontFamily: "'DM Mono'",
                    color: +delta < 0 ? C.green : C.red
                  }}>
                    {+delta > 0 ? "+" : ""}{delta}
                  </div>
                  <div style={{ fontSize: 10, color: C.muted }}>kg évol.</div>
                </div>
              )}
            </div>
          )}

          {/* Graph */}
          {chartData.length > 1 && (
            <div className="card" style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 10, color: C.text }}>
                Évolution du poids
              </div>

              <ResponsiveContainer width="100%" height={130}>
                <LineChart data={chartData} margin={{ top: 5, right: 5, bottom: 0, left: -30 }}>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: C.muted }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: C.muted }} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                  <Tooltip contentStyle={tt2} labelStyle={{ color: C.text }} />
                  <Line type="monotone" dataKey="poids" stroke={C.accent} strokeWidth={2} dot={{ fill: C.accent, r: 3 }} connectNulls />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* FORM */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: C.text }}>
              Nouvelle mesure
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 8 }}>

              <div>
                <label style={{ fontSize: 11, color: C.muted }}>Date</label>
                <input type="date" value={form.date} onChange={e => updf("date", e.target.value)} />
              </div>

              <div>
                <label style={{ fontSize: 11, color: C.muted }}>Poids (kg)</label>
                <input type="number" step="0.1" value={form.weight} onChange={e => updf("weight", e.target.value)} />
              </div>

              {/* ✅ AJOUT TAILLE */}
              <div>
                <label style={{ fontSize: 11, color: C.muted }}>Taille (cm)</label>
                <input
                  type="number"
                  value={profile.height || ""}
                  onChange={e => setProfile(p => ({ ...p, height: +e.target.value }))}
                  placeholder="175"
                />
              </div>

              <div>
                <label style={{ fontSize: 11, color: C.muted }}>Tour de taille</label>
                <input type="number" value={form.waist} onChange={e => updf("waist", e.target.value)} />
              </div>

              <div>
                <label style={{ fontSize: 11, color: C.muted }}>Hanches</label>
                <input type="number" value={form.hips} onChange={e => updf("hips", e.target.value)} />
              </div>

              <div>
                <label style={{ fontSize: 11, color: C.muted }}>Poitrine</label>
                <input type="number" value={form.chest} onChange={e => updf("chest", e.target.value)} />
              </div>

              <div style={{ display: "flex", alignItems: "flex-end" }}>
                <button className="btn-primary" style={{ width: "100%" }} onClick={addEntry}>
                  Enregistrer
                </button>
              </div>

            </div>

            <textarea
              value={form.notes}
              onChange={e => updf("notes", e.target.value)}
              placeholder="Ressenti, contexte..."
              rows={2}
            />
          </div>

          {/* HISTORIQUE */}
          {carnet.length > 0 && (
            <div className="card" style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: C.text }}>
                Historique
              </div>

              {carnet.slice(0, 15).map(e => (
                <div key={e.id} style={{
                  display: "flex",
                  justifyContent: "space-between",
                  padding: "8px 0",
                  borderBottom: `1px solid ${C.border}`
                }}>
                  <div>
                    <div style={{ fontSize: 13 }}>{fmtShort(e.date)}</div>
                    <div style={{ fontSize: 11, color: C.sub }}>
                      {e.weight && `${e.weight}kg`}
                    </div>
                  </div>

                  <button onClick={() => setCarnet(c => c.filter(x => x.id !== e.id))}>
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* ───────────────────────────── */}
      {/* ⚙️ METAB */}
      {/* ───────────────────────────── */}
      {tab === "metab" && (
        <MetabPage profile={profile} setProfile={setProfile} C={C} />
      )}

    </div>
  );
}
// ─── COACH PAGE ───────────────────────────────────────────────────
function CoachPage({profile,journal,carnet,groqKey,date,C}) {
  const [sessions,setSessions]=useLS("nt_sessions",[]);
  const [memory,setMemory]=useLS("nt_coach_memory",[]);
  const [messages,setMessages]=useLS("nt_coach_chat",[]);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const [isRecording,setIsRecording]=useState(false);
  const [activeView,setActiveView]=useState("chat");
  const [sessionText,setSessionText]=useState("");
  const [sessionLoading,setSessionLoading]=useState(false);
  const [sessionResult,setSessionResult]=useState(null);
  const messagesEndRef=useRef();
  const recognitionRef=useRef(null);

  useEffect(()=>{messagesEndRef.current?.scrollIntoView({behavior:"smooth"});},[messages,loading]);

  function buildContext() {
    const todayFood=Object.values(journal[date]||{}).flat();
    const todayMacros=sumMacros(todayFood);
    const recentMemory=memory.slice(-10).map(m=>m.content).join("\n");
    const lastSessions=sessions.slice(0,5);
    return `Tu es le coach sportif et nutritionnel personnel de ${profile.name||"l'utilisateur"}.

=== PROFIL ===
Genre: ${profile.gender} | Âge: ${profile.age} ans | Poids: ${profile.weight} kg | Taille: ${profile.height} cm
Objectif: ${profile.goal} | TDEE: ~${calcTDEE(calcBMR(profile),profile.activity)} kcal/j
Cibles: ${profile.goalKcal} kcal · ${profile.goalProt}g prot · ${profile.goalCarbs}g glucides · ${profile.goalFat}g lipides

=== NUTRITION AUJOURD'HUI (${date}) ===
${Math.round(todayMacros.kcal)} kcal · P:${Math.round(todayMacros.prot)}g · G:${Math.round(todayMacros.carbs)}g · L:${Math.round(todayMacros.fat)}g

=== MÉMOIRE LONG TERME ===
${recentMemory||"Pas encore de mémoire."}

=== SÉANCES RÉCENTES ===
${lastSessions.map(s=>`[${s.date}] ${s.type} ${s.duree_min}min — ${s.resume} (~${s.caloriesBurned} kcal)`).join("\n")||"Aucune séance."}

=== MESURES ===
${carnet.slice(0,3).map(e=>`[${e.date}] ${e.weight||"?"}kg${e.waist?` T:${e.waist}cm`:""}`).join("\n")||"Aucune mesure."}

Tu connais bien cette personne. Sois direct, bienveillant, précis. Donne des conseils actionnables. Réfère-toi à son historique. Réponds en français. Évite les réponses trop longues.`;
  }

  async function extractMemory(userMsg,aiResponse) {
    if(!groqKey) return;
    try {
      const resp=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"Authorization":`Bearer ${groqKey}`,"Content-Type":"application/json"},
        body:JSON.stringify({model:"llama-3.1-8b-instant",max_tokens:150,temperature:0,
          messages:[{role:"user",content:`De cet échange, extrais les faits importants à retenir long terme sur l'utilisateur (blessures, préférences, progrès, objectifs spécifiques). Si rien d'important: "RIEN". Sinon 1-2 phrases max.\n\nUser: ${userMsg}\nCoach: ${aiResponse}`}]})});
      const d=await resp.json();
      const extracted=d.choices?.[0]?.message?.content?.trim();
      if(extracted&&extracted!=="RIEN") setMemory(m=>[...m.slice(-19),{date,content:extracted}]);
    } catch{}
  }

  async function sendMessage(text) {
    const userText=(text||input).trim();
    if(!userText||!groqKey) return;
    setInput("");
    const newMessages=[...messages,{role:"user",content:userText}];
    setMessages(newMessages);
    setLoading(true);
    try {
      const resp=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"Authorization":`Bearer ${groqKey}`,"Content-Type":"application/json"},
        body:JSON.stringify({model:"llama-3.3-70b-versatile",max_tokens:600,temperature:0.7,
          messages:[{role:"system",content:buildContext()},...newMessages.slice(-12)]})});
      const d=await resp.json();
      if(d.error) throw new Error(d.error.message);
      const aiText=d.choices[0].message.content;
      setMessages([...newMessages,{role:"assistant",content:aiText}]);
      extractMemory(userText,aiText);
    } catch(e){setMessages(m=>[...m,{role:"assistant",content:`❌ ${e.message}`}]);}
    setLoading(false);
  }

  function toggleRecording() {
    if(!('webkitSpeechRecognition'in window)&&!('SpeechRecognition'in window)){alert("Speech recognition: utilise Chrome.");return;}
    if(isRecording){recognitionRef.current?.stop();setIsRecording(false);return;}
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    const rec=new SR();rec.lang="fr-FR";rec.interimResults=false;
    rec.onresult=e=>{const t=e.results[0][0].transcript;if(activeView==="session")setSessionText(s=>s+(s?" ":"")+t);else sendMessage(t);};
    rec.onend=()=>setIsRecording(false);rec.onerror=()=>setIsRecording(false);
    recognitionRef.current=rec;rec.start();setIsRecording(true);
  }

  async function analyzeSession() {
    if(!sessionText.trim()||!groqKey) return;
    setSessionLoading(true);
    try {
      const resp=await fetch("https://api.groq.com/openai/v1/chat/completions",{method:"POST",headers:{"Authorization":`Bearer ${groqKey}`,"Content-Type":"application/json"},
        body:JSON.stringify({model:"llama-3.3-70b-versatile",max_tokens:500,temperature:0.3,
          messages:[
            {role:"system",content:`Coach sportif expert. Profil: ${profile.weight}kg, ${profile.height}cm, ${profile.gender}, ${profile.age} ans, objectif: ${profile.goal}.`},
            {role:"user",content:`Analyse ma séance. JSON uniquement:\n{"resume":"","type":"","duree_min":0,"caloriesBurned":0,"intensite":"faible|modéré|élevé","points_positifs":[],"conseils":[],"muscles":[]}\n\nSéance: ${sessionText}`}
          ]})});
      const d=await resp.json();
      const parsed=JSON.parse(d.choices[0].message.content.replace(/```json|```/g,"").trim());
      setSessionResult(parsed);
      const newSession={id:Date.now(),date,...parsed,rawText:sessionText};
      setSessions(s=>[newSession,...s.slice(0,49)]);
      setMemory(m=>[...m.slice(-19),{date,content:`Séance ${parsed.type} ${parsed.duree_min}min, ${parsed.caloriesBurned} kcal. ${parsed.resume}`}]);
    } catch(e){alert("Erreur: "+e.message);}
    setSessionLoading(false);
  }

  const tabBtnStyle=(v)=>({flex:1,padding:"10px 4px",background:"none",border:"none",borderBottom:`2px solid ${activeView===v?C.accent:"transparent"}`,color:activeView===v?C.accent:C.sub,fontSize:11,fontFamily:"'DM Mono',monospace",cursor:"pointer",transition:"all 0.2s"});
  const SUGGESTIONS=["Analyse ma nutrition d'aujourd'hui","Comment récupérer après ma séance ?","Que manger avant de m'entraîner ?","Rapport complet de ma journée 📊"];

  return (
    <div style={{display:"flex",flexDirection:"column",height:"calc(100vh - 140px)"}}>
      {/* Sub-tabs */}
      <div style={{display:"flex",borderBottom:`1px solid ${C.border}`,padding:"0 16px",flexShrink:0,background:C.bg}}>
        {[["chat","💬 Chat"],["session","🏋️ Séance"],["history","🧠 Mémoire"]].map(([v,l])=>(
          <button key={v} style={tabBtnStyle(v)} onClick={()=>setActiveView(v)}>{l}</button>
        ))}
      </div>

      {/* ── CHAT ── */}
      {activeView==="chat"&&(
        <>
          <div style={{flex:1,overflowY:"auto",padding:"12px 16px",display:"flex",flexDirection:"column",gap:10}}>
            {messages.length===0&&(
              <div style={{textAlign:"center",padding:"24px 16px",color:C.muted}}>
                <div style={{fontSize:40,marginBottom:10}}>🤖</div>
                <div style={{fontSize:15,fontWeight:700,color:C.text,marginBottom:6}}>Ton coach personnel</div>
                <div style={{fontSize:13,color:C.sub,lineHeight:1.6,marginBottom:20}}>Je connais ton profil, ta nutrition et tes séances. Parle-moi !</div>
                <div style={{display:"flex",flexDirection:"column",gap:8}}>
                  {SUGGESTIONS.map(q=>(
                    <button key={q} onClick={()=>sendMessage(q)} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:10,padding:"10px 14px",color:C.text,fontSize:13,cursor:"pointer",textAlign:"left"}}>{q}</button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m,i)=>(
              <div key={i} style={{alignSelf:m.role==="user"?"flex-end":"flex-start",maxWidth:"86%",background:m.role==="user"?C.accent:C.card,color:m.role==="user"?(C===THEMES.light?"#fff":"#000"):C.text,border:`1px solid ${m.role==="user"?C.accent:C.border}`,borderRadius:m.role==="user"?"16px 16px 4px 16px":"16px 16px 16px 4px",padding:"10px 14px",fontSize:14,lineHeight:1.55,whiteSpace:"pre-wrap"}}>
                {m.content}
              </div>
            ))}
            {loading&&<div style={{alignSelf:"flex-start",background:C.card,border:`1px solid ${C.border}`,borderRadius:"16px 16px 16px 4px",padding:"10px 14px",color:C.muted,fontFamily:"'DM Mono'",fontSize:14}}>●●●</div>}
            <div ref={messagesEndRef}/>
          </div>
          <div style={{padding:"10px 16px",borderTop:`1px solid ${C.border}`,display:"flex",gap:8,flexShrink:0,background:C.bg}}>
            <input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&sendMessage()} placeholder={groqKey?"Pose ta question…":"Configure ta clé Groq"} style={{flex:1}} disabled={!groqKey}/>
            <button onClick={toggleRecording} style={{background:isRecording?`${C.red}25`:`${C.accent}18`,border:`1px solid ${isRecording?C.red:C.accentDim}`,borderRadius:10,padding:"10px 12px",fontSize:18,cursor:"pointer",animation:isRecording?"pulse 1s infinite":"none"}}>🎙️</button>
            <button onClick={()=>sendMessage()} disabled={!input.trim()||loading||!groqKey} className="btn-primary" style={{padding:"10px 16px"}}>↑</button>
          </div>
        </>
      )}

      {/* ── SESSION ── */}
      {activeView==="session"&&(
        <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
          {!sessionResult?(
            <div className="card" style={{marginBottom:12}}>
              <div style={{fontSize:14,fontWeight:600,marginBottom:8,color:C.text}}>Décris ta séance</div>
              <p style={{fontSize:12,color:C.sub,marginBottom:12,lineHeight:1.6}}>Parle librement ou dicte : exercices, séries, durée, ressenti. L'IA analyse et estime les calories brûlées.</p>
              <textarea value={sessionText} onChange={e=>setSessionText(e.target.value)} placeholder="Ex: J'ai fait 45 min de muscu. Squats 4x8 à 80kg, développé couché 3x10 à 60kg. Bonne énergie..." rows={5} style={{marginBottom:12,resize:"vertical"}}/>
              <div style={{display:"flex",gap:8}}>
                <button onClick={toggleRecording} style={{background:isRecording?`${C.red}25`:C.bg,border:`1px solid ${isRecording?C.red:C.border}`,borderRadius:10,padding:"10px 16px",fontSize:13,cursor:"pointer",color:C.text}}>
                  {isRecording?"⏹ Stop":"🎙️ Dicter"}
                </button>
                <button onClick={analyzeSession} disabled={!sessionText.trim()||sessionLoading||!groqKey} className="btn-primary" style={{flex:1}}>
                  {sessionLoading?"Analyse…":"✨ Analyser"}
                </button>
              </div>
              {!groqKey&&<div style={{fontSize:12,color:C.red,marginTop:10,textAlign:"center"}}>Configure ta clé Groq dans Réglages</div>}
            </div>
          ):(
            <div className="fade-in">
              <div className="card" style={{marginBottom:12,border:`1px solid ${C.accentDim}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:12}}>
                  <div>
                    <div style={{fontSize:16,fontWeight:700,color:C.text}}>{sessionResult.type}</div>
                    <div style={{fontSize:12,color:C.sub}}>{sessionResult.duree_min} min · {sessionResult.intensite}</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:28,fontWeight:700,fontFamily:"'DM Mono'",color:C.kcal}}>{sessionResult.caloriesBurned}</div>
                    <div style={{fontSize:10,color:C.muted}}>kcal brûlées</div>
                  </div>
                </div>
                <p style={{fontSize:13,color:C.text,lineHeight:1.6,marginBottom:12}}>{sessionResult.resume}</p>
                {sessionResult.muscles?.length>0&&(
                  <div style={{marginBottom:10}}>
                    <div style={{fontSize:11,color:C.muted,marginBottom:6,letterSpacing:1}}>MUSCLES TRAVAILLÉS</div>
                    <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                      {sessionResult.muscles.map(m=><span key={m} style={{background:`${C.accent}20`,border:`1px solid ${C.accentDim}`,borderRadius:6,padding:"3px 8px",fontSize:11,color:C.accent}}>{m}</span>)}
                    </div>
                  </div>
                )}
                {sessionResult.points_positifs?.length>0&&(
                  <div style={{marginBottom:10}}>
                    <div style={{fontSize:11,color:C.muted,marginBottom:6,letterSpacing:1}}>✅ POINTS POSITIFS</div>
                    {sessionResult.points_positifs.map((p,i)=><div key={i} style={{fontSize:13,color:C.green,marginBottom:3}}>· {p}</div>)}
                  </div>
                )}
                {sessionResult.conseils?.length>0&&(
                  <div>
                    <div style={{fontSize:11,color:C.muted,marginBottom:6,letterSpacing:1}}>💡 CONSEILS</div>
                    {sessionResult.conseils.map((c,i)=><div key={i} style={{fontSize:13,color:C.text,marginBottom:3}}>· {c}</div>)}
                  </div>
                )}
              </div>
              <div style={{display:"flex",gap:8}}>
                <button className="btn-ghost" style={{flex:1}} onClick={()=>{setSessionText("");setSessionResult(null);}}>Nouvelle séance</button>
                <button className="btn-primary" style={{flex:1}} onClick={()=>sendMessage(`Analyse ma séance d'aujourd'hui: ${sessionResult.resume}. ${sessionResult.caloriesBurned} kcal brûlées. Donne-moi des conseils nutrition et récupération.`)}>Demander au coach →</button>
              </div>
            </div>
          )}

          {/* Recent sessions mini list */}
          {sessions.length>0&&!sessionResult&&(
            <div>
              <div style={{fontSize:13,fontWeight:600,marginBottom:8,color:C.text}}>Séances récentes</div>
              {sessions.slice(0,5).map(s=>(
                <div key={s.id} className="card" style={{marginBottom:8,padding:"12px 14px"}}>
                  <div style={{display:"flex",justifyContent:"space-between"}}>
                    <div><div style={{fontWeight:600,fontSize:13,color:C.text}}>{s.type} · {s.duree_min}min</div><div style={{fontSize:11,color:C.sub,fontFamily:"'DM Mono'",marginTop:2}}>{s.date}</div></div>
                    <div style={{textAlign:"right"}}><div style={{fontSize:18,fontWeight:700,fontFamily:"'DM Mono'",color:C.kcal}}>{s.caloriesBurned}</div><div style={{fontSize:9,color:C.muted}}>kcal</div></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MEMORY / HISTORY ── */}
      {activeView==="history"&&(
        <div style={{flex:1,overflowY:"auto",padding:"16px"}}>
          <div className="card" style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
              <div style={{fontSize:14,fontWeight:600,color:C.text}}>🧠 Mémoire long terme</div>
              <button onClick={()=>{if(confirm("Effacer la mémoire ?"))setMemory([]);}} style={{background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer"}}>Effacer</button>
            </div>
            {memory.length===0?(
              <div style={{fontSize:13,color:C.muted,textAlign:"center",padding:16}}>La mémoire se construira au fil de tes conversations avec le coach.</div>
            ):memory.slice(-10).reverse().map((m,i)=>(
              <div key={i} style={{padding:"8px 0",borderBottom:`1px solid ${C.border}`,fontSize:13}}>
                <span style={{color:C.muted,fontFamily:"'DM Mono'",fontSize:10,marginRight:8}}>{m.date}</span>
                <span style={{color:C.text}}>{m.content}</span>
              </div>
            ))}
          </div>

          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <div style={{fontSize:13,fontWeight:600,color:C.text}}>Toutes les séances ({sessions.length})</div>
            {sessions.length>0&&<button onClick={()=>{if(confirm("Effacer toutes les séances ?"))setSessions([]);}} style={{background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer"}}>Effacer</button>}
          </div>
          {sessions.length===0?(
            <div style={{textAlign:"center",padding:30,color:C.muted,fontSize:13}}>Aucune séance — analyse ta première dans l'onglet Séance</div>
          ):sessions.map(s=>(
            <div key={s.id} className="card" style={{marginBottom:8}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                <div style={{flex:1}}>
                  <div style={{fontWeight:600,fontSize:13,color:C.text}}>{s.type} · {s.duree_min} min</div>
                  <div style={{fontSize:11,color:C.sub,fontFamily:"'DM Mono'",marginTop:2}}>{s.date} · {s.intensite}</div>
                  <div style={{fontSize:12,color:C.text,marginTop:4,lineHeight:1.5}}>{s.resume}</div>
                </div>
                <div style={{textAlign:"right",flexShrink:0,marginLeft:10}}>
                  <div style={{fontSize:20,fontWeight:700,fontFamily:"'DM Mono'",color:C.kcal}}>{s.caloriesBurned}</div>
                  <div style={{fontSize:9,color:C.muted}}>kcal</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Settings Page ────────────────────────────────────────────────
function SettingsPage({theme,setTheme,groqKey,setGroqKey,profile,setProfile,C}) {
  const [tmp,setTmp]=useState(groqKey);
  const [name,setName]=useState(profile.name||"");
  function save(){setGroqKey(tmp);setProfile(p=>({...p,name}));}
  return (
    <div style={{padding:"16px"}}>
      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:14,fontWeight:600,marginBottom:14,color:C.text}}>👤 Identité</div>
        <label style={{fontSize:11,color:C.muted,display:"block",marginBottom:4}}>Ton prénom (pour le coach)</label>
        <input value={name} onChange={e=>setName(e.target.value)} placeholder="Ex: Alex" style={{marginBottom:12}}/>
        <button className="btn-primary" style={{width:"100%"}} onClick={save}>Sauvegarder</button>
      </div>

      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:14,fontWeight:600,marginBottom:14,color:C.text}}>🎨 Apparence</div>
        <div style={{display:"flex",gap:10}}>
          {[["dark","🌙 Mode nuit"],["light","☀️ Mode jour"]].map(([t,l])=>(
            <button key={t} onClick={()=>setTheme(t)} style={{flex:1,padding:"14px 8px",borderRadius:12,cursor:"pointer",background:theme===t?`${C.accent}20`:C.bg,border:`2px solid ${theme===t?C.accent:C.border}`,color:theme===t?C.accent:C.sub,fontSize:13,fontWeight:600,transition:"all 0.2s"}}>{l}</button>
          ))}
        </div>
      </div>

      <div className="card" style={{marginBottom:12}}>
        <div style={{fontSize:14,fontWeight:600,marginBottom:4,color:C.text}}>🔑 Clé API Groq</div>
        <p style={{fontSize:12,color:C.sub,marginBottom:12,lineHeight:1.6}}>Nécessaire pour le coach IA, l'OCR photo et l'analyse de séances. Gratuit sur <a href="https://console.groq.com" target="_blank" rel="noreferrer" style={{color:C.accent}}>console.groq.com</a></p>
        <input type="password" value={tmp} onChange={e=>setTmp(e.target.value)} placeholder="gsk_xxxx" style={{marginBottom:8}}/>
        {tmp&&tmp.startsWith("gsk_")&&<div style={{fontSize:12,color:C.green}}>✓ Clé valide</div>}
        <button className="btn-primary" style={{width:"100%",marginTop:12}} onClick={save}>Enregistrer la clé</button>
      </div>

      <div style={{background:`${C.accent}08`,border:`1px solid ${C.border}`,borderRadius:12,padding:14,fontSize:12,color:C.sub,lineHeight:1.7}}>
        <strong style={{color:C.accent}}>💾 Données 100% locales</strong><br/>
        Journal, profil, séances et mémoire du coach sont stockés uniquement sur ton appareil. Rien n'est envoyé à nos serveurs.
      </div>
    </div>
  );
}

// ─── Root App ─────────────────────────────────────────────────────
export default function App() {
  const [tab,setTab]=useLS("nt_tab","journal");
  const [themeKey,setThemeKey]=useLS("nt_theme","dark");
  const C=THEMES[themeKey]||THEMES.dark;

  const [profile,setProfile]=useLS("nt_profile",{
    name:"",gender:"homme",age:28,weight:75,height:178,activity:"modere",goal:"maintien",
    goalKcal:2200,goalProt:160,goalCarbs:250,goalFat:70
  });
  const [journal,setJournal]=useLS("nt_journal",{});
  const [carnet,setCarnet]=useLS("nt_carnet",[]);
  const [groqKey,setGroqKey]=useLS("nt_groq","");
  const [date,setDate]=useState(todayStr());

  const entries=journal[date]||{breakfast:[],lunch:[],dinner:[],snacks:[]};
  const addFood=useCallback((meal,food)=>{setJournal(j=>{const day=j[date]||{breakfast:[],lunch:[],dinner:[],snacks:[]};return{...j,[date]:{...day,[meal]:[...(day[meal]||[]),{...food,id:Date.now()+Math.random()}]}};});},[date,setJournal]);
  const removeFood=useCallback((meal,id)=>{setJournal(j=>{const day=j[date]||{};return{...j,[date]:{...day,[meal]:(day[meal]||[]).filter(f=>f.id!==id)}};});},[date,setJournal]);
  const totals=sumMacros(Object.values(entries).flat());

  const tabs=[
    {id:"journal",sym:"◈",l:"Journal"},
    {id:"dashboard",sym:"◎",l:"Stats"},
    {id:"coach",sym:"⬡",l:"Coach"},
    {id:"carnet",sym:"◐",l:"Carnet"},
    {id:"settings",sym:"◉",l:"Réglages"},
  ];
  const tabTitles={journal:fmtDate(date),dashboard:"Vue d'ensemble",coach:"Coach IA",carnet:"Carnet de suivi",settings:"Réglages"};

  return (
    <div style={{fontFamily:"'DM Sans',sans-serif",background:C.bg,color:C.text,minHeight:"100vh",maxWidth:480,margin:"0 auto",position:"relative"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,300;9..40,400;9..40,500;9..40,700&family=DM+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:${C.border};border-radius:2px}
        input,select,textarea{font-family:inherit;background:${C.inputBg};color:${C.text};border:1px solid ${C.border};border-radius:8px;padding:10px 12px;width:100%;font-size:14px;outline:none;transition:border 0.2s;-webkit-appearance:none}
        input:focus,select:focus,textarea:focus{border-color:${C.accent}}
        select{background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%237A8A6A' d='M6 8L1 3h10z'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 12px center;padding-right:32px}
        select option{background:${C.inputBg};color:${C.text}}
        button{font-family:inherit;cursor:pointer}
        .btn-primary{background:${C.accent};color:${themeKey==="light"?"#fff":"#000"};border:none;border-radius:10px;padding:12px 20px;font-weight:700;font-size:14px;transition:opacity 0.2s}
        .btn-primary:hover{opacity:0.85}.btn-primary:disabled{opacity:0.4}
        .btn-ghost{background:none;border:1px solid ${C.border};color:${C.text};border-radius:10px;padding:10px 16px;font-size:13px;transition:all 0.2s}
        .btn-ghost:hover{border-color:${C.accent};color:${C.accent}}
        .card{background:${C.card};border:1px solid ${C.border};border-radius:16px;padding:16px}
        @keyframes slideUp{from{transform:translateY(24px);opacity:0}to{transform:translateY(0);opacity:1}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}
        .slide-up{animation:slideUp 0.3s cubic-bezier(.2,.8,.4,1)}
        .fade-in{animation:fadeIn 0.25s ease}
        input[type=range]{-webkit-appearance:none;height:4px;border-radius:2px;background:${C.border};padding:0;border:none;cursor:pointer}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:18px;height:18px;border-radius:50%;background:${C.accent};cursor:pointer;box-shadow:0 0 0 3px ${C.accent}30}
        textarea{resize:vertical;min-height:60px}
      `}</style>

      <header style={{padding:"14px 16px 12px",borderBottom:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,background:C.bg,zIndex:50}}>
        <div>
          <div style={{fontSize:9,letterSpacing:3,color:C.muted,fontFamily:"'DM Mono',monospace",textTransform:"uppercase",marginBottom:2}}>NUTRITRACK</div>
          <div style={{fontSize:17,fontWeight:700,color:C.accent}}>{tabTitles[tab]}</div>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          {tab==="journal"&&(
            <input type="date" value={date} onChange={e=>setDate(e.target.value)}
              style={{width:"auto",padding:"6px 10px",fontSize:12,borderRadius:8,color:C.sub,background:"none",border:`1px solid ${C.border}`}}/>
          )}
          <GroqBtn groqKey={groqKey} setGroqKey={setGroqKey} C={C}/>
        </div>
      </header>

      <main style={{paddingBottom:80}}>
        {tab==="journal"   &&<JournalPage entries={entries} totals={totals} profile={profile} addFood={addFood} removeFood={removeFood} groqKey={groqKey} C={C}/>}
        {tab==="dashboard" &&<DashboardPage journal={journal} profile={profile} date={date} C={C}/>}
        {tab==="coach"     &&<CoachPage profile={profile} journal={journal} carnet={carnet} groqKey={groqKey} date={date} C={C}/>}
        {tab==="carnet"    &&<CarnetPage carnet={carnet} setCarnet={setCarnet} profile={profile} C={C}/>}
        {tab==="settings"  &&<SettingsPage theme={themeKey} setTheme={setThemeKey} groqKey={groqKey} setGroqKey={setGroqKey} profile={profile} setProfile={setProfile} C={C}/>}
      </main>

      <nav style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:C.navBg,borderTop:`1px solid ${C.border}`,display:"flex",zIndex:100}}>
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{flex:1,padding:"11px 0 13px",background:"none",border:"none",color:tab===t.id?C.accent:C.muted,display:"flex",flexDirection:"column",alignItems:"center",gap:2,transition:"color 0.2s",borderTop:tab===t.id?`2px solid ${C.accent}`:"2px solid transparent"}}>
            <span style={{fontSize:14,fontFamily:"'DM Mono'",lineHeight:1}}>{t.sym}</span>
            <span style={{fontSize:9,letterSpacing:0.8,fontFamily:"'DM Mono',monospace"}}>{t.l}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
