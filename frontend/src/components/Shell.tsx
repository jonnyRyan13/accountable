import { NavLink, Outlet } from 'react-router-dom'
import { TopBar } from './TopBar'
import { UserMenu } from './UserMenu'

const LINKS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/organizations', label: 'Organizations' },
  { to: '/contacts', label: 'Contacts' },
  { to: '/deals', label: 'Deals' },
  { to: '/pipeline', label: 'Pipeline' },
]

/** The frame round every screen: the sidebar, and beside it the top bar above the page (NAV-1, NAV-4). */
export function Shell() {
  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-name">
            <span className="brand-mark" aria-hidden="true" />
            Accountable
          </div>
          <div className="brand-tag">Know where every deal stands</div>
        </div>
        <nav className="nav" aria-label="Sections">
          {LINKS.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => (isActive ? 'current' : undefined)}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="main">
        <TopBar end={<UserMenu />} />
        <Outlet />
      </main>
    </div>
  )
}
