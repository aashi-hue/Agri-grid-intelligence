
import "./DashboardThemes.css";
import { useCallback, useEffect, useState } from "react";
import AdminDashboard from "./AdminDashboard";
import { trackEvent, trackPageView } from "./analytics";
import {
  MapContainer,
  TileLayer,
  Polygon,
  Popup
} from "react-leaflet";
import {
  api,
  setSession,
  clearSession,
  getUser
} from "./api";

const roles = [
  "Farmer",
  "Aggregator",
  "Transporter",
  "Processor"
];

const materials = [
  "Paddy Straw",
  "Cotton Stalks",
  "Wheat Straw",
  "Other"
];

export default function App() {
  const [user, setUser] = useState(getUser());
  const [tab, setTab] = useState("Overview");
  const [lots, setLots] = useState([]);
  const [supply, setSupply] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [showAuth, setShowAuth] = useState(false);
  const [otp, setOtp] = useState("");

  const [auth, setAuth] = useState({
    name: "",
    email: "",
    password: "",
    role: "Farmer"
  });

  const [lot, setLot] = useState({
    name: "Paddy Straw",
    quantity: "",
    location: "",
    date: "",
    lat: "",
    lng: "",
    moisture: "",
    notes: ""
  });

  const [profile, setProfile] = useState({
    facility_name: "",
    location: "",
    lat: "",
    lng: "",
    accepted_materials: [
      "Paddy Straw",
      "Cotton Stalks"
    ],
    min_quantity: "1",
    max_quantity: "100"
  });

  const [valueCalc, setValueCalc] = useState({
    quantity: 5,
    rate: 1800,
    transport: 300,
    handling: 100
  });

  const [trace, setTrace] = useState(null);

  const refresh = useCallback(async () => {
    if (!user) return;

    try {
      const listingsResponse = await api("/api/listings");

      const listings = Array.isArray(listingsResponse)
        ? listingsResponse
        : listingsResponse.listings || [];

      setLots(listings);
    } catch (error) {
      setNotice(error.message);
      return;
    }

    try {
      const supplyResponse = await api("/api/map/supply");

      const supplyData = Array.isArray(supplyResponse)
        ? supplyResponse
        : supplyResponse.supply || supplyResponse.cells || [];

      setSupply(supplyData);
    } catch (error) {
      console.warn("Supply map unavailable:", error.message);
      setSupply([]);
    }

    if (["Aggregator", "Processor"].includes(user.role)) {
      try {
        const matchingResponse = await api("/api/matching/suggestions");
        const matchingData = Array.isArray(matchingResponse)
          ? matchingResponse
          : matchingResponse.suggestions || [];
        setSuggestions(matchingData);
      } catch (error) {
        console.warn("Matching unavailable:", error.message);
        setSuggestions([]);
      }
    } else {
      setSuggestions([]);
    }
  }, [user]);

  useEffect(() => {
    // Initial fetch synchronizes this component with backend data.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh]);

  useEffect(() => {
    trackPageView(user ? `/workspace/${tab.toLowerCase().replaceAll(" ", "-")}` : "/");
  }, [user, tab]);

  async function submitAuth(e) {
    e.preventDefault();
    setBusy(true);
    setNotice("");

    try {
      if (authMode === "verify") {
        const data = await api("/api/auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ email: auth.email, code: otp })
        });
        setSession(data);
        setUser(data.user);
        setTab("Overview");
        trackEvent("sign_up", { method: "email", user_role: data.user.role });
      } else if (authMode === "forgot") {
        const data = await api("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email: auth.email })
        });
        setAuthMode("reset");
        setNotice(data.message || "Check your email for a password reset code.");
      } else if (authMode === "reset") {
        const data = await api("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ email: auth.email, code: otp, password: auth.password })
        });
        setAuthMode("login");
        setOtp("");
        setAuth(current => ({ ...current, password: "" }));
        setNotice(data.message || "Password reset. You can now log in.");
      } else {
        const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
        const data = await api(endpoint, { method: "POST", body: JSON.stringify(auth) });
        if (authMode === "register" && data.requiresEmailVerification) {
          setAuthMode("verify");
          setOtp("");
          setNotice("We sent a 6-digit verification code to your email. Enter it below to activate your account.");
        } else {
          setSession(data);
          setUser(data.user);
          setTab("Overview");
          if (authMode === "login") trackEvent("login", { method: "email", user_role: data.user.role });
        }
      }
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setBusy(true);
    setNotice("");
    try {
      const data = await api("/api/auth/resend-verification", {
        method: "POST",
        body: JSON.stringify({ email: auth.email })
      });
      setNotice(data.message || "A new code has been sent.");
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function createLot(e) {
    e.preventDefault();
    setBusy(true);
    setNotice("");

    try {
      await api("/api/listings", {
        method: "POST",
        body: JSON.stringify({
          material: lot.name,
          quantity: Number(lot.quantity),
          unit: "tonnes",
          location: lot.location,
          availabilityDate: lot.date,
          qualityNotes: lot.notes,
          lat: Number(lot.lat),
          lng: Number(lot.lng),
          moisture: lot.moisture
            ? Number(lot.moisture)
            : null
        })
      });
      trackEvent("listing_created", { material: lot.name, quantity_unit: "tonnes" });

      setLot({
        name: "Paddy Straw",
        quantity: "",
        location: "",
        date: "",
        lat: "",
        lng: "",
        moisture: "",
        notes: ""
      });

      setNotice("Residue listing saved to MongoDB.");
      await refresh();
    } catch (e) {
      setNotice(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id, status) {
    try {
      const endpoint = status === "Collected"
        ? `/api/collections/${id}/collect`
        : status === "Received"
          ? `/api/collections/${id}/receive`
          : null;
      if (!endpoint) throw new Error("This status change is not available for your role.");
      await api(endpoint, { method: "PATCH", body: JSON.stringify({}) });
      setNotice(`Status updated: ${status}`);
      trackEvent(status === "Collected" ? "collection_collected" : "collection_received", { listing_id: id });
      await refresh();
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function saveProfile(e) {
    e.preventDefault();

    try {
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          ...profile,
          lat: Number(profile.lat),
          lng: Number(profile.lng),
          min_quantity: Number(profile.min_quantity),
          max_quantity: Number(profile.max_quantity)
        })
      });

      setNotice("Processor profile saved.");
    } catch (e) {
      setNotice(e.message);
    }
  }

  async function showTrace(id) {
    try {
      setTrace(await api(`/api/trace/${id}`));
      setTab("Traceability");
    } catch (e) {
      setNotice(e.message);
    }
  }

  function logout() {
    clearSession();
    setUser(null);
    setLots([]);
    setTab("Overview");
  }

  const total = lots.reduce(
    (a, x) => a + Number(x.quantity || 0),
    0
  );

  const available = lots.filter(
    x => x.status === "Available"
  ).length;

  const pending = lots.filter(
    x => x.status === "Requested"
  ).length;

  const collected = lots.filter(
    x => x.status === "Collected"
  ).length;

  const nav = [
    "Overview",
    ...(user?.role === "Farmer" ? ["Add residue"] : []),
    "Supply map",
    ...(user?.role === "Aggregator" ? ["Matching"] : []),
    ...(user?.role === "Processor"
      ? ["Matching", "Processor profile"]
      : []),
    ...(user?.role === "Transporter" ? ["Pickup jobs"] : []),
    "Shipments",
    "Traceability",
    "Net value"
  ];

  if (!user) {
    if (!showAuth) {
      return (
        <div className="onboarding">
          <nav className="onboard-nav">
            <div className="onboard-brand">
              <span className="onboard-logo">A</span>
              <div>
                <strong>agrigrid</strong>
                <small>INTELLIGENCE</small>
              </div>
            </div>

            <div className="onboard-nav-actions">
              <button
                className="onboard-login"
                onClick={() => {
                  setAuthMode("login");
                  setNotice("");
                  setShowAuth(true);
                }}
              >
                Log in
              </button>

              <button
                className="onboard-nav-cta"
                onClick={() => {
                  setAuthMode("register");
                  setNotice("");
                  setShowAuth(true);
                }}
              >
                Get started <span>↗</span>
              </button>
            </div>
          </nav>

          <main>
            <section className="onboard-hero">
              <div className="onboard-copy">
                <div className="onboard-pill">
                  <span className="live-dot"></span>
                  THE FUTURE OF AGRICULTURAL SUPPLY CHAINS
                </div>

                <h1>
                  Waste less.
                  <br />
                  <span>Grow more.</span>
                  <br />
                  Connect better.
                </h1>

                <p className="onboard-description">
                  Bringing farmers, aggregators, transporters and
                  processors together. Turn agricultural residue
                  into valuable resources with one connected platform.
                </p>

                <div className="onboard-hero-actions">
                  <button
                    className="onboard-primary"
                    onClick={() => {
                      setAuthMode("register");
                      setNotice("");
                      setShowAuth(true);
                    }}
                  >
                    Join the network <span>→</span>
                  </button>

                  <button
                    className="onboard-secondary"
                    onClick={() => {
                      setAuthMode("login");
                      setNotice("");
                      setShowAuth(true);
                    }}
                  >
                    I already have an account
                  </button>
                </div>

                <div className="onboard-trust">
                  <div className="trust-avatars">
                    <span>F</span>
                    <span>A</span>
                    <span>T</span>
                    <span>P</span>
                  </div>
                  <p>One network. Multiple possibilities.</p>
                </div>
              </div>

              <div className="onboard-visual">
                <div className="visual-glow"></div>

                <div className="visual-topline">
                  <span>AGRIGRID NETWORK</span>
                  <span className="visual-status">
                    <i></i> CONNECTED
                  </span>
                </div>

                <div className="visual-center">
                  <div className="orbit orbit-one"></div>
                  <div className="orbit orbit-two"></div>

                  <div className="visual-core">
                    <span>✳</span>
                    <strong>AgriGrid</strong>
                    <small>ONE CONNECTED ECOSYSTEM</small>
                  </div>

                  <div className="orbit-node node-farmer">
                    <span>🌾</span>
                    <small>FARMERS</small>
                  </div>

                  <div className="orbit-node node-aggregator">
                    <span>🤝</span>
                    <small>AGGREGATORS</small>
                  </div>

                  <div className="orbit-node node-transporter">
                    <span>🚛</span>
                    <small>TRANSPORT</small>
                  </div>

                  <div className="orbit-node node-processor">
                    <span>🏭</span>
                    <small>PROCESSORS</small>
                  </div>
                </div>

                <div className="visual-bottom">
                  <div>
                    <span className="visual-number">01</span>
                    <strong>Discover</strong>
                    <small>Find available residue</small>
                  </div>

                  <div>
                    <span className="visual-number">02</span>
                    <strong>Connect</strong>
                    <small>Meet the right partners</small>
                  </div>

                  <div>
                    <span className="visual-number">03</span>
                    <strong>Deliver</strong>
                    <small>Track the journey</small>
                  </div>
                </div>
              </div>
            </section>

            <section className="onboard-features">
              <div className="feature-intro">
                <span>BUILT FOR THE ENTIRE ECOSYSTEM</span>
                <h2>
                  Every part of the journey.
                  <br />
                  <em>One smarter platform.</em>
                </h2>
              </div>

              <div className="feature-grid">
                <article className="feature-card">
                  <div className="feature-icon">🌱</div>
                  <span>01 / SUPPLY</span>
                  <h3>Discover supply</h3>
                  <p>
                    Find agricultural residue listings, quantities,
                    locations and availability in one place.
                  </p>
                </article>

                <article className="feature-card">
                  <div className="feature-icon">🔗</div>
                  <span>02 / MATCHING</span>
                  <h3>Make connections</h3>
                  <p>
                    Bring the right farmers, aggregators and
                    processing facilities together.
                  </p>
                </article>

                <article className="feature-card">
                  <div className="feature-icon">📍</div>
                  <span>03 / TRACEABILITY</span>
                  <h3>Track every step</h3>
                  <p>
                    Follow collection, transportation and delivery
                    through a connected supply chain.
                  </p>
                </article>
              </div>
            </section>

            <section className="onboard-bottom-cta">
              <div>
                <span>YOUR NEXT STEP STARTS HERE</span>
                <h2>Be part of a better supply chain.</h2>
                <p>
                  Create your account and find your place in the
                  AgriGrid network.
                </p>
              </div>

              <button
                onClick={() => {
                  setAuthMode("register");
                  setNotice("");
                  setShowAuth(true);
                }}
              >
                Create your account <span>↗</span>
              </button>
            </section>
            <FeedbackForm />
          </main>

          <footer className="onboard-footer">
            <strong>agrigrid</strong>
            <span>Building a more connected, circular future.</span>
            <span>© 2026 AgriGrid Intelligence</span>
          </footer>
        </div>
      );
    }

    return (
      <div className="auth-shell onboard-auth-shell">
        <button
          className="auth-back"
          onClick={() => setShowAuth(false)}
        >
          ← Back to home
        </button>

        <div className="auth-brand">
          <span className="logo">A</span>
          <div>
            <b>AgriGrid</b>
            <small>INTELLIGENCE</small>
          </div>
        </div>

        <div className="auth-card">
          <p className="eyebrow">
            AGRICULTURAL RESIDUE NETWORK
          </p>

          <h1>
            {authMode === "login" ? "Welcome back." :
              authMode === "register" ? "Find your place in the network." :
                authMode === "verify" ? "Verify your email." :
                  authMode === "forgot" ? "Reset your password." : "Choose a new password."}
          </h1>

          <p className="muted">
            {authMode === "login" ? "Log in to continue to your AgriGrid workspace." :
              authMode === "register" ? "Create an account and start connecting with the AgriGrid ecosystem." :
                authMode === "verify" ? `Enter the 6-digit code sent to ${auth.email}.` :
                  authMode === "forgot" ? "Enter the email address linked to your AgriGrid account." :
                    "Enter the 6-digit code from your email and choose a new password."}
          </p>

          <form onSubmit={submitAuth}>
            {authMode === "register" && (
              <label>
                Full name
                <input required maxLength="80" value={auth.name}
                  onChange={e => setAuth({ ...auth, name: e.target.value })}
                  placeholder="Your full name" />
              </label>
            )}

            {(authMode === "login" || authMode === "register" || authMode === "forgot") && (
              <label>
                Email
                <input type="email" required maxLength="254" value={auth.email}
                  onChange={e => setAuth({ ...auth, email: e.target.value })}
                  placeholder="you@example.com" />
              </label>
            )}

            {(authMode === "verify" || authMode === "reset") && (
              <label>
                Email
                <input type="email" value={auth.email} readOnly />
              </label>
            )}

            {(authMode === "login" || authMode === "register" || authMode === "reset") && (
              <label>
                {authMode === "reset" ? "New password" : "Password"}
                <input type="password" minLength="8" required value={auth.password}
                  onChange={e => setAuth({ ...auth, password: e.target.value })}
                  placeholder="At least 8 characters" autoComplete={authMode === "login" ? "current-password" : "new-password"} />
              </label>
            )}

            {(authMode === "verify" || authMode === "reset") && (
              <label>
                6-digit verification code
                <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength="6" minLength="6" required value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="000000" />
              </label>
            )}

            {authMode === "register" && (
              <label>
                I am joining as
                <select value={auth.role} onChange={e => setAuth({ ...auth, role: e.target.value })}>
                  {roles.map(r => <option key={r}>{r}</option>)}
                </select>
              </label>
            )}

            <button className="primary wide" disabled={busy}>
              {busy ? "Please wait…" :
                authMode === "login" ? "Log in to AgriGrid →" :
                  authMode === "register" ? "Create my account →" :
                    authMode === "verify" ? "Verify email →" :
                      authMode === "forgot" ? "Send reset code →" : "Reset password →"}
            </button>
          </form>

          {authMode === "login" && <button className="link" type="button" onClick={() => { setAuthMode("forgot"); setNotice(""); }}>Forgot password?</button>}
          {authMode === "verify" && <button className="link" type="button" disabled={busy} onClick={resendVerification}>Resend verification code</button>}
          {authMode === "login" || authMode === "register" ? (
            <button className="link" type="button" onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setNotice(""); }}>
              {authMode === "login" ? "New to AgriGrid? Create an account" : "Already registered? Log in"}
            </button>
          ) : (
            <button className="link" type="button" onClick={() => { setAuthMode("login"); setOtp(""); setNotice(""); }}>Back to login</button>
          )}

          {notice && <p className="alert">{notice}</p>}
        </div>

        <p className="auth-foot">
          A connected supply chain for a circular future.
        </p>
      </div>
    );
  }

  if (user?.role === "Admin") {
    return <AdminDashboard user={user} onLogout={logout} />;
  }

  return (
    <div className={`app theme-${user.role.toLowerCase()}`}>
      <aside className="sidebar">
        <div className="brand">
          <span className="logo">A</span>
          <div>
            <b>agrigrid</b>
            <small>INTELLIGENCE</small>
          </div>
        </div>

        <div className="side-label">
          {user.role} WORKSPACE
        </div>

        <nav>
          {nav.map(n => (
            <button
              key={n}
              className={tab === n ? "active" : ""}
              onClick={() => {
                setTab(n);
                setTrace(null);
              }}
            >
              {({
                Overview: "▦",
                "Add residue": "+",
                "Supply map": "⌖",
                Matching: "◇",
                "Pickup jobs": "↗",
                "Processor profile": "⚙",
                Shipments: "▤",
                Traceability: "◎",
                "Net value": "₹"
              })[n]} {n}
            </button>
          ))}
        </nav>

        <div className="side-user">
          <div className="avatar">
            {user.name?.[0]?.toUpperCase()}
          </div>
          <div>
            <b>{user.name}</b>
            <small>{user.role}</small>
          </div>
        </div>

        <button className="logout" onClick={logout}>
          Log out ↗
        </button>
      </aside>

      <main className="main">
        <header className="top">
          <div>
            <span className="eyebrow">
              AGRIGRID / {user.role.toUpperCase()}
            </span>
            <p>Supply chain operations workspace</p>
          </div>
          <span className="pill">{user.role}</span>
        </header>

        {notice && (
          <div
            className="notice"
            onClick={() => setNotice("")}
          >
            {notice} ×
          </div>
        )}

        {tab === "Overview" && (
          <>
            <section className="hero">
              <div>
                <span className="eyebrow">
                  LOCATION-AWARE SUPPLY INTELLIGENCE
                </span>
                <h1>
                  Good day,{" "}
                  <i>{user.name.split(" ")[0]}.</i>
                </h1>
                <p>
                  Make agricultural residue visible,
                  collectable and traceable.
                </p>
              </div>
              <div className="hero-mark">✳</div>
            </section>

            <div className="stats">
              <Stat
                label="TOTAL SUPPLY"
                value={`${total.toFixed(1)} t`}
                hint="Across visible listings"
              />
              <Stat
                label="AVAILABLE LOTS"
                value={available}
                hint="Ready for collection"
              />
              <Stat
                label="PICKUP REQUESTS"
                value={pending}
                hint="Awaiting pickup"
              />
              <Stat
                label="COLLECTED"
                value={collected}
                hint="Awaiting processor receipt"
              />
            </div>

            <Panel
              title="Recent residue listings"
              action={
                <button
                  className="text-btn"
                  onClick={refresh}
                >
                  Refresh ↻
                </button>
              }
            />

            <LotTable
              lots={lots.slice(0, 8)}
              onTrace={showTrace}
            />
          </>
        )}

        {tab === "Add residue" && (
          <>
            <Heading
              title="Create a residue listing"
              sub="Add material, quantity, availability and farm coordinates."
            />

            <form
              className="form-grid card"
              onSubmit={createLot}
            >
              <label>
                Material
                <select
                  value={lot.name}
                  onChange={e =>
                    setLot({
                      ...lot,
                      name: e.target.value
                    })
                  }
                >
                  {materials.map(m => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>

              <label>
                Quantity (tonnes)
                <input
                  required
                  type="number"
                  min=".1"
                  step=".1"
                  value={lot.quantity}
                  onChange={e =>
                    setLot({
                      ...lot,
                      quantity: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Farm / village location
                <input
                  required
                  value={lot.location}
                  onChange={e =>
                    setLot({
                      ...lot,
                      location: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Available from
                <input
                  required
                  type="date"
                  value={lot.date}
                  onChange={e =>
                    setLot({
                      ...lot,
                      date: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Latitude
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="e.g. 12.97"
                  value={lot.lat}
                  onChange={e =>
                    setLot({
                      ...lot,
                      lat: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Longitude
                <input
                  required
                  type="number"
                  step="any"
                  placeholder="e.g. 77.59"
                  value={lot.lng}
                  onChange={e =>
                    setLot({
                      ...lot,
                      lng: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Moisture % (optional)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={lot.moisture}
                  onChange={e =>
                    setLot({
                      ...lot,
                      moisture: e.target.value
                    })
                  }
                />
              </label>

              <label className="span2">
                Notes
                <textarea
                  value={lot.notes}
                  onChange={e =>
                    setLot({
                      ...lot,
                      notes: e.target.value
                    })
                  }
                />
              </label>

              <button
                className="primary span2"
                disabled={busy}
              >
                Save residue listing →
              </button>
            </form>
          </>
        )}

        {tab === "Supply map" && (
          <>
            <Heading
              title="Supply intelligence map"
              sub="Approximate supply zones grouped by material and location. These are location clusters, not road routes."
            />

            <div className="map-wrap">
              <MapContainer
                center={[20.5, 78.9]}
                zoom={5}
                scrollWheelZoom
                style={{
                  height: "520px",
                  width: "100%"
                }}
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />

                {supply.map(c => (
                  <Polygon
                    key={c.cell}
                    positions={c.boundary}
                    pathOptions={{
                      color: "#55775c",
                      fillColor: "#8eae83",
                      fillOpacity:
                        0.25 + Math.min(c.quantity / 20, 0.55)
                    }}
                  >
                    <Popup>
                      <b>{c.cell}</b>
                      <br />
                      {c.quantity.toFixed(1)} tonnes
                      <br />
                      {Object.entries(c.materials).map(
                        ([k, v]) => (
                          <div key={k}>
                            {k}: {v} t
                          </div>
                        )
                      )}
                    </Popup>
                  </Polygon>
                ))}
              </MapContainer>
            </div>

            <p className="muted">
              {supply.length} approximate supply zones ·{" "}
              {supply
                .reduce((a, x) => a + x.quantity, 0)
                .toFixed(1)}{" "}
              tonnes available
            </p>
          </>
        )}

        {tab === "Matching" && (
          <>
            <Heading
              title="Collection & processor matching"
              sub="Suggestions group compatible material and approximate locations. Review each request before submitting."
            />

            <div className="stack">
              {suggestions.map((s, i) => (
                <article
                  className="card suggestion"
                  key={i}
                >
                  <div>
                    <span className="eyebrow">
                      SUGGESTED COLLECTION · ZONE {s.cell}
                    </span>
                    <h3>
                      {s.material} · {s.quantity} tonnes
                    </h3>
                    <p>{s.reason}</p>
                    <small>
                      {s.locations.join(" · ")}
                    </small>
                  </div>

                  {s.canRequest && <button
                    className="primary"
                    onClick={async () => {
                      try {
                        for (const id of s.lot_ids) {
                          await api(`/api/collections/${id}/request`, { method: "POST", body: JSON.stringify({}) });
                        }
                        trackEvent("collection_request", { material: s.material, listing_count: s.lot_ids.length });
                        setNotice("Collection requests submitted.");
                        await refresh();
                      } catch (e) {
                        setNotice(e.message);
                      }
                    }}
                  >
                    Request collection
                  </button>}
                </article>
              ))}

              {!suggestions.length && (
                <Empty text="No matching supply groups yet. Add more available lots to generate suggestions." />
              )}
            </div>

            <Heading
              title="Eligible processors"
              sub="Processor matches depend on saved intake profiles."
            />

            <ProcessorFinder />
          </>
        )}

        {tab === "Pickup jobs" && (
          <>
            <Heading
              title="Pickup jobs"
              sub="Collection requests assigned to the transporter workspace."
            />

            <LotTable
              lots={lots.filter(
                x =>
                  x.status === "Requested" ||
                  x.status === "Collected"
              )}
              actionLabel="Mark collected"
              actionStatus="Collected"
              onStatus={changeStatus}
              onTrace={showTrace}
            />
          </>
        )}

        {tab === "Processor profile" && (
          <>
            <Heading
              title="Processor intake profile"
              sub="Define accepted materials and quantity limits to enable matching."
            />

            <form
              className="form-grid card"
              onSubmit={saveProfile}
            >
              <label>
                Facility name
                <input
                  required
                  value={profile.facility_name}
                  onChange={e =>
                    setProfile({
                      ...profile,
                      facility_name: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Location
                <input
                  required
                  value={profile.location}
                  onChange={e =>
                    setProfile({
                      ...profile,
                      location: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Latitude
                <input
                  required
                  type="number"
                  step="any"
                  value={profile.lat}
                  onChange={e =>
                    setProfile({
                      ...profile,
                      lat: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Longitude
                <input
                  required
                  type="number"
                  step="any"
                  value={profile.lng}
                  onChange={e =>
                    setProfile({
                      ...profile,
                      lng: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Minimum intake (tonnes)
                <input
                  type="number"
                  min="0"
                  value={profile.min_quantity}
                  onChange={e =>
                    setProfile({
                      ...profile,
                      min_quantity: e.target.value
                    })
                  }
                />
              </label>

              <label>
                Maximum intake (tonnes)
                <input
                  type="number"
                  min=".1"
                  value={profile.max_quantity}
                  onChange={e =>
                    setProfile({
                      ...profile,
                      max_quantity: e.target.value
                    })
                  }
                />
              </label>

              <div className="span2">
                <b>Accepted materials</b>
                <div className="checks">
                  {materials.map(m => (
                    <label key={m}>
                      <input
                        type="checkbox"
                        checked={profile.accepted_materials.includes(m)}
                        onChange={e =>
                          setProfile({
                            ...profile,
                            accepted_materials:
                              e.target.checked
                                ? [...profile.accepted_materials, m]
                                : profile.accepted_materials.filter(
                                    x => x !== m
                                  )
                          })
                        }
                      />
                      {m}
                    </label>
                  ))}
                </div>
              </div>

              <button className="primary span2">
                Save processor profile
              </button>
            </form>
          </>
        )}

        {tab === "Shipments" && (
          <>
            <Heading
              title="Shipment operations"
              sub="Track collection, receipt and processing status across the supply chain."
            />

            <LotTable
              lots={lots}
              actionLabel={
                user.role === "Processor"
                  ? "Confirm receipt"
                  : user.role === "Transporter"
                    ? "Mark collected"
                    : ""
              }
              actionStatus={
                user.role === "Processor"
                  ? "Received"
                  : "Collected"
              }
              onStatus={changeStatus}
              onTrace={showTrace}
            />
          </>
        )}

        {tab === "Traceability" && (
          <>
            <Heading
              title="Residue passport & traceability"
              sub="Follow a lot from farm source through pickup, receipt and processing."
            />

            {trace ? (
              <div className="card">
                <button
                  className="text-btn"
                  onClick={() => setTrace(null)}
                >
                  ← All batches
                </button>

                <h2>{trace.lot.name}</h2>
                <p>
                  {trace.lot.quantity} tonnes ·{" "}
                  {trace.lot.location}
                </p>

                <Timeline history={trace.history} />
              </div>
            ) : (
              <div className="stack">
                {lots.map(x => (
                  <article
                    className="card rowcard"
                    key={x.id || x._id}
                  >
                    <div>
                      <b>
                        {x.material || x.name} · {x.quantity} {x.unit || "tonnes"}
                      </b>
                      <p className="muted">
                        {x.location} · {x.status}
                      </p>
                    </div>

                    <button
                      className="secondary"
                      onClick={() => showTrace(x.id || x._id)}
                    >
                      Open passport →
                    </button>
                  </article>
                ))}

              </div>
            )}
          </>
        )}

        {tab === "Net value" && (
          <>
            <Heading
              title="Estimated net value calculator"
              sub="Indicative estimate only; not a guaranteed farmer payment."
            />

            <div className="form-grid card">
              <label>
                Quantity (tonnes)
                <input
                  type="number"
                  value={valueCalc.quantity}
                  onChange={e =>
                    setValueCalc({
                      ...valueCalc,
                      quantity: +e.target.value
                    })
                  }
                />
              </label>

              <label>
                Indicative rate / tonne (₹)
                <input
                  type="number"
                  value={valueCalc.rate}
                  onChange={e =>
                    setValueCalc({
                      ...valueCalc,
                      rate: +e.target.value
                    })
                  }
                />
              </label>

              <label>
                Transport cost (₹)
                <input
                  type="number"
                  value={valueCalc.transport}
                  onChange={e =>
                    setValueCalc({
                      ...valueCalc,
                      transport: +e.target.value
                    })
                  }
                />
              </label>

              <label>
                Handling / other cost (₹)
                <input
                  type="number"
                  value={valueCalc.handling}
                  onChange={e =>
                    setValueCalc({
                      ...valueCalc,
                      handling: +e.target.value
                    })
                  }
                />
              </label>

              <div className="value-result span2">
                <span>ESTIMATED NET VALUE</span>
                <strong>
                  ₹
                  {(
                    valueCalc.quantity * valueCalc.rate -
                    valueCalc.transport -
                    valueCalc.handling
                  ).toLocaleString("en-IN")}
                </strong>
                <small>
                  Gross ₹
                  {(
                    valueCalc.quantity * valueCalc.rate
                  ).toLocaleString("en-IN")}{" "}
                  less entered costs. Assumptions are user-provided.
                </small>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

function Stat({ label, value, hint }) {
  return (
    <article className="stat">
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{hint}</small>
    </article>
  );
}

function Panel({ title, action }) {
  return (
    <div className="section-head">
      <h2>{title}</h2>
      {action}
    </div>
  );
}

function Heading({ title, sub }) {
  return (
    <div className="page-heading">
      <span className="eyebrow">
        SUPPLY CHAIN INTELLIGENCE
      </span>
      <h1>{title}</h1>
      <p>{sub}</p>
    </div>
  );
}

function Empty({ text }) {
  return <div className="empty">{text}</div>;
}

function LotTable({
  lots,
  onTrace,
  onStatus,
  actionLabel,
  actionStatus
}) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Material</th>
            <th>Quantity</th>
            <th>Location</th>
            <th>Status</th>
            <th>Available</th>
            <th>Actions</th>
          </tr>
        </thead>

        <tbody>
          {lots.map(x => (
            <tr key={x.id || x._id}>
              <td>
                <b>{x.material || x.name}</b>
                <small>{x.owner_name || x.farmerName || ""}</small>
              </td>
              <td>{x.quantity} t</td>
              <td>{x.location}</td>
              <td>
                <span className="status">{x.status}</span>
              </td>
              <td>{x.date || (x.availabilityDate ? new Date(x.availabilityDate).toLocaleDateString() : "—")}</td>
              <td>
                <button
                  className="text-btn"
                  onClick={() => onTrace(x.id || x._id)}
                >
                  Passport
                </button>

                {actionLabel &&
                  (
                    (actionStatus === "Collected" &&
                      x.status === "Requested") ||
                    (actionStatus === "Received" &&
                      x.status === "Collected")
                  ) && (
                    <button
                      className="text-btn"
                      onClick={() =>
                        onStatus(x.id || x._id, actionStatus)
                      }
                    >
                      {actionLabel}
                    </button>
                  )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {!lots.length && (
        <Empty text="No listings found yet." />
      )}
    </div>
  );
}

function Timeline({ history = [] }) {
  return (
    <div className="timeline">
      {history.map((h, i) => (
        <div className="event" key={i}>
          <b>{h.status}</b>
          <p>
            {h.by} · {new Date(h.at).toLocaleString()}
          </p>
          {h.note && <small>{h.note}</small>}
        </div>
      ))}
    </div>
  );
}

function ProcessorFinder() {
  const [material, setMaterial] = useState("Paddy Straw");
  const [quantity, setQuantity] = useState(5);
  const [matches, setMatches] = useState([]);
  const [error, setError] = useState("");

  return (
    <div className="card">
      <div className="form-grid">
        <label>
          Material
          <select
            value={material}
            onChange={e => setMaterial(e.target.value)}
          >
            {materials.map(m => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>

        <label>
          Quantity (tonnes)
          <input
            type="number"
            value={quantity}
            onChange={e => setQuantity(+e.target.value)}
          />
        </label>

        <button
          className="primary"
          onClick={async () => {
            try {
              const response = await api(
                `/api/matching/processors?material=${encodeURIComponent(
                  material
                )}&quantity=${quantity}`
              );

              setMatches(
                Array.isArray(response)
                  ? response
                  : response.matches || response.processors || []
              );

              setError("");
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          Find processors
        </button>
      </div>

      {error && <p className="alert">{error}</p>}

      {matches.map(m => (
        <p key={m.id || m.facility_name}>
          <b>{m.facility_name}</b> · {m.location}
          <small> — {(m.reasons || []).join(" · ")}</small>
        </p>
      ))}

      {!matches.length && (
        <p className="muted">
          Enter material and quantity, then find matching facilities.
        </p>
      )}
    </div>
  );
}
function FeedbackForm() {
  const [form, setForm] = useState({ name: '', email: '', category: 'General', message: '', website: '' });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setResult('');
    try {
      const data = await api('/api/feedback', { method: 'POST', body: JSON.stringify(form) });
      setResult(data.message || 'Thank you for your feedback.');
      setForm({ name: '', email: '', category: 'General', message: '', website: '' });
      trackEvent('feedback_submitted', { feedback_category: form.category });
    } catch (error) {
      setResult(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="feedback-section">
      <div>
        <span className="eyebrow">HELP US IMPROVE AGRIGRID</span>
        <h2>Share your feedback.</h2>
        <p>Report an issue, suggest a feature or tell us how the platform can work better for your team.</p>
      </div>
      <form onSubmit={submit} className="feedback-form">
        <div className="feedback-form-row">
          <label>Name<input required maxLength="80" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
          <label>Email<input type="email" required maxLength="254" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} /></label>
        </div>
        <label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option>General</option><option>Bug report</option><option>Feature request</option><option>Support</option></select></label>
        <label>Message<textarea required minLength="10" maxLength="2000" rows="4" value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} placeholder="Tell us what happened or what you would like to see…" /></label>
        <label className="feedback-honeypot" aria-hidden="true">Website<input tabIndex="-1" autoComplete="off" value={form.website} onChange={e => setForm({ ...form, website: e.target.value })} /></label>
        <button type="submit" className="onboard-primary" disabled={busy}>{busy ? 'Sending…' : 'Send feedback →'}</button>
        {result && <p className="feedback-result" role="status">{result}</p>}
      </form>
    </section>
  );
}
