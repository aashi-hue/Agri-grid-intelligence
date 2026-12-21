import { useState } from "react";
import "./ProcessorDashboard.css";
import { getListings, saveListings } from "./listingsStorage";

function ProcessorDashboard({ onLogout }) {
  const [listings, setListings] = useState(() => getListings());
  const [activeTab, setActiveTab] = useState("incoming");
  const [search, setSearch] = useState("");

  const incomingShipments = listings.filter(
    (item) => item.status === "Collected"
  );

  const receivedShipments = listings.filter(
    (item) => item.status === "Received"
  );

  const displayedShipments =
    activeTab === "incoming"
      ? incomingShipments
      : receivedShipments;

  const filteredShipments = displayedShipments.filter((item) =>
    `${item.name} ${item.location}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const totalIncoming = incomingShipments.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  const totalReceived = receivedShipments.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  const confirmReceipt = (id) => {
    const updatedListings = listings.map((item) =>
      item.id === id
        ? { ...item, status: "Received" }
        : item
    );

    setListings(updatedListings);
    saveListings(updatedListings);
  };

  return (
    <div className="processor-dashboard processor-page">
      <aside className="processor-sidebar">
        <a href="#processor-overview" className="processor-logo">
          <span>A</span> agrigrid
        </a>

        <div className="processor-sidebar-caption">
          PROCESSOR WORKSPACE
        </div>

        <nav className="processor-nav">
          <a
            href="#processor-overview"
            className="active"
            onClick={() => setActiveTab("incoming")}
          >
            ◈ Overview
          </a>

          <a
            href="#processor-inventory"
            onClick={() => setActiveTab("incoming")}
          >
            ↗ Incoming shipments
          </a>

          <a
            href="#processor-inventory"
            onClick={() => setActiveTab("received")}
          >
            ✓ Received inventory
          </a>
        </nav>

        <div className="processor-sidebar-bottom">
          <div className="processor-avatar">P</div>

          <div className="processor-account">
            <strong>Processor account</strong>
            <small>Processing workspace</small>
          </div>

          <button
            className="processor-logout"
            onClick={onLogout}
          >
            Log out ↗
          </button>
        </div>
      </aside>

      <main className="processor-main">
        <header className="processor-topbar">
          <div>
            <span className="processor-breadcrumb">
              AGRIGRID / PROCESSOR
            </span>
            <p>Biomass procurement and inventory</p>
          </div>

          <div className="processor-top-avatar">P</div>
        </header>

        <section
          className="processor-hero"
          id="processor-overview"
        >
          <div>
            <span className="processor-eyebrow">
              MATERIAL PROCUREMENT
            </span>

            <h1>
              Turn supply into <em>possibility.</em>
            </h1>

            <p>
              Track incoming agricultural residue, confirm
              deliveries and manage your processing inventory.
            </p>
          </div>

          <div className="processor-hero-icon">⌂</div>
        </section>

        <section className="processor-stats">
          <article>
            <span>INCOMING SHIPMENTS</span>
            <h2>{incomingShipments.length}</h2>
            <p>Awaiting receipt confirmation</p>
          </article>

          <article>
            <span>SUPPLY IN TRANSIT TO YOU</span>
            <h2>
              {totalIncoming.toFixed(1)}
              <small> tonnes</small>
            </h2>
            <p>Collected by transporters</p>
          </article>

          <article>
            <span>RECEIVED INVENTORY</span>
            <h2>
              {totalReceived.toFixed(1)}
              <small> tonnes</small>
            </h2>
            <p>Confirmed by your facility</p>
          </article>
        </section>

        <section
          className="processor-inventory"
          id="processor-inventory"
        >
          <div className="processor-section-heading">
            <div>
              <span className="processor-eyebrow">
                YOUR MATERIAL SUPPLY
              </span>
              <h2>Shipment inventory</h2>
            </div>

            <span className="processor-count">
              {filteredShipments.length} shipments
            </span>
          </div>

          <div className="processor-controls">
            <div className="processor-tabs">
              <button
                className={
                  activeTab === "incoming" ? "selected" : ""
                }
                onClick={() => setActiveTab("incoming")}
              >
                Incoming
              </button>

              <button
                className={
                  activeTab === "received" ? "selected" : ""
                }
                onClick={() => setActiveTab("received")}
              >
                Received
              </button>
            </div>

            <input
              type="search"
              placeholder="Search material or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="processor-search"
            />
          </div>

          <div className="processor-shipment-list">
            {filteredShipments.length > 0 ? (
              filteredShipments.map((shipment) => (
                <article
                  className="processor-shipment"
                  key={shipment.id}
                >
                  <div className="processor-shipment-top">
                    <div className="processor-material-icon">
                      ♧
                    </div>

                    <span
                      className={
                        shipment.status === "Received"
                          ? "processor-status received"
                          : "processor-status incoming"
                      }
                    >
                      {shipment.status}
                    </span>
                  </div>

                  <h3>{shipment.name || "Agricultural residue"}</h3>

                  <div className="processor-shipment-details">
                    <div>
                      <span>Source location</span>
                      <strong>
                        {shipment.location || "Not specified"}
                      </strong>
                    </div>

                    <div>
                      <span>Quantity</span>
                      <strong>
                        {shipment.quantity || 0} tonnes
                      </strong>
                    </div>

                    <div>
                      <span>Available from</span>
                      <strong>
                        {shipment.date || "Not specified"}
                      </strong>
                    </div>
                  </div>

                  {shipment.status === "Collected" && (
                    <button
                      className="processor-confirm-button"
                      onClick={() => confirmReceipt(shipment.id)}
                    >
                      Confirm receipt →
                    </button>
                  )}

                  {shipment.status === "Received" && (
                    <div className="processor-received-note">
                      <span>✓</span>
                      Material received and added to inventory.
                    </div>
                  )}
                </article>
              ))
            ) : (
              <div className="processor-empty">
                <span>✳</span>

                <h3>
                  {activeTab === "incoming"
                    ? "No incoming shipments yet."
                    : "No received inventory yet."}
                </h3>

                <p>
                  {activeTab === "incoming"
                    ? "Shipments marked as collected by transporters will appear here."
                    : "Shipments you confirm will appear here."}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="processor-footer-banner">
          <div>
            <span>THE CIRCULAR SUPPLY CHAIN</span>
            <h2>Every resource deserves another purpose.</h2>
            <p>
              Turning agricultural residue into valuable
              resources for a more sustainable future.
            </p>
          </div>

          <span className="processor-banner-icon">↗</span>
        </section>

        <footer className="processor-footer">
          <span>© 2026 AgriGrid Intelligence</span>
          <span>Growing a circular future.</span>
        </footer>
      </main>
    </div>
  );
}

export default ProcessorDashboard;