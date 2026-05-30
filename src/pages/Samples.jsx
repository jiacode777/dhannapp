import { useState, useEffect } from 'react';
import { Plus, FlaskConical, Search, Filter, ArrowRight, Trash2, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import api from '../utils/api';

export default function Samples() {
  const [samples, setSamples] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    client_id: '',
    sample_name: '',
    manual_tests: [{ name: '', price: '' }],
  });

  const fetchData = async () => {
    try {
      const [samplesRes, clientsRes] = await Promise.all([
        api.get('/samples'),
        api.get('/clients')
      ]);
      setSamples(samplesRes.data);
      setClients(clientsRes.data);
    } catch (err) {
      console.error('Failed to fetch samples data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const getClientName = (clientId) => {
    return clients?.find(c => c.id === clientId)?.name || 'Unknown Client';
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'Received': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Testing': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'Report Ready': return 'bg-green-100 text-green-800 border-green-200';
      case 'Delivered': return 'bg-slate-100 text-slate-800 border-slate-200';
      default: return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  const addManualTest = () => {
    setFormData(prev => ({
      ...prev,
      manual_tests: [...prev.manual_tests, { name: '', price: '' }]
    }));
  };

  const updateManualTest = (index, field, value) => {
    const updated = [...formData.manual_tests];
    updated[index][field] = value;
    setFormData({ ...formData, manual_tests: updated });
  };

  const removeManualTest = (index) => {
    if (formData.manual_tests.length === 1) return;
    const updated = formData.manual_tests.filter((_, i) => i !== index);
    setFormData({ ...formData, manual_tests: updated });
  };

  const handleDelete = async (id, name) => {
    if (window.confirm(`Are you sure you want to delete sample "${name}"?`)) {
      try {
        await api.delete(`/samples/${id}`);
        fetchData();
      } catch (err) {
        alert('Failed to delete sample');
      }
    }
  };

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      // 1. Create tests first
      const testIds = [];
      for (const test of formData.manual_tests) {
        if (test.name && test.price) {
          const testRes = await api.post('/tests', {
            name: test.name,
            price: parseFloat(test.price)
          });
          testIds.push(testRes.data.id);
        }
      }

      // 2. Create sample
      await api.post('/samples', {
        client_id: parseInt(formData.client_id),
        sample_name: formData.sample_name,
        test_ids: testIds,
        status: 'Received'
      });

      setFormData({ client_id: '', sample_name: '', manual_tests: [{ name: '', price: '' }] });
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create sample');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Samples</h2>
          <p className="text-slate-500">Track and manage laboratory samples.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5 mr-2" />
          Create Sample
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Sample ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Client</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Sample Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Date Received</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center text-slate-400 font-bold uppercase tracking-widest animate-pulse">
                  <Loader2 className="w-8 h-8 mx-auto mb-4 animate-spin text-blue-500" />
                  Synchronizing Laboratory Data...
                </td>
              </tr>
            ) : samples?.map((sample) => (
              <tr key={sample.id} className="hover:bg-slate-50 transition-colors group">
                <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-blue-600">
                  {sample.sample_id}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-700">
                  {getClientName(sample.client_id)}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900 font-medium">
                  {sample.sample_name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-medium border ${getStatusColor(sample.status)}`}>
                    {sample.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                  {format(new Date(sample.created_at), 'MMM d, yyyy')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex items-center justify-end space-x-3">
                    <Link to={`/samples/${sample.id}`} className="text-blue-600 hover:text-blue-900 inline-flex items-center">
                      View Details <ArrowRight className="w-4 h-4 ml-1" />
                    </Link>
                    <button 
                      onClick={() => handleDelete(sample.id, sample.sample_name)}
                      className="p-1.5 text-slate-300 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                      title="Delete Sample"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {samples?.length === 0 && (
              <tr>
                <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                  <FlaskConical className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                  <p className="text-lg font-medium">No samples found</p>
                  <p className="text-sm">Create your first sample to start tracking tests.</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Create Sample Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="text-lg font-bold text-slate-900">Create New Sample</h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-500 transition-colors">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Client *</label>
                  <select 
                    required 
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all appearance-none bg-white"
                    value={formData.client_id}
                    onChange={e => setFormData({...formData, client_id: e.target.value})}
                  >
                    <option value="">Select a client</option>
                    {clients?.map(client => (
                      <option key={client.id} value={client.id}>{client.name} {client.company ? `(${client.company})` : ''}</option>
                    ))}
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">Sample Name *</label>
                  <input 
                    required 
                    type="text" 
                    className="w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                    value={formData.sample_name}
                    onChange={e => setFormData({...formData, sample_name: e.target.value})}
                    placeholder="e.g. Full Cream Milk"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="block text-sm font-semibold text-slate-700">Add Tests *</label>
                  <button 
                    type="button" 
                    onClick={addManualTest}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 flex items-center"
                  >
                    <Plus className="w-3 h-3 mr-1" /> Add More Test
                  </button>
                </div>
                
                <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
                  {formData.manual_tests.map((test, index) => (
                    <div key={index} className="flex gap-3 items-start animate-in slide-in-from-top-2 duration-200">
                      <div className="flex-1">
                        <input 
                          required 
                          type="text" 
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                          value={test.name}
                          onChange={e => updateManualTest(index, 'name', e.target.value)}
                          placeholder="Test Name"
                        />
                      </div>
                      <div className="w-32">
                        <div className="relative">
                          <span className="absolute left-3 top-2 text-slate-400">₹</span>
                          <input 
                            required 
                            type="number" 
                            className="w-full pl-7 pr-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                            value={test.price}
                            onChange={e => updateManualTest(index, 'price', e.target.value)}
                            placeholder="Price"
                          />
                        </div>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => removeManualTest(index)}
                        className="p-2 text-slate-300 hover:text-red-500 transition-colors"
                        disabled={formData.manual_tests.length === 1}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 flex justify-end space-x-3 border-t border-slate-100">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 text-slate-700 font-medium hover:bg-slate-100 rounded-lg transition-colors">Cancel</button>
                <button 
                  disabled={isSubmitting}
                  type="submit" 
                  className="px-6 py-2.5 bg-slate-900 text-white rounded-lg font-bold transition-all shadow-md hover:bg-slate-800 disabled:opacity-50"
                >
                  {isSubmitting ? 'Registering...' : 'Register Sample & Tests'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
