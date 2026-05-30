import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Download, FileText, TrendingUp, TrendingDown, Wallet } from 'lucide-react';
import api from '../utils/api';
import { format } from 'date-fns';

export default function Ledger() {
  const { clientId } = useParams();
  const [ledger, setLedger] = useState([]);
  const [client, setClient] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [ledgerRes, clientRes] = await Promise.all([
          api.get(`/ledger/${clientId}`),
          api.get(`/clients/${clientId}`)
        ]);
        setLedger(ledgerRes.data);
        setClient(clientRes.data);
      } catch (err) {
        console.error('Failed to fetch ledger:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [clientId]);

  const handleDownloadPDF = async () => {
    try {
      const response = await api.get(`/ledger/${clientId}/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `statement_${client.name}.pdf`);
      document.body.appendChild(link);
      link.click();
    } catch (err) {
      alert('Failed to download PDF');
    }
  };

  if (loading) return <div className="p-8 text-center font-bold text-slate-500 animate-pulse">LOADING LEDGER...</div>;
  if (!client) return <div className="p-8 text-center text-red-500">Client not found</div>;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Link to="/clients" className="p-2 hover:bg-white border border-transparent hover:border-slate-200 transition-all">
            <ArrowLeft className="w-5 h-5 text-slate-600" />
          </Link>
          <div>
            <h2 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">Ledger Statement</h2>
            <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">{client.name} • {client.company || 'Private Account'}</p>
          </div>
        </div>
        <button
          onClick={handleDownloadPDF}
          className="flex items-center px-5 py-2 bg-slate-900 text-white hover:bg-slate-800 transition-all font-bold uppercase text-xs tracking-widest border border-slate-900"
        >
          <Download className="w-4 h-4 mr-2" />
          Export Statement
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card-accounting p-6 border-l-4 border-l-slate-400">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Debit (Dr)</p>
          <h3 className="text-2xl font-bold text-slate-900 font-tabular">₹{client.total_debit?.toLocaleString() || 0}</h3>
        </div>
        <div className="card-accounting p-6 border-l-4 border-l-green-500">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Credit (Cr)</p>
          <h3 className="text-2xl font-bold text-green-700 font-tabular">₹{client.total_credit?.toLocaleString() || 0}</h3>
        </div>
        <div className="card-accounting p-6 border-l-4 border-l-primary-600 bg-primary-50/30">
          <p className="text-[10px] font-bold text-primary-700 uppercase tracking-widest mb-1">Net Balance</p>
          <h3 className="text-2xl font-bold text-primary-900 font-tabular">₹{client.balance?.toLocaleString() || 0}</h3>
        </div>
      </div>

      <div className="card-accounting overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Date</th>
              <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Narration</th>
              <th className="px-6 py-3 text-right text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Debit (Dr)</th>
              <th className="px-6 py-3 text-right text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Credit (Cr)</th>
              <th className="px-6 py-3 text-right text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Running Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {ledger.map((entry) => (
              <tr key={entry.id} className="hover:bg-slate-50 transition-colors text-slate-700">
                <td className="px-6 py-4 whitespace-nowrap text-xs font-medium">
                  {format(new Date(entry.date), 'dd-MM-yyyy')}
                </td>
                <td className="px-6 py-4 text-xs max-w-xs truncate">
                  {entry.description}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-bold text-red-700 font-tabular">
                  {entry.debit > 0 ? entry.debit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : ''}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-bold text-green-700 font-tabular">
                  {entry.credit > 0 ? entry.credit.toLocaleString('en-IN', { minimumFractionDigits: 2 }) : ''}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-bold text-slate-900 font-tabular">
                  {entry.balance.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            ))}
            {ledger.length === 0 && (
              <tr>
                <td colSpan="5" className="px-6 py-12 text-center text-slate-400 font-bold uppercase tracking-widest text-xs">
                  No transactions found for this account
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
