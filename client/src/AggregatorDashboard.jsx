
import { useState } from "react";
import "./FarmerDashboard.css";
import { getListings, saveListings } from "./listingsStorage";

function AggregatorDashboard({ onLogout }) {
  const [listings, setListings] = useState(() => getListings());
  const [search, setSearch] = useState("");
  const [materialFilter, setMaterialFilter] = useState("All");

  const availableListings = listings.filter(
    (listing) => listing.status === "Available"
  );

  const filteredListings = availableListings.filter((listing) => {
    const matchesSearch =
      listing.location.toLowerCase().includes(search.toLowerCase()) ||
      listing.name.toLowerCase().includes(search.toLowerCase());

    const matchesMaterial =
      materialFilter === "All" || listing.name === materialFilter;

    return matchesSearch && matchesMaterial;
  });

  const totalSupply = availableListings.reduce(
    (total, listing) => total + Number(listing.quantity),
    0
  );

  const requestCollection = (id) => {
    const updatedListings = listings.map((listing) =>
      listing.id === id
        ? { ...listing, status: "Collection requested" }
        : listing
    );

    setListings(updatedListings);
    saveListings(updatedListings);
  };

  return (
    <div className="farmer-dashboard aggregator-dashboard aggregator-page">
      <aside className="farmer-sidebar">
        <a href="#" className="farmer-logo">
          <span>A</span> agrigrid
        </a>

        <div className="sidebar-caption">WORKSPACE</div>

        <nav className="farmer-nav">
          <a className="active" href="#dashboard">▦ Dashboard</a>
          <a href="#available">⌖ Explore supply</a>
          <a href="#requests">↗ My requests</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="farmer-avatar">A</div>

          <div>
            <strong>Aggregator account</strong>
            <small>Collection workspace</small>
          </div>

          <button
            onClick={onLogout}
            style={{
              marginLeft: "auto",
              padding: "9px 12px",
              border: "1px solid #cbd2c3",
              background: "transparent",
              color: "#405b47",
              cursor: "pointer",
              font: "inherit",
              fontSize: "12px",
            }}
          >
            Log out ↗
          </button>
        </div>
      </aside>

      <main className="farmer-main">
        <header className="farmer-topbar">
          <div>
            <span className="dashboard-breadcrumb">
              WORKSPACE / AGGREGATOR
            </span>
            <p>Supply discovery and collection coordination</p>
          </div>

          <div className="topbar-avatar">A</div>
        </header>

        <section className="farmer-welcome" id="dashboard">
          <div>
            <span className="dashboard-eyebrow">
              YOUR COLLECTION NETWORK
            </span>

            <h1>Welcome, <em>Aggregator.</em></h1>

            <p>
              Discover available agricultural residue and connect
              with farmers for collection.
            </p>
          </div>

          <div className="welcome-decoration">✳</div>
        </section>

        <section className="farmer-stats">
          <article className="farmer-stat">
            <span className="stat-label">AVAILABLE LISTINGS</span>
            <h2>{availableListings.length}</h2>
            <p>Ready for collection</p>
          </article>

          <article className="farmer-stat">
            <span className="stat-label">AVAILABLE SUPPLY</span>
            <h2>{totalSupply.toFixed(1)} <small>tonnes</small></h2>
            <p>Across available listings</p>
          </article>

          <article className="farmer-stat">
            <span className="stat-label">MY COLLECTION REQUESTS</span>
            <h2>
              {listings.filter(
                (listing) => listing.status === "Collection requested"
              ).length}
            </h2>
            <p>Requests in the system</p>
          </article>
        </section>

        <section className="farmer-listings" id="available">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">FARMER SUPPLY</span>
              <h2>Available residue</h2>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
              margin: "22px 0",
            }}
          >
            <input
              type="text"
              placeholder="Search by material or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={filterInputStyle}
            />

            <select
              value={materialFilter}
              onChange={(e) => setMaterialFilter(e.target.value)}
              style={filterInputStyle}
            >
              <option value="All">All materials</option>
              <option value="Paddy Straw">Paddy Straw</option>
              <option value="Cotton Stalks">Cotton Stalks</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div style={{ display: "grid", gap: "16px" }}>
            {filteredListings.length > 0 ? (
              filteredListings.map((listing) => (
                <article
                  key={listing.id}
                  style={listingCardStyle}
                >
                  <div>
                    <span className="dashboard-eyebrow">
                      AVAILABLE SUPPLY
                    </span>

                    <h3 style={{ color: "#405b47", margin: "10px 0" }}>
                      {listing.name}
                    </h3>

                    <p style={{ color: "#777e72", margin: "6px 0" }}>
                      Location: {listing.location}
                    </p>

                    <p style={{ color: "#777e72", margin: "6px 0" }}>
                      Available from: {listing.date || "Not specified"}
                    </p>

                    <strong style={{ color: "#405b47" }}>
                      {listing.quantity} tonnes
                    </strong>
                  </div>

                  <button
                    onClick={() => requestCollection(listing.id)}
                    className="farmer-action-primary"
                    style={{
                      border: "none",
                      cursor: "pointer",
                      alignSelf: "center",
                    }}
                  >
                    Request collection →
                  </button>
                </article>
              ))
            ) : (
              <p style={{ color: "#777e72", padding: "25px 0" }}>
                No available listings found. Try another search.
              </p>
            )}
          </div>
        </section>

        <section className="farmer-bottom-banner" id="requests">
          <div>
            <span className="dashboard-eyebrow">
              BUILDING CONNECTIONS
            </span>

            <h2>Bring agricultural supply together.</h2>

            <p>
              Find available residue and coordinate its movement
              towards processing facilities.
            </p>
          </div>

          <span className="banner-symbol">✳</span>
        </section>

        <footer className="farmer-footer">
          <span>© 2026 AgriGrid Intelligence</span>
          <span>Growing a circular future.</span>
        </footer>
      </main>
    </div>
  );
}

const filterInputStyle = {
  padding: "13px",
  border: "1px solid #cbd2c3",
  background: "#fffef9",
  color: "#405b47",
  font: "inherit",
  minWidth: "220px",
};

const listingCardStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  gap: "20px",
  padding: "24px",
  background: "#fffef9",
  border: "1px solid #dfe3d8",
};

export default AggregatorDashboard;

