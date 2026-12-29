"use client";
/* eslint-disable @next/next/no-img-element */
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  CarFront,
  Heart,
  SlidersHorizontal,
  Search,
  X,
  Menu,
  MapPin,
  Gauge,
  Fuel,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Check,
  Plus,
  LogOut,
  LayoutDashboard,
  Users,
  CalendarDays,
  MessageSquare,
  ImagePlus,
  Pencil,
  Archive,
  ShieldCheck,
  Scale,
  Sparkles,
  CircleUserRound,
  CircleAlert,
  Trash2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  requestSchema,
  dollars,
  monthlyPayment,
  states,
} from "@/lib/validation";

type Vehicle = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  trim: string;
  year: number;
  price: number;
  mileage: number;
  mpg: number | null;
  transmission: string;
  fuelType: string;
  bodyType: string;
  condition: string;
  color: string;
  interiorColor: string;
  engine: string;
  drivetrain: string;
  seats: number;
  vin: string | null;
  description: string;
  features: string[];
  location: string;
  city: string;
  state: string;
  zip: string;
  status: string;
  featured: boolean;
  demo: boolean;
  images: { id: string; storageKey: string; altText: string }[];
};
type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  phone: string | null;
};
type Settings = {
  email: string;
  phone: string;
  address: string;
  hours: string;
  biography: string;
  portraitKey: string;
  whatsapp: string;
  showTestimonials: boolean;
};
type RequestItem = {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  message: string;
  status: string;
  kind?: string;
  requestedDate?: string;
  requestedTime?: string;
  internalNotes?: string;
  createdAt: string;
  vehicle?: Vehicle;
};
type Result = {
  items: Vehicle[];
  total: number;
  page: number;
  pages: number;
  facets: Pick<Vehicle, "brand" | "model" | "city" | "state" | "color">[];
};
const imageUrl = (key?: string) =>
  !key
    ? "/images/hero.jpg"
    : key.startsWith("/") || key.startsWith("https://images.unsplash.com/")
      ? key
      : `/api/media/${encodeURIComponent(key)}`;
async function api<T>(url: string, method = "GET", data?: unknown): Promise<T> {
  const response = await fetch("/api/" + url, {
    method,
    ...(data instanceof FormData
      ? { body: data }
      : data !== undefined
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : {}),
    cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Unable to complete the request");
  return result;
}
function ErrorMessage({ error }: { error: string }) {
  return error ? (
    <p className="notice error" role="alert">
      <CircleAlert size={18} />
      {error}
    </p>
  ) : null;
}
function Empty({
  title,
  children,
}: {
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="empty">
      <CarFront size={36} />
      <h3>{title}</h3>
      {children}
    </div>
  );
}
function Loading() {
  return (
    <div className="loading" role="status">
      <span className="spinner" />
      Loading...
    </div>
  );
}
function SectionTitle({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function AutoLux() {
  const pathname = usePathname(),
    router = useRouter();
  const [user, setUser] = useState<User | null>(null),
    [authLoaded, setAuthLoaded] = useState(false),
    [mobile, setMobile] = useState(false),
    [compare, setCompare] = useState<string[]>([]),
    [fav, setFav] = useState<string[]>([]),
    [toast, setToast] = useState("");
  const [settings, setSettings] = useState<Settings | null>(null),
    [testimonials, setTestimonials] = useState<
      { name: string; quote: string; demo: boolean }[]
    >([]);
  const refresh = useCallback(async () => {
    try {
      const r = await api<{ user: User | null }>("auth/me");
      setUser(r.user);
      if (r.user) {
        const a = await api<{ favorites: { vehicle: Vehicle }[] }>("account");
        setFav(a.favorites.map((f) => f.vehicle.id));
      } else setFav([]);
    } catch {
      setUser(null);
    } finally {
      setAuthLoaded(true);
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
    void api<{
      settings: Settings;
      testimonials: { name: string; quote: string; demo: boolean }[];
    }>("settings")
      .then((r) => {
        setSettings(r.settings);
        setTestimonials(r.testimonials);
      })
      .catch(() => {});
    void Promise.resolve().then(() => {
      try {
        const saved: unknown = JSON.parse(sessionStorage.getItem("autolux_compare") || "[]");
        if (Array.isArray(saved)) setCompare(saved.filter((id): id is string => typeof id === 'string').slice(0, 3));
      } catch {}
    });
  }, [refresh]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 5500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  function toggleCompare(id: string) {
    setCompare((current) => {
      const next = current.includes(id)
        ? current.filter((v) => v !== id)
        : current.length < 3
          ? [...current, id]
          : current;
      if (next === current)
        setToast("Choose up to three vehicles. Remove one first.");
      sessionStorage.setItem("autolux_compare", JSON.stringify(next));
      return next;
    });
  }
  async function favorite(id: string) {
    if (!user) {
      router.push("/sign-in?next=" + encodeURIComponent(pathname));
      return;
    }
    try {
      await api("favorites/" + id, fav.includes(id) ? "DELETE" : "POST");
      setFav((v) => (v.includes(id) ? v.filter((x) => x !== id) : [...v, id]));
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  async function logout() {
    try {
      await api("auth/logout", "POST");
      await refresh();
      router.push("/");
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  const cardProps = {
    fav,
    compare,
    onFavorite: favorite,
    onCompare: toggleCompare,
  };
  const isAdmin = pathname.startsWith("/admin");
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="top-strip">
        <span>THE AMERICAN ROAD. YOUR NEXT CHAPTER.</span>
        <span>
          Sample inventory <span className="sep">/</span> USD{" "}
          <span className="sep">/</span> EN-US
        </span>
      </div>
      <header className="header">
        <div className="nav-inner">
          <Link href="/" className="brand" onClick={() => setMobile(false)}>
            <span className="brand-mark">
              <CarFront size={27} />
            </span>
            <span>
              AutoLux <b>USA</b>
              <small>Owned by Ysairen Wendy</small>
            </span>
          </Link>
          <nav
            aria-label="Main navigation"
            className={mobile ? "nav open" : "nav"}
          >
            {[
              ["/cars", "Browse Cars"],
              ["/cars?new=true", "New Arrivals"],
              ["/compare", "Compare"],
              ["/about", "About Us"],
              ["/contact", "Contact"],
            ].map(([href, label]) => (
              <Link
                key={href}
                href={href}
                onClick={() => setMobile(false)}
                className={pathname === href ? "active" : ""}
              >
                {label}
                {label === "Compare" && compare.length > 0 && (
                  <sup>{compare.length}</sup>
                )}
              </Link>
            ))}
          </nav>
          <div className="nav-tools">
            <Link
              className="icon-btn"
              href="/favorites"
              title="My favorites"
              aria-label="My favorites"
            >
              <Heart size={20} />
              {fav.length > 0 && <span className="count">{fav.length}</span>}
            </Link>
            <Link
              className="account-link"
              href={user ? "/account" : "/sign-in"}
            >
              <CircleUserRound size={19} />
              <span>{user ? user.name.split(" ")[0] : "Sign In"}</span>
            </Link>
            {user?.role === "ADMIN" && (
              <Link
                className="icon-btn"
                href="/admin"
                title="Administration"
                aria-label="Administration"
              >
                <LayoutDashboard size={19} />
              </Link>
            )}
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMobile(!mobile)}
              aria-label="Toggle navigation"
              aria-expanded={mobile}
            >
              {mobile ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main">
        {pathname === "/" ? (
          <Home
            {...cardProps}
            settings={settings}
            testimonials={testimonials}
          />
        ) : pathname === "/cars" ? (
          <Inventory {...cardProps} />
        ) : pathname.startsWith("/cars/") ? (
          <VehicleDetail slug={pathname.split("/")[2]} {...cardProps} />
        ) : pathname === "/compare" ? (
          <Comparison ids={compare} onRemove={toggleCompare} />
        ) : pathname === "/favorites" ? (
          <Favorites user={user} authLoaded={authLoaded} {...cardProps} />
        ) : pathname === "/about" ? (
          <About settings={settings} />
        ) : pathname === "/contact" ? (
          <Contact settings={settings} />
        ) : pathname === "/test-drive" ? (
          <RequestPage />
        ) : ["/sign-in", "/register"].includes(pathname) ? (
          <Auth register={pathname === "/register"} onSuccess={refresh} />
        ) : pathname === "/account" ? (
          <Account
            user={user}
            loaded={authLoaded}
            refresh={refresh}
            logout={logout}
          />
        ) : isAdmin ? (
          <Admin user={user} loaded={authLoaded} />
        ) : (
          <section className="container band">
            <Empty title="Page not found">
              <Link className="button" href="/cars">
                Browse inventory
              </Link>
            </Empty>
          </section>
        )}
      </main>
      {!isAdmin && (
        <>
          <section className="closing">
            <div className="container">
              <div>
                <span className="eyebrow">YOUR ROAD STARTS HERE</span>
                <h2>A better drive awaits.</h2>
              </div>
              <Link href="/cars" className="button light">
                Explore Our Inventory
              </Link>
            </div>
          </section>
          <footer>
            <div className="container footer-grid">
              <div>
                <Link href="/" className="brand footer-brand">
                  AutoLux <b>USA</b>
                </Link>
                <p>Drive Your Dream.</p>
                <p className="muted">Owned by Ysairen Wendy</p>
              </div>
              <div>
                <h3>Discover</h3>
                <Link href="/cars">Browse inventory</Link>
                <Link href="/compare">Compare vehicles</Link>
                <Link href="/favorites">Your favorites</Link>
              </div>
              <div>
                <h3>Connect</h3>
                <Link href="/about">Meet the owner</Link>
                <Link href="/contact">Contact dealership</Link>
                <Link href="/test-drive">Schedule a test drive</Link>
              </div>
              <div>
                <h3>Good to know</h3>
                <p>
                  Demonstration inventory and illustrative photography. Prices
                  exclude taxes and fees. No manufacturer affiliation is
                  implied.
                </p>
              </div>
            </div>
            <div className="container footer-bottom">
              <span>
                © {new Date().getFullYear()} AutoLux USA. Ysairen Wendy.
              </span>
              <span>United States · USD · Miles</span>
            </div>
          </footer>
        </>
      )}
      {compare.length > 0 && pathname !== "/compare" && !isAdmin && (
        <div className="compare-dock">
          <Scale size={20} />
          <span>{compare.length} of 3 selected</span>
          <Link href="/compare">Compare</Link>
          <button
            className="icon-btn"
            title="Clear comparison"
            aria-label="Clear comparison"
            onClick={() => {
              setCompare([]);
              sessionStorage.removeItem("autolux_compare");
            }}
          >
            <X size={18} />
          </button>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
type CardProps = {
  fav: string[];
  compare: string[];
  onFavorite: (id: string) => void;
  onCompare: (id: string) => void;
};
function VehicleCard({ item, ...props }: { item: Vehicle } & CardProps) {
  return (
    <article className="vehicle-card">
      <div className="vehicle-photo">
        <Link href={"/cars/" + item.slug}>
          <img
            src={imageUrl(item.images[0]?.storageKey)}
            alt={
              item.images[0]?.altText ||
              `${item.year} ${item.brand} ${item.model}`
            }
            loading="lazy"
          />
        </Link>
        <span className="condition">{item.condition}</span>
        <button
          className={
            "save icon-btn " + (props.fav.includes(item.id) ? "selected" : "")
          }
          aria-label={
            props.fav.includes(item.id) ? "Remove favorite" : "Save favorite"
          }
          title="Favorite"
          onClick={() => props.onFavorite(item.id)}
        >
          <Heart
            size={19}
            fill={props.fav.includes(item.id) ? "currentColor" : "none"}
          />
        </button>
        {item.status !== "AVAILABLE" && (
          <span className="availability">{item.status}</span>
        )}
      </div>
      <div className="vehicle-info">
        <div className="card-meta">
          <span>
            {item.year} · {item.bodyType}
          </span>
          <span>{item.demo ? "SAMPLE INVENTORY" : ""}</span>
        </div>
        <Link href={"/cars/" + item.slug}>
          <h3>
            {item.brand} {item.model}
          </h3>
        </Link>
        <p className="trim">{item.trim || item.engine}</p>
        <div className="vehicle-specs">
          <span>
            <Gauge size={15} />
            {item.mileage.toLocaleString("en-US")} mi
          </span>
          <span>
            <Settings2 size={15} />
            {item.transmission}
          </span>
          <span>
            <Fuel size={15} />
            {item.fuelType}
          </span>
        </div>
        <div className="price-row">
          <strong>{dollars(item.price)}</strong>
          <span>
            <MapPin size={13} />
            {item.city}, {item.state}
          </span>
        </div>
        <div className="card-actions">
          <Link href={"/cars/" + item.slug}>View details</Link>
          <button
            className={
              props.compare.includes(item.id) ? "compare-selected" : ""
            }
            onClick={() => props.onCompare(item.id)}
          >
            <Scale size={15} />
            {props.compare.includes(item.id) ? "Selected" : "Compare"}
          </button>
        </div>
      </div>
    </article>
  );
}
function SearchBar() {
  return (
    <form action="/cars" className="hero-search">
      <label>
        <span>Find your vehicle</span>
        <div>
          <Search size={19} />
          <input
            name="q"
            placeholder="Make, model, or city"
            aria-label="Make, model, or city"
          />
        </div>
      </label>
      <label>
        <span>Your budget</span>
        <select name="maxPrice" aria-label="Maximum price">
          <option value="">Any price</option>
          <option value="30000">Under $30,000</option>
          <option value="50000">Under $50,000</option>
          <option value="80000">Under $80,000</option>
          <option value="120000">Under $120,000</option>
        </select>
      </label>
      <button className="button" type="submit">
        <Search size={18} />
        Search Inventory
      </button>
    </form>
  );
}
function Home(
  props: CardProps & {
    settings: Settings | null;
    testimonials: { name: string; quote: string; demo: boolean }[];
  },
) {
  const [result, setResult] = useState<Result | null>(null),
    [error, setError] = useState("");
  const reduced = useReducedMotion();
  useEffect(() => {
    api<Result>("vehicles?featured=true")
      .then(setResult)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <>
      <section className="hero">
        <img
          className="hero-image"
          src="/images/hero.jpg"
          alt="Silver sports car on an open road"
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="container hero-content">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65 }}
          >
            <span className="hero-kicker">
              <span />
              EXCEPTIONAL CARS. EXTRAORDINARY POSSIBILITIES.
            </span>
            <h1>
              AutoLux USA
              <span>
                Your next dream car
                <br />
                starts here.
              </span>
            </h1>
            <p>
              Discover an exceptional collection of vehicles across the United
              States. Premium selections. Personalized service. Your next
              chapter.
            </p>
            <div className="hero-buttons">
              <Link className="button" href="/cars">
                Explore Our Inventory
              </Link>
              <Link className="button outline-white" href="/test-drive">
                Schedule a Test Drive
              </Link>
            </div>
          </motion.div>
          <div className="hero-caption">
            <span>THE ART OF THE DRIVE</span>
            <span>Curated for the road ahead</span>
          </div>
        </div>
      </section>
      <div className="container search-position">
        <SearchBar />
      </div>
      <section className="value-strip container">
        <span>
          <ShieldCheck />
          Transparent listings
        </span>
        <span>
          <CircleUserRound />
          Personalized assistance
        </span>
        <span>
          <CarFront />
          Vehicles for every journey
        </span>
        <span>
          <MapPin />
          US-focused selection
        </span>
      </section>
      <section className="container band">
        <SectionTitle
          eyebrow="THE CURATED COLLECTION"
          title="Find something exceptional."
        >
          <Link className="text-link" href="/cars">
            View all vehicles
          </Link>
        </SectionTitle>
        <div className="category-links">
          {["All vehicles", "SUV", "Sedan", "Coupe", "Truck", "Electric"].map(
            (v, i) => (
              <Link
                key={v}
                className={i === 0 ? "active" : ""}
                href={
                  i === 0
                    ? "/cars"
                    : v === "Electric"
                      ? "/cars?fuelType=Electric"
                      : "/cars?bodyType=" + v
                }
              >
                {v}
              </Link>
            ),
          )}
        </div>
        <ErrorMessage error={error} />
        {!result && !error ? (
          <Loading />
        ) : result?.items.length ? (
          <div className="vehicle-grid">
            {result.items.slice(0, 6).map((item) => (
              <VehicleCard key={item.id} item={item} {...props} />
            ))}
          </div>
        ) : !error ? (
          <Empty title="The next collection is on its way.">
            <p>Inventory will appear here when listings are published.</p>
          </Empty>
        ) : null}
        <p className="fine-print">
          Sample inventory. Photos are illustrative and may not depict the exact
          model, trim, or condition. Prices exclude taxes, registration, and
          dealer fees.
        </p>
      </section>
      <section className="discovery">
        <div className="container discovery-grid">
          <div>
            <span className="eyebrow">FIND YOUR OWN KIND OF FREEDOM</span>
            <h2>
              More than a car.
              <br />A new perspective.
            </h2>
            <p>
              From your everyday commute to the long way home, discover a
              vehicle that fits the way you move.
            </p>
            <Link className="button" href="/cars">
              Discover the collection
            </Link>
          </div>
          <div className="discovery-photo">
            <img
              src="/images/lifestyle.jpg"
              alt="Premium vehicle parked in an outdoor setting"
              loading="lazy"
            />
            <span>DRIVE YOUR DREAM.</span>
          </div>
        </div>
      </section>
      <section className="container band">
        <SectionTitle
          eyebrow="THE AUTOLUX APPROACH"
          title="Confidence at every turn."
        />
        <div className="values-grid">
          {[
            [
              ShieldCheck,
              "Transparent Listings",
              "Clear vehicle information to support your own research.",
            ],
            [
              CircleUserRound,
              "Personalized Assistance",
              "A conversation centered on what matters to you.",
            ],
            [
              Search,
              "Simple Vehicle Discovery",
              "Useful filters and comparisons, without the guesswork.",
            ],
            [
              MessageSquare,
              "Professional Customer Support",
              "A straightforward way to ask questions and plan a visit.",
            ],
          ].map(([Icon, title, text]) => {
            const I = Icon as typeof ShieldCheck;
            return (
              <div className="value" key={String(title)}>
                <I size={25} />
                <h3>{String(title)}</h3>
                <p>{String(text)}</p>
              </div>
            );
          })}
        </div>
        <p className="fine-print">
          Our intended service values, not claims of verified business
          achievements.
        </p>
      </section>
      <Owner settings={props.settings} />
      {props.testimonials.length > 0 && (
        <section className="container band">
          <SectionTitle
            eyebrow="CUSTOMER PERSPECTIVES"
            title="Stories from the driver's seat."
          />
          <div className="values-grid">
            {props.testimonials.map((t, i) => (
              <blockquote key={i}>
                <p>{t.quote}</p>
                <cite>{t.name}</cite>
                {t.demo && <small>Demonstration testimonial</small>}
              </blockquote>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
function Inventory(props: CardProps) {
  const params = useSearchParams(),
    router = useRouter();
  const [result, setResult] = useState<Result | null>(null),
    [error, setError] = useState(""),
    [filters, setFilters] = useState(false),
    [loading, setLoading] = useState(true);
  const query = params.toString();
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return null;
      setLoading(true);
      setError("");
      return api<Result>("vehicles?" + query);
    })
      .then((r) => {
        if (active && r) setResult(r);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);
  function change(name: string, value: string) {
    const p = new URLSearchParams(query);
    if (value) p.set(name, value);
    else p.delete(name);
    if (name !== "page") p.delete("page");
    router.push("/cars?" + p.toString(), { scroll: false });
  }
  const facet = (key: "brand" | "model" | "city" | "state" | "color") =>
    [...new Set((result?.facets || []).map((v) => v[key]))].sort();
  return (
    <section className="container inventory-page">
      <div className="breadcrumbs">
        <Link href="/">Home</Link>
        <span>/</span>Inventory
      </div>
      <span className="eyebrow">YOUR NEXT CHAPTER</span>
      <h1>
        {params.get("new")
          ? "Fresh arrivals. New possibilities."
          : "Discover your perfect drive."}
      </h1>
      <p className="muted">
        Explore sample vehicles across the United States. Find the one that
        moves you.
      </p>
      <div className="inventory-toolbar">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            change("q", String(new FormData(e.currentTarget).get("q") || ""));
          }}
          className="inventory-search"
        >
          <Search size={19} />
          <input
            key={params.get("q")}
            name="q"
            defaultValue={params.get("q") || ""}
            placeholder="Search make, model, or city"
            aria-label="Search inventory"
          />
          <button className="icon-btn" title="Search" aria-label="Search">
            <Search size={18} />
          </button>
        </form>
        <button
          className="button secondary filter-toggle"
          onClick={() => setFilters(!filters)}
        >
          <SlidersHorizontal size={18} />
          Filters
        </button>
        <label className="sort">
          Sort by
          <select
            value={params.get("sort") || "newest"}
            onChange={(e) => change("sort", e.target.value)}
          >
            <option value="newest">Recently added</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="year">Newest model year</option>
            <option value="mileage">Lowest mileage</option>
          </select>
        </label>
      </div>
      <div className="inventory-layout">
        <aside className={"filters " + (filters ? "shown" : "")}>
          <div className="filter-heading">
            <h2>
              <SlidersHorizontal size={18} />
              Refine your search
            </h2>
            <Link href="/cars">Reset</Link>
          </div>
          {[
            ["brand", "Make", facet("brand")],
            ["model", "Model", facet("model")],
            [
              "bodyType",
              "Body style",
              [
                "SUV",
                "Sedan",
                "Coupe",
                "Truck",
                "Convertible",
                "Wagon",
                "Hatchback",
                "Van",
              ],
            ],
            [
              "fuelType",
              "Fuel type",
              ["Gasoline", "Diesel", "Electric", "Hybrid", "Plug-in Hybrid"],
            ],
            ["transmission", "Transmission", ["Automatic", "Manual"]],
            ["condition", "Condition", ["New", "Used", "Certified Pre-Owned"]],
            ["state", "State", facet("state")],
            ["city", "City", facet("city")],
            ["color", "Exterior color", facet("color")],
            ["status", "Availability", ["AVAILABLE", "RESERVED", "SOLD"]],
          ].map(([name, label, options]) => (
            <label key={name as string}>
              {label as string}
              <select
                value={params.get(name as string) || ""}
                onChange={(e) => change(name as string, e.target.value)}
              >
                <option value="">Any</option>
                {(options as string[]).map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          ))}
          {[
            ["minPrice", "Min. price ($)"],
            ["maxPrice", "Max. price ($)"],
            ["minYear", "Min. model year"],
            ["maxYear", "Max. model year"],
            ["maxMileage", "Max. mileage (mi)"],
          ].map(([name, label]) => (
            <label key={name}>
              {label}
              <input
                type="number"
                min="0"
                key={params.get(name)}
                defaultValue={params.get(name) || ""}
                onBlur={(e) => change(name, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") change(name, e.currentTarget.value);
                }}
              />
            </label>
          ))}
        </aside>
        <div>
          <div className="results-meta">
            <span>
              <strong>{result?.total ?? "—"}</strong> vehicles{" "}
              {params.size > 0 ? "matching your search" : "in the collection"}
            </span>
            <span>Sample inventory</span>
          </div>
          <ErrorMessage error={error} />
          {loading ? (
            <Loading />
          ) : result?.items.length ? (
            <div className="vehicle-grid inventory-grid">
              {result.items.map((item) => (
                <VehicleCard key={item.id} item={item} {...props} />
              ))}
            </div>
          ) : !error ? (
            <Empty title="No vehicles match your search.">
              <Link className="button secondary" href="/cars">
                Clear filters
              </Link>
            </Empty>
          ) : (
            <button
              className="button secondary"
              onClick={() => location.reload()}
            >
              Try again
            </button>
          )}
          {result && result.pages > 1 && (
            <div className="pagination">
              <button
                className="icon-btn"
                disabled={result.page <= 1}
                onClick={() => change("page", String(result.page - 1))}
                title="Previous page"
                aria-label="Previous page"
              >
                <ChevronLeft />
              </button>
              <span>
                Page {result.page} of {result.pages}
              </span>
              <button
                className="icon-btn"
                disabled={result.page >= result.pages}
                onClick={() => change("page", String(result.page + 1))}
                title="Next page"
                aria-label="Next page"
              >
                <ChevronRight />
              </button>
            </div>
          )}
          <p className="fine-print">
            Illustrative photos. Confirm listing details with the dealership.
            Taxes and fees are not included.
          </p>
        </div>
      </div>
    </section>
  );
}
function VehicleDetail({ slug, ...props }: { slug: string } & CardProps) {
  const [item, setItem] = useState<Vehicle | null>(null),
    [related, setRelated] = useState<Vehicle[]>([]),
    [error, setError] = useState(""),
    [image, setImage] = useState(0),
    [request, setRequest] = useState(""),
    [lightbox, setLightbox] = useState(false);
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return null;
      setItem(null);
      setError("");
      setImage(0);
      return api<{ item: Vehicle; related: Vehicle[] }>("vehicles/" + slug);
    })
      .then((r) => {
        if (active && r) { setItem(r.item); setRelated(r.related); }
      })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [slug]);
  if (error)
    return (
      <section className="container band">
        <ErrorMessage error={error} />
        <Link href="/cars">Back to inventory</Link>
      </section>
    );
  if (!item) return <Loading />;
  return (
    <section className="container detail-page">
      <div className="breadcrumbs">
        <Link href="/cars">Inventory</Link>
        <span>/</span>
        {item.brand} {item.model}
      </div>
      <div className="detail-heading">
        <div>
          <span className="eyebrow">
            {item.year} · {item.condition} · {item.location}
          </span>
          <h1>
            {item.brand} {item.model}
          </h1>
          <p>
            {item.trim} · {item.drivetrain}
          </p>
        </div>
        <div>
          <strong className="detail-price">{dollars(item.price)}</strong>
          <p className="muted">USD · Taxes and fees excluded</p>
        </div>
      </div>
      <div className="detail-grid">
        <div>
          <div className="gallery">
            <button
              className="gallery-main"
              onClick={() => setLightbox(true)}
              title="Enlarge vehicle image"
            >
              <img
                src={imageUrl(item.images[image]?.storageKey)}
                alt={item.images[image]?.altText || item.model}
              />
            </button>
            <button
              className="gallery-prev icon-btn"
              onClick={() =>
                setImage(
                  (i) =>
                    (i - 1 + Math.max(1, item.images.length)) %
                    Math.max(1, item.images.length),
                )
              }
              title="Previous image"
              aria-label="Previous image"
            >
              <ChevronLeft />
            </button>
            <button
              className="gallery-next icon-btn"
              onClick={() =>
                setImage((i) => (i + 1) % Math.max(1, item.images.length))
              }
              title="Next image"
              aria-label="Next image"
            >
              <ChevronRight />
            </button>
            <span className="gallery-count">
              {image + 1} / {Math.max(1, item.images.length)}
            </span>
          </div>
          <div className="thumbnails">
            {item.images.map((im, i) => (
              <button
                key={im.id}
                className={i === image ? "active" : ""}
                onClick={() => setImage(i)}
                aria-label={"View image " + (i + 1)}
              >
                <img src={imageUrl(im.storageKey)} alt={im.altText} />
              </button>
            ))}
          </div>
          {item.demo && (
            <p className="notice">
              Sample inventory. Photos are illustrative; VIN and vehicle history
              are not verified.
            </p>
          )}
          <h2>Built for your next chapter.</h2>
          <p className="description">{item.description}</p>
          <h2>Vehicle specifications</h2>
          <dl className="spec-grid">
            {[
              ["Model year", item.year],
              ["Mileage", item.mileage.toLocaleString("en-US") + " miles"],
              ["Transmission", item.transmission],
              ["Fuel type", item.fuelType],
              ["Engine", item.engine],
              ["Drivetrain", item.drivetrain],
              ["Exterior", item.color],
              ["Interior", item.interiorColor],
              ["Seats", item.seats],
              ["MPG", item.mpg ?? "Not provided"],
              ["VIN", item.vin || "Not provided"],
              ["Location", `${item.city}, ${item.state} ${item.zip}`],
            ].map(([k, v]) => (
              <div key={String(k)}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <h2>Features & equipment</h2>
          <ul className="features">
            {item.features.map((f) => (
              <li key={f}>
                <Check size={17} />
                {f}
              </li>
            ))}
          </ul>
        </div>
        <aside className="detail-side">
          <span className={"status " + item.status.toLowerCase()}>
            {item.status}
          </span>
          <h2>Make your next move.</h2>
          <p>Ask a question or request time behind the wheel.</p>
          <button
            className="button"
            disabled={item.status !== "AVAILABLE"}
            onClick={() => setRequest("drive")}
          >
            <CalendarDays size={18} />
            Schedule a Test Drive
          </button>
          <button
            className="button secondary"
            disabled={item.status !== "AVAILABLE"}
            onClick={() => setRequest("QUOTE")}
          >
            Request a Quote
          </button>
          <button
            className="text-button"
            disabled={item.status !== "AVAILABLE"}
            onClick={() => setRequest("INFORMATION")}
          >
            <MessageSquare size={17} />
            Contact Dealer
          </button>
          <div className="detail-saving">
            <button onClick={() => props.onFavorite(item.id)}>
              <Heart size={18} />
              {props.fav.includes(item.id) ? "Saved" : "Save"}
            </button>
            <button onClick={() => props.onCompare(item.id)}>
              <Scale size={18} />
              {props.compare.includes(item.id) ? "Selected" : "Compare"}
            </button>
          </div>
          <Finance
            price={item.price}
            onInquiry={() => setRequest("FINANCING")}
          />
        </aside>
      </div>
      {related.length > 0 && (
        <div className="band">
          <SectionTitle eyebrow="KEEP EXPLORING" title="You may also like" />
          <div className="vehicle-grid">
            {related.map((v) => (
              <VehicleCard key={v.id} item={v} {...props} />
            ))}
          </div>
        </div>
      )}
      {request && (
        <Modal
          title={
            request === "drive"
              ? "Request a test drive"
              : "Request vehicle information"
          }
          onClose={() => setRequest("")}
        >
          <RequestForm vehicle={item} kind={request} />
        </Modal>
      )}
      {lightbox && (
        <Modal
          title={`${item.brand} ${item.model}`}
          onClose={() => setLightbox(false)}
        >
          <img
            className="lightbox-image"
            src={imageUrl(item.images[image]?.storageKey)}
            alt={item.images[image]?.altText || item.model}
          />
        </Modal>
      )}
    </section>
  );
}
function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const d = document.getElementById("autolux-dialog") as HTMLDialogElement;
    d.showModal();
    return () => {
      d.close();
    };
  }, []);
  return (
    <dialog
      id="autolux-dialog"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-heading">
        <h2>{title}</h2>
        <button
          className="icon-btn"
          onClick={onClose}
          aria-label="Close dialog"
          title="Close"
        >
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function Finance({
  price,
  onInquiry,
}: {
  price: number;
  onInquiry: () => void;
}) {
  const [down, setDown] = useState(5000),
    [apr, setApr] = useState(7.5),
    [months, setMonths] = useState(60);
  return (
    <div className="finance">
      <h3>Explore the possibilities.</h3>
      <p>Illustrative payment estimate</p>
      <strong>
        {dollars(Math.round(monthlyPayment(price, down, apr, months) * 100))}
        <small>/mo</small>
      </strong>
      <label>
        Down payment ($)
        <input
          type="number"
          min="0"
          max={price / 100}
          value={down}
          onChange={(e) =>
            setDown(Math.max(0, Math.min(price / 100, Number(e.target.value))))
          }
        />
      </label>
      <div className="two-col">
        <label>
          APR (%)
          <input
            type="number"
            min="0"
            max="40"
            step="0.1"
            value={apr}
            onChange={(e) =>
              setApr(Math.max(0, Math.min(40, Number(e.target.value))))
            }
          />
        </label>
        <label>
          Term
          <select
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          >
            {[24, 36, 48, 60, 72, 84].map((m) => (
              <option key={m} value={m}>
                {m} months
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="fine-print">
        Principal and interest only; excludes taxes and fees. Not a credit
        offer, approved rate, or financing approval.
      </p>
      <button className="text-button" onClick={onInquiry}>
        Ask about financing
      </button>
    </div>
  );
}
function Comparison({
  ids,
  onRemove,
}: {
  ids: string[];
  onRemove: (id: string) => void;
}) {
  const [items, setItems] = useState<Vehicle[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    api<{ items: Vehicle[] }>("compare?ids=" + ids.join(","))
      .then((r) => setItems(r.items))
      .catch((e) => setError(e.message));
  }, [ids]);
  return (
    <section className="container band">
      <SectionTitle
        eyebrow="SIDE BY SIDE"
        title="The details make the difference."
      />
      <ErrorMessage error={error} />
      {!items.length ? (
        <Empty title="Choose vehicles to compare.">
          <Link className="button" href="/cars">
            Browse inventory
          </Link>
        </Empty>
      ) : (
        <div className="comparison-scroll">
          <table className="comparison">
            <thead>
              <tr>
                <th>Compare up to 3</th>
                {items.map((v) => (
                  <th key={v.id}>
                    <button
                      className="icon-btn"
                      onClick={() => onRemove(v.id)}
                      aria-label={"Remove " + v.model}
                      title="Remove"
                    >
                      <X size={18} />
                    </button>
                    <img
                      src={imageUrl(v.images[0]?.storageKey)}
                      alt={v.model}
                    />
                    <Link href={"/cars/" + v.slug}>
                      {v.year} {v.brand} {v.model}
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ["Price", "price"],
                ["Year", "year"],
                ["Make", "brand"],
                ["Model", "model"],
                ["Mileage (mi)", "mileage"],
                ["Transmission", "transmission"],
                ["Fuel", "fuelType"],
                ["Engine", "engine"],
                ["Condition", "condition"],
                ["Features", "features"],
              ].map(([label, key]) => (
                <tr key={key}>
                  <th>{label}</th>
                  {items.map((v) => (
                    <td key={v.id}>
                      {key === "price"
                        ? dollars(v.price)
                        : key === "features"
                          ? v.features.join(", ")
                          : String(v[key as keyof Vehicle])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
function Favorites({
  user,
  authLoaded,
  ...props
}: { user: User | null; authLoaded: boolean } & CardProps) {
  const [items, setItems] = useState<Vehicle[]>([]),
    [error, setError] = useState("");
  useEffect(() => {
    if (user)
      api<{ favorites: { vehicle: Vehicle }[] }>("account")
        .then((r) => setItems(r.favorites.map((f) => f.vehicle)))
        .catch((e) => setError(e.message));
  }, [user, props.fav]);
  if (!authLoaded) return <Loading />;
  return (
    <section className="container band">
      <SectionTitle eyebrow="YOUR SHORTLIST" title="Worth another look." />
      <ErrorMessage error={error} />
      {!user ? (
        <Empty title="Your favorites, wherever you go.">
          <Link className="button" href="/sign-in?next=/favorites">
            Sign in to save vehicles
          </Link>
        </Empty>
      ) : items.length ? (
        <div className="vehicle-grid">
          {items.map((v) => (
            <VehicleCard key={v.id} item={v} {...props} />
          ))}
        </div>
      ) : (
        <Empty title="Your collection starts with a favorite.">
          <Link className="button" href="/cars">
            Explore inventory
          </Link>
        </Empty>
      )}
    </section>
  );
}
type FormValues = z.input<typeof requestSchema>;
function RequestForm({
  vehicle,
  kind = "CONTACT",
}: {
  vehicle?: Vehicle;
  kind?: string;
}) {
  const [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const isDrive = kind === "drive";
  const [dateBounds] = useState(() => ({
    min: new Date().toISOString().slice(0, 10),
    max: new Date(Date.now() + 90 * 86400000).toISOString().slice(0, 10),
  }));
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(requestSchema),
    defaultValues: {
      vehicleId: vehicle?.id,
      kind: isDrive ? "INFORMATION" : (kind as FormValues["kind"]),
    },
  });
  const [date, setDate] = useState(""),
    [time, setTime] = useState("10:00");
  return message ? (
    <div className="success" role="status">
      <Check size={32} />
      <h3>Request received.</h3>
      <p>{message}</p>
    </div>
  ) : (
    <form
      className="form"
      onSubmit={handleSubmit(async (data) => {
        setError("");
        try {
          if (isDrive && !vehicle) throw new Error("Select a vehicle first");
          const r = await api<{ message: string }>(
            isDrive ? "test-drives" : "inquiries",
            "POST",
            {
              ...data,
              ...(isDrive ? { requestedDate: date, requestedTime: time } : {}),
            },
          );
          setMessage(r.message);
        } catch (e) {
          setError((e as Error).message);
        }
      })}
    >
      <ErrorMessage error={error} />
      {vehicle && (
        <p className="form-vehicle">
          {vehicle.year} {vehicle.brand} {vehicle.model} ·{" "}
          {dollars(vehicle.price)}
        </p>
      )}
      <label>
        Full name
        <input
          {...register("customerName")}
          autoComplete="name"
          aria-invalid={!!errors.customerName}
        />
        {errors.customerName && (
          <span className="field-error">{errors.customerName.message}</span>
        )}
      </label>
      <div className="two-col">
        <label>
          Email
          <input type="email" {...register("email")} autoComplete="email" />
          {errors.email && (
            <span className="field-error">{errors.email.message}</span>
          )}
        </label>
        <label>
          Phone
          <input
            {...register("phone")}
            placeholder="(555) 555-0123"
            autoComplete="tel"
          />
          {errors.phone && (
            <span className="field-error">{errors.phone.message}</span>
          )}
        </label>
      </div>
      {isDrive && (
        <div className="two-col">
          <label>
            Preferred date
            <input
              type="date"
              required
              min={dateBounds.min}
              max={dateBounds.max}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <label>
            Preferred time
            <select value={time} onChange={(e) => setTime(e.target.value)}>
              {[
                "09:00",
                "10:00",
                "11:00",
                "13:00",
                "14:00",
                "15:00",
                "16:00",
              ].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      <label>
        {isDrive ? "Tell us about your visit" : "How can we help?"}
        <textarea
          rows={4}
          {...register("message")}
          placeholder="Share what you would like to know (at least 10 characters)."
        />
        {errors.message && (
          <span className="field-error">{errors.message.message}</span>
        )}
      </label>
      <p className="fine-print">
        Your details will be stored to handle this request. Dates and times are
        requests in the vehicle location&apos;s local time, not confirmed
        appointments. No payment information is collected.
      </p>
      <button className="button" disabled={isSubmitting}>
        {isSubmitting ? "Sending..." : "Submit Request"}
      </button>
    </form>
  );
}
function RequestPage() {
  const params = useSearchParams();
  const [items, setItems] = useState<Vehicle[]>([]),
    [selected, setSelected] = useState(params.get("vehicle") || ""),
    [error, setError] = useState(""),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1);
  useEffect(() => {
    api<Result>("vehicles?status=AVAILABLE&page=" + page)
      .then((r) => {
        setItems((old) => (page === 1 ? r.items : [...old, ...r.items]));
        setPages(r.pages);
      })
      .catch((e) => setError(e.message));
  }, [page]);
  return (
    <section className="container narrow band">
      <span className="eyebrow">EXPERIENCE THE DRIVE</span>
      <h1>Take the next step.</h1>
      <p className="muted">
        Request a test drive. Our team will confirm availability before your
        visit.
      </p>
      <ErrorMessage error={error} />
      <label className="form">
        Vehicle
        <select value={selected} onChange={(e) => setSelected(e.target.value)}>
          <option value="">Choose a vehicle</option>
          {items.map((v) => (
            <option key={v.id} value={v.id}>
              {v.year} {v.brand} {v.model} — {v.location}
            </option>
          ))}
        </select>
      </label>
      {page < pages && (
        <button className="text-button" onClick={() => setPage((p) => p + 1)}>
          Load more vehicles
        </button>
      )}
      {items.find((v) => v.id === selected) ? (
        <RequestForm
          key={selected}
          vehicle={items.find((v) => v.id === selected)}
          kind="drive"
        />
      ) : !items.length && !error ? (
        <Empty title="No available vehicles to schedule." />
      ) : null}
    </section>
  );
}
function Owner({ settings }: { settings: Settings | null }) {
  return (
    <section className="owner-section">
      <div className="container owner-grid">
        <div className="owner-portrait">
          {settings?.portraitKey ? (
            <img
              src={imageUrl(settings.portraitKey)}
              alt="Ysairen Wendy, owner of AutoLux USA"
            />
          ) : (
            <>
              <CircleUserRound size={76} strokeWidth={0.8} />
              <span>OWNER PORTRAIT</span>
              <p>Photograph to be provided</p>
            </>
          )}
        </div>
        <div>
          <span className="eyebrow">THE VISION BEHIND AUTOLUX USA</span>
          <h2>Meet Ysairen Wendy.</h2>
          <p className="owner-role">Owner, AutoLux USA</p>
          <p>
            {settings?.biography ||
              "At AutoLux USA, our vision is to create a modern, welcoming, and transparent car-buying experience. Choosing the right vehicle should be exciting, straightforward, and supported by exceptional service."}
          </p>
          <p className="fine-print">
            Proposed brand introduction. Biography and portrait await owner
            verification.
          </p>
          <Link className="button secondary" href="/contact">
            Connect with Ysairen Wendy
          </Link>
        </div>
      </div>
    </section>
  );
}
function About({ settings }: { settings: Settings | null }) {
  return (
    <>
      <div className="container band">
        <span className="eyebrow">DRIVE YOUR DREAM.</span>
        <h1>
          A personal approach.
          <br />
          An open road.
        </h1>
        <p className="intro">
          AutoLux USA is a premium automotive marketplace owned by Ysairen
          Wendy, designed for vehicle discovery across the United States.
        </p>
      </div>
      <Owner settings={settings} />
      <section className="container band">
        <h2>Clarity. Choice. Connection.</h2>
        <p className="intro">
          Explore detailed listings, compare your options, and make an informed
          inquiry. This demonstration does not claim manufacturer affiliation,
          verified inspections, warranties, or financing approval.
        </p>
      </section>
    </>
  );
}
function Contact({ settings }: { settings: Settings | null }) {
  return (
    <section className="container band contact-grid">
      <div>
        <span className="eyebrow">LET&apos;S TALK ABOUT YOUR NEXT DRIVE</span>
        <h1>
          Good journeys start
          <br />
          with a conversation.
        </h1>
        <p className="intro">
          Questions about a vehicle or the dealership? Leave a request for
          AutoLux USA, owned by Ysairen Wendy.
        </p>
        <dl className="contact-list">
          <dt>Email</dt>
          <dd>
            {settings?.email ? (
              <a href={"mailto:" + settings.email}>{settings.email}</a>
            ) : (
              "Business email pending verification"
            )}
          </dd>
          <dt>Phone</dt>
          <dd>{settings?.phone || "Business phone pending verification"}</dd>
          <dt>Visit</dt>
          <dd>
            {settings?.address || "Dealership address pending verification"}
          </dd>
          <dt>Hours</dt>
          <dd>{settings?.hours || "Hours available upon request"}</dd>
        </dl>
        {settings?.whatsapp && (
          <a
            className="button secondary"
            href={"https://wa.me/" + settings.whatsapp}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp inquiry
          </a>
        )}
      </div>
      <div className="contact-form">
        <h2>How can we help?</h2>
        <RequestForm />
      </div>
    </section>
  );
}
function Auth({
  register: signup,
  onSuccess,
}: {
  register: boolean;
  onSuccess: () => Promise<void>;
}) {
  const router = useRouter(),
    params = useSearchParams();
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <section className="auth-page">
      <div className="auth-image">
        <img src="/images/lifestyle.jpg" alt="Premium automotive exterior" />
        <div>
          <span className="eyebrow">AUTOLUX USA</span>
          <h2>
            Your next chapter
            <br />
            starts here.
          </h2>
          <p>Owned by Ysairen Wendy</p>
        </div>
      </div>
      <form
        className="form auth-form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const f = new FormData(e.currentTarget);
          try {
            await api("auth/" + (signup ? "register" : "login"), "POST", {
              email: f.get("email"),
              password: f.get("password"),
              ...(signup ? { name: f.get("name") } : {}),
            });
            await onSuccess();
            const next = params.get("next");
            router.push(
              next?.startsWith("/") && !next.startsWith("//")
                ? next
                : "/account",
            );
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <span className="eyebrow">YOUR AUTOLUX ACCOUNT</span>
        <h1>{signup ? "Make room for possibilities." : "Welcome back."}</h1>
        <p>
          {signup
            ? "Save your shortlist and keep track of your requests."
            : "Sign in to pick up where you left off."}
        </p>
        <ErrorMessage error={error} />
        {signup && (
          <label>
            Full name
            <input
              name="name"
              required
              minLength={2}
              maxLength={80}
              autoComplete="name"
            />
          </label>
        )}
        <label>
          Email address
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={signup ? 12 : 1}
            maxLength={128}
            required
            autoComplete={signup ? "new-password" : "current-password"}
          />
        </label>
        {signup && (
          <p className="fine-print">
            Use at least 12 characters. Public accounts are customer accounts
            only.
          </p>
        )}
        <button className="button" disabled={busy}>
          {busy ? "Please wait..." : signup ? "Create Account" : "Sign In"}
        </button>
        <p>
          {signup ? "Already have an account?" : "New to AutoLux USA?"}{" "}
          <Link className="text-link" href={signup ? "/sign-in" : "/register"}>
            {signup ? "Sign in" : "Create an account"}
          </Link>
        </p>
      </form>
    </section>
  );
}
function Account({
  user,
  loaded,
  refresh,
  logout,
}: {
  user: User | null;
  loaded: boolean;
  refresh: () => Promise<void>;
  logout: () => void;
}) {
  const [data, setData] = useState<{
      inquiries: RequestItem[];
      testDrives: RequestItem[];
    } | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  useEffect(() => {
    if (user)
      api<{ inquiries: RequestItem[]; testDrives: RequestItem[] }>("account")
        .then(setData)
        .catch((e) => setError(e.message));
  }, [user]);
  if (!loaded) return <Loading />;
  if (!user)
    return (
      <section className="container band">
        <Empty title="Sign in to view your account.">
          <Link className="button" href="/sign-in">
            Sign In
          </Link>
        </Empty>
      </section>
    );
  return (
    <section className="container band">
      <SectionTitle
        eyebrow="YOUR AUTOLUX"
        title={`Welcome, ${user.name.split(" ")[0]}.`}
      >
        <button className="button secondary" onClick={logout}>
          <LogOut size={17} />
          Sign Out
        </button>
      </SectionTitle>
      <ErrorMessage error={error} />
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
      <div className="account-grid">
        <form
          className="form"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const f = new FormData(e.currentTarget);
              await api("account", "PATCH", {
                name: f.get("name"),
                phone: f.get("phone") || undefined,
              });
              await refresh();
              setMessage("Profile updated.");
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <h2>Your profile</h2>
          <label>
            Name
            <input name="name" defaultValue={user.name} required />
          </label>
          <label>
            Email
            <input value={user.email} readOnly />
          </label>
          <label>
            Phone
            <input name="phone" defaultValue={user.phone || ""} />
          </label>
          <button className="button">Save Profile</button>
          <Link className="text-link" href="/favorites">
            View saved vehicles
          </Link>
        </form>
        <div>
          <h2>Test drive requests</h2>
          {data?.testDrives.length ? (
            data.testDrives.map((r) => (
              <div className="request-row" key={r.id}>
                <strong>
                  {r.vehicle?.brand} {r.vehicle?.model}
                </strong>
                <p>
                  {new Date(r.requestedDate + "T12:00:00").toLocaleDateString(
                    "en-US",
                  )}{" "}
                  at {r.requestedTime}
                </p>
                <span className="status">{r.status}</span>
              </div>
            ))
          ) : (
            <p className="muted">No test drive requests yet.</p>
          )}
          <h2>Inquiries</h2>
          {data?.inquiries.length ? (
            data.inquiries.map((r) => (
              <div className="request-row" key={r.id}>
                <strong>
                  {r.vehicle
                    ? `${r.vehicle.brand} ${r.vehicle.model}`
                    : "Dealership inquiry"}
                </strong>
                <p>{r.message}</p>
                <span className="status">{r.status}</span>
              </div>
            ))
          ) : (
            <p className="muted">No inquiries yet.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Admin({ user, loaded }: { user: User | null; loaded: boolean }) {
  const [tab, setTab] = useState("overview"),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  if (!loaded) return <Loading />;
  if (!user || user.role !== "ADMIN")
    return (
      <section className="container band">
        <Empty title="Administrator access required.">
          <Link className="button" href="/sign-in?next=/admin">
            Sign In
          </Link>
        </Empty>
      </section>
    );
  return (
    <div className="admin-shell">
      <aside className="admin-nav">
        <span className="eyebrow">DEALERSHIP MANAGEMENT</span>
        <h2>AutoLux USA</h2>
        <p>Ysairen Wendy</p>
        {[
          ["overview", "Overview", LayoutDashboard],
          ["inventory", "Inventory", CarFront],
          ["inquiries", "Inquiries", MessageSquare],
          ["test-drives", "Test Drives", CalendarDays],
          ["customers", "Customers", Users],
          ["sales", "Sales Records", Scale],
          ["settings", "Dealership", Settings2],
          ["testimonials", "Testimonials", Sparkles],
        ].map(([id, label, Icon]) => {
          const I = Icon as typeof CarFront;
          return (
            <button
              key={String(id)}
              className={tab === id ? "active" : ""}
              onClick={() => {
                setTab(String(id));
                setError("");
                setMessage("");
              }}
            >
              <I size={18} />
              {String(label)}
            </button>
          );
        })}
        <Link href="/cars">View public inventory</Link>
      </aside>
      <section className="admin-content">
        <div className="admin-title">
          <div>
            <span className="eyebrow">AUTOLUX USA — YSAIREN WENDY</span>
            <h1>
              {tab === "test-drives"
                ? "Test Drives"
                : tab.charAt(0).toUpperCase() + tab.slice(1)}
            </h1>
          </div>
          <span className="admin-user">
            <ShieldCheck size={17} />
            {user.name}
          </span>
        </div>
        <ErrorMessage error={error} />
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {tab === "overview" ? (
          <AdminOverview />
        ) : tab === "inventory" ? (
          <AdminInventory notify={setMessage} />
        ) : [
            "inquiries",
            "test-drives",
            "customers",
            "sales",
            "testimonials",
          ].includes(tab) ? (
          <AdminRecords key={tab} type={tab} notify={setMessage} />
        ) : (
          <AdminSettings notify={setMessage} />
        )}
      </section>
    </div>
  );
}
function AdminOverview() {
  type Stats = {
    total: number;
    available: number;
    sold: number;
    pending: number;
    drives: number;
    statusCounts: { status: string; _count: number }[];
    activity: {
      id: string;
      action: string;
      entityType: string;
      timestamp: string;
      actor: { name: string } | null;
    }[];
    sales: { _count: number; _sum: { amount: number | null } };
  };
  const [data, setData] = useState<Stats | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    api<Stats>("admin/stats")
      .then(setData)
      .catch((e) => setError(e.message));
  }, []);
  if (error) return <ErrorMessage error={error} />;
  if (!data) return <Loading />;
  return (
    <>
      <div className="stats-grid">
        {[
          ["Total Vehicles", data.total],
          ["Available", data.available],
          ["Sold", data.sold],
          ["Pending Inquiries", data.pending],
          ["Test Drive Requests", data.drives],
          ["Recorded Sales", data.sales._count],
        ].map(([label, value]) => (
          <div key={String(label)}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="admin-two">
        <section>
          <h2>Inventory distribution</h2>
          {data.statusCounts.map((v) => (
            <div className="bar-row" key={v.status}>
              <span>{v.status}</span>
              <div>
                <i
                  style={{
                    width: `${Math.max(1, (v._count / Math.max(1, data.total)) * 100)}%`,
                  }}
                />
              </div>
              <strong>{v._count}</strong>
            </div>
          ))}
          <p className="fine-print">
            Counts reflect stored inventory, including sample listings. Sold
            status does not imply a recorded transaction.
          </p>
          <p>
            Recorded sales value:{" "}
            <strong>{dollars(data.sales._sum.amount || 0)}</strong>
          </p>
        </section>
        <section>
          <h2>Recent activity</h2>
          {data.activity.length ? (
            data.activity.map((a) => (
              <div className="activity" key={a.id}>
                <span>
                  {a.entityType} · {a.action.replaceAll("_", " ")}
                </span>
                <small>
                  {a.actor?.name || "Setup"} ·{" "}
                  {new Date(a.timestamp).toLocaleDateString("en-US")}
                </small>
              </div>
            ))
          ) : (
            <p className="muted">No administrative activity recorded.</p>
          )}
        </section>
      </div>
    </>
  );
}
function AdminInventory({ notify }: { notify: (s: string) => void }) {
  const [result, setResult] = useState<Result | null>(null),
    [error, setError] = useState(""),
    [q, setQ] = useState(""),
    [page, setPage] = useState(1),
    [editing, setEditing] = useState<Vehicle | "new" | null>(null);
  const load = useCallback(
    () =>
      api<Result>(`admin/vehicles?q=${encodeURIComponent(q)}&page=${page}`)
        .then(setResult)
        .catch((e) => setError(e.message)),
    [q, page],
  );
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <>
      <div className="admin-toolbar">
        <label className="inventory-search">
          <Search size={18} />
          <input
            placeholder="Search inventory"
            aria-label="Search inventory"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <button className="button" onClick={() => setEditing("new")}>
          <Plus size={18} />
          Add Vehicle
        </button>
      </div>
      <ErrorMessage error={error} />
      {result ? (
        <>
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Vehicle</th>
                  <th>Price</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Featured</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.items.map((v) => (
                  <tr key={v.id}>
                    <td>
                      <div className="table-car">
                        <img src={imageUrl(v.images[0]?.storageKey)} alt="" />
                        <span>
                          <strong>
                            {v.year} {v.brand} {v.model}
                          </strong>
                          <small>
                            {v.mileage.toLocaleString()} miles{" "}
                            {v.demo ? "· SAMPLE" : ""}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>{dollars(v.price)}</td>
                    <td>{v.location}</td>
                    <td>
                      <span className="status">{v.status}</span>
                    </td>
                    <td>{v.featured ? "Yes" : "No"}</td>
                    <td>
                      <div className="inline-actions">
                        <button
                          className="icon-btn"
                          onClick={() => setEditing(v)}
                          title="Edit vehicle"
                          aria-label="Edit vehicle"
                        >
                          <Pencil size={17} />
                        </button>
                        <button
                          className="icon-btn"
                          title="Archive listing"
                          aria-label="Archive listing"
                          onClick={async () => {
                            if (
                              !confirm(
                                "Archive this listing? Existing customer requests will be retained.",
                              )
                            )
                              return;
                            try {
                              await api("admin/vehicles/" + v.id, "DELETE");
                              notify(
                                "Listing archived; related records retained.",
                              );
                              void load();
                            } catch (e) {
                              setError((e as Error).message);
                            }
                          }}
                        >
                          <Archive size={17} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!result.items.length && <Empty title="No inventory found." />}
          <div className="pagination">
            <button
              className="icon-btn"
              disabled={page === 1}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft />
            </button>
            <span>
              {result.total} vehicles · Page {page}
            </span>
            <button
              className="icon-btn"
              disabled={page >= result.pages}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Next page"
            >
              <ChevronRight />
            </button>
          </div>
        </>
      ) : (
        <Loading />
      )}
      {editing && (
        <Modal
          title={editing === "new" ? "Add a vehicle" : "Edit vehicle"}
          onClose={() => setEditing(null)}
        >
          <VehicleEditor
            item={editing === "new" ? null : editing}
            onSave={() => {
              setEditing(null);
              notify("Vehicle saved.");
              void load();
            }}
          />
        </Modal>
      )}
    </>
  );
}
function VehicleEditor({
  item,
  onSave,
}: {
  item: Vehicle | null;
  onSave: () => void;
}) {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState<Vehicle | null>(item),
    [images, setImages] = useState(item?.images || []);
  const initial: Record<string, string | number> = {
    brand: "",
    model: "",
    trim: "",
    year: new Date().getFullYear(),
    price: "",
    mileage: 0,
    mpg: "",
    transmission: "Automatic",
    fuelType: "Gasoline",
    bodyType: "SUV",
    condition: "Used",
    color: "",
    interiorColor: "",
    engine: "",
    drivetrain: "AWD",
    seats: 5,
    vin: "",
    city: "",
    state: "TX",
    zip: "",
    status: "AVAILABLE",
    description: "",
    features: "",
  };
  if (item)
    for (const k of Object.keys(initial))
      initial[k] =
        k === "price"
          ? item.price / 100
          : k === "features"
            ? item.features.join(", ")
            : String(item[k as keyof Vehicle] ?? "");
  return (
    <>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setBusy(true);
          const f = new FormData(e.currentTarget),
            data: Record<string, unknown> = {};
          for (const k of Object.keys(initial)) data[k] = f.get(k);
          for (const k of ["year", "mileage", "seats"])
            data[k] = Number(data[k]);
          data.price = Math.round(Number(data.price) * 100);
          data.mpg = data.mpg ? Number(data.mpg) : null;
          data.vin = data.vin || null;
          data.features = String(data.features)
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean);
          data.featured = f.has("featured");
          data.demo = f.has("demo");
          try {
            const r = await api<{ item: Vehicle }>(
              "admin/vehicles" + (saved ? "/" + saved.id : ""),
              saved ? "PATCH" : "POST",
              data,
            );
            setSaved(r.item);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <ErrorMessage error={error} />
        <div className="two-col">
          {Object.entries(initial)
            .filter(([k]) => !["description", "features"].includes(k))
            .map(([key, value]) => {
              const choices: Record<string, string[]> = {
                transmission: ["Automatic", "Manual"],
                fuelType: [
                  "Gasoline",
                  "Diesel",
                  "Electric",
                  "Hybrid",
                  "Plug-in Hybrid",
                ],
                bodyType: [
                  "SUV",
                  "Sedan",
                  "Coupe",
                  "Truck",
                  "Convertible",
                  "Wagon",
                  "Hatchback",
                  "Van",
                ],
                condition: ["New", "Used", "Certified Pre-Owned"],
                drivetrain: ["AWD", "FWD", "RWD", "4WD"],
                status: ["AVAILABLE", "RESERVED", "SOLD", "ARCHIVED"],
                state: states,
              };
              return (
                <label key={key}>
                  {key === "price"
                    ? "Price (USD)"
                    : key === "mileage"
                      ? "Mileage (miles)"
                      : key.replace(/([A-Z])/g, " $1")}
                  {choices[key] ? (
                    <select name={key} defaultValue={value}>
                      {choices[key].map((o) => (
                        <option key={o}>{o}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      name={key}
                      defaultValue={value}
                      type={
                        ["price", "mileage", "year", "seats", "mpg"].includes(
                          key,
                        )
                          ? "number"
                          : "text"
                      }
                      min="0"
                      step={key === "price" ? "0.01" : "1"}
                      required={
                        !["trim", "mpg", "vin", "interiorColor"].includes(key)
                      }
                    />
                  )}
                </label>
              );
            })}
        </div>
        <label>
          Description
          <textarea
            name="description"
            rows={4}
            required
            minLength={20}
            defaultValue={initial.description}
          />
        </label>
        <label>
          Features (comma separated)
          <input name="features" defaultValue={initial.features} />
        </label>
        <label className="check-label">
          <input
            name="featured"
            type="checkbox"
            defaultChecked={item?.featured}
          />
          Featured listing
        </label>
        <label className="check-label">
          <input
            name="demo"
            type="checkbox"
            defaultChecked={item?.demo ?? true}
          />
          Demonstration inventory
        </label>
        <button className="button" disabled={busy}>
          {busy ? "Saving..." : "Save Vehicle"}
        </button>
      </form>
      {saved && (
        <section className="upload-section">
          <p className="notice">
            Vehicle saved. Upload photographs or finish editing.
          </p>
          <h3>Vehicle photographs</h3>
          <div className="editor-images">
            {images.map((im) => (
              <div key={im.id}>
                <img src={imageUrl(im.storageKey)} alt={im.altText} />
                <button
                  className="icon-btn"
                  aria-label="Remove photograph"
                  title="Remove photograph"
                  onClick={async () => {
                    try {
                      await api("admin/images/" + im.id, "DELETE");
                      setImages((v) => v.filter((x) => x.id !== im.id));
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <label className="upload-label">
            <ImagePlus size={20} />
            Add photos (JPEG, PNG, WebP; up to 10 MB each)
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={async (e) => {
                setBusy(true);
                setError("");
                try {
                  for (const file of Array.from(e.target.files || [])) {
                    const f = new FormData();
                    f.set("file", file);
                    f.set("vehicleId", saved.id);
                    f.set(
                      "altText",
                      `${saved.year} ${saved.brand} ${saved.model} photograph`,
                    );
                    await api("admin/uploads", "POST", f);
                  }
                  const r = await api<{ item: Vehicle }>(
                    "vehicles/" + saved.id,
                  );
                  setImages(r.item.images);
                } catch (e) {
                  setError((e as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          <button className="button secondary" disabled={busy} onClick={onSave}>
            Finish Editing
          </button>
        </section>
      )}
    </>
  );
}
function AdminRecords({
  type,
  notify,
}: {
  type: string;
  notify: (s: string) => void;
}) {
  type Row = RequestItem & {
    name?: string;
    role?: string;
    active?: boolean;
    amount?: number;
    soldAt?: string;
    notes?: string;
    quote?: string;
    demo?: boolean;
  };
  const [items, setItems] = useState<Row[]>([]),
    [error, setError] = useState(""),
    [q, setQ] = useState(""),
    [status, setStatus] = useState(""),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1);
  const load = useCallback(
    () =>
      api<{ items: Row[]; pages?: number }>(
        `admin/${type}?q=${encodeURIComponent(q)}&status=${status}&page=${page}`,
      )
        .then((r) => {
          setItems(r.items);
          setPages(r.pages || 1);
        })
        .catch((e) => setError(e.message)),
    [type, q, status, page],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const requests = ["inquiries", "test-drives"].includes(type);
  return (
    <>
      <ErrorMessage error={error} />
      {requests && (
        <div className="admin-toolbar">
          <input
            aria-label="Search requests"
            placeholder="Search name or email"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
          <select
            aria-label="Filter request status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            {["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
      )}
      {type === "testimonials" && (
        <form
          className="form record-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget,
              f = new FormData(form);
            try {
              await api("admin/testimonials", "POST", {
                name: f.get("name"),
                quote: f.get("quote"),
                demo: f.has("demo"),
              });
              form.reset();
              notify(
                "Testimonial saved. Enable the section in Dealership settings when appropriate.",
              );
              void load();
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <h2>Add a testimonial</h2>
          <label>
            Name
            <input name="name" required />
          </label>
          <label>
            Quotation
            <textarea name="quote" required minLength={10} />
          </label>
          <label className="check-label">
            <input type="checkbox" name="demo" defaultChecked />
            Demonstration testimonial
          </label>
          <button className="button">Save Testimonial</button>
        </form>
      )}
      {type === "sales" && (
        <form
          className="form record-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            try {
              await api("admin/sales", "POST", {
                vehicleId: f.get("vehicleId"),
                amount: Math.round(Number(f.get("amount")) * 100),
                soldAt: new Date(
                  String(f.get("soldAt")) + "T12:00:00",
                ).toISOString(),
                notes: f.get("notes"),
              });
              notify("Actual sale recorded.");
              void load();
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <h2>Record an actual completed sale</h2>
          <label>
            Vehicle ID
            <input name="vehicleId" required />
          </label>
          <div className="two-col">
            <label>
              Amount (USD)
              <input name="amount" type="number" step="0.01" min="1" required />
            </label>
            <label>
              Sale date
              <input
                name="soldAt"
                type="date"
                required
                max={new Date().toISOString().slice(0, 10)}
              />
            </label>
          </div>
          <label>
            Internal note
            <input name="notes" />
          </label>
          <button className="button">Record Sale</button>
          <p className="fine-print">
            For genuine transactions only. This does not process a payment.
          </p>
        </form>
      )}
      {items.length ? (
        <div className="records">
          {items.map((row) => (
            <article className="record" key={row.id}>
              <div>
                <strong>
                  {row.customerName ||
                    row.name ||
                    `${row.vehicle?.brand} ${row.vehicle?.model}`}
                </strong>
                <p>{row.email || row.quote || dollars(row.amount || 0)}</p>
                {row.vehicle && (
                  <p>
                    {row.vehicle.year} {row.vehicle.brand} {row.vehicle.model}
                  </p>
                )}
                {row.message && <p>{row.message}</p>}
                {row.phone && <p>{row.phone}</p>}
                {row.requestedDate && (
                  <p>
                    {new Date(
                      row.requestedDate + "T12:00:00",
                    ).toLocaleDateString("en-US")}{" "}
                    · {row.requestedTime}
                  </p>
                )}
                {row.soldAt && (
                  <p>{new Date(row.soldAt).toLocaleDateString("en-US")}</p>
                )}
                {row.demo && <span className="status">DEMONSTRATION</span>}
              </div>
              {requests ? (
                <form
                  className="form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    try {
                      await api("admin/" + type + "/" + row.id, "PATCH", {
                        status: f.get("status"),
                        ...(type === "inquiries"
                          ? { internalNotes: f.get("internalNotes") }
                          : {}),
                      });
                      notify("Request updated.");
                      void load();
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <label>
                    Status
                    <select name="status" defaultValue={row.status}>
                      {["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        ),
                      )}
                    </select>
                  </label>
                  {type === "inquiries" && (
                    <label>
                      Internal notes
                      <textarea
                        name="internalNotes"
                        defaultValue={row.internalNotes}
                      />
                    </label>
                  )}
                  <button className="button secondary">Save Changes</button>
                </form>
              ) : type === "customers" ? (
                <div>
                  <span className="status">{row.role}</span>
                  {row.role !== "ADMIN" && (
                    <button
                      className="button secondary"
                      onClick={async () => {
                        try {
                          await api("admin/customers/" + row.id, "PATCH", {
                            active: !row.active,
                          });
                          notify("Customer account updated.");
                          void load();
                        } catch (e) {
                          setError((e as Error).message);
                        }
                      }}
                    >
                      {row.active ? "Disable account" : "Enable account"}
                    </button>
                  )}
                </div>
              ) : type === "testimonials" ? (
                <button
                  className="icon-btn"
                  title="Delete testimonial"
                  aria-label="Delete testimonial"
                  onClick={async () => {
                    if (!confirm("Delete this testimonial?")) return;
                    await api("admin/testimonials/" + row.id, "DELETE");
                    void load();
                  }}
                >
                  <Trash2 size={18} />
                </button>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <Empty title="No records found." />
      )}
      {pages > 1 && (
        <div className="pagination">
          <button
            className="icon-btn"
            disabled={page === 1}
            aria-label="Previous page"
            onClick={() => setPage((v) => v - 1)}
          >
            <ChevronLeft />
          </button>
          <span>
            Page {page} of {pages}
          </span>
          <button
            className="icon-btn"
            disabled={page >= pages}
            aria-label="Next page"
            onClick={() => setPage((v) => v + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
}
function AdminSettings({ notify }: { notify: (s: string) => void }) {
  const [data, setData] = useState<Settings | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    api<{ settings: Settings }>("settings")
      .then((r) => setData(r.settings))
      .catch((e) => setError(e.message));
  }, []);
  if (!data)
    return (
      <>
        <ErrorMessage error={error} />
        <Loading />
      </>
    );
  return (
    <form
      className="form settings-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        try {
          await api("admin/settings", "PATCH", {
            email: f.get("email"),
            phone: f.get("phone"),
            address: f.get("address"),
            hours: f.get("hours"),
            biography: f.get("biography"),
            whatsapp: f.get("whatsapp"),
            showTestimonials: f.has("showTestimonials"),
          });
          notify(
            "Dealership settings saved. Refresh public pages to see updates.",
          );
        } catch (e) {
          setError((e as Error).message);
        }
      }}
    >
      <ErrorMessage error={error} />
      <h2>Business information</h2>
      <p>AutoLux USA — owned by Ysairen Wendy. Enter verified details only.</p>
      {(["email", "phone", "address", "hours", "whatsapp"] as const).map(
        (k) => (
          <label key={k}>
            {k === "whatsapp"
              ? "WhatsApp number (digits with country code)"
              : k}
            <input
              name={k}
              type={k === "email" ? "email" : "text"}
              defaultValue={data[k]}
            />
          </label>
        ),
      )}
      <label>
        Owner biography
        <textarea name="biography" rows={5} defaultValue={data.biography} />
      </label>
      <label className="upload-label">
        <ImagePlus />
        Upload verified owner portrait
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const f = new FormData();
            f.set("file", file);
            f.set("owner", "true");
            try {
              await api("admin/uploads", "POST", f);
              notify("Owner portrait saved.");
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        />
      </label>
      <label className="check-label">
        <input
          name="showTestimonials"
          type="checkbox"
          defaultChecked={data.showTestimonials}
        />
        Show testimonials on the public website
      </label>
      <button className="button">Save Settings</button>
    </form>
  );
}
