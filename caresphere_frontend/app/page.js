"use client";

import BrandLogo from "../components/BrandLogo";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Filter,
  HeartHandshake,
  MapPin,
  Menu,
  PoundSterling,
  Search,
  Shield,
  Sparkles,
  Star,
  Users,
  X,
} from "lucide-react";

import {
  isFullUkPostcode,
  normalisePostcode,
} from "../lib/postcode";
import { createLoginUrl, getDashboardPath } from "../lib/auth";
import { API_URL } from "../lib/config";

const matchStrategies = [
  {
    id: "quality",
    label: "Quality First",
    description: "Best CQC ratings",
    icon: Star,
  },
  {
    id: "budget",
    label: "Budget Friendly",
    description: "Within your budget",
    icon: PoundSterling,
  },
  {
    id: "distance",
    label: "Nearest First",
    description: "Closest to you",
    icon: MapPin,
  },
  {
    id: "trust",
    label: "Trust First",
    description: "Highest verified",
    icon: Shield,
  },
  {
    id: "family",
    label: "Family Choice",
    description: "Shortlist care together",
    icon: Users,
  },
  {
    id: "urgent",
    label: "Urgent Care",
    description: "Care at short notice",
    icon: Clock,
  },
];

function ProviderCard({ provider }) {
  const external = provider.source === "cqc_directory";
  const name = provider.company_name || "Care provider";
  const services = external ? provider.service_types : provider.care_types;
  const profile = external ? provider.external_url : `/providers/${provider.id}`;
  return (
    <article className="min-w-0 rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-lg">
      <div className="flex items-start gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0F766E] text-lg font-bold text-white">{name.trim().split(/\s+/).slice(0,2).map(word => word[0]).join("").toUpperCase()}</div>
        <div className="min-w-0">
          <h3 className="break-words text-xl font-bold text-slate-950">{name}</h3>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${({"outstanding":"bg-teal-100 text-teal-900","good":"bg-emerald-50 text-emerald-700","requires improvement":"bg-amber-100 text-amber-900","inadequate":"bg-red-100 text-red-800"})[String(provider.cqc_rating || "").toLowerCase()] || "bg-slate-100 text-slate-600"}`}>{provider.cqc_rating || "Rating not available"}</span>
            <span className="rounded-full bg-blue-50 px-3 py-1 text-xs text-blue-700">{provider.is_verified ? "CareSphere verified" : external ? "CQC directory" : "Not verified"}</span>
          </div>
        </div>
      </div>
      <div className="my-5 space-y-3 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
        <p className="break-words">{[provider.city, provider.county, provider.postcode].filter(Boolean).join(", ") || "Location not listed"}{provider.distance_miles != null ? ` · ${Number(provider.distance_miles).toFixed(1)} miles away` : ""}</p>
        <p>{provider.hourly_rate_min != null && provider.hourly_rate_min !== "" ? `From £${provider.hourly_rate_min}/hour` : "Contact provider for pricing"}</p>
        {provider.affordability && <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="font-semibold text-slate-800">{({within_budget:"Estimated within budget",above_budget:"Estimated above budget",quote_required:"Quotation required",pricing_unknown:"Pricing not available"})[provider.affordability.status]}</p>{provider.affordability.weekly_cost_min != null && <p>Estimated weekly cost: £{Number(provider.affordability.weekly_cost_min).toFixed(2)}{provider.affordability.weekly_cost_max != null ? " – £"+Number(provider.affordability.weekly_cost_max).toFixed(2) : " minimum"}</p>}<p className="mt-1 text-xs">Confirm final fees with provider.</p></div>}
        {provider.urgent_availability ? <div className={`rounded-xl border p-3 ${provider.urgent_availability.status === "slots_listed" ? "border-teal-200 bg-teal-50 text-teal-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}><p className="flex items-center gap-2 font-semibold">{provider.urgent_availability.status === "slots_listed" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0" />}{provider.urgent_availability.status === "slots_listed" ? "Available slots listed" : "Availability unconfirmed"}</p>{provider.urgent_availability.earliest_start && <p className="mt-1">Earliest listed start: {new Date(provider.urgent_availability.earliest_start).toLocaleString("en-GB", {timeZone:"Europe/London"})}</p>}<p className="mt-1 text-xs">Contact provider to confirm suitability and short-notice availability.</p></div> : <p>Confirm availability with provider</p>}
      </div>
      <div className="mb-5 flex flex-wrap gap-2">{(Array.isArray(services) ? services : []).slice(0,4).map((service,i) => <span key={i} className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600">{String(service).replaceAll("_"," ")}</span>)}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        {profile && <a href={profile} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} className="cs-action-secondary rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-bold text-slate-700 hover:bg-slate-50">{external ? "View on CQC" : "View profile"}</a>}
        {provider.phone && <a href={`tel:${provider.phone}`} className="cs-action-primary rounded-xl bg-[#0F766E] px-4 py-3 text-center text-sm font-bold text-white">Call provider</a>}
      </div>
    </article>
  );
}

export default function Home() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState("quality");
  const [distance, setDistance] = useState(25);
  const [budget, setBudget] = useState("500");
  const [weeklyHours, setWeeklyHours] = useState("20");
  const [urgentTimeframe, setUrgentTimeframe] = useState("24h");
  const [urgentCareType, setUrgentCareType] = useState("domiciliary");
  const validBudget = Number(budget) > 0 && Number(budget) <= 1000000 && Number(weeklyHours) > 0 && Number(weeklyHours) <= 168;
  const [familyInfoOpen, setFamilyInfoOpen] = useState(false);
  const [recommendationCount, setRecommendationCount] = useState(4);
  const [filteredProviders, setFilteredProviders] = useState([]);
  const [recommendationLoading, setRecommendationLoading] = useState(true);
  const [recommendationError, setRecommendationError] = useState("");
  const [placeChoices, setPlaceChoices] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [locationTerm, setLocationTerm] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // ======================================================
  // AUTHENTICATION STATE
  // ======================================================

  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    try {
      const savedUser =
        localStorage.getItem("caresphere_user") ||
        sessionStorage.getItem("caresphere_user");

      if (savedUser) {
        setUser(JSON.parse(savedUser));
      } else {
        setUser(null);
      }
    } catch (error) {
      console.error("Could not load CareSphere user:", error);
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  const handleSignOut = () => {
    localStorage.removeItem("caresphere_access");
    localStorage.removeItem("caresphere_refresh");
    localStorage.removeItem("caresphere_user");

    sessionStorage.removeItem("caresphere_access");
    sessionStorage.removeItem("caresphere_refresh");
    sessionStorage.removeItem("caresphere_user");

    setUser(null);
    setMobileMenuOpen(false);
  };

  const displayName =
    user?.first_name?.trim() ||
    user?.email?.split("@")[0] ||
    "User";

  const dashboardPath =
    getDashboardPath(user);

  // ======================================================
  // MATCHING
  // ======================================================

  const handleMatch = () => {
    if (selectedStrategy === "budget" && !validBudget) return;
    if (selectedStrategy === "urgent" && !locationTerm.trim()) return;
    setIsLoading(true);
    const query = searchTerm.trim();
    const location = locationTerm.trim();
    const params = new URLSearchParams();

    if (query) {
      params.set("q", query);
    }

    if (isFullUkPostcode(location)) {
      params.set("origin_postcode", normalisePostcode(location));
      params.set("radius_miles", String(distance));
    } else if (location) {
      params.set("origin_place", selectedPlace?.label === location ? selectedPlace.value : location);
      params.set("radius_miles", String(distance));
    }

    if (selectedStrategy === "distance" && location) params.set("sort", "distance");
    if (selectedStrategy === "budget") { params.set("sort","budget"); params.set("care_type","domiciliary"); params.set("weekly_budget",budget); params.set("weekly_hours",weeklyHours); }
    if (selectedStrategy === "urgent") { params.set("sort", "urgent"); params.set("timeframe", urgentTimeframe); params.set("care_type", urgentCareType); }
    if (selectedStrategy === "family") params.set("mode", "family");
    const destination = params.toString()
      ? `/find-care?${params.toString()}`
      : "/find-care";

    router.push(destination);
  };

  useEffect(() => {
    const controller = new AbortController();
    setRecommendationLoading(true);
    setRecommendationError("");
    setPlaceChoices([]);
    const timer = setTimeout(async () => {
      try {
        const postcode = isFullUkPostcode(locationTerm);
        const params = new URLSearchParams({page:"1", page_size:String(recommendationCount), sort:selectedStrategy === "quality" ? "cqc_rating" : selectedStrategy === "distance" && locationTerm.trim() ? "distance" : "best_match"});
        if (selectedStrategy === "budget") {
          if (!validBudget) throw new Error("Enter a positive weekly budget and up to 168 weekly care hours.");
          params.set("sort","budget"); params.set("care_type","domiciliary"); params.set("weekly_budget",budget); params.set("weekly_hours",weeklyHours);
        }
        if (selectedStrategy === "urgent") {
          if (!locationTerm.trim()) throw new Error("Enter a town or postcode to find urgent care.");
          params.set("sort", "urgent"); params.set("timeframe", urgentTimeframe); params.set("care_type", urgentCareType);
        }
        if (selectedStrategy === "trust") params.set("verification","verified");
        if (searchTerm.trim()) params.set("q",searchTerm.trim());
        if (postcode) {
          params.set("origin_postcode",normalisePostcode(locationTerm));
          params.set("radius_miles",String(distance));
        } else if (locationTerm.trim()) {
          params.set("origin_place", selectedPlace?.label === locationTerm.trim() ? selectedPlace.value : locationTerm.trim());
          params.set("radius_miles",String(distance));
        }
        const response = await fetch(`${API_URL}/api/care-providers/discovery/?${params}`,{signal:controller.signal});
        if (!response.ok) {
          const problem = await response.json().catch(() => ({}));
          if (!controller.signal.aborted) setPlaceChoices(Array.isArray(problem.choices) ? problem.choices : []);
          throw new Error(problem.origin_place || problem.origin_postcode || "Unable to load providers. Check the backend and search details.");
        }
        const data = await response.json();
        if (!controller.signal.aborted) setFilteredProviders(Array.isArray(data.results) ? data.results : []);
      } catch (error) {
        if (!controller.signal.aborted) {setFilteredProviders([]);setRecommendationError(error.message);}
      } finally {
        if (!controller.signal.aborted) setRecommendationLoading(false);
      }
    },locationTerm.trim() ? 700 : 300);
    return () => {clearTimeout(timer);controller.abort();};
  },[searchTerm,locationTerm,distance,selectedStrategy,recommendationCount,selectedPlace,budget,weeklyHours,validBudget,urgentTimeframe,urgentCareType]);

  return (
    <main className="min-h-screen bg-[#F7FAFC] text-slate-950">
      {/* ======================================================
          NAVIGATION
      ====================================================== */}

      <header className="cs-header sticky top-0 z-50 border-b border-slate-200/80 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 lg:px-8">
          <BrandLogo width={220} className="" />

          <nav className="hidden items-center gap-8 lg:flex">
            <a
              href="#find-care"
              className="text-sm font-semibold text-slate-600 transition hover:text-[#0F766E]"
            >
              Find Care
            </a>

            <a
              href="#how-it-works"
              className="text-sm font-semibold text-slate-600 transition hover:text-[#0F766E]"
            >
              How It Works
            </a>

            <a
              href="#providers"
              className="text-sm font-semibold text-slate-600 transition hover:text-[#0F766E]"
            >
              For Care Providers
            </a>

            <a
              href="#families"
              className="text-sm font-semibold text-slate-600 transition hover:text-[#0F766E]"
            >
              Families
            </a>
          </nav>

          {/* DESKTOP AUTH NAVIGATION */}

          <div className="hidden items-center gap-3 lg:flex">
            {authReady &&
              (user ? (
                <>
                  <span className="hidden text-sm font-semibold text-slate-600 xl:inline">
                    Hi, {displayName}
                  </span>

                  <Link
                    href={dashboardPath}
                    className="cs-action-primary rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#0D655F]"
                  >
                    My Dashboard
                  </Link>

                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="rounded-xl px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="rounded-xl px-5 py-2.5 text-sm font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    Sign in
                  </Link>

                  <Link
                    href="/register"
                    className="cs-action-primary rounded-xl bg-[#0F766E] px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#0D655F]"
                  >
                    Get started
                  </Link>
                </>
              ))}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((value) => !value)}
            className="rounded-xl border border-slate-200 p-2.5 lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>

        {/* MOBILE MENU */}

        {mobileMenuOpen && (
          <div className="border-t border-slate-100 bg-white px-5 py-5 lg:hidden">
            <div className="flex flex-col gap-4">
              <a
                href="#find-care"
                onClick={() => setMobileMenuOpen(false)}
                className="font-semibold text-slate-700"
              >
                Find Care
              </a>

              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="font-semibold text-slate-700"
              >
                How It Works
              </a>

              <a
                href="#providers"
                onClick={() => setMobileMenuOpen(false)}
                className="font-semibold text-slate-700"
              >
                For Care Providers
              </a>

              <a
                href="#families"
                onClick={() => setMobileMenuOpen(false)}
                className="font-semibold text-slate-700"
              >
                Families
              </a>

              <div className="mt-2 border-t border-slate-100 pt-4">
                {authReady &&
                  (user ? (
                    <div className="space-y-3">
                      <p className="text-sm font-semibold text-slate-500">
                        Signed in as {displayName}
                      </p>

                      <Link
                        href={dashboardPath}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block rounded-xl bg-[#0F766E] px-4 py-3 text-center text-sm font-bold text-white"
                      >
                        My Dashboard
                      </Link>

                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="cs-action-secondary w-full rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700"
                      >
                        Sign out
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <Link
                        href="/login"
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-xl border border-slate-200 px-4 py-3 text-center text-sm font-bold text-slate-700"
                      >
                        Sign in
                      </Link>

                      <Link
                        href="/register"
                        onClick={() => setMobileMenuOpen(false)}
                        className="rounded-xl bg-[#0F766E] px-4 py-3 text-center text-sm font-bold text-white"
                      >
                        Get started
                      </Link>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ======================================================
          HERO
      ====================================================== */}

      <section className="relative overflow-hidden bg-[#032F2B]">
        <div className="absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#0F766E]/30 blur-3xl" />
        <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-blue-600/20 blur-3xl" />

        <div className="relative mx-auto grid max-w-[1500px] gap-8 px-4 py-12 sm:gap-14 sm:px-5 sm:py-16 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:px-8 lg:py-24">
          <div className="flex flex-col justify-center">
            <div className="mb-6 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-sm font-semibold text-emerald-100">
              <Sparkles className="h-4 w-4" />
              Smarter care matching across the UK
            </div>

            <h1 className="max-w-4xl text-3xl sm:text-4xl font-black leading-[1.08] tracking-tight text-white md:text-6xl lg:text-7xl">
              Trusted care,
              <span className="block text-[#6EE7D8]">
                matched to the people
              </span>
              who matter most.
            </h1>

            <p className="mt-7 max-w-2xl text-lg leading-8 text-slate-300">
              Compare verified care providers based on quality, location,
              budget and the needs of your family — all in one place.
            </p>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm font-medium text-slate-200">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#6EE7D8]" />
                CQC-focused provider matching
              </span>

              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#6EE7D8]" />
                No booking fees
              </span>

              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#6EE7D8]" />
                Family collaboration
              </span>
            </div>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="w-full max-w-lg rounded-[32px] border border-white/10 bg-white p-4 shadow-2xl sm:p-7 md:p-9">
              <div className="mb-6">
                <p className="text-sm font-bold uppercase tracking-[0.15em] text-[#0F766E]">
                  Start your search
                </p>

                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                  What kind of care do you need?
                </h2>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Tell us what matters and we&apos;ll help narrow down the
                  options.
                </p>
              </div>

              <div className="relative">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleMatch();
                    }
                  }}
                  placeholder="Dementia care, live-in care, respite..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-4 pl-12 pr-4 text-sm outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>

              <div className="relative mt-3">
                <MapPin className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={locationTerm}
                  onChange={(event) =>
                    setLocationTerm(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleMatch();
                    }
                  }}
                  placeholder="Town or full postcode, e.g. WD17 1NA"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-4 pl-12 pr-4 text-sm outline-none transition focus:border-[#0F766E] focus:bg-white focus:ring-4 focus:ring-teal-100"
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleMatch}
                  className="cs-action-primary col-span-2 flex items-center justify-center gap-2 rounded-2xl bg-[#0F766E] px-5 py-4 font-bold text-white shadow-lg shadow-teal-100 transition hover:bg-[#0D655F]"
                >
                  Find my best matches
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>

              <div className="mt-6 grid grid-cols-3 divide-x divide-slate-200 border-t border-slate-100 pt-6 text-center">
                <div>
                  <div className="text-xl font-black text-slate-950">
                    30K+
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Care locations
                  </div>
                </div>

                <div>
                  <div className="text-xl font-black text-slate-950">
                    3-way
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Match ranking
                  </div>
                </div>

                <div>
                  <div className="text-xl font-black text-slate-950">
                    CQC
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Quality data
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ======================================================
          TRUST STRIP
      ====================================================== */}

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-[1500px] grid-cols-2 gap-6 px-5 py-7 md:grid-cols-4 lg:px-8">
          {[
            ["CQC", "Quality-led matching"],
            ["DBS", "Verified professionals"],
            ["UK-wide", "Growing provider network"],
            ["Family", "Collaborative decisions"],
          ].map(([title, description]) => (
            <div key={title} className="text-center">
              <div className="text-sm font-extrabold text-slate-950">
                {title}
              </div>

              <div className="mt-1 text-xs text-slate-500">
                {description}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ======================================================
          MATCHING AREA
      ====================================================== */}

      <section
        id="find-care"
        className="scroll-mt-24 mx-auto max-w-[1500px] px-5 py-14 lg:px-8 lg:py-20"
      >
        <div className="mb-10">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#0F766E]">
            Personalised matching
          </p>

          <h2 className="mt-3 max-w-3xl text-3xl font-black tracking-tight text-slate-950 md:text-4xl">
            Find care that fits your priorities
          </h2>

          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-600">
            Choose what matters most and refine the results around your
            family&apos;s needs.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)] xl:grid-cols-[330px_minmax(0,1fr)]">
          {/* QUICK MATCH */}

          <aside>
            <div className="sticky top-28 rounded-[28px] border border-slate-200 bg-white p-6 shadow-[0_12px_40px_rgba(15,23,42,0.06)]">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
                  <Filter className="h-5 w-5" />
                </div>

                <div>
                  <h3 className="font-extrabold text-slate-950">
                    Quick Match
                  </h3>
                  <p className="text-xs text-slate-500">
                    Set your priorities
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {matchStrategies.map((strategy) => {
                  const Icon = strategy.icon;
                  const isActive = selectedStrategy === strategy.id;

                  return (
                    <button
                      key={strategy.id}
                      type="button"
                      disabled={strategy.id === "distance" && !locationTerm.trim()}
                      aria-pressed={isActive}
                      onClick={() => setSelectedStrategy(strategy.id)}
                      className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                        isActive
                          ? "border-[#0F766E] bg-teal-50"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          isActive
                            ? "bg-[#0F766E] text-white"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-slate-950">
                          {strategy.label}
                        </div>

                        <div className="text-xs text-slate-500">
                          {strategy.id === "distance" && !locationTerm.trim() ? "Enter a town or postcode" : strategy.description}
                        </div>
                      </div>

                      <ChevronRight
                        className={`h-4 w-4 ${
                          isActive
                            ? "text-[#0F766E]"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {selectedStrategy === "family" && <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-teal-900">Find suitable providers, then work together in your Family Care Circle. Results are standard discovery matches, not family votes.</div>}
              <div className="mt-6 border-t border-slate-100 pt-6">
                <div className="mb-6">
                  <label className="mb-3 block text-sm font-bold text-slate-800">
                    Location or postcode
                  </label>

                  <div className="relative">
                    <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={locationTerm}
                      onChange={(event) =>
                        setLocationTerm(event.target.value)
                      }
                      placeholder="For example Watford or WD17 1NA"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-10 pr-3 text-sm outline-none transition focus:border-[#0F766E] focus:bg-white"
                    />
                  </div>
                </div>

                <div className="mb-6">
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-bold text-slate-800">
                      Distance
                    </label>

                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {distance} miles
                    </span>
                  </div>

                  <input
                    type="range"
                    min="1"
                    max="50"
                    value={distance}
                    onChange={(event) =>
                      setDistance(Number(event.target.value))
                    }
                    className="w-full accent-[#0F766E]"
                  />
                </div>

                {selectedStrategy === "urgent" && <div className="space-y-3">
                  <label className="block text-sm font-bold text-slate-800">When is care needed?
                    <select value={urgentTimeframe} onChange={e => setUrgentTimeframe(e.target.value)} className="cs-field mt-2 w-full rounded-xl border border-slate-200 p-3">
                      <option value="today">Today</option><option value="24h">Within 24 hours</option><option value="48h">Within 48 hours</option><option value="7d">Within 7 days</option>
                    </select>
                  </label>
                  <label className="block text-sm font-bold text-slate-800">Care type
                    <select value={urgentCareType} onChange={e => setUrgentCareType(e.target.value)} className="cs-field mt-2 w-full rounded-xl border border-slate-200 p-3">
                      <option value="domiciliary">Domiciliary care</option><option value="residential">Residential care</option><option value="nursing">Nursing care</option><option value="live_in">Live-in care</option><option value="respite">Respite care</option><option value="day_care">Day care</option><option value="specialist">Specialist care</option>
                    </select>
                  </label>
                  <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">For short-notice social care, not medical emergencies. For life-threatening emergencies, call 999.</p>
                </div>}
                {selectedStrategy === "budget" && <div className="space-y-3">
                  <label className="block text-sm font-bold text-slate-800">Weekly budget (£)
                    <input type="number" min="1" max="1000000" value={budget} onChange={e => setBudget(e.target.value)} className="cs-field mt-2 w-full rounded-xl border border-slate-200 p-3" />
                  </label>
                  <label className="block text-sm font-bold text-slate-800">Weekly care hours
                    <input type="number" min="1" max="168" step="0.5" value={weeklyHours} onChange={e => setWeeklyHours(e.target.value)} className="cs-field mt-2 w-full rounded-xl border border-slate-200 p-3" />
                  </label>
                  <div className="rounded-xl bg-teal-50 p-3 text-sm text-teal-900">Affordable hourly rate: <strong>{validBudget ? "£" + (Number(budget)/Number(weeklyHours)).toFixed(2) : "—"}</strong><p className="mt-1 text-xs">Hourly home care only. Final fees require a quotation.</p></div>
                </div>}

                <button
                  type="button"
                  onClick={handleMatch}
                  disabled={(selectedStrategy === "budget" && !validBudget) || (selectedStrategy === "urgent" && !locationTerm.trim())}
                  className="mt-7 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#032F2B] py-3.5 text-sm font-bold text-white transition hover:bg-slate-800"
                >
                  {selectedStrategy === "urgent" ? "Find urgent care" : "Update matches"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* PROVIDERS */}

          <div id="providers" className="min-w-0 scroll-mt-28">
            <div className="mb-7 rounded-[26px] border border-slate-200 bg-white p-4 shadow-sm md:p-5">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) =>
                    setSearchTerm(event.target.value)
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      handleMatch();
                    }
                  }}
                  placeholder="Search by care type, provider or specialism..."
                  className="w-full rounded-2xl bg-slate-50 py-4 pl-12 pr-4 text-sm text-slate-700 outline-none transition focus:bg-white focus:ring-2 focus:ring-[#0F766E]/30"
                />
              </div>
            </div>

            <div className="mb-7 flex flex-col justify-between gap-3 md:flex-row md:items-end">
              <div>
                <p className="text-sm font-semibold text-[#0F766E]">
                  Explore care providers
                </p>

                <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 md:text-3xl">
                  {recommendationLoading
                    ? "Finding your best matches..."
                    : "Top care providers"}
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Ranked using available directory information and supported preferences.
                </p>
              </div>

              <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-500">
                <label htmlFor="recommendation-count">Show </label><select id="recommendation-count" value={recommendationCount} onChange={event => setRecommendationCount(Number(event.target.value))} className="bg-white font-bold text-slate-700">{[4,8,12,20].map(count => <option key={count} value={count}>{count}</option>)}</select> · {recommendationLoading ? "Loading" : `${filteredProviders.length} shown`}
              </div>
            </div>

            {selectedStrategy === "urgent" && !recommendationLoading && !recommendationError && !filteredProviders.some(p => p.urgent_availability?.status === "slots_listed") && <p className="mb-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">No listed availability on this page. Contact suitable providers directly to confirm short-notice care.</p>}
            {selectedStrategy === "budget" && !recommendationLoading && !recommendationError && !filteredProviders.some(p => p.affordability?.status === "within_budget") && <p className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">No providers with estimated within-budget pricing on this page. Contact providers for a quotation.</p>}
            {recommendationLoading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {[1, 2, 3, 4].map((item) => (
                  <div
                    key={item}
                    className="h-[390px] animate-pulse rounded-[28px] border border-slate-200 bg-white p-7"
                  >
                    <div className="mb-5 h-14 w-14 rounded-2xl bg-slate-200" />
                    <div className="mb-3 h-5 w-1/2 rounded bg-slate-200" />
                    <div className="mb-7 h-4 w-1/3 rounded bg-slate-100" />
                    <div className="mb-3 h-16 rounded-2xl bg-slate-100" />
                    <div className="mb-7 h-20 rounded-2xl bg-slate-100" />
                    <div className="h-12 rounded-xl bg-slate-200" />
                  </div>
                ))}
              </div>
            ) : recommendationError ? (
              <div className={`rounded-2xl p-5 ${placeChoices.length ? "border border-teal-200 bg-teal-50 text-slate-800" : "bg-red-50 text-red-700"}`}><p role={placeChoices.length ? "status" : "alert"}>{placeChoices.length ? `Which ${locationTerm.trim()} do you mean? Select a location below.` : recommendationError}</p>{placeChoices.map(place => <button key={place.os_id} type="button" className="mt-2 block w-full rounded-xl border border-teal-200 bg-white px-4 py-3 text-left text-slate-800 hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600" onClick={() => { const label = [place.name, place.local_authority, place.postcode_district].filter(Boolean).join(", "); setSelectedPlace({label, value: `${place.name}, ${place.os_id}`}); setLocationTerm(label); }}>{place.name} — {place.local_authority} {place.postcode_district}</button>)}</div>
            ) : filteredProviders.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                {filteredProviders.map((provider) => (
                  <ProviderCard
                    key={provider.id}
                    provider={provider}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
                <Search className="mx-auto h-8 w-8 text-slate-300" />

                <h3 className="mt-4 text-xl font-bold text-slate-900">
                  No matching providers found
                </h3>

                <p className="mt-2 text-sm text-slate-500">
                  Try another care type, location or specialism.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ======================================================
          HOW IT WORKS
      ====================================================== */}

      <section id="how-it-works" className="scroll-mt-24 bg-white py-12 sm:py-20">
        <div className="mx-auto max-w-[1500px] px-5 lg:px-8">
          <div className="mx-auto mb-12 max-w-3xl text-center">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#0F766E]">
              Simple and transparent
            </p>

            <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-950 md:text-4xl">
              Finding the right care shouldn&apos;t feel overwhelming
            </h2>

            <p className="mt-4 text-slate-600">
              CareSphere helps families move from searching to making an
              informed care decision.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                number: "01",
                title: "Tell us what you need",
                href: "#find-care",
                action: "Start your search",
                text: "Share your care needs, location, priorities and budget.",
                icon: Search,
              },
              {
                number: "02",
                title: "Compare trusted providers",
                href: "#providers",
                action: "Explore providers",
                text: "Review quality indicators, specialisms, availability and pricing.",
                icon: Shield,
              },
              {
                number: "03",
                title: "Choose with confidence",
                href: user ? "/saved-providers" : createLoginUrl("/saved-providers"),
                action: "View your shortlist",
                text: "Shortlist providers, involve family and move forward together.",
                icon: HeartHandshake,
              },
            ].map((step) => {
              const Icon = step.icon;

              return (
                <Link
                  key={step.number}
                  href={step.href}
                  className="group flex min-w-0 flex-col rounded-[28px] border border-slate-200 bg-[#F8FAFC] p-5 transition hover:border-teal-500 hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 sm:p-7"
                >
                  <div className="mb-8 flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#0F766E] shadow-sm">
                      <Icon className="h-6 w-6" />
                    </div>

                    <span className="text-3xl font-black text-slate-200">
                      {step.number}
                    </span>
                  </div>

                  <h3 className="text-xl font-extrabold text-slate-950">
                    {step.title}
                  </h3>

                  <p className="mt-3 leading-7 text-slate-600">
                    {step.text}
                  </p>
                  <span className="mt-auto flex items-center gap-2 pt-6 text-sm font-bold text-[#0F766E]">{step.action}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" /></span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ======================================================
          FAMILY COLLABORATION
      ====================================================== */}

      <section id="families" className="scroll-mt-24 bg-[#032F2B] py-12 sm:py-20">
        <div className="mx-auto grid max-w-[1500px] gap-10 px-5 lg:grid-cols-2 lg:items-center lg:px-8">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-[#6EE7D8]">
              <Users className="h-4 w-4" />
              Family collaboration
            </div>

            <h2 className="max-w-2xl text-3xl font-black tracking-tight text-white md:text-5xl">
              Care decisions are often family decisions.
            </h2>

            <p className="mt-5 max-w-xl text-lg leading-8 text-slate-300">
              Create a private family circle, compare providers together
              and keep everyone involved in one place.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={user ? "/care-recipients" : createLoginUrl("/care-recipients")}
                className="rounded-xl bg-[#6EE7D8] px-6 py-3 text-center font-bold text-[#032F2B] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                Create family circle
              </Link>

              <button
                type="button"
                onClick={() => setFamilyInfoOpen(open => !open)}
                aria-expanded={familyInfoOpen}
                aria-controls="family-circle-info"
                className="rounded-xl border border-white/20 px-6 py-3 font-bold text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                {familyInfoOpen ? "Show less" : "Learn more"}
              </button>
            </div>
            <div id="family-circle-info" hidden={!familyInfoOpen} className="mt-5 rounded-2xl border border-white/20 bg-white/5 p-5 text-sm leading-7 text-slate-200">
              <h3 className="mb-2 font-bold text-white">How to start a family circle</h3>
              <ol className="list-decimal space-y-1 pl-5"><li>Sign in to your CareSphere account.</li><li>Add or select the person who needs care.</li><li>Open their Family Circle and create a circle.</li><li>Invite trusted relatives and manage their roles.</li></ol>
            </div>
          </div>

          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            {[
              [
                "Invite relatives",
                "Bring trusted family members into the decision.",
              ],
              [
                "Compare together",
                "Save and review potential providers as a group.",
              ],
              [
                "Stay informed",
                "Keep important care information organised.",
              ],
              [
                "Choose confidently",
                "Make a shared decision with better information.",
              ],
            ].map(([title, text]) => (
              <div
                key={title}
                className="rounded-[24px] border border-white/10 bg-white/5 p-6 backdrop-blur"
              >
                <CheckCircle2 className="h-6 w-6 text-[#6EE7D8]" />

                <h3 className="mt-5 text-lg font-bold text-white">
                  {title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ======================================================
          FINAL CTA
      ====================================================== */}

      <section className="bg-white py-20">
        <div className="mx-auto max-w-[1200px] px-5 lg:px-8">
          <div className="overflow-hidden rounded-[34px] bg-gradient-to-br from-[#0F766E] to-[#0A5B69] px-7 py-12 text-center shadow-2xl md:px-14 md:py-16">
            <p className="text-sm font-bold uppercase tracking-[0.15em] text-teal-100">
              Start today
            </p>

            <h2 className="mx-auto mt-3 max-w-3xl text-3xl font-black tracking-tight text-white md:text-5xl">
              Find care that feels right for your family.
            </h2>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-teal-50/90">
              Explore providers, compare your options and make your next
              care decision with greater confidence.
            </p>

            <button
              type="button"
              onClick={() =>
                document
                  .getElementById("find-care")
                  ?.scrollIntoView({ behavior: "smooth" })
              }
              className="mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 font-bold text-[#0F766E] transition hover:bg-slate-50"
            >
              Find care now
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </section>

      {/* ======================================================
          FOOTER
      ====================================================== */}

      <footer className="border-t border-slate-200 bg-[#F8FAFC]">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-6 px-5 py-10 md:flex-row md:items-center md:justify-between lg:px-8">
          <BrandLogo width={220} className="w-fit" />

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-slate-500">
            <a
              href="#find-care"
              className="hover:text-slate-950"
            >
              Find Care
            </a>

            <a
              href="#how-it-works"
              className="hover:text-slate-950"
            >
              How It Works
            </a>

            <a
              href="#families"
              className="hover:text-slate-950"
            >
              Families
            </a>

            <a
              href="#"
              className="hover:text-slate-950"
            >
              Privacy
            </a>
          </div>

          <p className="text-xs text-slate-400">
            © {new Date().getFullYear()} CareSphere UK
          </p>
        </div>
      </footer>
    </main>
  );
}
