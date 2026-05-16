import { Link, NavLink, Outlet } from "react-router-dom";

export function Layout() {
  return (
    <div className="min-h-full flex flex-col">
      <header className="border-b border-ink-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <Link to="/" className="font-semibold no-underline text-ink-900">
            <span className="font-mono text-ink-400">~$</span> skillpack
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <NavItem to="/">Search</NavItem>
            <NavItem to="/publish">Publish</NavItem>
            <NavItem to="/keys">My keys</NavItem>
            <a
              href="https://github.com/Agentpm12/Agentpm"
              className="text-ink-400 hover:text-ink-900"
              target="_blank"
              rel="noreferrer"
            >
              GitHub
            </a>
          </nav>
        </div>
      </header>
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-8">
        <Outlet />
      </main>
      <footer className="border-t border-ink-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3 text-xs text-ink-400">
          MIT licensed. Self-hostable. No accounts, just keys.
        </div>
      </footer>
    </div>
  );
}

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `no-underline ${isActive ? "text-ink-900 font-medium" : "text-ink-600 hover:text-ink-900"}`
      }
      end
    >
      {children}
    </NavLink>
  );
}
