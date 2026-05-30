import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, FlaskConical, User, Calendar,
  ChevronRight, Receipt, Plus, CheckCircle,
  Clock, Beaker, Truck, FileText, Download
} from 'lucide-react';
import { format } from 'date-fns';
import api from '../utils/api';
import html2pdf from 'html2pdf.js';

export default function SampleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const sampleId = parseInt(id);

  const [sample, setSample] = useState(null);
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState(null);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [templateConfig, setTemplateConfig] = useState(null);
  const [invoiceConfig, setInvoiceConfig] = useState(null);
  const [invoiceForm, setInvoiceForm] = useState({
    recipient_name: '',
    recipient_phone: '',
    recipient_address: '',
    date: format(new Date(), 'yyyy-MM-dd'),
    invoice_number: ''
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [sampleRes, clientsRes, invoicesRes, configRes, templateRes] = await Promise.all([
        api.get(`/samples/${sampleId}`),
        api.get('/clients'),
        api.get('/invoices/'),
        api.get('/system/config/invoice'),
        api.get('/system/config/template'),
      ]);

      const s = sampleRes.data;
      setSample(s);
      setInvoiceConfig(configRes.data);
      // Pre-fill invoice number with auto preview
      if (configRes.data) {
        const preview = configRes.data.format.replace('{prefix}', configRes.data.prefix).replace('{number}', String(configRes.data.current).padStart(configRes.data.padding, '0'));
        setInvoiceForm(prev => ({ ...prev, invoice_number: preview }));
      }
      if (templateRes.data?.template) {
        setTemplateConfig(templateRes.data);
      }

      const client = clientsRes.data.find(c => c.id === s.client_id);
      setInvoiceForm(prev => ({
        ...prev,
        recipient_name: client?.name || '',
        recipient_phone: client?.phone || '',
        recipient_address: client?.company || ''
      }));

      const existingInvoice = invoicesRes.data.find(inv => inv.sample_id == sampleId);
      setInvoice(existingInvoice);
    } catch (error) {
      console.error('Error fetching sample data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [sampleId]);

  const updateStatus = async (newStatus) => {
    try {
      await api.put(`/samples/${sampleId}/status?new_status=${newStatus}`);
      setSample({ ...sample, status: newStatus });
    } catch (error) {
      console.error('Error updating status:', error);
      alert('Failed to update status');
    }
  };

  const openInvoiceModal = () => {
    if (invoice) return;
    setIsInvoiceModalOpen(true);
  };

  const handleGenerateInvoice = async (e) => {
    e.preventDefault();
    if (!sample) {
      alert("Error: No sample data loaded.");
      return;
    }
    if (!sample.client_id) {
      alert("Error: No client linked to this sample.");
      return;
    }
    if (!sample.tests || sample.tests.length === 0) {
      alert("Error: Cannot generate invoice for sample with no tests selected.");
      return;
    }
    if (!invoiceForm.recipient_name || !invoiceForm.recipient_name.trim()) {
      alert("Error: Recipient name is required.");
      return;
    }

    try {
      const totalAmount = sample.tests.reduce((sum, test) => sum + test.price, 0);
      if (totalAmount <= 0) {
        alert("Error: Invoice total amount must be greater than 0.");
        return;
      }

      const payload = {
        client_id: sample.client_id,
        amount: totalAmount,
        sample_id: sampleId,
        recipient_name: invoiceForm.recipient_name,
        recipient_phone: invoiceForm.recipient_phone,
        recipient_address: invoiceForm.recipient_address,
        created_at: invoiceForm.date + 'T' + format(new Date(), 'HH:mm:ss'),
        invoice_id: invoiceForm.invoice_number
      };

      console.log("Submitting invoice payload:", payload);
      const response = await api.post('/invoices/', payload);
      const newInvoice = response.data;
      setInvoice(newInvoice);
      setIsInvoiceModalOpen(false);

      // Automatically download after generation if template exists
      if (templateConfig && templateConfig.template) {
        generateInvoiceWithTemplate(newInvoice);
      } else {
        alert("Invoice created! However, no print template is configured. Please go to Settings -> Templates.");
      }
    } catch (error) {
      console.error('Error generating invoice:', error);
      alert(error.response?.data?.detail || 'Failed to generate invoice');
    }
  };

  const handleDownloadInvoicePDF = () => {
    if (!invoice) return;
    if (templateConfig && templateConfig.template && templateConfig.fields) {
      generateInvoiceWithTemplate(invoice);
    } else {
      alert("No invoice template configured! Please go to Settings -> Templates.");
    }
  };

  const generateInvoiceWithTemplate = (invoiceToPrint) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = templateConfig.template;

    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);

      ctx.font = "bold 24px Arial";
      ctx.fillStyle = "black";

      const { fields } = templateConfig;

      if (fields.invoiceNumber) {
        ctx.fillText(invoiceToPrint.invoice_id, fields.invoiceNumber.x, fields.invoiceNumber.y);
      }
      if (fields.date) {
        const dateStr = invoiceToPrint.created_at ? format(new Date(invoiceToPrint.created_at), 'dd MMM yyyy') : '—';
        ctx.fillText(dateStr, fields.date.x, fields.date.y);
      }
      if (fields.customerName) {
        const name = invoiceToPrint.recipient_name || invoiceToPrint.client_name;
        ctx.fillText(name, fields.customerName.x, fields.customerName.y);
      }
      if (fields.customerPhone && (invoiceToPrint.recipient_phone || invoiceToPrint.client_phone)) {
        ctx.fillText(invoiceToPrint.recipient_phone || invoiceToPrint.client_phone, fields.customerPhone.x, fields.customerPhone.y);
      }
      if (fields.customerAddress && (invoiceToPrint.recipient_address || invoiceToPrint.client_company)) {
        ctx.fillText(invoiceToPrint.recipient_address || invoiceToPrint.client_company, fields.customerAddress.x, fields.customerAddress.y);
      }
      if (fields.total) {
        ctx.fillText(`Rs. ${invoiceToPrint.amount.toFixed(2)}`, fields.total.x, fields.total.y);
      }

      // Render Items (Tests)
      if (fields.items && invoiceToPrint.items && invoiceToPrint.items.length > 0) {
        let currentY = fields.items.y;
        const startX = fields.items.x;
        const priceX = fields.total?.x || (startX + 300);

        ctx.font = "18px Arial";
        invoiceToPrint.items.forEach((item) => {
          ctx.fillText(item.name, startX, currentY);
          ctx.fillText(item.price.toFixed(2), priceX, currentY);
          currentY += 35;
        });
      }

      const imgData = canvas.toDataURL("image/png");
      const wrapper = document.createElement("div");
      const resultImg = document.createElement("img");
      resultImg.src = imgData;
      resultImg.style.width = "100%";
      wrapper.appendChild(resultImg);

      const opt = {
        margin: 0,
        filename: `invoice_${invoiceToPrint.invoice_id}.pdf`,
        image: { type: 'jpeg', quality: 1.0 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
      };

      const html2pdf = window.html2pdf;
      if (html2pdf) {
        html2pdf().set(opt).from(wrapper).save();
      } else {
        // Fallback if not globally available, though it should be imported if possible
        import('html2pdf.js').then(h => h.default().set(opt).from(wrapper).save());
      }
    };

    img.onerror = () => {
      alert("Failed to load template image.");
    };
  };

  // Helper to preview next auto ID
  const getAutoIdPreview = () => {
    if (!invoiceConfig) return '...';
    const num = String(invoiceConfig.current).padStart(invoiceConfig.padding, '0');
    return invoiceConfig.format.replace('{prefix}', invoiceConfig.prefix).replace('{number}', num);
  };

  if (loading) return <div className="p-8 text-center">Loading sample details...</div>;
  if (!sample) return <div className="p-8 text-center">Sample not found</div>;

  const steps = [
    { name: 'Received', icon: Clock },
    { name: 'Testing', icon: Beaker },
    { name: 'Report Ready', icon: CheckCircle },
    { name: 'Delivered', icon: Truck },
  ];

  const currentStepIndex = steps.findIndex(s => s.name === sample.status);

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      <div className="flex items-center space-x-4">
        <Link to="/samples" className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500">
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-2xl font-bold text-slate-800">{sample.sample_id}</h2>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${sample.status === 'Delivered' ? 'bg-slate-100 text-slate-800' : 'bg-blue-100 text-blue-800 border-blue-200'
              }`}>
              {sample.status}
            </span>
          </div>
          <p className="text-slate-500">{sample.sample_name}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Progress Tracker */}
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-6">Workflow Status</h3>
            <div className="relative flex justify-between">
              <div className="absolute top-5 left-0 w-full h-1 bg-slate-100 -z-0">
                <div
                  className="h-full bg-blue-500 transition-all duration-500"
                  style={{ width: `${(currentStepIndex / (steps.length - 1)) * 100}%` }}
                ></div>
              </div>
              {steps.map((step, idx) => (
                <div key={step.name} className="relative z-10 flex flex-col items-center group">
                  <button
                    onClick={() => updateStatus(step.name)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${idx <= currentStepIndex
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-200'
                        : 'bg-white border-2 border-slate-200 text-slate-400 hover:border-blue-300'
                      }`}
                  >
                    <step.icon className="w-5 h-5" />
                  </button>
                  <span className={`mt-2 text-xs font-bold ${idx <= currentStepIndex ? 'text-slate-900' : 'text-slate-400'}`}>
                    {step.name}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Test Breakdown */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800">Tests Selected</h3>
              <span className="text-sm font-medium text-slate-500">{sample.tests?.length || 0} Tests</span>
            </div>
            <div className="divide-y divide-slate-100">
              {sample.tests?.map((test) => (
                <div key={test.id} className="px-6 py-4 flex justify-between items-center hover:bg-slate-50 transition-colors">
                  <div className="flex items-center">
                    <div className="w-8 h-8 rounded bg-blue-50 text-blue-600 flex items-center justify-center mr-3 font-bold text-xs">
                      T
                    </div>
                    <span className="font-medium text-slate-700">{test.name}</span>
                  </div>
                  <span className="font-bold text-slate-900">₹{test.price}</span>
                </div>
              ))}
              <div className="px-6 py-4 bg-slate-50 flex justify-between items-center">
                <span className="font-bold text-slate-800">Subtotal</span>
                <span className="text-xl font-black text-slate-900">
                  ₹{sample.tests?.reduce((sum, t) => sum + t.price, 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Client Details</h3>
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="p-2 bg-slate-100 rounded-lg text-slate-500"><User className="w-5 h-5" /></div>
                <div>
                  <p className="font-bold text-slate-900">Client ID: {sample.client_id}</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 text-sm text-slate-600">
                <Calendar className="w-4 h-4" />
                <span>Received: {format(new Date(sample.created_at), 'MMMM d, yyyy')}</span>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Billing</h3>
            {invoice ? (
              <div className="space-y-4">
                <div className="p-4 bg-blue-50 border border-blue-100 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-tight">Invoice Linked</p>
                    <p className="font-black text-blue-900">{invoice.invoice_id}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  <button
                    onClick={() => navigate('/invoices')}
                    className="w-full flex items-center justify-center px-4 py-2.5 bg-white border-2 border-slate-200 text-slate-700 font-bold rounded-lg hover:border-blue-500 hover:text-blue-600 transition-all"
                  >
                    <Receipt className="w-4 h-4 mr-2" />
                    Manage Payment
                  </button>
                  <button
                    onClick={handleDownloadInvoicePDF}
                    className="w-full flex items-center justify-center px-4 py-2.5 bg-blue-50 border-2 border-blue-100 text-blue-700 font-bold rounded-lg hover:bg-blue-100 transition-all"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Download Invoice
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-sm text-slate-500 mb-4 italic">No invoice generated yet</p>
                <button
                  onClick={openInvoiceModal}
                  className="w-full flex items-center justify-center px-4 py-2.5 bg-slate-900 text-white font-bold rounded-lg hover:bg-slate-800 transition-all shadow-lg"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Generate Invoice
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Invoice Details Modal */}
      {isInvoiceModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="text-lg font-bold text-slate-900">Billing Information</h3>
              <button onClick={() => setIsInvoiceModalOpen(false)} className="text-slate-400 hover:text-slate-500 transition-colors">✕</button>
            </div>
            <form onSubmit={handleGenerateInvoice} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Date</label>
                  <input
                    required
                    type="date"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    value={invoiceForm.date}
                    onChange={e => setInvoiceForm({ ...invoiceForm, date: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Invoice Number</label>
                  <input
                    required
                    type="text"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    value={invoiceForm.invoice_number}
                    onChange={e => setInvoiceForm({ ...invoiceForm, invoice_number: e.target.value })}
                  />
                </div>
              </div>

              {invoiceForm.mode === 'manual' && (
                <div className="animate-in slide-in-from-top-2 duration-200">
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Custom Invoice ID</label>
                  <input
                    required
                    type="text"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-yellow-50 border-yellow-200"
                    value={invoiceForm.invoice_number}
                    onChange={e => setInvoiceForm({ ...invoiceForm, invoice_number: e.target.value })}
                    placeholder="e.g. INV-2024-001"
                  />
                  <p className="text-[10px] text-yellow-600 font-bold mt-1 uppercase">Warning: Duplicate check will be performed.</p>
                </div>
              )}

              <hr className="border-slate-100" />

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">To (Name)</label>
                <input
                  required
                  type="text"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  value={invoiceForm.recipient_name}
                  onChange={e => setInvoiceForm({ ...invoiceForm, recipient_name: e.target.value })}
                  placeholder="Recipient Name"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Phone</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  value={invoiceForm.recipient_phone}
                  onChange={e => setInvoiceForm({ ...invoiceForm, recipient_phone: e.target.value })}
                  placeholder="Phone Number"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Address / Institution</label>
                <textarea
                  rows="2"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  value={invoiceForm.recipient_address}
                  onChange={e => setInvoiceForm({ ...invoiceForm, recipient_address: e.target.value })}
                  placeholder="Institution or Address"
                />
              </div>

              <div className="pt-4 flex justify-end space-x-3">
                <button type="button" onClick={() => setIsInvoiceModalOpen(false)} className="px-4 py-2 text-slate-600 font-medium">Cancel</button>
                <button type="submit" className="px-6 py-2 bg-slate-900 text-white rounded-lg font-bold shadow-md hover:bg-slate-800 transition-all">
                  Generate Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

