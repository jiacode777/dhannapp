import { useState, useEffect } from 'react';
import { 
  Receipt, Search, IndianRupee, CreditCard, 
  Wallet, Landmark, Plus, ArrowUpRight 
} from 'lucide-react';
import { format } from 'date-fns';
import api from '../utils/api';
import html2pdf from 'html2pdf.js';

export default function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [paymentData, setPaymentData] = useState({ amount: '', method: 'UPI' });

  const [templateConfig, setTemplateConfig] = useState(null);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const [invoicesRes, templateRes] = await Promise.all([
        api.get('/invoices/'),
        api.get('/system/config/template'),
      ]);
      setInvoices(invoicesRes.data);
      if (templateRes.data?.template) {
        setTemplateConfig(templateRes.data);
      }
    } catch (error) {
      console.error('Error fetching invoices:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  const handleAddPayment = async (e) => {
    e.preventDefault();
    if (!selectedInvoice) return;

    try {
      const amount = parseFloat(paymentData.amount);
      await api.post('/payments/', {
        client_id: selectedInvoice.client_id,
        invoice_id: selectedInvoice.id,
        amount: amount,
        method: paymentData.method
      });

      setIsPaymentModalOpen(false);
      setSelectedInvoice(null);
      setPaymentData({ amount: '', method: 'UPI' });
      fetchInvoices(); // Refresh list
    } catch (error) {
      console.error('Error recording payment:', error);
      alert('Failed to record payment');
    }
  };

  const handleDownloadPDF = async (invoiceId) => {
    const invoice = invoices.find(i => i.id === invoiceId);
    
    // Check if template is configured
    if (templateConfig && templateConfig.template && templateConfig.fields) {
      generateInvoiceWithTemplate(invoice);
    } else {
      alert("No invoice template configured! Please go to Settings -> Templates to upload and map your invoice design.");
    }
  };

  const generateInvoiceWithTemplate = (invoice) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = templateConfig.template;
    
    img.onload = () => {
      // Fix canvas size to match actual image size to prevent coordinate breaking
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      
      ctx.drawImage(img, 0, 0);
      
      // Font consistency
      ctx.font = "bold 24px Arial";
      ctx.fillStyle = "black";
      
      const { fields } = templateConfig;
      
      if (fields.invoiceNumber) {
        ctx.fillText(invoice.invoice_id, fields.invoiceNumber.x, fields.invoiceNumber.y);
      }
      if (fields.date) {
        const dateStr = invoice.created_at ? format(new Date(invoice.created_at), 'dd MMM yyyy') : '—';
        ctx.fillText(dateStr, fields.date.x, fields.date.y);
      }
      if (fields.customerName) {
        const name = invoice.recipient_name || invoice.client_name;
        ctx.fillText(name, fields.customerName.x, fields.customerName.y);
      }
      if (fields.customerPhone && (invoice.recipient_phone || invoice.client_phone)) {
        ctx.fillText(invoice.recipient_phone || invoice.client_phone, fields.customerPhone.x, fields.customerPhone.y);
      }
      if (fields.customerAddress && (invoice.recipient_address || invoice.client_company)) {
        ctx.fillText(invoice.recipient_address || invoice.client_company, fields.customerAddress.x, fields.customerAddress.y);
      }
      if (fields.total) {
        ctx.fillText(`Rs. ${invoice.amount.toFixed(2)}`, fields.total.x, fields.total.y);
      }
      
      // Render Items (Tests)
      if (fields.items && invoice.items && invoice.items.length > 0) {
        let currentY = fields.items.y;
        const startX = fields.items.x;
        
        // Use total's X for price alignment if available, else offset from startX
        const priceX = fields.total?.x || (startX + 300);
        
        ctx.font = "18px Arial";
        invoice.items.forEach((item) => {
          ctx.fillText(item.name, startX, currentY);
          ctx.fillText(item.price.toFixed(2), priceX, currentY);
          currentY += 35; // Standard row spacing
        });
      }
      
      // Export to PDF using html2pdf
      // Create a temporary container to hold the image representation of the canvas
      const imgData = canvas.toDataURL("image/png");
      const wrapper = document.createElement("div");
      const resultImg = document.createElement("img");
      resultImg.src = imgData;
      // We set width to 100% so it fits nicely in the PDF
      resultImg.style.width = "100%"; 
      wrapper.appendChild(resultImg);
      
      const opt = {
        margin:       0,
        filename:     `invoice_${invoice.invoice_id}.pdf`,
        image:        { type: 'jpeg', quality: 1.0 },
        html2canvas:  { scale: 2, useCORS: true },
        jsPDF:        { unit: 'in', format: 'a4', orientation: 'portrait' }
      };
      
      html2pdf().set(opt).from(wrapper).save();
    };
    
    img.onerror = () => {
      alert("Failed to load template image. Falling back to default PDF.");
    };
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 uppercase tracking-tight">Invoice Register</h2>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest">Billing and Payment Control System</p>
        </div>
      </div>

      <div className="card-accounting overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-slate-400 font-bold uppercase text-xs tracking-widest">Querying Records...</div>
        ) : (
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Ref No.</th>
                <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Date</th>
                <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Party Name</th>
                <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Grand Total</th>
                <th className="px-6 py-3 text-left text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Status</th>
                <th className="px-6 py-3 text-right text-[10px] font-bold text-slate-600 uppercase tracking-widest border-b border-slate-200">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {invoices.map((invoice) => {
                return (
                  <tr key={invoice.id} className="hover:bg-slate-50 text-slate-700">
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-900 font-tabular">
                      {invoice.invoice_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-500 font-tabular">
                      {invoice.created_at ? format(new Date(invoice.created_at), 'dd MMM yyyy') : '—'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-xs font-bold text-slate-800 uppercase">{invoice.client_name}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-xs font-bold text-slate-900 font-tabular">
                      ₹{invoice.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 text-[9px] font-bold uppercase border ${
                        invoice.status === 'Paid' ? 'bg-green-50 text-green-700 border-green-200' : 
                        invoice.status === 'Partial' ? 'bg-blue-50 text-blue-700 border-blue-200' : 
                        'bg-red-50 text-red-700 border-red-200'
                      }`}>
                        {invoice.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-[10px] font-bold">
                      <div className="flex flex-col items-end space-y-1">
                        {invoice.status !== 'Paid' && (
                          <button 
                            onClick={() => { setSelectedInvoice(invoice); setIsPaymentModalOpen(true); }}
                            className="text-primary-600 hover:underline flex items-center justify-end uppercase tracking-widest"
                          >
                            Add Receipt <Plus className="w-3 h-3 ml-1" />
                          </button>
                        )}
                        <button 
                          onClick={() => handleDownloadPDF(invoice.id)}
                          className="text-slate-500 hover:text-slate-800 flex items-center justify-end uppercase tracking-widest"
                        >
                          Print PDF <ArrowUpRight className="w-3 h-3 ml-1" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {invoices.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-6 py-12 text-center text-slate-500">
                    <Receipt className="w-12 h-12 mx-auto mb-4 text-slate-300" />
                    <p className="text-lg font-medium">No invoices yet</p>
                    <p className="text-sm">Invoices are generated from the Sample Details page.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Add Payment Modal */}
      {isPaymentModalOpen && selectedInvoice && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in duration-150">
            <div className="px-5 py-3 border-b border-slate-200 flex justify-between items-center bg-slate-50">
              <h3 className="text-sm font-bold text-slate-800 uppercase tracking-tight">Record Voucher Payment</h3>
              <button onClick={() => setIsPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <form onSubmit={handleAddPayment} className="p-6 space-y-5">
              <div className="p-3 bg-slate-50 border border-slate-200">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-bold text-slate-500 uppercase">Pending Amount</span>
                  <span className="font-bold text-slate-900 font-tabular">₹{selectedInvoice.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1.5">Payment Amount (INR)</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 font-bold">₹</div>
                  <input 
                    required 
                    type="number" 
                    step="0.01"
                    className="w-full pl-8 pr-3 py-2 border border-slate-300 focus:border-primary-500 outline-none transition-all font-bold text-lg text-slate-900 font-tabular"
                    value={paymentData.amount}
                    onChange={e => setPaymentData({...paymentData, amount: e.target.value})}
                    placeholder="0.00"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase tracking-widest mb-1.5">Payment Method</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'UPI', icon: Wallet },
                    { id: 'Cash', icon: IndianRupee },
                    { id: 'Bank', icon: Landmark }
                  ].map(method => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentData({...paymentData, method: method.id})}
                      className={`flex flex-col items-center justify-center p-2 border transition-all ${
                        paymentData.method === method.id 
                          ? 'border-primary-600 bg-primary-50 text-primary-700' 
                          : 'border-slate-200 text-slate-500 hover:border-slate-300'
                      }`}
                    >
                      <method.icon className="w-5 h-5 mb-1" />
                      <span className="text-[10px] font-bold uppercase">{method.id}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button 
                type="submit" 
                className="w-full py-3 bg-slate-900 text-white font-bold uppercase text-xs tracking-widest hover:bg-slate-800 transition-all flex items-center justify-center"
              >
                Post Payment <ArrowUpRight className="w-4 h-4 ml-2" />
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

