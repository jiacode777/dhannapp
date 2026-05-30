import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, FlaskConical, FileText, LogOut, PieChart, Settings, ShieldCheck, Crown } from 'lucide-react';

const ALL_NAV = [
  { name: 'Dashboard',  href: '/',        icon: LayoutDashboard, adminOnly: false },
  { name: 'Samples',    href: '/samples', icon: FlaskConical,    adminOnly: false },
  { name: 'Invoices',   href: '/invoices',icon: FileText,        adminOnly: false },
  { name: 'Clients',    href: '/clients', icon: Users,           adminOnly: true  },
  { name: 'Reports',    href: '/reports', icon: PieChart,        adminOnly: true  },
  { name: 'Settings',   href: '/settings',icon: Settings,        adminOnly: true  },
];

export default function Layout({ onLogout, userRole }) {
  const location = useLocation();
  const isAdmin = userRole === 'admin';
  const username = localStorage.getItem('username') || 'User';

  const navigation = ALL_NAV.filter(item => !item.adminOnly || isAdmin);

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Sidebar */}
      <div className="w-64 bg-slate-950 text-slate-300 flex flex-col shadow-2xl">
        {/* Brand */}
        <div className="h-16 flex items-center px-6 border-b border-slate-800/80">
          <FlaskConical className="w-7 h-7 text-blue-500 mr-3 flex-shrink-0" />
          <span className="text-lg font-black text-white tracking-tighter uppercase">Dhanapp</span>
        </div>

        {/* User Badge */}
        <div className="px-4 pt-5 pb-3">
          <div className="flex items-center space-x-3 px-3 py-3 bg-slate-900 border border-slate-800">
            <div className="w-8 h-8 bg-primary-600 flex items-center justify-center font-bold text-white text-sm flex-shrink-0">
              {username[0]?.toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black text-white truncate">{username}</p>
              <div className="flex items-center space-x-1 mt-0.5">
                {isAdmin
                  ? <><Crown className="w-3 h-3 text-amber-400" /><span className="text-[10px] font-black text-amber-400 uppercase tracking-widest">Admin</span></>
                  : <><ShieldCheck className="w-3 h-3 text-blue-400" /><span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Staff</span></>
                }
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-4 py-2 space-y-1">
          {/* Group labels */}
          <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest px-3 pb-2 pt-1">Operations</p>
          {navigation.filter(i => !i.adminOnly).map(item => (
            <NavLink key={item.name} item={item} location={location} />
          ))}

          {isAdmin && (
            <>
              <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest px-3 pb-2 pt-4">Management</p>
              {navigation.filter(i => i.adminOnly).map(item => (
                <NavLink key={item.name} item={item} location={location} />
              ))}
            </>
          )}
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-slate-800/80">
          <button
            onClick={onLogout}
            className="flex items-center w-full px-3 py-2 text-sm font-bold text-slate-500 border border-transparent hover:border-red-900/30 hover:bg-red-900/10 hover:text-red-400 transition-all duration-150"
          >
            <LogOut className="w-4 h-4 mr-3 flex-shrink-0" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="h-16 bg-white border-b border-slate-100 flex items-center justify-between px-8 shadow-sm">
          <h1 className="text-xl font-black text-slate-900 uppercase tracking-tighter">
            {ALL_NAV.find(n =>
              n.href === '/' ? location.pathname === '/' : location.pathname.startsWith(n.href)
            )?.name || 'Dashboard'}
          </h1>
          <div className="flex items-center space-x-3">
            {isAdmin && (
              <span className="px-3 py-0.5 bg-amber-50 text-amber-700 text-[10px] font-bold uppercase tracking-widest border border-amber-200">
                Admin Mode
              </span>
            )}
          </div>
        </header>
        <main className="flex-1 overflow-auto p-8 bg-slate-50">
          <div className="max-w-6xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

function NavLink({ item, location }) {
  const isActive =
    item.href === '/'
      ? location.pathname === '/'
      : location.pathname.startsWith(item.href);

  return (
    <Link
      to={item.href}
      className={`flex items-center px-3 py-2 text-sm font-bold border-l-4 transition-all duration-150 ${
        isActive
          ? 'bg-slate-800 text-white border-primary-500'
          : 'text-slate-400 border-transparent hover:bg-slate-900 hover:text-white'
      }`}
    >
      <item.icon className={`w-4 h-4 mr-3 flex-shrink-0 ${isActive ? 'text-primary-400' : 'text-slate-600'}`} />
      {item.name}
    </Link>
  );
}
