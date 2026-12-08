"use client";

import BrandLogo from "../../components/BrandLogo";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Heart,

  Loader2,
  MapPin,
  Phone,
  PoundSterling,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
} from "lucide-react";

import {
  authFetch,
  createLoginUrl,
  getAuthStorage,
  getStoredUser,
  getDashboardPath,
} from "../../lib/auth";
import {
  isFullUkPostcode,
  normalisePostcode,
} from "../../lib/postcode";
import { API_URL } from "../../lib/config";

export default function FindCarePage() {
  const router = useRouter();
  const [showPublicHeader, setShowPublicHeader] = useState(false);
  useEffect(() => {
    const sync = () => {
      const user = getStoredUser();
      setShowPublicHeader(!user || getDashboardPath(user) === '/admin-dashboard');
    };
    sync();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const [providers, setProviders] = useState([]);
  const [familyMode, setFamilyMode] = useState(false);
  const [familyStatus, setFamilyStatus] = useState("loading");
  const [familyCircles, setFamilyCircles] = useState([]);
  const [circleId, setCircleId] = useState("");
  const [shortlist, setShortlist] = useState([]);
  const [shortlistReady, setShortlistReady] = useState(false);
  const [familyError, setFamilyError] = useState("");
  const [familyBusy, setFamilyBusy] = useState(false);
  const [showShortlist, setShowShortlist] = useState(false);
  const activeCircle = familyCircles.find(c => c.id === circleId);
  const familyLogin = () => router.push(createLoginUrl(window.location.pathname + window.location.search));

  useEffect(() => {
    if (!familyMode) return;
    if (!getAuthStorage()) { setFamilyStatus("guest"); return; }
    let cancelled = false;
    (async () => {
      try {
        const response = await authFetch(`${API_URL}/api/family/shortlist/circles/`);
        if (cancelled) return;
        if (!response || response.status === 401) { setFamilyStatus("guest"); return; }
        if (!response.ok) throw new Error("Unable to load your care circles.");
        const data = await response.json();
        if (cancelled) return;
        setFamilyCircles(data);
        setCircleId(data.length === 1 ? data[0].id : "");
        setFamilyStatus("ready");
      } catch (err) { if (!cancelled) { setFamilyStatus("error"); setFamilyError(err.message); } }
    })();
    return () => { cancelled = true; };
  }, [familyMode]);

  useEffect(() => {
    setShortlist([]); setShortlistReady(false); setShowShortlist(false); setEditingShortlistId(null);
    if (!circleId) return;
    let cancelled = false;
    (async () => {
      try {
        const response = await authFetch(`${API_URL}/api/family/shortlist/?care_circle=${encodeURIComponent(circleId)}`);
        if (!response?.ok) throw new Error("Unable to load the shared shortlist.");
        const data = await response.json();
        if (!cancelled) {
          setShortlist(Array.isArray(data) ? data : data.results || []);
          setShortlistReady(true);
        }
      } catch (err) { if (!cancelled) setFamilyError(err.message); }
    })();
    return () => { cancelled = true; };
  }, [circleId]);

  const [editingShortlistId, setEditingShortlistId] = useState(null);
  const [shortlistNote, setShortlistNote] = useState("");
  const changeShortlistEntry = async (item, remove = false) => {
    if (!activeCircle?.can_write || familyBusy || !shortlistReady) return;
    if (remove && !window.confirm("Remove this provider from the shared family shortlist?")) return;
    setFamilyBusy(true); setFamilyError("");
    try {
      const response = await authFetch(`${API_URL}/api/family/shortlist/${item.id}/`, {
        method: remove ? "DELETE" : "PATCH",
        ...(!remove ? {headers: {"Content-Type": "application/json"}, body: JSON.stringify({notes: shortlistNote})} : {})
      });
      if (!response?.ok) throw new Error("Unable to update the shortlist. Please try again.");
      if (remove) setShortlist(items => items.filter(entry => entry.id !== item.id));
      else {
        const updated = await response.json();
        setShortlist(items => items.map(entry => entry.id === item.id ? updated : entry));
      }
      setEditingShortlistId(null);
    } catch (err) { setFamilyError(err.message); }
    finally { setFamilyBusy(false); }
  };

  const addFamilyProvider = async (provider) => {
    if (!activeCircle?.can_write || !shortlistReady || familyBusy) return;
    setFamilyBusy(true); setFamilyError("");
    try {
      const field = provider.source === "cqc_directory" ? "external_provider" : "provider";
      const response = await authFetch(`${API_URL}/api/family/shortlist/`, {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({care_circle: circleId, [field]: provider.id})
      });
      if (!response?.ok) throw new Error("Could not add this provider. It may already be shortlisted or your permissions may have changed.");
      const entry = await response.json();
      setShortlist(items => [entry, ...items]);
    } catch (err) { setFamilyError(err.message); }
    finally { setFamilyBusy(false); }
  };
  const [savedProviders, setSavedProviders] = useState({});

  const [searchTerm, setSearchTerm] = useState("");
  const [locationTerm, setLocationTerm] = useState("");
  const [queryReady, setQueryReady] = useState(false);
  const [queryCorrections, setQueryCorrections] =
    useState([]);
  const [verificationFilter, setVerificationFilter] =
    useState("all");
  const [cqcFilter, setCqcFilter] = useState("all");
  const [fundingFilter, setFundingFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [careTypeFilter, setCareTypeFilter] = useState("");
  const [sortBy, setSortBy] = useState("best_match");
  const [urgentTimeframe, setUrgentTimeframe] = useState("24h");
  const [budget, setBudget] = useState("500");
  const [weeklyHours, setWeeklyHours] = useState("20");
  const [knownPricingOnly, setKnownPricingOnly] = useState(false);
  const validBudget = Number(budget) > 0 && Number(budget) <= 1000000 && Number(weeklyHours) > 0 && Number(weeklyHours) <= 168;
  const [radiusMiles, setRadiusMiles] = useState("25");
  const [distanceSearch, setDistanceSearch] = useState({
    enabled: false,
    origin_postcode: null,
    radius_miles: null,
  });

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [resultCount, setResultCount] = useState(0);
  const [sourceCounts, setSourceCounts] = useState({
    caresphere: 0,
    cqc_directory: 0,
  });

  const [loading, setLoading] = useState(true);
  const [savingProviderId, setSavingProviderId] =
    useState(null);

  const [error, setError] = useState("");
  const [placeChoices, setPlaceChoices] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [message, setMessage] = useState("");

  // Carry a homepage search into the full discovery experience. Reading the
  // browser URL after mount avoids a server/client hydration mismatch.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setFamilyMode(params.get("mode") === "family");
    const query = params.get("q")?.trim();
    const location =
      params.get("origin_postcode")?.trim() ||
      params.get("origin_place")?.trim() ||
      params.get("location")?.trim();
    const radius = params.get("radius_miles")?.trim();
    const sort = params.get("sort")?.trim();

    if (query) {
      setSearchTerm(query);
    }

    if (location) {
      const parts = location.split(", ");
      if (parts.length === 2 && /^osgb/i.test(parts[1])) {
        setSelectedPlace({label: parts[0], value: location});
        setLocationTerm(parts[0]);
      } else setLocationTerm(location);
    }

    if (
      radius &&
      Number.isFinite(Number(radius)) &&
      Number(radius) > 0 &&
      Number(radius) <= 50
    ) {
      setRadiusMiles(radius);
    }

    if (["best_match", "cqc_rating", "distance", "name", "budget", "urgent"].includes(sort)) {
      setSortBy(sort);
    }

    if (sort === "budget") {
      setCareTypeFilter("domiciliary");
      setBudget(params.get("weekly_budget") ?? "500");
      setWeeklyHours(params.get("weekly_hours") ?? "20");
      setKnownPricingOnly(params.get("include_unknown_pricing") === "false");
    } else if (sort === "urgent") {
      setCareTypeFilter(params.get("care_type") || "domiciliary");
      setUrgentTimeframe(["today","24h","48h","7d"].includes(params.get("timeframe")) ? params.get("timeframe") : "24h");
    } else if (params.get("care_type")) setCareTypeFilter(params.get("care_type"));
    setQueryReady(true);
  }, []);

  const isPostcodeSearch = isFullUkPostcode(locationTerm);

  useEffect(() => {
    if (queryReady && sortBy === "distance" && !locationTerm.trim()) {
      setSortBy("best_match");
    }
  }, [queryReady, locationTerm, sortBy]);

  // ======================================================
  // LOAD DISCOVERY RESULTS
  // Public endpoint - login not required. Search and filters run on the
  // backend so the complete CQC index can be queried, not just one page.
  // ======================================================

  useEffect(() => {
    if (!queryReady) {
      return undefined;
    }

    const controller = new AbortController();

    const loadProviders = async () => {
      try {
        setLoading(true);
        setError("");
        setPlaceChoices([]);

        const params = new URLSearchParams({
          page: String(page),
          page_size: "24",
          source: sourceFilter,
          verification: verificationFilter,
          cqc_rating: cqcFilter,
          funding: fundingFilter,
          sort: sortBy,
        });

        if (searchTerm.trim()) {
          params.set("q", searchTerm.trim());
        }

        if (sortBy === "urgent") {
          if (!locationTerm.trim() || !careTypeFilter) throw new Error("Enter a town or postcode and select a care type for urgent care.");
          params.set("timeframe", urgentTimeframe);
        }
        if (sortBy === "budget") {
          if (!validBudget) throw new Error("Enter a positive weekly budget up to £1,000,000 and care hours up to 168.");
          params.set("weekly_budget", budget);
          params.set("weekly_hours", weeklyHours);
          params.set("include_unknown_pricing", String(!knownPricingOnly));
          params.set("care_type", "domiciliary");
        } else if (careTypeFilter) {
          params.set("care_type", careTypeFilter);
        }

        if (isPostcodeSearch) {
          params.set("origin_postcode", normalisePostcode(locationTerm));
          params.set("radius_miles", radiusMiles);
        } else if (locationTerm.trim()) {
          params.set("origin_place", selectedPlace?.label === locationTerm.trim() ? selectedPlace.value : locationTerm.trim());
          params.set("radius_miles", radiusMiles);
        }

        const response = await fetch(
          `${API_URL}/api/care-providers/discovery/?${params.toString()}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          const problem = await response.json().catch(() => ({}));
          if (controller.signal.aborted) return;
          setPlaceChoices(Array.isArray(problem.choices) ? problem.choices : []);
          const detail =
            problem.origin_place ||
            problem.origin_postcode?.[0] ||
            problem.radius_miles?.[0] ||
            problem.sort?.[0] ||
            problem.urgent || problem.timeframe || problem.budget || problem.care_type || problem.detail;
          throw new Error(detail || "Unable to load care providers.");
        }

        const data = await response.json();
        if (controller.signal.aborted) return;

        setProviders(
          Array.isArray(data.results)
            ? data.results
            : []
        );
        setResultCount(Number(data.count) || 0);
        setTotalPages(Number(data.total_pages) || 0);
        setSourceCounts({
          caresphere:
            Number(data.source_counts?.caresphere) || 0,
          cqc_directory:
            Number(data.source_counts?.cqc_directory) || 0,
        });
        setQueryCorrections(
          Array.isArray(data.query_corrections)
            ? data.query_corrections
            : []
        );
        setDistanceSearch(
          data.distance_search || {
            enabled: false,
            origin_postcode: null,
            radius_miles: null,
          }
        );
      } catch (err) {
        if (err.name === "AbortError") {
          return;
        }

        if (controller.signal.aborted) return;
        // Expected search validation errors belong in the inline message, not the development overlay.

        setError(
          err instanceof TypeError
            ? "We couldn't load care providers. Please make sure the CareSphere backend is running."
            : err.message || "We couldn't load care providers. Please try again."
        );
        setProviders([]);
        setResultCount(0);
        setTotalPages(0);
        setSourceCounts({
          caresphere: 0,
          cqc_directory: 0,
        });
        setQueryCorrections([]);
        setDistanceSearch({
          enabled: false,
          origin_postcode: null,
          radius_miles: null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    const debounce = window.setTimeout(
      loadProviders,
      locationTerm.trim() ? 700 : searchTerm.trim() ? 300 : 0
    );

    return () => {
      window.clearTimeout(debounce);
      controller.abort();
    };
  }, [
    queryReady,
    searchTerm,
    verificationFilter,
    cqcFilter,
    fundingFilter,
    sourceFilter,
    careTypeFilter,
    locationTerm,
    isPostcodeSearch,
    selectedPlace,
    radiusMiles,
    sortBy,
    budget, weeklyHours, knownPricingOnly, validBudget, urgentTimeframe,
    page,
  ]);

  useEffect(() => {
    setPage(1);
  }, [
    searchTerm,
    verificationFilter,
    cqcFilter,
    fundingFilter,
    sourceFilter,
    careTypeFilter,
    locationTerm,
    radiusMiles,
    sortBy,
    budget, weeklyHours, knownPricingOnly, urgentTimeframe,
  ]);

  // ======================================================
  // LOAD SAVED PROVIDER STATUS
  // ======================================================

  useEffect(() => {
    const loadSavedProviders = async () => {
      const storage = getAuthStorage();

      // Find Care is public.
      // If no user is logged in, simply don't load saved status.
      if (!storage) {
        return;
      }

      try {
        const response = await authFetch(
          `${API_URL}/api/family/saved-providers/`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
            },
          }
        );

        if (!response) {
          return;
        }

        if (response.status === 401) {
          return;
        }

        if (!response.ok) {
          console.error(
            "Saved providers request failed:",
            response.status
          );
          return;
        }

        const data = await response.json();

        const items = Array.isArray(data)
          ? data
          : Array.isArray(data.results)
          ? data.results
          : [];

        const savedMap = {};

        items.forEach((item) => {
          if (item?.provider?.id) {
            savedMap[item.provider.id] =
              item.id;
          }
        });

        setSavedProviders(savedMap);
      } catch (err) {
        console.error(
          "Unable to load saved provider status:",
          err
        );
      }
    };

    loadSavedProviders();
  }, []);

  // ======================================================
  // REQUIRE LOGIN
  // ======================================================

  const requireLogin = () => {
    router.push(
      createLoginUrl("/find-care")
    );
  };

  // ======================================================
  // SAVE PROVIDER
  // ======================================================

  const handleSaveProvider = async (
    providerId
  ) => {
    setError("");
    setMessage("");

    if (!getAuthStorage()) {
      requireLogin();
      return;
    }

    try {
      setSavingProviderId(providerId);

      const response = await authFetch(
        `${API_URL}/api/family/saved-providers/`,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            provider_id: providerId,
            notes: "",
          }),
        }
      );

      if (!response) {
        requireLogin();
        return;
      }

      if (response.status === 401) {
        requireLogin();
        return;
      }

      const data =
        await response.json();

      if (!response.ok) {
        if (data?.provider_id) {
          throw new Error(
            Array.isArray(
              data.provider_id
            )
              ? data.provider_id[0]
              : data.provider_id
          );
        }

        if (data?.non_field_errors) {
          throw new Error(
            Array.isArray(
              data.non_field_errors
            )
              ? data.non_field_errors[0]
              : data.non_field_errors
          );
        }

        throw new Error(
          data?.detail ||
            "Unable to save this provider."
        );
      }

      setSavedProviders(
        (current) => ({
          ...current,
          [providerId]: data.id,
        })
      );

      setMessage(
        "Provider added to your shortlist."
      );
    } catch (err) {
      console.error(
        "Save provider error:",
        err
      );

      setError(
        err.message ||
          "We couldn't save this provider."
      );
    } finally {
      setSavingProviderId(null);
    }
  };

  // ======================================================
  // REMOVE PROVIDER
  // ======================================================

  const handleRemoveProvider = async (
    providerId
  ) => {
    const savedId =
      savedProviders[providerId];

    if (!getAuthStorage()) {
      requireLogin();
      return;
    }

    if (!savedId) {
      return;
    }

    setError("");
    setMessage("");

    try {
      setSavingProviderId(providerId);

      const response = await authFetch(
        `${API_URL}/api/family/saved-providers/${savedId}/`,
        {
          method: "DELETE",
        }
      );

      if (!response) {
        requireLogin();
        return;
      }

      if (response.status === 401) {
        requireLogin();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to remove this provider."
        );
      }

      setSavedProviders(
        (current) => {
          const next = {
            ...current,
          };

          delete next[providerId];

          return next;
        }
      );

      setMessage(
        "Provider removed from your shortlist."
      );
    } catch (err) {
      console.error(
        "Remove saved provider error:",
        err
      );

      setError(
        err.message ||
          "We couldn't remove this provider."
      );
    } finally {
      setSavingProviderId(null);
    }
  };

  // ======================================================
  // TOGGLE SAVE
  // ======================================================

  const handleToggleSaved = (
    providerId
  ) => {
    if (
      savedProviders[providerId]
    ) {
      handleRemoveProvider(
        providerId
      );
    } else {
      handleSaveProvider(
        providerId
      );
    }
  };

  // ======================================================
  // PRICE FORMAT
  // ======================================================

  const formatPrice = (value) => {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return null;
    }

    const number = Number(value);

    if (Number.isNaN(number)) {
      return value;
    }

    return new Intl.NumberFormat(
      "en-GB",
      {
        style: "currency",
        currency: "GBP",
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }
    ).format(number);
  };

  // ======================================================
  // CQC STYLING
  // ======================================================

  const getCqcClasses = (rating) => ({
    "outstanding": "bg-teal-100 text-teal-900",
    "good": "bg-emerald-50 text-emerald-700",
    "requires improvement": "bg-amber-100 text-amber-900",
    "inadequate": "bg-red-100 text-red-800",
  })[String(rating || "").trim().toLowerCase()] || "bg-slate-100 text-slate-600";

  // ======================================================
  // CLEAR FILTERS
  // ======================================================

  const clearFilters = () => {
    setSearchTerm("");
    setLocationTerm("");
    setVerificationFilter("all");
    setCqcFilter("all");
    setFundingFilter("all");
    setSourceFilter("all");
    setCareTypeFilter("");
    setSortBy("best_match");
    setRadiusMiles("25");
    setBudget("500"); setWeeklyHours("20"); setKnownPricingOnly(false); setUrgentTimeframe("24h");
    setPage(1);
  };

  return (
    <main className="cs-page text-slate-950">

      {/* HEADER */}

      {showPublicHeader && (
      <header className="cs-header border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-4 lg:px-8">

          <BrandLogo width={220} className="" />

          <div className="flex items-center gap-3">

            <Link
              href="/saved-providers"
              className="cs-action-secondary hidden rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-[#0F766E]/40 hover:bg-teal-50 sm:inline-flex"
            >
              <Heart className="mr-2 h-4 w-4" />
              Saved providers
            </Link>

            <Link
              href="/dashboard"
              className="cs-action-secondary inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-700 transition hover:border-[#0F766E]/40 hover:bg-teal-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Dashboard
            </Link>

          </div>
        </div>
      </header>
      )}

      {/* HERO */}

      <section className="relative overflow-hidden bg-[#043C36]">
        <div aria-hidden="true" className="absolute -right-32 -top-44 h-[34rem] w-[34rem] rounded-full bg-[#16A89D]/20 blur-3xl" />
        <div aria-hidden="true" className="absolute bottom-0 left-1/3 h-48 w-80 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="relative mx-auto max-w-[1500px] px-5 py-14 lg:px-8 lg:py-20">

          <div className="max-w-4xl">

            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-4 py-2 text-sm font-semibold text-[#6EE7D8]">
              <Search className="h-4 w-4" />
              {familyMode ? "Family Choice" : "Find care across the UK"}
            </div>

            <h1 className="mt-5 max-w-4xl text-4xl font-black tracking-[-0.035em] text-white md:text-6xl lg:text-7xl">
              {familyMode ? "Find care together" : "Find trusted care"}
              <span className="block text-[#6EE7D8]">{familyMode ? "as a family." : "near you."}</span>
            </h1>

            <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
              {familyMode ? "Explore care providers for your family. Results use standard discovery ranking; family preferences are not yet applied." : "Compare regulated providers, understand why they match and request care with confidence."}
            </p>

          </div>

          {familyMode && <div className="mt-5 max-w-2xl rounded-2xl border border-white/20 bg-white/10 p-5 text-sm text-white">
            <p className="font-semibold">Your Family Care Circle</p>
            {familyStatus === "loading" && <p className="mt-2">Loading your circles…</p>}
            {familyStatus === "guest" && <div className="mt-2"><p>Sign in to shortlist providers with your family.</p><button onClick={familyLogin} className="mt-3 font-semibold text-[#6EE7D8] underline">Sign in</button> <Link href="/register" className="ml-4 text-[#6EE7D8] underline">Register</Link></div>}
            {familyStatus === "ready" && familyCircles.length === 0 && <div className="mt-2"><p>Create a care recipient and join or create their Family Care Circle.</p><Link href="/dashboard" className="mt-3 inline-flex font-semibold text-[#6EE7D8] underline">Open dashboard</Link></div>}
            {familyStatus === "ready" && familyCircles.length > 0 && <>
              <label className="mt-3 block">Care recipient and circle
                <select disabled={familyBusy} value={circleId} onChange={e => {setCircleId(e.target.value);setFamilyError("");}} className="mt-2 w-full rounded-xl bg-white p-3 text-slate-900">
                  <option value="">Select a care circle</option>
                  {familyCircles.map(c => <option key={c.id} value={c.id}>{c.service_user_name} — {c.name}</option>)}
                </select>
              </label>
              {activeCircle && <div className="mt-3"><p>{activeCircle.can_write ? "You can add providers to this shared shortlist." : "You have read-only access to this shortlist."}</p>
                <button disabled={!shortlistReady} onClick={() => setShowShortlist(v => !v)} className="mt-3 rounded-xl bg-white px-4 py-2 font-bold text-teal-900 disabled:opacity-50">{showShortlist ? "Hide" : "View"} shared shortlist ({shortlistReady ? shortlist.length : "…"})</button>
                 <Link href={"/family-shortlist?care_circle="+encodeURIComponent(circleId)} className="mt-3 ml-3 inline-block rounded-xl border border-teal-200 px-4 py-2 font-bold text-white">Compare providers</Link>
                  {showShortlist && <div className="mt-4 space-y-3">{shortlist.length === 0 ? <p>No providers shortlisted yet.</p> : shortlist.map(item => {
                   const p = item.provider_details;
                   const rating = String(p.cqc_rating || "").toLowerCase();
                   const ratingStyle = rating === "outstanding" ? "bg-teal-100 text-teal-900" : rating === "good" ? "bg-green-100 text-green-900" : rating === "requires improvement" ? "bg-amber-100 text-amber-900" : rating === "inadequate" ? "bg-red-100 text-red-900" : "bg-slate-100 text-slate-700";
                   const safeUrl = value => { try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) ? url.href : null; } catch { return null; } };
                   return <div key={item.id} className="rounded-xl bg-white p-4 text-slate-800">
                     <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-bold">{p.name}</p><span className={`rounded-full px-3 py-1 text-xs font-semibold ${ratingStyle}`}>{p.cqc_rating || "Rating unavailable"}</span></div>
                     <p className="mt-1 text-sm text-slate-600">{p.postcode}</p>
                     <p className="mt-2 text-sm">{p.hourly_rate_min != null && Number(p.hourly_rate_min) > 0 ? `From £${p.hourly_rate_min}/hour` : "Pricing not available"}</p>
                     <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold text-teal-800">
                       {safeUrl(p.cqc_url) && <a href={safeUrl(p.cqc_url)} target="_blank" rel="noopener noreferrer" className="underline">CQC profile</a>}
                       {safeUrl(p.website) && <a href={safeUrl(p.website)} target="_blank" rel="noopener noreferrer" className="underline">Provider website</a>}
                       {p.phone && <span>{p.phone}</span>}
                     </div>
                     <div className="mt-3 border-t border-slate-200 pt-3">
                       <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Family notes</p>
                       {editingShortlistId === item.id && activeCircle.can_write ? <div className="mt-2">
                         <textarea aria-label="Family notes" value={shortlistNote} onChange={e => setShortlistNote(e.target.value)} disabled={familyBusy} rows={3} className="w-full rounded-lg border border-slate-300 p-2 text-sm" />
                         <div className="mt-2 flex gap-3"><button disabled={familyBusy} onClick={() => changeShortlistEntry(item)} className="rounded-lg bg-teal-700 px-3 py-2 text-sm font-bold text-white">Save notes</button><button disabled={familyBusy} onClick={() => setEditingShortlistId(null)} className="text-sm font-semibold">Cancel</button></div>
                       </div> : <p className="mt-1 whitespace-pre-wrap break-words text-sm">{item.notes || "No family notes yet."}</p>}
                     </div>
                     {activeCircle.can_write && <div className="mt-3 flex flex-wrap gap-4 text-sm font-semibold"><button disabled={familyBusy} onClick={() => {setEditingShortlistId(item.id); setShortlistNote(item.notes || "");}} className="text-teal-800 underline">Edit notes</button><button disabled={familyBusy} onClick={() => changeShortlistEntry(item, true)} className="text-red-700 underline">Remove provider</button></div>}
                   </div>;
                 })}</div>}
              </div>}
            </>}
            {familyError && <p role="alert" className="mt-3 rounded-lg bg-white p-2 text-red-800">{familyError}</p>}
          </div>}
          <div className="mt-9 grid max-w-5xl gap-3 rounded-[24px] border border-white/10 bg-white/10 p-3 shadow-2xl backdrop-blur md:grid-cols-[1fr_0.85fr]">

            <div className="relative">

              <Search className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                type="text"
                value={searchTerm}
                onChange={(event) =>
                  setSearchTerm(
                    event.target.value
                  )
                }
                placeholder="Care need, specialism or provider name..."
                className="cs-input w-full bg-white py-4 pl-14 pr-5 outline-none"
              />

            </div>

            <div className="relative">

              <MapPin className="absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />

              <input
                type="text"
                value={locationTerm}
                onChange={(event) =>
                  setLocationTerm(
                    event.target.value
                  )
                }
                placeholder="Town or full postcode, e.g. WD17 1NA"
                className="cs-input w-full bg-white py-4 pl-14 pr-5 outline-none"
              />

            </div>

          </div>

        </div>
      </section>

      {/* CONTENT */}

      <div className="mx-auto max-w-[1500px] px-5 py-10 lg:px-8">

        {message && (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm font-semibold text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            {message}
          </div>
        )}

        {error && (
          <div className={`mb-6 rounded-2xl border px-5 py-4 text-sm font-semibold ${placeChoices.length ? "border-teal-200 bg-teal-50 text-slate-800" : "border-red-200 bg-red-50 text-red-700"}`}>
            {placeChoices.length ? `Which ${locationTerm.trim()} do you mean? Select a location below.` : error}
            {placeChoices.map(place => <button key={place.os_id} type="button" className="mt-2 block w-full rounded-xl border border-teal-200 bg-white px-4 py-3 text-left text-slate-800 hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600" onClick={() => { const label = [place.name, place.local_authority, place.postcode_district].filter(Boolean).join(", "); setSelectedPlace({label, value: `${place.name}, ${place.os_id}`}); setLocationTerm(label); }}>{place.name} — {place.local_authority} {place.postcode_district}</button>)}
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[280px_minmax(0,1fr)]">

          {/* FILTERS */}

          <aside>
            <div className="cs-surface sticky top-24 p-6">

              <div className="flex items-center gap-3">

                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#0F766E]">
                  <SlidersHorizontal className="h-5 w-5" />
                </div>

                <div>
                  <h2 className="font-black">
                    Filters
                  </h2>

                  <p className="text-xs text-slate-500">
                    Refine your care search
                  </p>
                </div>

              </div>

              <div className="mt-7">

                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Directory source
                </label>

                <select
                  value={sourceFilter}
                  onChange={(event) =>
                    setSourceFilter(
                      event.target.value
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="all">
                    All sources
                  </option>

                  <option value="caresphere">
                    CareSphere providers
                  </option>

                  <option value="cqc_directory">
                    CQC directory
                  </option>
                </select>

              </div>

              <div className="mt-5">

                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Sort results
                </label>

                <select
                  value={sortBy}
                  onChange={(event) => { setSortBy(event.target.value); if (event.target.value === "budget" || (event.target.value === "urgent" && !careTypeFilter)) setCareTypeFilter("domiciliary"); }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="best_match">
                    Best match
                  </option>

                  <option value="cqc_rating">
                    CQC rating
                  </option>

                  <option value="distance" disabled={!locationTerm.trim()}>
                    Nearest first
                  </option>

                  <option value="budget">Budget friendly</option>
                  <option value="urgent">Urgent care</option>
                  <option value="name">
                    Provider name
                  </option>
                </select>

              </div>

              {sortBy === "urgent" && <div className="mt-5 space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-3"><label className="block text-sm font-bold">When is care needed?<select value={urgentTimeframe} onChange={e => { const value = e.target.value; setUrgentTimeframe(value); const url = new URL(window.location.href); url.searchParams.set("timeframe", value); window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash); }} className="mt-2 w-full rounded-lg border border-slate-200 bg-white p-2"><option value="today">Today</option><option value="24h">Within 24 hours</option><option value="48h">Within 48 hours</option><option value="7d">Within 7 days</option></select></label><p className="text-xs text-slate-700">Enter a location and care type. For life-threatening medical emergencies, call 999.</p></div>}
              {sortBy === "budget" && <div className="mt-5 space-y-3 rounded-xl border border-teal-200 bg-teal-50 p-3">
                <label className="block text-sm font-bold">Weekly budget (£)<input type="number" min="1" max="1000000" value={budget} onChange={e => setBudget(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2" /></label>
                <label className="block text-sm font-bold">Weekly care hours<input type="number" min="1" max="168" step="0.5" value={weeklyHours} onChange={e => setWeeklyHours(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white p-2" /></label>
                <p className="text-sm text-teal-900">Affordable hourly rate: <strong>{validBudget ? formatPrice(Number(budget)/Number(weeklyHours)) : "—"}</strong></p>
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={knownPricingOnly} onChange={e => setKnownPricingOnly(e.target.checked)} className="mt-1 accent-teal-700" /> Hide providers with unknown pricing</label>
                <p className="text-xs text-slate-600">Hourly domiciliary care only. Estimates are not quotations.</p>
              </div>}
              <div className="mt-5">

                <div className="mb-3 flex items-center justify-between gap-3">
                  <label className="block text-sm font-bold text-slate-700">
                    Search radius
                  </label>

                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                    {radiusMiles} miles
                  </span>
                </div>

                <input
                  type="range"
                  min="1"
                  max="50"
                  value={radiusMiles}
                  onChange={(event) => setRadiusMiles(event.target.value)}
                  disabled={!locationTerm.trim()}
                  className="w-full accent-[#0F766E] disabled:cursor-not-allowed disabled:opacity-40"
                />

                <p className="mt-2 text-xs leading-5 text-slate-500">
                  {isPostcodeSearch
                    ? `Using ${normalisePostcode(locationTerm)} as the centre.`
                    : locationTerm.trim() ? "Using the settlement centre for approximate distances." : "Enter a town or full postcode to use distance and radius."}
                </p>

              </div>

              <div className="mt-5">

                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Care type
                </label>

                <select
                  value={careTypeFilter}
                  disabled={sortBy === "budget"}
                  onChange={(event) =>
                    setCareTypeFilter(
                      event.target.value
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="" disabled={sortBy === "urgent"}>
                    All care types
                  </option>

                  <option value="domiciliary">
                    Domiciliary care
                  </option>

                  <option value="residential">
                    Residential care
                  </option>

                  <option value="nursing">
                    Nursing care
                  </option>

                  <option value="specialist">
                    Specialist care
                  </option>

                  <option value="live_in">
                    Live-in care
                  </option>

                  <option value="respite">
                    Respite care
                  </option>

                  <option value="day_care">
                    Day care
                  </option>
                </select>

              </div>

              <div className="mt-5">

                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Provider verification
                </label>

                <select
                  value={
                    verificationFilter
                  }
                  onChange={(event) =>
                    setVerificationFilter(
                      event.target.value
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="all">
                    All providers
                  </option>

                  <option value="verified">
                    CareSphere verified
                  </option>

                  <option value="cqc">
                    CQC registered
                  </option>

                  <option value="unverified">
                    CareSphere unverified
                  </option>
                </select>

              </div>

              <div className="mt-5">

                <label className="mb-2 block text-sm font-bold text-slate-700">
                  CQC rating
                </label>

                <select
                  value={cqcFilter}
                  onChange={(event) =>
                    setCqcFilter(
                      event.target.value
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="all">
                    All ratings
                  </option>

                  <option value="outstanding">
                    Outstanding
                  </option>

                  <option value="good">
                    Good
                  </option>

                  <option value="requires_improvement">
                    Requires Improvement
                  </option>

                  <option value="inadequate">
                    Inadequate
                  </option>
                </select>

              </div>

              <div className="mt-5">

                <label className="mb-2 block text-sm font-bold text-slate-700">
                  Funding
                </label>

                <select
                  value={fundingFilter}
                  onChange={(event) =>
                    setFundingFilter(
                      event.target.value
                    )
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-[#0F766E]"
                >
                  <option value="all">
                    All funding
                  </option>

                  <option value="nhs">
                    NHS funding
                  </option>

                  <option value="local_authority">
                    Local authority
                  </option>

                  <option value="private">
                    Private pay
                  </option>
                </select>

              </div>

              <button
                type="button"
                onClick={clearFilters}
                className="cs-action-secondary mt-6 w-full rounded-xl border border-slate-200 py-3 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
              >
                Clear filters
              </button>

            </div>
          </aside>

          {/* RESULTS */}

          <section>

            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">

              <div>

                <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#0F766E]">
                  Care providers
                </p>

                <h2 className="mt-2 text-3xl font-black tracking-tight">
                  Providers matching your needs
                </h2>

              </div>

              {!loading && (
                <div className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-500">
                  {resultCount} found
                </div>
              )}

            </div>

            {!loading && queryCorrections.length > 0 && (
              <div className="mb-6 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
                Showing matches for{" "}
                <span className="font-bold">
                  {queryCorrections
                    .map((correction) => correction.to)
                    .join(", ")}
                </span>
                .
              </div>
            )}

            {!loading && distanceSearch.enabled && (
              <div className="mb-6 rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm leading-6 text-blue-950">
                Showing providers within{" "}
                <span className="font-bold">
                  {distanceSearch.radius_miles} miles of{" "}
                  {distanceSearch.origin_place || distanceSearch.origin_postcode}
                </span>
                . Distances are approximate straight-line distances between
                location centres, not driving distances.
              </div>
            )}

            {!loading && resultCount > 0 && (
              <div className="mb-6">
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="rounded-full bg-teal-50 px-3 py-1.5 text-teal-700">
                    {sourceCounts.caresphere} CareSphere
                  </span>

                  <span className="rounded-full bg-blue-50 px-3 py-1.5 text-blue-700">
                    {sourceCounts.cqc_directory} CQC directory
                  </span>
                </div>

                {sortBy === "best_match" && (
                  <div className="mt-4 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm leading-6 text-teal-950">
                    <span className="font-bold">
                      How best match works:
                    </span>{" "}
                    care needs come first, followed by{" "}
                    {distanceSearch.enabled ? "distance" : "location"}, available
                    CQC quality information and trusted registration. A provider
                    is not marked down when no CQC rating is available.
                  </div>
                )}

                {sourceCounts.cqc_directory > 0 && (
                  <p className="mt-3 text-xs leading-5 text-slate-500">
                    Contains public Care Quality Commission information used under the{" "}
                    <a
                      href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#0F766E] underline"
                    >
                      Open Government Licence
                    </a>
                    . Check each CQC profile for the latest details.
                  </p>
                )}

                {distanceSearch.enabled && (
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Postcode coordinates supplied by{" "}
                    <a
                      href="https://postcodes.io/"
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-[#0F766E] underline"
                    >
                      Postcodes.io
                    </a>
                    , using Ordnance Survey and Office for National Statistics
                    open data.
                  </p>
                )}
              </div>
            )}

            {sortBy === "urgent" && !loading && !error && !providers.some(p => p.urgent_availability?.status === "slots_listed") && <p className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No listed availability on this page. Contact suitable providers directly to confirm short-notice care.</p>}
            {sortBy === "budget" && !loading && !error && !providers.some(p => p.affordability?.status === "within_budget") && <p className="mb-5 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">No providers with estimated within-budget pricing on this page. {knownPricingOnly ? "Turn off the unknown pricing filter to explore directory providers." : "Contact providers for a quotation."}</p>}
            {loading && (
              <div className="rounded-[28px] border border-slate-200 bg-white px-6 py-20 text-center">

                <Loader2 className="mx-auto h-10 w-10 animate-spin text-[#0F766E]" />

                <p className="mt-4 font-semibold text-slate-500">
                  Finding care providers...
                </p>

              </div>
            )}

            {!loading &&
              providers.length ===
                0 && (
                <div className="rounded-[28px] border border-dashed border-slate-300 bg-white px-6 py-16 text-center">

                  <Search className="mx-auto h-9 w-9 text-slate-300" />

                  <h3 className="mt-5 text-xl font-black">
                    No providers found
                  </h3>

                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
                    Try changing your
                    search or removing
                    some filters.
                  </p>

                  <button
                    type="button"
                    onClick={
                      clearFilters
                    }
                    className="cs-action-primary mt-6 rounded-xl bg-[#0F766E] px-5 py-3 text-sm font-bold text-white"
                  >
                    Clear filters
                  </button>

                </div>
              )}

            {!loading &&
              providers.length >
                0 && (
                <>
                <div className="grid gap-6 xl:grid-cols-2">

                  {providers.map(
                    (provider) => {
                      const isExternal =
                        provider.source ===
                        "cqc_directory";

                      const isSaved =
                        Boolean(
                          savedProviders[
                            provider.id
                          ]
                        );

                      const minRate =
                        formatPrice(
                          provider.hourly_rate_min
                        );

                      const maxRate =
                        formatPrice(
                          provider.hourly_rate_max
                        );

                      const displayServices =
                        isExternal &&
                        Array.isArray(
                          provider.service_types
                        )
                          ? provider.service_types
                          : Array.isArray(
                              provider.care_types
                            )
                          ? provider.care_types
                          : [];

                      return (
                        <article
                          key={
                            provider.id
                          }
                          className="cs-card cs-enter overflow-hidden"
                        >

                          <div className="p-6">

                            <div className="flex items-start justify-between gap-4">

                              <div className="flex min-w-0 items-start gap-4">

                                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0F766E] to-[#2563EB] text-white">
                                  <Building2 className="h-7 w-7" />
                                </div>

                                <div className="min-w-0">

                                  <h3 className="truncate text-xl font-black">
                                    {
                                      provider.company_name
                                    }
                                  </h3>

                                  <div className="mt-2 flex flex-wrap gap-2">

                                    {isExternal && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                                        <ShieldCheck className="h-3.5 w-3.5" />
                                        CQC directory
                                      </span>
                                    )}

                                    {provider.is_verified && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                                        <BadgeCheck className="h-3.5 w-3.5" />
                                        Verified
                                      </span>
                                    )}

                                    {provider.cqc_rating && (
                                      <span
                                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${getCqcClasses(
                                          provider.cqc_rating
                                        )}`}
                                      >
                                        <Star className="h-3.5 w-3.5" />
                                        {
                                          provider.cqc_rating
                                        }
                                      </span>
                                    )}

                                  </div>

                                </div>

                              </div>

                              {provider.can_save && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleSaved(
                                      provider.id
                                    )
                                  }
                                  disabled={
                                    savingProviderId ===
                                    provider.id
                                  }
                                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
                                    isSaved
                                      ? "border-rose-200 bg-rose-50 text-rose-600"
                                      : "border-slate-200 text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                                  }`}
                                  title={
                                    isSaved
                                      ? "Remove from saved providers"
                                      : "Save provider"
                                  }
                                >

                                  {savingProviderId ===
                                  provider.id ? (
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                  ) : (
                                    <Heart
                                      className={`h-5 w-5 ${
                                        isSaved
                                          ? "fill-current"
                                          : ""
                                      }`}
                                    />
                                  )}

                                </button>
                              )}

                            </div>

                            <div className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4">

                              {provider.distance_miles !== null &&
                                provider.distance_miles !== undefined && (
                                  <div className="flex items-center gap-3 text-sm font-bold text-[#0F766E]">
                                    <MapPin className="h-4 w-4" />
                                    <span>
                                      {Number(provider.distance_miles).toFixed(1)} miles away
                                    </span>
                                  </div>
                                )}

                              <div className="flex items-center gap-3 text-sm text-slate-600">

                                <MapPin className="h-4 w-4 text-[#0F766E]" />

                                <span>
                                  {[
                                    provider.city,
                                    provider.county,
                                    provider.postcode,
                                  ]
                                    .filter(
                                      Boolean
                                    )
                                    .join(
                                      ", "
                                    )}
                                </span>

                              </div>

                              <div className="flex items-center gap-3 text-sm text-slate-600">

                                <PoundSterling className="h-4 w-4 text-[#0F766E]" />

                                <span>
                                  {minRate &&
                                  maxRate
                                    ? `${minRate} – ${maxRate} per hour`
                                    : minRate
                                    ? `From ${minRate} per hour`
                                    : "Contact provider for pricing"}
                                </span>

                              </div>

                              {!provider.urgent_availability && (<div className="flex items-center gap-3 text-sm text-slate-600">

                                <ShieldCheck className="h-4 w-4 text-[#0F766E]" />

                                <span>
                                  {provider.availability_status ===
                                  "available"
                                    ? "Currently accepting clients"
                                    : provider.availability_status ===
                                      "limited"
                                    ? "Limited availability"
                                    : provider.availability_status ===
                                      "full"
                                    ? "Currently full"
                                    : provider.availability_status ===
                                      "unknown"
                                    ? "Check availability with provider"
                                    : "Not accepting new clients"}
                                </span>

                              </div>)}

                            </div>

                            {provider.urgent_availability && <div className={`mt-4 rounded-xl border p-3 text-sm ${provider.urgent_availability.status === "slots_listed" ? "border-teal-200 bg-teal-50 text-teal-900" : "border-amber-200 bg-amber-50 text-amber-900"}`}><p className="flex items-center gap-2 font-semibold">{provider.urgent_availability.status === "slots_listed" ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <Clock className="h-4 w-4 shrink-0" />}{provider.urgent_availability.status === "slots_listed" ? "Available slots listed" : "Availability unconfirmed"}</p>{provider.urgent_availability.earliest_start && <p className="mt-1">Earliest listed start: {new Date(provider.urgent_availability.earliest_start).toLocaleString("en-GB", {timeZone:"Europe/London"})}</p>}<p className="mt-1 text-xs">Contact provider to confirm suitability and short-notice availability.</p></div>}
                            {provider.affordability && <div className="mt-4 rounded-xl border border-teal-100 bg-teal-50 p-3 text-sm text-slate-800"><p className="font-bold">{({within_budget:"Estimated within budget",above_budget:"Estimated above budget",quote_required:"Quotation required",pricing_unknown:"Pricing not available"})[provider.affordability.status]}</p>{provider.affordability.weekly_cost_min != null && <p>Estimated weekly cost: {formatPrice(provider.affordability.weekly_cost_min)}{provider.affordability.weekly_cost_max != null ? " – " + formatPrice(provider.affordability.weekly_cost_max) : " minimum"}</p>}<p className="mt-1 text-xs">Confirm final fees with provider.</p></div>}
                            {Array.isArray(provider.match_reasons) &&
                              provider.match_reasons.length > 0 && (
                                <div className="mt-5">

                                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                                    Why this matches
                                  </p>

                                  <div className="mt-3 flex flex-wrap gap-2">
                                    {provider.match_reasons
                                      .slice(0, 4)
                                      .map((reason) => (
                                        <span
                                          key={reason}
                                          className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800"
                                        >
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                          {reason}
                                        </span>
                                      ))}
                                  </div>

                                </div>
                              )}

                            {displayServices.length > 0 && (
                                <div className="mt-5">

                                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-400">
                                    Care services
                                  </p>

                                  <div className="mt-3 flex flex-wrap gap-2">

                                    {displayServices
                                      .slice(
                                        0,
                                        4
                                      )
                                      .map(
                                        (
                                          careType
                                        ) => (
                                          <span
                                            key={
                                              careType
                                            }
                                            className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold capitalize text-slate-600"
                                          >
                                            {String(
                                              careType
                                            ).replaceAll(
                                              "_",
                                              " "
                                            )}
                                          </span>
                                        )
                                      )}

                                  </div>

                                </div>
                              )}

                            <div className="mt-5 flex flex-wrap gap-2">

                              {provider.accepts_nhs_funding && (
                                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                  NHS funding
                                </span>
                              )}

                              {provider.accepts_local_authority_funding && (
                                <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                                  Local authority
                                </span>
                              )}

                              {provider.accepts_private_pay && (
                                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                                  Private pay
                                </span>
                              )}

                            </div>

                            {familyMode && <div className="mt-5">
                              <button type="button" disabled={familyStatus !== "guest" && (!activeCircle?.can_write || !shortlistReady || familyBusy || shortlist.some(item => String(isExternal ? item.external_provider : item.provider) === String(provider.id)))} onClick={() => familyStatus === "guest" ? familyLogin() : addFamilyProvider(provider)} className="w-full rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-bold text-teal-900 disabled:opacity-50">
                                {familyStatus === "guest" ? "Sign in to shortlist" : shortlist.some(item => String(isExternal ? item.external_provider : item.provider) === String(provider.id)) ? "Added to family shortlist" : "Add to family shortlist"}
                              </button>
                            </div>}
                            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-5">

                              {provider.phone ? (
                                <a
                                  href={`tel:${provider.phone}`}
                                  className={sortBy === "urgent" ? "cs-action-primary flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0D655F] order-last" : "cs-action-secondary flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50"}
                                >
                                  <Phone className="h-4 w-4" />
                                  {sortBy === "urgent" ? "Call provider" : "Call"}
                                </a>
                              ) : (
                                <div />
                              )}

                              {isExternal ? (
                                <a
                                  href={provider.external_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={sortBy === "urgent" && provider.phone ? "cs-action-secondary flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50" : "cs-action-primary flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0D655F]"}
                                >
                                  View on CQC
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              ) : (
                                <Link
                                  href={`/providers/${provider.id}`}
                                  className={sortBy === "urgent" && provider.phone ? "cs-action-secondary flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50" : "cs-action-primary flex items-center justify-center gap-2 rounded-xl bg-[#0F766E] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#0D655F]"}
                                >
                                  View provider
                                  <ArrowRight className="h-4 w-4" />
                                </Link>
                              )}

                            </div>

                          </div>

                        </article>
                      );
                    }
                  )}

                </div>

                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setPage((current) =>
                          Math.max(1, current - 1)
                        )
                      }
                      disabled={page <= 1}
                      className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>

                    <span className="text-sm font-semibold text-slate-500">
                      Page {page} of {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setPage((current) =>
                          Math.min(
                            totalPages,
                            current + 1
                          )
                        )
                      }
                      disabled={page >= totalPages}
                      className="rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                )}
                </>
              )}

          </section>

        </div>

      </div>

    </main>
  );
}
