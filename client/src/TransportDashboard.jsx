
import { useState } from "react";
import "./FarmerDashboard.css";
import { getListings, saveListings } from "./listingsStorage";

function TransporterDashboard({ onLogout }) {
  const [listings, setListings] = useState(() => getListings());

  const [activeTab, setActiveTab] = useState("pending");

  const pendingJobs = listings.filter(
    (item) => item.status === "Collection requested"
  );

  const completedJobs = listings.filter(
    (item) => item.status === "Collected"
  );

  const displayedJobs =
    activeTab === "pending" ? pendingJobs : completedJobs;

  const totalPending = pendingJobs.reduce(
    (sum, item) => sum + Number(item.quantity),
    0
  );

  const updateJob = (id) => {
    const updatedListings = listings.map((item) =>
      item.id === id
        ? { ...item, status: "Collected" }
        : item
    );

    setListings(updatedListings);
    saveListings(updatedListings);
  };

  return (
    <div className="farmer-dashboard transporter-dashboard transporter-page">
      <aside className="farmer-sidebar">
        <a href="#" className="farmer-logo">
          <span>A</span> agrigrid
        </a>

        <div className="sidebar-caption">TRANSPORT WORKSPACE</div>

        <nav className="farmer-nav">
          <a
            href="#overview"
            className="active"
            onClick={() => setActiveTab("pending")}
          >
            ◈ Overview
          </a>
          <a
            href="#jobs"
            onClick={() => setActiveTab("pending")}
          >
            ↗ Pickup jobs
          </a>
          <a
            href="#jobs"
            onClick={() => setActiveTab("completed")}
          >
            ✓ Completed jobs
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="farmer-avatar">T</div>
          <div>
            <strong>Transporter account</strong>
            <small>Logistics workspace</small>
          </div>

          <button onClick={onLogout} className="transporter-logout">
            Log out ↗
          </button>
        </div>
      </aside>

      <main className="farmer-main">
        <header className="farmer-topbar">
          <div>
            <span className="dashboard-breadcrumb">
              AGRIGRID / TRANSPORT
            </span>
            <p>Pickup and delivery operations</p>
          </div>

          <div className="topbar-avatar">T</div>
        </header>

        <section className="transporter-hero" id="overview">
          <div>
            <span className="transporter-eyebrow">
              LOGISTICS AND MOVEMENT
            </span>

            <h1>
              Keep things <em>moving.</em>
            </h1>

            <p>
              Manage agricultural residue pickups and help
              connect farms with processing facilities.
            </p>
          </div>

          <div className="transporter-hero-icon">↗</div>
        </section>

        <section className="transporter-stats">
          <article>
            <span>PICKUP REQUESTS</span>
            <h2>{pendingJobs.length}</h2>
            <p>Awaiting collection</p>
          </article>

          <article>
            <span>SUPPLY TO COLLECT</span>
            <h2>{totalPending.toFixed(1)} <small>tonnes</small></h2>
            <p>Across pending jobs</p>
          </article>

          <article>
            <span>COMPLETED PICKUPS</span>
            <h2>{completedJobs.length}</h2>
            <p>Marked as collected</p>
          </article>
        </section>

        <section className="transporter-jobs" id="jobs">
          <div className="transporter-heading">
            <div>
              <span className="transporter-eyebrow">
                YOUR WORK QUEUE
              </span>
              <h2>Collection jobs</h2>
            </div>

            <span className="transporter-job-count">
              {displayedJobs.length} jobs
            </span>
          </div>

          <div className="transporter-tabs">
            <button
              className={activeTab === "pending" ? "selected" : ""}
              onClick={() => setActiveTab("pending")}
            >
              Pending pickups
            </button>

            <button
              className={activeTab === "completed" ? "selected" : ""}
              onClick={() => setActiveTab("completed")}
            >
              Completed
            </button>
          </div>

          <div className="transporter-job-list">
            {displayedJobs.length > 0 ? (
              displayedJobs.map((job) => (
                <article className="transporter-job" key={job.id}>
                  <div className="transporter-job-top">
                    <span className="transporter-material-icon">♧</span>

                    <span
                      className={
                        job.status === "Collected"
                          ? "transporter-status done"
                          : "transporter-status"
                      }
                    >
                      {job.status}
                    </span>
                  </div>

                  <h3>{job.name}</h3>

                  <div className="transporter-job-details">
                    <p>
                      <span>Pickup location</span>
                      <strong>{job.location}</strong>
                    </p>

                    <p>
                      <span>Quantity</span>
                      <strong>{job.quantity} tonnes</strong>
                    </p>

                    <p>
                      <span>Available from</span>
                      <strong>{job.date || "Not specified"}</strong>
                    </p>
                  </div>

                  {job.status === "Collection requested" && (
                    <button
                      className="transporter-complete"
                      onClick={() => updateJob(job.id)}
                    >
                      Mark pickup as collected →
                    </button>
                  )}
                </article>
              ))
            ) : (
              <div className="transporter-empty">
                <span>✳</span>
                <h3>
                  {activeTab === "pending"
                    ? "No pickup requests yet."
                    : "No completed pickups yet."}
                </h3>
                <p>
                  {activeTab === "pending"
                    ? "New collection requests from aggregators will appear here."
                    : "Your completed collection jobs will appear here."}
                </p>
              </div>
            )}
          </div>
        </section>

        <section className="transporter-footer-banner">
          <div>
            <span>THE NETWORK IN MOTION</span>
            <h2>Every pickup moves us forward.</h2>
            <p>
              Connecting agricultural supply with the people
              who turn it into valuable resources.
            </p>
          </div>
          <span className="transporter-banner-icon">↗</span>
        </section>

        <footer className="farmer-footer">
          <span>© 2026 AgriGrid Intelligence</span>
          <span>Growing a circular future.</span>
        </footer>
      </main>
    </div>
  );
}

export default TransportDashboard;
