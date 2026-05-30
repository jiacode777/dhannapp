import { useState, useEffect } from 'react';
import { FileSpreadsheet, TrendingUp, Wallet, ArrowDownCircle, ArrowUpCircle, PieChart, Download, ShieldAlert } from 'lucide-react';
import api from '../utils/api';

export default function Reports() {
  const [tb, setTb] = useState([]);
  const [pl, setPl] = useState({ revenue: 0, expenses: 0, net_profit: 0 });
  const [bs, setBs] = useState({ assets: 0, liabilities: 0, equity: 0, is_balanced: true });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('pl');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [tbRes, plRes, bsRes] = await Promise.all([
          api.get('/reports/trial-balance'),
          api.get('/reports/profit-loss'),
          api.get('/reports/balance-sheet')
        ]);
        setTb(tbRes.data);
        setPl(plRes.data);
        setBs(bsRes.data);
      } catch (err) {
        console.error('Failed to fetch reports:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleExportExcel = async () => {
    try {
      const response = await api.get('/reports/export/excel', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'Financial_Report.xlsx');
      document.body.appendChild(link);
      link.click();
    } catch (err) {
      alert('Excel export failed');
    }
  };

  if (loading) return <div className="p-8 text-center font-black text-slate-400 animate-pulse uppercase tracking-widest">Compiling Ledger Data...</div>;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">Financial Intelligence</h2>
          <p className="text-slate-500 font-bold uppercase text-xs tracking-widest">Enterprise Reporting Engine</p>
        </div>
        <button
          onClick={handleExportExcel}
          className="flex items-center px-6 py-3 bg-green-600 text-white rounded-2xl hover:bg-green-700 transition-all shadow-xl shadow-green-500/20 font-black uppercase text-xs tracking-widest"
        >
          <FileSpreadsheet className="w-4 h-4 mr-2" />
          Export to Excel
        </button>
      </div>

      <div className="flex p-1 bg-slate-200 rounded-2xl w-fit">
        {[
          { id: 'pl', name: 'Profit & Loss', icon: TrendingUp },
          { id: 'bs', name: 'Balance Sheet', icon: Wallet },
          { id: 'tb', name: 'Trial Balance', icon: PieChart }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeTab === tab.id ? 'bg-white text-slate-900 shadow-md' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-4 h-4 mr-2" />
            {tab.name}
          </button>
        ))}
      </div>

      {activeTab === 'pl' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200">
            <ArrowUpCircle className="w-10 h-10 text-green-500 mb-4" />
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Operating Revenue</p>
            <h3 className="text-3xl font-black text-slate-900">₹{pl.revenue.toLocaleString()}</h3>
          </div>
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200">
            <ArrowDownCircle className="w-10 h-10 text-red-500 mb-4" />
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Expenses</p>
            <h3 className="text-3xl font-black text-slate-900">₹{pl.expenses.toLocaleString()}</h3>
          </div>
          <div className="bg-slate-900 p-8 rounded-3xl shadow-xl text-white">
            <TrendingUp className="w-10 h-10 text-blue-400 mb-4" />
            <p className="text-[10px] font-black text-blue-300 uppercase tracking-widest mb-1">Net Operating Income</p>
            <h3 className="text-3xl font-black">₹{pl.net_profit.toLocaleString()}</h3>
          </div>
        </div>
      )}

      {activeTab === 'bs' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Current Assets</p>
            <h3 className="text-3xl font-black text-slate-900">₹{bs.assets.toLocaleString()}</h3>
          </div>
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Liabilities</p>
            <h3 className="text-3xl font-black text-slate-900">₹{bs.liabilities.toLocaleString()}</h3>
          </div>
          <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Owner's Equity</p>
            <h3 className="text-3xl font-black text-slate-900">₹{bs.equity.toLocaleString()}</h3>
          </div>
          {!bs.is_balanced && (
            <div className="md:col-span-3 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center text-red-600 font-bold">
              <ShieldAlert className="w-5 h-5 mr-3" />
              BALANCE SHEET MISMATCH DETECTED: PLEASE RECONCILE ACCOUNTS
            </div>
          )}
        </div>
      )}

      {activeTab === 'tb' && (
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-950 text-white">
              <tr>
                <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Account Name</th>
                <th className="px-6 py-4 text-left text-xs font-black uppercase tracking-widest">Category</th>
                <th className="px-6 py-4 text-right text-xs font-black uppercase tracking-widest">Debit</th>
                <th className="px-6 py-4 text-right text-xs font-black uppercase tracking-widest">Credit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tb.map((row) => (
                <tr key={row.account} className="hover:bg-slate-50 transition-colors font-bold text-slate-700">
                  <td className="px-6 py-4 text-sm uppercase tracking-tight">{row.account}</td>
                  <td className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">{row.type}</td>
                  <td className="px-6 py-4 text-right text-sm">{row.debit > 0 ? `₹${row.debit.toLocaleString()}` : '-'}</td>
                  <td className="px-6 py-4 text-right text-sm">{row.credit > 0 ? `₹${row.credit.toLocaleString()}` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
