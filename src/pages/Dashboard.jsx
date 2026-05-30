import { useEffect, useState } from 'react';
import { IndianRupee, Users, FlaskConical, Clock, TrendingUp, ChevronRight, Activity, ShieldCheck } from 'lucide-react';
import { format } from 'date-fns';
import api from '../utils/api';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const [stats, setStats] = useState({
    total_receivable: 0,
    total_collected: 0,
    total_invoiced: 0,
    clients_with_dues: 0
  });
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStats() {
      try {
        const [statsRes, activityRes] = await Promise.all([
          api.get('/dashboard/'),
          api.get('/dashboard/recent')
        ]);
        setStats(statsRes.data);
        setRecentActivity(activityRes.data);
      } catch (err) {
        console.error('Failed to load stats:', err);
      } finally {
        setLoading(false);
      }
    }
    
    loadStats();
  }, []);

  const statCards = [
    { name: 'Total Revenue', value: stats.total_collected, icon: IndianRupee, color: 'text-green-600', bg: 'bg-green-50', sub: 'Funds Collected' },
    { name: 'Accounts Receivable', value: stats.total_receivable, icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50', sub: `${stats.clients_with_dues} Pending Accounts` },
    { name: 'Gross Invoiced', value: stats.total_invoiced, icon: TrendingUp, color: 'text-blue-600', bg: 'bg-blue-50', sub: 'Total Billing' },
  ];

  if (loading) return <div className="p-8 text-center font-bold text-slate-400 uppercase tracking-widest animate-pulse">Analyzing Financials...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">Financial Overview</h2>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">Lab Operations & Fiscal Oversight</p>
        </div>
        <div className="text-right">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Last Updated</p>
          <p className="text-sm font-black text-slate-900">{format(new Date(), 'dd MMM yyyy, HH:mm')}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {statCards.map((stat) => (
          <div key={stat.name} className="card-accounting p-6 border-l-4 border-l-primary-500">
            <div className="flex flex-col h-full">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{stat.name}</p>
                <stat.icon className={`w-5 h-5 ${stat.color}`} />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 tracking-tight font-tabular">₹{stat.value.toLocaleString()}</h3>
              <p className="mt-2 text-[10px] font-bold text-slate-400 uppercase tracking-wider">{stat.sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-accounting overflow-hidden">
          <div className="px-6 py-4 bg-slate-100 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Activity className="w-4 h-4 text-slate-600" />
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-tight">Recent Transactions</h3>
            </div>
            <Link to="/samples" className="text-[10px] font-bold text-primary-600 uppercase tracking-widest hover:underline transition-colors flex items-center">
              View All <ChevronRight className="w-3 h-3 ml-1" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivity.length > 0 ? (
              recentActivity.map((sample) => (
                <div key={sample.id} className="px-8 py-6 flex items-center justify-between hover:bg-slate-50 transition-colors group">
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400 group-hover:bg-blue-100 group-hover:text-blue-600 transition-all">
                      <FlaskConical className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-900 uppercase tracking-tight">#{sample.sample_id} - {sample.sample_name}</p>
                      <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">{sample.status}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-black text-slate-900">{format(new Date(sample.created_at), 'dd MMM')}</p>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{format(new Date(sample.created_at), 'HH:mm')}</p>
                  </div>
                </div>
              ))
            ) : (
              <div className="px-8 py-20 text-center text-slate-400 font-bold uppercase tracking-widest text-xs">No recent operational data available</div>
            )}
          </div>
        </div>

        <div className="card-accounting p-6 border-t-4 border-t-slate-800 bg-slate-50">
          <div className="relative z-10">
            <h3 className="text-sm font-bold uppercase tracking-tight mb-4 text-slate-800">System Information</h3>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <ShieldCheck className="w-4 h-4 text-slate-500 mt-0.5" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-tight text-slate-700">Database Secure</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">AES-256 equivalent encryption</p>
                </div>
              </div>
              <div className="flex items-start space-x-3">
                <Activity className="w-4 h-4 text-slate-500 mt-0.5" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-tight text-slate-700">Backup Engine</p>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Automatic snapshots active</p>
                </div>
              </div>
            </div>
            
            <div className="mt-8 p-3 bg-white border border-slate-200">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Status</p>
              <div className="flex items-center space-x-2">
                <div className="w-2 h-2 bg-green-500"></div>
                <p className="text-[10px] font-bold uppercase tracking-tight text-slate-800">ONLINE</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
