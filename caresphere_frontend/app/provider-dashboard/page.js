"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bell, Building2, CheckCircle2, Inbox, Loader2 } from "lucide-react";
import { authFetch, createLoginUrl, getDashboardPath, getAuthStorage } from "../../lib/auth";
import { API_URL } from "../../lib/config";
import "../design-preview/preview.css";

export default function ProviderDashboardPage() {
  const router = useRouter();
  const [user,setUser] = useState(null);
  const [setupProfile,setSetupProfile] = useState(null);
  const [setupUnavailable,setSetupUnavailable] = useState(false);
  const [bookings,setBookings] = useState(null);
  const [unread,setUnread] = useState(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  useEffect(() => {
    let active = true;
    const login = () => router.replace(createLoginUrl("/provider-dashboard"));
    async function load() {
      if (!getAuthStorage()) { login(); return; }
      try {
        const response = await authFetch(API_URL + "/api/users/profile/");
        if (!response || response.status === 401) { login(); return; }
        if (!response.ok) throw new Error("Unable to load your account.");
        const account = await response.json();
        if (!active) return;
        if (account.user_type !== "provider") { router.replace(getDashboardPath(account)); return; }
        setUser(account);
        const results = await Promise.allSettled([
          authFetch(API_URL + "/api/care-providers/my-profile/").then(async r => { if (!r?.ok) throw Error("Profile unavailable"); return r.json(); }),
          (async () => {
            let url = API_URL + "/api/bookings/";
            const items = [], seen = new Set();
            while (url) {
              if (seen.has(url)) throw Error("Repeated booking page");
              seen.add(url);
              const r = await authFetch(url);
              if (!r?.ok) throw Error("Requests unavailable");
              const data = await r.json();
              if (Array.isArray(data)) { items.push(...data); break; }
              if (!Array.isArray(data.results)) throw Error("Invalid requests response");
              items.push(...data.results);
              if (!data.next) break;
              const next = new URL(data.next, url);
              if (next.origin !== new URL(API_URL).origin || next.pathname !== "/api/bookings/") throw Error("Invalid pagination");
              url = next.href;
            }
            return items;
          })(),
          authFetch(API_URL + "/api/notifications/notifications/unread-count/").then(async r => { if (!r?.ok) throw Error("Notifications unavailable"); return r.json(); })
        ]);
        if (!active) return;
        if (results[0].status === "fulfilled") setSetupProfile(results[0].value); else setSetupUnavailable(true);
        if (results[1].status === "fulfilled") setBookings(results[1].value);
        if (results[2].status === "fulfilled") setUnread(results[2].value.unread_count ?? null);
      } catch (e) { if (active) setError(e.message || "Unable to load dashboard."); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [router]);
  if (loading) return <main className="cs-page flex min-h-screen items-center justify-center"><Loader2 className="animate-spin text-teal-700" aria-label="Loading provider workspace"/></main>;
  if (!user) return <main className="cs-page p-8"><p role="alert">{error || "Sign in to continue."}</p><Link href={createLoginUrl("/provider-dashboard")}>Sign in</Link></main>;
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const pending = bookings?.filter(b => b.status === "pending");
  const accepted = bookings?.filter(b => ["accepted","confirmed","in_progress","completed"].includes(b.status));
  const metrics = [["New care enquiries",pending?.length],["Accepted enquiries",accepted?.length],["Total enquiries",bookings?.length],["Unread notifications",unread]];
  return <main className="cs-page min-h-screen text-slate-900"><div className="mx-auto max-w-[1560px] px-5 py-8 lg:px-8 lg:py-10">
    <div className="cc-shell cc-integrated mb-7" style={{minHeight: 0}}><section className="cc-greeting cs-cosmic-heading"><div><p className="cc-eyebrow">{new Intl.DateTimeFormat("en-GB",{weekday:"long",day:"numeric",month:"long"}).format(new Date())}</p><h1>{greeting}, {user.first_name || "there"}.</h1><p>Connect with families looking for care.</p></div><Link href="/bookings" className="cc-primary"><Inbox size={17}/>Review care enquiries <ArrowUpRight size={16}/></Link></section></div>
    <section className="mb-7 grid grid-cols-2 gap-4 xl:grid-cols-4">{metrics.map(([label,value]) => <article key={label} className="rounded-2xl border border-[#E3E9E7] bg-white p-5"><p className="text-sm text-slate-600">{label}</p><p className="mt-3 text-3xl font-semibold text-[#103B34]">{value ?? "—"}</p></article>)}</section>
    <section className="mb-7 rounded-[22px] border border-[#E3E9E7] bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Marketplace activity</p><h2 className="mt-2 font-serif text-2xl font-semibold">Incoming care enquiries</h2></div><Link href="/bookings" className="font-semibold text-teal-700">View all enquiries <ArrowUpRight className="inline" size={16}/></Link></div><div className="mt-5 rounded-xl border border-[#E3E9E7] bg-[#F7F9F8] p-6"><Inbox className="mb-3 text-teal-700"/><p className="font-semibold">{pending == null ? "Enquiry information unavailable" : pending.length ? pending.length + " enquiries awaiting your response" : "No new care enquiries"}</p><p className="mt-2 text-sm text-slate-600">Review enquiries and respond to families interested in your services.</p></div></section>
        {setupUnavailable && <p className="mb-5 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">Profile setup status is unavailable. <Link href="/provider-profile" className="font-semibold text-teal-700">Open company profile</Link></p>}
        {setupProfile && (() => {
          const p = setupProfile;
          const present = value => Boolean(String(value ?? "").trim());
          const basics = [
            ["Business information", present(p.company_name) && present(p.business_type), "business-information"],
            ["Contact details", present(p.phone) && present(p.email), "contact-details"],
            ["Business address", ["address_line1","city","county","postcode","country"].every(key => present(p[key])), "business-address"],
            ["Care services", Array.isArray(p.care_types) && p.care_types.length > 0, "care-services"],
          ];
          const done = basics.filter(item => item[1]).length;
          return <section className="mb-7 rounded-[22px] border border-[#E3E9E7] bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Provider onboarding</p><h2 className="mt-2 font-serif text-2xl font-semibold">Get your organisation ready</h2></div><Link href="/provider-profile" className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Open company profile</Link></div>
            <p className="mt-3 text-sm text-slate-600">{done} of 4 basic profile sections completed</p>
            <div role="progressbar" aria-label="Basic profile completion" aria-valuemin={0} aria-valuemax={4} aria-valuenow={done} className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200"><div className="cs-cosmic-progress h-full rounded-full" style={{width: `${done * 25}%`}} /></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">{basics.map(([label, complete, id]) => <Link key={id} href={`/provider-profile#${id}`} className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 text-sm hover:bg-teal-50">{complete ? <CheckCircle2 size={18} className="text-teal-700"/> : <span className="h-4 w-4 rounded-full border border-slate-400"/>}<span>{label}</span><span className="ml-auto text-xs text-slate-500">{complete ? "Complete" : "To do"}</span></Link>)}</div>
            <div className="mt-4 flex flex-wrap gap-2">{[["Pricing & funding","pricing-funding"],["Client acceptance","client-acceptance"],["Compliance & verification","compliance-verification"]].map(([label,id]) => <Link key={id} href={`/provider-profile#${id}`} className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-teal-800">Review {label.toLowerCase()}</Link>)}</div>
            <p className="mt-4 text-sm text-slate-600">Verification: <strong>{p.verification_badge || p.verification_status || "Not recorded"}</strong>. Profile completion does not constitute approval or confirm availability.</p>
          </section>;
        })()}

    <section className="rounded-[22px] border border-[#E3E9E7] bg-white p-6"><p className="text-xs font-bold uppercase tracking-widest text-teal-700">Quick actions</p><h2 className="mt-2 font-serif text-2xl font-semibold">Manage your marketplace presence</h2><div className="mt-5 grid gap-3 sm:grid-cols-2">{[[Inbox,"Review care enquiries","/bookings"],[Building2,"Update company profile","/provider-profile"],[Building2,"Update pricing","/provider-profile#pricing-funding"],[CheckCircle2,"Update client acceptance","/provider-profile#client-acceptance"],[Bell,"Notifications","/notifications"]].map(([Icon,label,href]) => <Link key={href} href={href} className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 p-3 font-medium text-[#103B34] hover:bg-teal-50"><Icon size={19} className="text-teal-700"/>{label}<ArrowUpRight size={16} className="ml-auto"/></Link>)}</div></section>
  </div></main>;
}
