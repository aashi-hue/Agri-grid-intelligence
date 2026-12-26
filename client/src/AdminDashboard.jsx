import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import './AdminDashboard.css';

const userRoles = ['All roles', 'Farmer', 'Aggregator', 'Transporter', 'Processor'];
const listingStatuses = ['Available', 'Requested', 'Collected', 'Received', 'Cancelled'];

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function Metric({ label, value, note }) {
  return <article className="admin-metric"><span>{label}</span><strong>{value ?? '—'}</strong><small>{note}</small></article>;
}

export default function AdminDashboard({ user, onLogout }) {
  const [section, setSection] = useState('Overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [listings, setListings] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [health, setHealth] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [userRole, setUserRole] = useState('All roles');
  const [listingSearch, setListingSearch] = useState('');
  const [listingFilter, setListingFilter] = useState('All statuses');
  const [feedbackFilter, setFeedbackFilter] = useState('All statuses');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadOverview = useCallback(async () => {
    const data = await api('/api/admin/overview?days=14');
    setOverview(data);
  }, []);

  const loadUsers = useCallback(async () => {
    const params = new URLSearchParams({ page: '1', limit: '100' });
    if (userSearch.trim()) params.set('search', userSearch.trim());
    if (userRole !== 'All roles') params.set('role', userRole);
    const data = await api(`/api/admin/users?${params.toString()}`);
    setUsers(data.users || []);
  }, [userSearch, userRole]);

  const loadListings = useCallback(async () => {
    const params = new URLSearchParams();
    if (listingSearch.trim()) params.set('search', listingSearch.trim());
    if (listingFilter !== 'All statuses') params.set('status', listingFilter);
    const data = await api(`/api/admin/listings?${params.toString()}`);
    setListings(data.listings || []);
  }, [listingSearch, listingFilter]);

  const loadFeedback = useCallback(async () => {
    const params = new URLSearchParams();
    if (feedbackFilter !== 'All statuses') params.set('status', feedbackFilter);
    const data = await api(`/api/admin/feedback?${params.toString()}`);
    setFeedback(data.feedback || []);
  }, [feedbackFilter]);

  const loadHealth = useCallback(async () => {
    try { setHealth(await api('/api/health')); }
    catch (err) { setHealth({ ok: false, database: 'unavailable', message: err.message }); }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      await Promise.all([loadOverview(), loadUsers(), loadListings(), loadFeedback(), loadHealth()]);
    } catch (err) {
      setError(err.message || 'Unable to load administrator data.');
    } finally {
      setLoading(false);
    }
  }, [loadOverview, loadUsers, loadListings, loadFeedback, loadHealth]);

  useEffect(() => {
    // Initial fetch synchronizes the dashboard with the protected API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadAll();
  }, [loadAll]);

  const dailyUsers = overview?.dailyUsers || [];
  const maxDaily = Math.max(1, ...dailyUsers.map(item => item.count));
  const roleTotals = useMemo(() => overview?.roleCounts || [], [overview]);

  async function updateUser(target, patch) {
    setBusyId(String(target._id));
    setError('');
    setNotice('');
    try {
      await api(`/api/admin/users/${target._id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setNotice('User updated successfully.');
      await Promise.all([loadUsers(), loadOverview()]);
    } catch (err) {
      setError(err.message);
    } finally { setBusyId(''); }
  }

  async function updateListing(target, status) {
    setBusyId(String(target._id));
    setError('');
    setNotice('');
    try {
      await api(`/api/admin/listings/${target._id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice('Listing status updated.');
      await Promise.all([loadListings(), loadOverview()]);
    } catch (err) {
      setError(err.message);
    } finally { setBusyId(''); }
  }

  async function deleteListing(target) {
    const confirmed = window.confirm(`Delete the ${target.material} listing from ${target.farmerName}? This cannot be undone.`);
    if (!confirmed) return;
    setBusyId(String(target._id));
    setError('');
    try {
      await api(`/api/admin/listings/${target._id}`, { method: 'DELETE' });
      setNotice('Listing deleted.');
      await Promise.all([loadListings(), loadOverview()]);
    } catch (err) { setError(err.message); }
    finally { setBusyId(''); }
  }

  async function updateFeedback(target, status) {
    setBusyId(String(target._id));
    setError('');
    try {
      await api(`/api/admin/feedback/${target._id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice('Feedback status updated.');
      await Promise.all([loadFeedback(), loadOverview()]);
    } catch (err) { setError(err.message); }
    finally { setBusyId(''); }
  }

  const nav = ['Overview', 'Users', 'Listings', 'Feedback', 'Reports'];
  const metrics = overview?.metrics || {};

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand"><span>A</span><div><b>agrigrid</b><small>INTELLIGENCE</small></div></div>
        <p className="admin-side-label">ADMIN WORKSPACE</p>
        <nav aria-label="Administrator navigation">
          {nav.map(item => <button key={item} className={section === item ? 'active' : ''} onClick={() => setSection(item)}>
            <span>{({ Overview: '▦', Users: '♙', Listings: '▤', Feedback: '✉', Reports: '◫' })[item]}</span>{item}
          </button>)}
        </nav>
        <div className="admin-account"><span className="admin-avatar">{user?.name?.charAt(0)?.toUpperCase() || 'A'}</span><div><b>{user?.name || 'Administrator'}</b><small>Administrator</small></div></div>
        <button className="admin-logout" onClick={onLogout}>Log out ↗</button>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div><span>AGRIGRID / ADMIN</span><p>Platform operations and oversight</p></div>
          <button className="admin-refresh" onClick={loadAll} disabled={loading}>↻ Refresh data</button>
        </header>
        <div className="admin-content">
          {notice && <div className="admin-notice success" role="status">{notice}<button onClick={() => setNotice('')}>×</button></div>}
          {error && <div className="admin-notice error" role="alert">{error}<button onClick={() => setError('')}>×</button></div>}
          {loading && !overview ? <div className="admin-loading">Loading administrator workspace…</div> : null}

          {section === 'Overview' && <>
            <div className="admin-heading"><div><span>PLATFORM SNAPSHOT</span><h1>Good day, {user?.name?.split(' ')[0] || 'Admin'}.</h1><p>Here is what is happening across AgriGrid.</p></div><span className="admin-date">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
            <div className="admin-metrics-grid">
              <Metric label="TOTAL USERS" value={metrics.totalUsers} note={`${metrics.activeUsers ?? 0} active accounts`} />
              <Metric label="TOTAL LISTINGS" value={metrics.totalListings} note={`${metrics.availableListings ?? 0} currently available`} />
              <Metric label="PENDING REQUESTS" value={metrics.requestedListings} note="Awaiting pickup" />
              <Metric label="COMPLETED COLLECTIONS" value={metrics.receivedListings} note={`${metrics.conversionRate ?? 0}% listing completion rate`} />
            </div>
            <div className="admin-dashboard-grid">
              <section className="admin-panel admin-chart-panel"><div className="admin-panel-head"><div><span>USER ACQUISITION</span><h2>Daily registrations</h2></div><b>Last 14 days</b></div>
                <div className="admin-bars" aria-label="Daily user registrations chart">{dailyUsers.map(item => <div className="admin-bar-column" key={item.date} title={`${item.date}: ${item.count} registrations`}><b>{item.count || ''}</b><div className="admin-bar-track"><i style={{ height: `${Math.max(4, (item.count / maxDaily) * 100)}%` }} /></div><small>{item.date.slice(5)}</small></div>)}</div>
              </section>
              <section className="admin-panel"><div className="admin-panel-head"><div><span>NETWORK COMPOSITION</span><h2>Users by role</h2></div></div>
                <div className="admin-role-list">{roleTotals.map(item => <div key={item._id}><span>{item._id}</span><b>{item.count}</b></div>)}{!roleTotals.length && <p className="admin-muted">No registrations yet.</p>}</div>
                <div className="admin-quick-stats"><div><span>New users today</span><b>{metrics.newUsersToday ?? 0}</b></div><div><span>Open feedback</span><b>{metrics.openFeedback ?? 0}</b></div></div>
              </section>
            </div>
            <div className="admin-dashboard-grid">
              <section className="admin-panel"><div className="admin-panel-head"><div><span>SERVICE HEALTH</span><h2>API and database</h2></div><span className={`admin-status ${health?.ok ? 'good' : 'bad'}`}>{health?.ok ? 'Operational' : 'Needs attention'}</span></div>
                <div className="admin-health-grid"><div><span>API</span><b>{health?.ok ? 'Online' : 'Unavailable'}</b></div><div><span>Database</span><b>{health?.database === 'connected' ? 'Connected' : 'Unavailable'}</b></div><div><span>Last check</span><b>{health?.timestamp ? new Date(health.timestamp).toLocaleTimeString() : 'Not checked'}</b></div></div>
                <p className="admin-report-footnote">For external uptime alerts, monitor <code>/api/health</code> with an uptime service.</p>
              </section>
              <section className="admin-panel"><div className="admin-panel-head"><div><span>RECENT ACTIVITY</span><h2>New users</h2></div><button onClick={() => setSection('Users')}>View all →</button></div>
                <div className="admin-simple-list">{(overview?.recentUsers || []).map(item => <div key={item._id}><span className="admin-small-avatar">{item.name?.charAt(0)?.toUpperCase()}</span><div><b>{item.name}</b><small>{item.email} · {item.role}</small></div><time>{formatDate(item.createdAt)}</time></div>)}{!overview?.recentUsers?.length && <p className="admin-muted">No users yet.</p>}</div>
              </section>
              <section className="admin-panel"><div className="admin-panel-head"><div><span>SUPPLY ACTIVITY</span><h2>Latest listings</h2></div><button onClick={() => setSection('Listings')}>View all →</button></div>
                <div className="admin-simple-list">{(overview?.recentListings || []).map(item => <div key={item._id}><span className="admin-small-avatar">🌾</span><div><b>{item.material} · {item.quantity} {item.unit}</b><small>{item.farmerName} · {item.location}</small></div><time>{item.status}</time></div>)}{!overview?.recentListings?.length && <p className="admin-muted">No listings yet.</p>}</div>
              </section>
            </div>
          </>}

          {section === 'Users' && <>
            <div className="admin-heading"><div><span>ACCOUNT DIRECTORY</span><h1>User management</h1><p>Review accounts and manage access to the platform.</p></div></div>
            <div className="admin-toolbar"><input value={userSearch} onChange={e => setUserSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadUsers()} placeholder="Search name, email or location" /><select value={userRole} onChange={e => setUserRole(e.target.value)}>{userRoles.map(role => <option key={role}>{role}</option>)}</select><button onClick={loadUsers}>Search</button></div>
            <div className="admin-panel admin-table-panel"><div className="admin-table-wrap"><table><thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Last login</th><th>Verification</th><th>Access</th><th>Action</th></tr></thead><tbody>
              {users.map(item => <tr key={item._id}><td><b>{item.name}</b><small>{item.email}</small><small>{item.location || 'Location not set'}</small></td><td><select className="admin-role-select" aria-label={`Change role for ${item.name}`} value={item.role} disabled={busyId === String(item._id)} onChange={e => updateUser(item, { role: e.target.value })}>{userRoles.filter(role => role !== 'All roles').map(role => <option key={role}>{role}</option>)}</select></td><td>{formatDate(item.createdAt)}</td><td>{formatDate(item.lastLoginAt)}</td><td>{item.emailVerified ? <span className="admin-status good">Verified</span> : <span className="admin-status warn">Pending</span>}</td><td><span className={`admin-status ${item.isActive ? 'good' : 'bad'}`}>{item.isActive ? 'Active' : 'Disabled'}</span></td><td><button className="admin-action" disabled={busyId === String(item._id)} onClick={() => updateUser(item, { isActive: !item.isActive })}>{item.isActive ? 'Disable' : 'Enable'}</button></td></tr>)}
              {!users.length && <tr><td colSpan="7" className="admin-empty">No users match these filters.</td></tr>}
            </tbody></table></div></div>
          </>}

          {section === 'Listings' && <>
            <div className="admin-heading"><div><span>SUPPLY DIRECTORY</span><h1>Listing management</h1><p>Monitor residue listings and their collection progress.</p></div></div>
            <div className="admin-toolbar"><input value={listingSearch} onChange={e => setListingSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadListings()} placeholder="Search material, farmer or location" /><select value={listingFilter} onChange={e => setListingFilter(e.target.value)}><option>All statuses</option>{listingStatuses.map(status => <option key={status}>{status}</option>)}</select><button onClick={loadListings}>Search</button></div>
            <div className="admin-panel admin-table-panel"><div className="admin-table-wrap"><table><thead><tr><th>Material</th><th>Farmer</th><th>Quantity</th><th>Location</th><th>Available from</th><th>Status</th><th>Actions</th></tr></thead><tbody>
              {listings.map(item => <tr key={item._id}><td><b>{item.material}</b><small>Created {formatDate(item.createdAt)}</small></td><td>{item.farmerName}</td><td>{item.quantity} {item.unit}</td><td>{item.location}</td><td>{formatDate(item.availabilityDate)}</td><td><span className={`admin-status ${item.status === 'Received' ? 'good' : item.status === 'Cancelled' ? 'bad' : 'neutral'}`}>{item.status}</span></td><td><div className="admin-row-actions"><select aria-label={`Update status for ${item.material}`} value={item.status} disabled={busyId === String(item._id)} onChange={e => updateListing(item, e.target.value)}>{listingStatuses.map(status => <option key={status}>{status}</option>)}</select><button className="admin-danger" disabled={busyId === String(item._id)} onClick={() => deleteListing(item)}>Delete</button></div></td></tr>)}
              {!listings.length && <tr><td colSpan="7" className="admin-empty">No listings match these filters.</td></tr>}
            </tbody></table></div></div>
          </>}

          {section === 'Feedback' && <>
            <div className="admin-heading"><div><span>VOICE OF THE NETWORK</span><h1>Customer feedback</h1><p>Review support requests, bug reports and feature suggestions.</p></div></div>
            <div className="admin-toolbar"><div className="admin-toolbar-note">{feedback.length} submissions</div><select value={feedbackFilter} onChange={e => setFeedbackFilter(e.target.value)}><option>All statuses</option><option>Open</option><option>In review</option><option>Resolved</option></select><button onClick={loadFeedback}>Refresh</button></div>
            <div className="admin-feedback-list">{feedback.map(item => <article className="admin-panel admin-feedback-card" key={item._id}><div className="admin-feedback-top"><span className="admin-chip">{item.category}</span><span className={`admin-status ${item.status === 'Resolved' ? 'good' : item.status === 'Open' ? 'warn' : 'neutral'}`}>{item.status}</span></div><h3>{item.message}</h3><p>{item.name} · <a href={`mailto:${item.email}`}>{item.email}</a></p><div className="admin-feedback-bottom"><time>{formatDate(item.createdAt)}</time><select value={item.status} disabled={busyId === String(item._id)} onChange={e => updateFeedback(item, e.target.value)}><option>Open</option><option>In review</option><option>Resolved</option></select></div></article>)}{!feedback.length && <div className="admin-panel admin-empty">No feedback submissions yet.</div>}</div>
          </>}

          {section === 'Reports' && <>
            <div className="admin-heading"><div><span>OPERATING REPORTS</span><h1>Platform reports</h1><p>Acquisition, supply activity and operational indicators.</p></div></div>
            <div className="admin-metrics-grid"><Metric label="NEW USERS TODAY" value={metrics.newUsersToday} note="Accounts created today" /><Metric label="AVAILABLE SUPPLY" value={metrics.availableListings} note="Listings awaiting requests" /><Metric label="COLLECTED" value={metrics.collectedListings} note="Pickup completed" /><Metric label="RECEIVED" value={metrics.receivedListings} note="Processor receipt confirmed" /></div>
            <section className="admin-panel"><div className="admin-panel-head"><div><span>DAILY ACQUISITION REPORT</span><h2>New registrations by day</h2></div></div><div className="admin-report-list">{dailyUsers.map(item => <div key={item.date}><span>{formatDate(item.date)}</span><div><i style={{ width: `${(item.count / maxDaily) * 100}%` }} /></div><b>{item.count}</b></div>)}</div></section>
            <section className="admin-panel" style={{ marginTop: 16 }}><div className="admin-panel-head"><div><span>ADMIN AUDIT TRAIL</span><h2>Recent administrative actions</h2></div></div><div className="admin-simple-list">{(overview?.recentActivity || []).map((item, index) => <div key={item._id || index}><span className="admin-small-avatar">A</span><div><b>{item.action}</b><small>{item.actorName} · {item.targetType} {item.targetId}</small></div><time>{formatDate(item.createdAt)}</time></div>)}{!overview?.recentActivity?.length && <p className="admin-muted">No administrator actions recorded yet.</p>}</div></section>
            <p className="admin-report-footnote">These reports are calculated from AgriGrid's application database. Website visits and search performance require Google Analytics 4 and Google Search Console to be connected separately.</p>
          </>}
        </div>
      </main>
    </div>
  );
}
