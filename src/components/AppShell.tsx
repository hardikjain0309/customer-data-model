import { NavLink, Outlet } from 'react-router-dom'

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/locations', label: 'Locations', end: false },
  { to: '/sources', label: 'Sources', end: false },
  { to: '/metrics', label: 'Metrics', end: false },
  { to: '/tables', label: 'Tables', end: false },
  { to: '/model', label: 'Model visualizer', end: false },
]

export function AppShell() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-kicker">Harbor &amp; Vine Kitchen</span>
          <strong>Customer Data Model</strong>
        </div>
        <nav aria-label="Customer Data Model">
          {NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <nav className="nav-testing" aria-label="Testing tools">
          <span className="nav-group-label">Testing</span>
          <NavLink to="/snapshot" className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}>
            Model snapshot
          </NavLink>
        </nav>
      </aside>
      <div className="main">
        <Outlet />
      </div>
    </div>
  )
}
