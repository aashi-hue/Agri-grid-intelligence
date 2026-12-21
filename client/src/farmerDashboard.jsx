
import { useState } from "react";
import "./FarmerDashboard.css";
import { getListings, saveListings } from "./listingsStorage";

function FarmerDashboard({ onLogout }) {
  const [listings, setListings] = useState(() => getListings());

  const [showForm, setShowForm] = useState(false);

  const [formData, setFormData] = useState({
    name: "Paddy Straw",
    quantity: "",
    location: "",
    date: "",
  });

  const totalResidue = listings.reduce(
    (total, listing) => total + Number(listing.quantity),
    0
  );

  const activeListings = listings.filter(
    (listing) => listing.status === "Available"
  ).length;

  const collectionRequests = listings.filter(
    (listing) => listing.status === "Collection requested"
  ).length;

  const completedCollections = listings.filter(
    (listing) => listing.status === "Collected"
  ).length;

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const newListing = {
      id: Date.now(),
      name: formData.name,
      quantity: Number(formData.quantity),
      location: formData.location,
      status: "Available",
      date: formData.date,
    };

    const updatedListings = [newListing, ...listings];

    setListings(updatedListings);
    saveListings(updatedListings);

    setFormData({
      name: "Paddy Straw",
      quantity: "",
      location: "",
      date: "",
    });

    setShowForm(false);
  };

  return (
    <div className="farmer-dashboard farmer-page">
      <aside className="farmer-sidebar">
        <a href="#" className="farmer-logo">
          <span>A</span> agrigrid
        </a>

        <div className="sidebar-caption">WORKSPACE</div>

        <nav className="farmer-nav">
          <a className="active" href="#dashboard">▦ Dashboard</a>
          <a href="#listings">▤ My listings</a>
          <a
            href="#add-residue"
            onClick={() => setShowForm(true)}
          >
            + Add residue
          </a>
          <a href="#collections">↗ Collections</a>
          <a href="#supply">⌖ Explore supply</a>
          <a href="#profile">○ My profile</a>
        </nav>

        <div className="sidebar-bottom">
          <div className="farmer-avatar">F</div>

          <div>
            <strong>Farmer account</strong>
            <small>Supplier workspace</small>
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
              WORKSPACE / DASHBOARD
            </span>
            <p>
              {new Date().toLocaleDateString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
          </div>

          <div className="topbar-actions">
            <button
              className="notification-button"
              aria-label="Notifications"
            >
              ♧
            </button>
            <div className="topbar-avatar">F</div>
          </div>
        </header>

        <section className="farmer-welcome" id="dashboard">
          <div>
            <span className="dashboard-eyebrow">
              YOUR FARM. YOUR NETWORK.
            </span>

            <h1>Good day, <em>Farmer.</em></h1>

            <p>
              Keep track of your agricultural residue and connect
              with nearby collection partners.
            </p>
          </div>

          <div className="welcome-decoration">✳</div>
        </section>

        <section className="farmer-stats">
          <article className="farmer-stat">
            <span className="stat-label">TOTAL RESIDUE LISTED</span>
            <h2>{totalResidue.toFixed(1)} <small>tonnes</small></h2>
            <p>Across your listings</p>
          </article>

          <article className="farmer-stat">
            <span className="stat-label">ACTIVE LISTINGS</span>
            <h2>{activeListings}</h2>
            <p>Currently available</p>
          </article>

          <article className="farmer-stat">
            <span className="stat-label">COLLECTION REQUESTS</span>
            <h2>{collectionRequests}</h2>
            <p>Awaiting coordination</p>
          </article>

          <article className="farmer-stat">
            <span className="stat-label">COMPLETED COLLECTIONS</span>
            <h2>{completedCollections}</h2>
            <p>Successfully collected</p>
          </article>
        </section>

        <section className="farmer-content-grid">
          <div className="farmer-listings" id="listings">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-eyebrow">YOUR ACTIVITY</span>
                <h2>Recent listings</h2>
              </div>

              <a href="#listings">View all →</a>
            </div>

            <div className="listing-table">
              <div className="listing-table-head">
                <span>MATERIAL</span>
                <span>QUANTITY</span>
                <span>STATUS</span>
              </div>

              {listings.map((listing) => (
                <div className="listing-row" key={listing.id}>
                  <div className="listing-material">
                    <div className="material-icon">♧</div>

                    <div>
                      <strong>{listing.name}</strong>
                      <small>{listing.location}</small>
                    </div>
                  </div>

                  <span className="listing-quantity">
                    {listing.quantity} tonnes
                  </span>

                  <span
                    className={`listing-status ${
                      listing.status === "Collected"
                        ? "collected"
                        : listing.status === "Available"
                        ? "available"
                        : "pending"
                    }`}
                  >
                    {listing.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <aside className="farmer-quick-actions">
            <span className="dashboard-eyebrow">GET STARTED</span>

            <h2>Make your next move.</h2>

            <p>
              Manage your residue and connect with the AgriGrid network.
            </p>

            <button
              className="farmer-action-primary"
              onClick={() => {
                setShowForm(true);
                setTimeout(() => {
                  document.getElementById("add-residue")?.scrollIntoView({
                    behavior: "smooth",
                  });
                }, 0);
              }}
            >
              + Add residue listing
            </button>

            <a href="#collections" className="farmer-action-secondary">
              View collection requests →
            </a>

            <div className="farmer-help">
              <span>✳</span>
              <div>
                <strong>Need a hand?</strong>
                <p>Learn how to list your agricultural residue.</p>
              </div>
            </div>
          </aside>
        </section>

        {showForm && (
          <section
            id="add-residue"
            style={{
              marginTop: "45px",
              padding: "35px",
              background: "#e8ebdf",
              border: "1px solid #d9dfd2",
            }}
          >
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-eyebrow">
                  NEW SUPPLY LISTING
                </span>
                <h2>Add agricultural residue</h2>
              </div>

              <button
                onClick={() => setShowForm(false)}
                style={{
                  border: "none",
                  background: "transparent",
                  cursor: "pointer",
                  color: "#405b47",
                  fontSize: "20px",
                }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "20px",
              }}
            >
              <label style={{ fontSize: "13px", color: "#405b47" }}>
                Material type
                <select
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  required
                  style={formInputStyle}
                >
                  <option>Paddy Straw</option>
                  <option>Cotton Stalks</option>
                  <option>Other</option>
                </select>
              </label>

              <label style={{ fontSize: "13px", color: "#405b47" }}>
                Quantity (tonnes)
                <input
                  name="quantity"
                  type="number"
                  min="0.1"
                  step="0.1"
                  placeholder="e.g. 2.5"
                  value={formData.quantity}
                  onChange={handleChange}
                  required
                  style={formInputStyle}
                />
              </label>

              <label style={{ fontSize: "13px", color: "#405b47" }}>
                Farm location
                <input
                  name="location"
                  type="text"
                  placeholder="Village, district, state"
                  value={formData.location}
                  onChange={handleChange}
                  required
                  style={formInputStyle}
                />
              </label>

              <label style={{ fontSize: "13px", color: "#405b47" }}>
                Available from
                <input
                  name="date"
                  type="date"
                  value={formData.date}
                  onChange={handleChange}
                  required
                  style={formInputStyle}
                />
              </label>

              <div style={{ gridColumn: "1 / -1" }}>
                <button
                  type="submit"
                  className="farmer-action-primary"
                  style={{ border: "none", cursor: "pointer" }}
                >
                  Submit residue listing →
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="farmer-bottom-banner">
          <div>
            <span className="dashboard-eyebrow">
              A MORE CONNECTED SUPPLY CHAIN
            </span>

            <h2>Your residue can become a valuable resource.</h2>

            <p>
              Make it visible. Connect with the right collection partners.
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

const formInputStyle = {
  display: "block",
  width: "100%",
  boxSizing: "border-box",
  marginTop: "9px",
  padding: "13px",
  border: "1px solid #cbd2c3",
  background: "#fffef9",
  color: "#405b47",
  font: "inherit",
};

export default FarmerDashboard;
