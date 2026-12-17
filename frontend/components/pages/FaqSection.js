"use client";
import {useEffect,useRef,useState} from "react";
import {api} from "../../lib/api";
import {useAuth} from "../auth/AuthProvider";

export function FaqSection({scope="public"}) {
  const [locale,select]=useState("en");
  const {token,user}=useAuth();
  if(scope==="admin" && user?.role!=="administrator" || scope==="review" && user?.role!=="reviewer")return null;
  return <section className="workspacePanel"><h2>{scope==="review"?"Health FAQ review":"FAQs"}</h2>
    <label>FAQ language <select value={locale} onChange={e=>select(e.target.value)}>
      <option value="en">English</option><option value="rw">Kinyarwanda</option><option value="fr">FranÃ§ais</option>
    </select></label>
    <FaqEntries key={locale+scope+(user?.id||"")} locale={locale} scope={scope} token={scope==="public"?undefined:token}/>
  </section>;
}

function FaqEntries({locale,scope,token}) {
  const [rows,list]=useState(null),[form,set]=useState(null),[refresh,reload]=useState(0);
  const [error,fail]=useState(""),[busy,working]=useState(false);
  const lock=useRef(false);
  useEffect(()=>{
    let active=true; list(null);fail("");
    api.faqList(locale,scope,token).then(data=>{if(active)list(data);}).catch(()=>{if(active)fail("FAQs could not be loaded.");});
    return ()=>{active=false;};
  },[locale,scope,token,refresh]);
  async function act(action,row){
    if(lock.current)return;
    lock.current=true;working(true);fail("");
    try {
      if(action==="save"){
        const {id,version,kind,question,answer,citations}=form;
        await api.faqSave(token,id,{locale,kind,question,answer,citations,...(id?{version}:{})});
      } else await api.faqDecision(token,row.id,row.version,action);
      set(null);reload(n=>n+1);
    } catch(e){fail(e.status===409?"Revision changed. Reload before continuing.":"Request failed. Check the fields and your access.");}
    finally{lock.current=false;working(false);}
  }
  const field=(k,v)=>set(old=>({...old,[k]:v}));
  return <div>
    {error && <p role="alert">{error} <button onClick={()=>{set(null);reload(n=>n+1);}}>Reload</button></p>}
    {scope==="admin" && !form && <button onClick={()=>set({kind:"support",question:"",answer:"",citations:[]})}>New FAQ draft</button>}
    {form ? <form className="authForm" onSubmit={e=>{e.preventDefault();act("save");}}>
      <label>Type <select disabled={!!form.id} value={form.kind} onChange={e=>field("kind",e.target.value)}>
        <option value="support">Product support</option><option value="health">Health</option></select></label>
      <label>Question<input required maxLength={250} value={form.question} onChange={e=>field("question",e.target.value)}/></label>
      <label>Answer<textarea required maxLength={5000} value={form.answer} onChange={e=>field("answer",e.target.value)}/></label>
      {form.kind==="health" && <p>Add one to five sources with a title, publisher and HTTPS link. A Health Expert must approve this version before publication.</p>}
      {form.citations.map((s,i)=><fieldset key={i}><legend>Source {i+1}</legend>
        {["title","publisher","url"].map(k=><label key={k}>{k}<input required value={s[k]} onChange={e=>field("citations",form.citations.map((a,j)=>j===i?{...a,[k]:e.target.value}:a))}/></label>)}
        <button type="button" onClick={()=>field("citations",form.citations.filter((_,j)=>i!==j))}>Remove source</button></fieldset>)}
      {form.citations.length<5 && <button type="button" onClick={()=>field("citations",[...form.citations,{title:"",publisher:"",url:""}])}>Add source</button>}
      <button disabled={busy}>Save draft</button><button type="button" onClick={()=>set(null)}>Cancel</button>
    </form> : <>
      {rows===null && !error && <p>Loadingâ€¦</p>}
      {rows?.length===0 && <p>No entries in this language.</p>}
      {rows?.map(row=><article key={row.id}><small>{row.kind==="health"?"Health":"Product support"} Â· {row.locale} Â· v{row.version} {row.state}</small>
        <h3>{row.question}</h3><p>{row.answer}</p>
        {row.citations.map(s=><p key={s.url}><a href={s.url} rel="noreferrer">{s.title} Â· {s.publisher}</a></p>)}
        {scope==="review" && <button disabled={busy} onClick={()=>act("approve",row)}>Approve health content</button>}
        {scope==="admin" && row.state!=="archived" && <>
          <button disabled={busy} onClick={()=>set(row)}>Edit draft</button>
          {(row.state==="reviewed" || row.kind==="support" && row.state==="draft") && <button disabled={busy} onClick={()=>act("publish",row)}>Approve and publish this version</button>}
          <button disabled={busy} onClick={()=>act("archive",row)}>Archive FAQ</button></>}
      </article>)}
    </>}
  </div>;
}
