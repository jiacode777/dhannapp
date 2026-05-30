import { useState, useEffect } from 'react';
import { Plus, Building2, Phone, Mail, FileText, Trash2, Wallet, ExternalLink, ShieldCheck, Download } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../utils/api';

const ClientRow = ({ client, onDelete }) => {
  return (
    <tr className="hover:bg-slate-50 transition-colors group border-b border-slate-100">
      <td className="px-6 py-5 whitespace-nowrap">
        <div className="font-black text-slate-900 uppercase tracking-tighter text-lg">{client.name}</div>
        <div className="text-slate-400 text-xs font-bold uppercase tracking-widest mt-0.5">ID: {client.id.toString().padStart(4, '0')}</div>
      </td>
      <td className="px-6 py-5 whitespace-nowrap">
        <div className="flex flex-col space-y-1.5 text-sm text-slate-600 font-bold">
          <div className="flex items-center"><Phone className="w-3.5 h-3.5 mr-2.5 text-slate-400" /> {client.phone}</div>
          {client.email && <div className="flex items-center"><Mail className="w-3.5 h-3.5 mr-2.5 text-slate-400" /> {client.email}</div>}
        </div>
      </td>
      <td className="px-6 py-5 whitespace-nowrap">
        {client.company ? (
          <span className="inline-flex items-center px-2 py-0.5 text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-widest">
            <Building2 className="w-3 h-3 mr-1.5" />
            {client.company}
          </span>
        ) : <span className="text-slate-300 text-[10px] font-bold uppercase tracking-widest italic">Private Account</span>}
      </td>
      <td className="px-6 py-5 whitespace-nowrap">
        <div className="flex flex-col">
          <span className={`text-sm font-black ${client.balance > 0 ? 'text-red-600' : 'text-green-600'}`}>
            ₹{client.balance?.toLocaleString() || 0}
          </span>
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Balance</span>
        </div>
      </td>
      <td className="px-6 py-5 whitespace-nowrap text-right">
        <div className="flex items-center justify-end space-x-2">
          <Link 
            to={`/ledger/${client.id}`}
            className="flex items-center px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 transition-all text-[10px] font-bold uppercase tracking-widest border border-slate-900"
          >
            <Wallet className="w-3.5 h-3.5 mr-2" />
            View Ledger
          </Link>
          <button 
            onClick={() => onDelete(client.id)}
            className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 transition-all opacity-0 group-hover:opacity-100 border border-transparent hover:border-red-100"
            title="Delete Client"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </td>
    </tr>
  );
};

export default function Clients() {
  const [clients, setClients] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', company: '' });

  const fetchClients = async () => {
    try {
      const res = await api.get('/clients');
      setClients(res.data);
    } catch (err) {
      console.error('Failed to fetch clients:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      const payload = { ...formData };
      if (!payload.email) payload.email = null;
      if (!payload.company) payload.company = null;

      await api.post('/clients', payload);
      setFormData({ name: '', phone: '', email: '', company: '' });
      setIsModalOpen(false);
      fetchClients();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to save client');
    } finally {
      setIsSubmitting(false);
    }
  };

  const exportToExcel = () => {
    if (clients.length === 0) {
      alert("No clients to export.");
      return;
    }
    const headers = ["ID", "Name", "Phone", "Email", "Company", "Balance", "Status"];
    const rows = clients.map(c => [
      c.id,
      `"${c.name}"`,
      `"${c.phone}"`,
      `"${c.email || ''}"`,
      `"${c.company || ''}"`,
      c.balance,
      `"${c.status}"`
    ]);
    const csvContent = "data:text/csv;charset=utf-8," 
      + headers.join(",") + "\n" 
      + rows.map(e => e.join(",")).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Clients_Export_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this client?')) {
      try {
        await api.delete(`/clients/${id}`);
        fetchClients();
      } catch (err) {
        alert(err.response?.data?.detail || 'Failed to delete client');
      }
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex justify-between items-end">
        <div>
          <div className="flex items-center space-x-2 mb-1">
            <ShieldCheck className="w-5 h-5 text-slate-700" />
            <h2 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">Party Ledger Master</h2>
          </div>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">Unified Registry & Account Control</p>
        </div>
        <div className="flex items-center space-x-3">
          <button
            onClick={exportToExcel}
            className="flex items-center px-4 py-2 bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200 transition-all font-bold uppercase text-[10px] tracking-widest"
          >
            <Download className="w-4 h-4 mr-2" />
            Excel Export
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center px-5 py-2 bg-slate-900 text-white hover:bg-slate-800 transition-all font-bold uppercase text-[10px] tracking-widest border border-slate-900"
          >
            <Plus className="w-4 h-4 mr-2" />
            Create New Account
          </button>
        </div>
      </div>

      <div className="card-accounting overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Account Name</th>
              <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Contact Details</th>
              <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Account Group</th>
              <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Net Standing</th>
              <th className="px-6 py-3 text-right text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Voucher Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-100">
            {loading ? (
              <tr><td colSpan="5" className="px-6 py-20 text-center font-bold text-slate-300 uppercase tracking-widest animate-pulse">Scanning Master Records...</td></tr>
            ) : clients.length > 0 ? (
              clients.map((client) => (
                <ClientRow key={client.id} client={client} onDelete={handleDelete} />
              ))
            ) : (
              <tr><td colSpan="5" className="px-6 py-20 text-center font-bold text-slate-400 uppercase tracking-widest text-[10px]">No accounts found in master registry</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in duration-150">
            <div className="bg-slate-50 px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-tight">Create Account Master</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Account Display Name</label>
                <input required type="text" className="w-full px-3 py-2 bg-white border border-slate-300 focus:border-primary-500 outline-none transition-all font-bold text-sm" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Rahul Sharma" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Contact Number</label>
                <input required type="text" className="w-full px-3 py-2 bg-white border border-slate-300 focus:border-primary-500 outline-none transition-all font-bold text-sm" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="+91 90000 00000" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Email Address (Optional)</label>
                <input type="email" className="w-full px-3 py-2 bg-white border border-slate-300 focus:border-primary-500 outline-none transition-all font-bold text-sm" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} placeholder="client@example.com" />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Parent Organization (Optional)</label>
                <input type="text" className="w-full px-3 py-2 bg-white border border-slate-300 focus:border-primary-500 outline-none transition-all font-bold text-sm" value={formData.company} onChange={e => setFormData({...formData, company: e.target.value})} placeholder="Enterprise Name" />
              </div>
              <div className="pt-2 flex justify-end space-x-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-500 font-bold uppercase text-[10px] tracking-widest hover:text-slate-700">Cancel</button>
                <button disabled={isSubmitting} type="submit" className="px-5 py-2 bg-slate-900 text-white hover:bg-slate-800 transition-all font-bold uppercase text-[10px] tracking-widest border border-slate-900 disabled:opacity-50">
                  {isSubmitting ? 'Saving...' : 'Save Master'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
