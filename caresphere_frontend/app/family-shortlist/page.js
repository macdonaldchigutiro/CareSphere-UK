"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { authFetch, getAuthStorage, createLoginUrl } from "../../lib/auth";
import { API_URL } from "../../lib/config";

const base = API_URL + "/api/family/shortlist/";
const list = data => Array.isArray(data) ? data : data.results || [];
const ratingStyle = rating => ({
  outstanding: "bg-teal-100 text-teal-900", good: "bg-green-100 text-green-900",
  "requires improvement": "bg-amber-100 text-amber-900", inadequate: "bg-red-100 text-red-900"
})[String(rating).toLowerCase()] || "bg-slate-100 text-slate-700";
function phone(raw) {
  let n = String(raw || "").replace(/[\s()-]/g, "");
  if (/^\+44\d{10}$/.test(n)) n = "0" + n.slice(3);
  if (/^\d{10}$/.test(n) && !n.startsWith("0")) n = "0" + n;
  if (!/^0\d{10}$/.test(n)) return null;
  return { label: /^01[2-9]/.test(n) ? n.slice(0,5)+" "+n.slice(5) : n, href: "tel:+44"+n.slice(1) };
}
function safeUrl(raw) {
  try { const u = new URL(raw); return ["http:","https:"].includes(u.protocol) ? u.href : null; } catch { return null; }
}
function price(p) {
  const a = Number(p.hourly_rate_min), b = Number(p.hourly_rate_max);
  if (a > 0 && b >= a) return a === b ? "£"+a+"/hr" : "£"+a+"–£"+b+"/hr";
  return "Pricing not available";
}
function Workspace() {
  const params = useSearchParams();
  const requested = params.get("care_circle"), recipient = params.get("service_user");
  const [circle,setCircle] = useState(null), [items,setItems] = useState([]);
  const [status,setStatus] = useState("loading"), [error,setError] = useState("");
  const [edit,setEdit] = useState(null), [note,setNote] = useState(""), [busy,setBusy] = useState(false);
  useEffect(() => {
    let cancelled = false;
    setStatus("loading"); setCircle(null); setItems([]); setEdit(null); setError("");
    (async () => {
      try {
        if (!getAuthStorage()) { if (!cancelled) setStatus("guest"); return; }
        const response = await authFetch(base+"circles/");
        if (!response || response.status === 401) { if (!cancelled) setStatus("guest"); return; }
        if (!response.ok) throw new Error("Unable to load care circles.");
        const circles = await response.json();
        const c = circles.find(c => requested ? c.id === requested : recipient && c.service_user === recipient);
        if (!c) throw new Error("Choose an accessible care circle from Find care or Family.");
        const result = await authFetch(base+"?care_circle="+encodeURIComponent(c.id));
        if (!result?.ok) throw new Error("Unable to load the shortlist.");
        const data = await result.json();
        if (!cancelled) { setCircle(c); setItems(list(data)); setStatus("ready"); }
      } catch(e) { if (!cancelled) { setError(e.message); setStatus("error"); } }
    })();
    return () => { cancelled = true; };
  }, [requested,recipient]);
  async function change(item, remove) {
    if (busy || !circle?.can_write) return;
    if (remove && !window.confirm("Remove this provider from the shared shortlist?")) return;
    setBusy(true); setError("");
    try {
      const response = await authFetch(base+item.id+"/", remove ? {method:"DELETE"} : {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({notes:note})});
      if (!response?.ok) throw new Error("Unable to update the shortlist. Please try again.");
      if (remove) setItems(old => old.filter(x => x.id !== item.id));
      else { const updated = await response.json(); setItems(old => old.map(x => x.id === item.id ? updated : x)); }
      setEdit(null);
    } catch(e) { setError(e.message); } finally { setBusy(false); }
  }
  async function startDecision() {
    if (busy || items.length < 2 || !circle?.can_write) return;
    if (!window.confirm("Create a draft family decision using all shortlisted providers?")) return;
    setBusy(true); setError("");
    try {
      const response = await authFetch(API_URL+"/api/family/decisions/from-shortlist/", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({care_circle:circle.id})});
      if (!response?.ok) { const data = await response?.json(); throw new Error(typeof data?.detail === "string" ? data.detail : "Unable to create a decision. Check your voting permissions."); }
      window.location.assign("/family-decisions?service_user="+encodeURIComponent(circle.service_user));
    } catch(e) {setError(e.message);setBusy(false);}
  }
  const link = "rounded-xl border border-teal-200 px-4 py-3 font-bold text-teal-800";
  return <main className="min-h-screen bg-slate-50 px-5 py-10 text-slate-900 lg:px-10">
    <section className="rounded-[28px] bg-[#063B36] p-8 text-white lg:p-12">
      <p className="font-bold uppercase tracking-widest text-teal-300">Family choice</p>
      <h1 className="mt-3 text-4xl font-black">Compare care providers</h1>
      <p className="mt-3 text-teal-50">{circle ? circle.service_user_name+" — "+circle.name : "Your shared family shortlist"}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/find-care?mode=family" className="rounded-xl bg-teal-200 px-4 py-3 font-bold text-teal-950">Find more providers</Link>
        {circle && <Link href={"/family-circle?service_user="+circle.service_user} className="rounded-xl border border-teal-200 px-4 py-3 font-bold">Back to Family Circle</Link>}
      </div>
    </section>
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
    {status === "loading" && <p className="p-6">Loading shared shortlist…</p>}
    {status === "guest" && <Link className="mt-6 inline-block underline" href={createLoginUrl("/family-shortlist?"+params.toString())}>Sign in to view your shortlist</Link>}
    {status === "ready" && <>
      <div className="my-7 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-2xl font-black">{items.length} shortlisted providers</h2><p className="text-slate-600">Compare available information. Confirm care suitability and availability directly.</p></div>{!circle.can_write && <span>Read-only access</span>}</div>
      {items.length === 0 ? <p className="rounded-2xl bg-white p-8">No providers shortlisted yet. Find care to add providers.</p> :
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full border-collapse text-left"><thead><tr><th scope="col" className="min-w-36 p-5">Compare</th>{items.map(item => <th scope="col" key={item.id} className="min-w-64 border-l border-slate-200 p-5 text-xl">{item.provider_details.name}</th>)}</tr></thead>
        <tbody>{[
          ["CQC rating",p => <span className={"rounded-full px-3 py-1 text-sm font-semibold "+ratingStyle(p.cqc_rating)}>{p.cqc_rating || "Not available"}</span>],
          ["Postcode",p => p.postcode || "Not available"],
          ["Care services",p => Array.isArray(p.care_types) ? p.care_types.join(", ") || "Not available" : typeof p.care_types === "string" ? p.care_types || "Not available" : "Not available"],
          ["Hourly pricing",price],
          ["Availability",() => "Not confirmed"],
          ["Contact",p => {const tel=phone(p.phone); return <div className="space-y-2">{tel ? <a className="block text-teal-800 underline" href={tel.href}>{tel.label}</a> : <span className="block">Phone not verified</span>}{safeUrl(p.website) && <a className="block text-teal-800 underline" href={safeUrl(p.website)} target="_blank" rel="noreferrer">Provider website</a>}{safeUrl(p.cqc_url) && <a className="block text-teal-800 underline" href={safeUrl(p.cqc_url)} target="_blank" rel="noreferrer">CQC profile</a>}</div>;}]
        ].map(([label,render]) => <tr key={label} className="border-t border-slate-200"><th scope="row" className="bg-slate-50 p-5 text-sm">{label}</th>{items.map(item => <td key={item.id} className="border-l border-slate-200 p-5 align-top">{render(item.provider_details)}</td>)}</tr>)}
        <tr className="border-t border-slate-200"><th scope="row" className="bg-slate-50 p-5">Family notes</th>{items.map(item => <td key={item.id} className="border-l border-slate-200 p-5 align-top">{edit === item.id ? <><textarea aria-label="Family notes" className="w-full rounded-lg border p-3" rows={4} value={note} onChange={e=>setNote(e.target.value)} disabled={busy}/><button className={link} disabled={busy} onClick={()=>change(item,false)}>Save notes</button> <button disabled={busy} onClick={()=>setEdit(null)}>Cancel</button></> : <><p className="whitespace-pre-wrap">{item.notes || "No family notes yet."}</p>{circle.can_write && <button className="mt-3 text-teal-800 underline" disabled={busy} onClick={()=>{setEdit(item.id);setNote(item.notes || "");}}>Edit notes</button>}</>}{circle.can_write && edit !== item.id && <button className="mt-3 block text-red-700 underline" disabled={busy} onClick={()=>change(item,true)}>Remove provider</button>}</td>)}</tr>
        </tbody></table></div>}
      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-xl font-bold">Family decisions</h2><p className="mt-2 text-slate-600">Discuss your shortlist before choosing a provider. Create a draft decision using your shortlisted providers, then open voting when your family is ready.</p>{circle.can_write && <button disabled={busy || items.length < 2} onClick={startDecision} className="mt-4 mr-3 rounded-xl bg-teal-700 px-4 py-3 font-bold text-white disabled:opacity-50">Start family decision</button>}<Link className={"mt-4 inline-block "+link} href={"/family-decisions?service_user="+circle.service_user}>Open family decisions</Link></section>
    </>}
  </main>;
}
export default function Page(){return <Suspense fallback={<p className="p-8">Loading comparison…</p>}><Workspace/></Suspense>;}
