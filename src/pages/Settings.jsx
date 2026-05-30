import { useState, useEffect, useRef } from 'react';
import {
  Database, Download, Upload, RotateCcw, ShieldCheck,
  History, AlertTriangle, Settings2, Receipt, MapPin,
  CheckCircle, Save, Image, Layers
} from 'lucide-react';
import api from '../utils/api';

const FIELD_OPTIONS = [
  { id: 'invoiceNumber', label: 'Invoice Number' },
  { id: 'date',          label: 'Date' },
  { id: 'customerName',  label: 'Customer Name' },
  { id: 'customerPhone', label: 'Customer Phone' },
  { id: 'customerAddress', label: 'Customer Address' },
  { id: 'total',         label: 'Total Amount' },
  { id: 'items',         label: 'Items Table Start' },
];

export default function Settings() {
  const [activeTab, setActiveTab] = useState('billing');

  // ─── Billing Engine ───────────────────────────────────────────────────────
  const [invoiceConfig, setInvoiceConfig] = useState({
    prefix: 'INV', start: 1, current: 1,
    format: '{prefix}-{number}', padding: 3,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // ─── Invoice Template ─────────────────────────────────────────────────────
  const [templatePath, setTemplatePath]     = useState(null);
  const [fields, setFields]                 = useState({});
  const [selectedField, setSelectedField]   = useState(null);
  const [imageLoaded, setImageLoaded]       = useState(false);
  const [uploading, setUploading]           = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(true);
  const imageRef = useRef(null);

  // ─── Data Safety ─────────────────────────────────────────────────────────
  const [backups, setBackups]     = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [restoring, setRestoring] = useState(false);

  // ─── Fetch all settings on mount ─────────────────────────────────────────
  useEffect(() => {
    fetchAllSettings();
  }, []);

  const fetchAllSettings = async () => {
    try {
      setLoadingData(true);
      setLoadingTemplate(true);
      const [backupsRes, configRes, templateRes] = await Promise.all([
        api.get('/system/backups'),
        api.get('/system/config/invoice'),
        api.get('/system/config/template'),
      ]);
      setBackups(backupsRes.data);
      setInvoiceConfig(configRes.data);

      if (templateRes.data?.template) {
        setTemplatePath(templateRes.data.template);
        setFields(templateRes.data.fields || {});
      }
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    } finally {
      setLoadingData(false);
      setLoadingTemplate(false);
    }
  };

  // ─── Billing Engine handlers ──────────────────────────────────────────────
  const getPreview = () => {
    const num = String(invoiceConfig.current).padStart(invoiceConfig.padding, '0');
    return invoiceConfig.format
      .replace('{prefix}', invoiceConfig.prefix)
      .replace('{number}', num);
  };

  const handleSaveInvoiceConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await api.put('/system/config/invoice', invoiceConfig);
      alert('Invoice configuration updated');
    } catch (err) {
      alert(`Error: ${err.response?.data?.detail || err.message}`);
    } finally {
      setSavingConfig(false);
    }
  };

  // ─── Template handlers ────────────────────────────────────────────────────
  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setImageLoaded(false);
    const reader = new FileReader();
    reader.onload = (ev) => {
      setTemplatePath(ev.target.result);
      setFields({});
      setUploading(false);
    };
    reader.onerror = () => { alert('Failed to read file'); setUploading(false); };
    reader.readAsDataURL(file);
  };

  const handleImageClick = (e) => {
    if (!selectedField || !imageRef.current) return;
    const rect = imageRef.current.getBoundingClientRect();
    const scaleX = imageRef.current.naturalWidth  / rect.width;
    const scaleY = imageRef.current.naturalHeight / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top)  * scaleY);
    setFields({ ...fields, [selectedField]: { x, y } });
    setSelectedField(null);
  };

  const renderMarkers = () => {
    if (!imageRef.current || !imageLoaded) return null;
    const rect   = imageRef.current.getBoundingClientRect();
    const scaleX = rect.width  / imageRef.current.naturalWidth;
    const scaleY = rect.height / imageRef.current.naturalHeight;
    return Object.entries(fields).map(([fieldId, coords]) => {
      const info = FIELD_OPTIONS.find(f => f.id === fieldId);
      return (
        <div
          key={fieldId}
          className="absolute transform -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{ left: coords.x * scaleX, top: coords.y * scaleY }}
        >
          <div className="relative group pointer-events-auto cursor-default">
            <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-white shadow-md z-10" />
            <div className="absolute top-5 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-20 transition-opacity">
              {info?.label || fieldId} ({coords.x}, {coords.y})
            </div>
          </div>
        </div>
      );
    });
  };

  const handleSaveTemplate = async () => {
    if (!templatePath) { alert('Please upload a template image first.'); return; }
    setSavingTemplate(true);
    try {
      await api.put('/system/config/template', { template: templatePath, fields });
      alert('Template saved successfully!');
    } catch (err) {
      alert(`Error saving template: ${err.response?.data?.detail || err.message}`);
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleClearTemplate = async () => {
    if (!window.confirm('Remove the current template from the database?')) return;
    try {
      await api.put('/system/config/template', { template: null, fields: {} });
      setTemplatePath(null);
      setFields({});
      setImageLoaded(false);
      alert('Template cleared.');
    } catch (err) {
      alert('Failed to clear template.');
    }
  };

  // ─── Backup handlers ──────────────────────────────────────────────────────
  const handleManualBackup = async () => {
    try {
      await api.post('/system/backup');
      alert('Manual backup created successfully');
      const res = await api.get('/system/backups');
      setBackups(res.data);
    } catch { alert('Backup failed'); }
  };

  const handleRestore = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (!window.confirm('WARNING: Restoring will overwrite your current database. Continue?')) return;
    setRestoring(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/system/restore', formData);
      alert(res.data.message);
    } catch { alert('Restore failed'); }
    finally { setRestoring(false); }
  };

  // ─── Tabs definition ──────────────────────────────────────────────────────
  const TABS = [
    { id: 'billing',  label: 'Smart Billing Engine', icon: Settings2 },
    { id: 'template', label: 'Invoice Template',     icon: Image },
    { id: 'data',     label: 'Data Safety',          icon: Database },
  ];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div>
        <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">System Control</h2>
        <p className="text-slate-500 font-bold uppercase text-xs tracking-widest">Maintenance, Templates &amp; Configuration</p>
      </div>

      {/* Tab Bar */}
      <div className="flex space-x-1 bg-slate-100 p-1 rounded-2xl w-fit">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center space-x-2 px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <tab.icon className="w-3.5 h-3.5" />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* ─── TAB: Billing Engine ─── */}
      {activeTab === 'billing' && (
        <div className="max-w-lg">
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-8 py-6 bg-slate-950 flex items-center space-x-3 text-white">
              <Settings2 className="w-5 h-5 text-emerald-500" />
              <h3 className="text-lg font-black uppercase tracking-tighter">Smart Billing Engine</h3>
            </div>
            <form onSubmit={handleSaveInvoiceConfig} className="p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Series Prefix</label>
                  <input
                    type="text"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-slate-900 outline-none font-bold"
                    value={invoiceConfig.prefix}
                    onChange={e => setInvoiceConfig({ ...invoiceConfig, prefix: e.target.value })}
                    placeholder="INV"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Current Number</label>
                  <input
                    type="number"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-slate-900 outline-none font-bold"
                    value={invoiceConfig.current}
                    onChange={e => setInvoiceConfig({ ...invoiceConfig, current: parseInt(e.target.value) || 1 })}
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Format Template</label>
                <input
                  type="text"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-slate-900 outline-none font-mono font-bold"
                  value={invoiceConfig.format}
                  onChange={e => setInvoiceConfig({ ...invoiceConfig, format: e.target.value })}
                  placeholder="{prefix}-{number}"
                />
                <p className="text-[9px] text-slate-400 mt-2 font-bold uppercase">Available tags: {'{prefix}, {number}'}</p>
              </div>
              <div className="p-6 bg-emerald-50 border border-emerald-100 rounded-2xl">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Live Preview</span>
                  <Receipt className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="text-2xl font-black text-emerald-900 tracking-tighter font-mono">{getPreview()}</p>
              </div>
              <button
                type="submit"
                disabled={savingConfig}
                className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 disabled:opacity-50"
              >
                {savingConfig ? 'Saving...' : 'Update Engine Config'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── TAB: Invoice Template ─── */}
      {activeTab === 'template' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-slate-500 font-bold uppercase tracking-widest">
                Upload your invoice design, then click on the image to map data fields.
              </p>
            </div>
            <div className="flex items-center space-x-3">
              {templatePath && (
                <button
                  onClick={handleClearTemplate}
                  className="px-4 py-2.5 border border-red-200 text-red-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-50 transition-all"
                >
                  Clear Template
                </button>
              )}
              <button
                onClick={handleSaveTemplate}
                disabled={savingTemplate || !templatePath}
                className="flex items-center px-6 py-2.5 bg-slate-900 text-white rounded-xl text-xs font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl disabled:opacity-50"
              >
                <Save className="w-4 h-4 mr-2" />
                {savingTemplate ? 'Saving...' : 'Save to Database'}
              </button>
            </div>
          </div>

          {loadingTemplate ? (
            <div className="p-16 text-center text-slate-400 font-black uppercase text-xs tracking-widest">Loading template...</div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
              {/* Sidebar */}
              <div className="xl:col-span-1 space-y-4">
                {/* Upload */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                  <h3 className="font-black text-xs uppercase tracking-widest text-slate-900 mb-4 flex items-center">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] flex items-center justify-center mr-2">1</span>
                    Upload Template
                  </h3>
                  <label className="flex flex-col items-center justify-center w-full px-4 py-6 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl cursor-pointer hover:bg-slate-100 hover:border-slate-400 transition-all">
                    <Image className="w-6 h-6 text-slate-400 mb-2" />
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-widest text-center">
                      {uploading ? 'Loading...' : templatePath ? 'Replace Image' : 'Select PNG / JPG'}
                    </span>
                    <input type="file" className="hidden" accept="image/png, image/jpeg" onChange={handleUpload} disabled={uploading} />
                  </label>
                  {templatePath && (
                    <p className="text-[10px] text-emerald-600 font-black uppercase tracking-widest text-center mt-3">
                      ✓ Template Loaded
                    </p>
                  )}
                </div>

                {/* Field Mapping */}
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                  <h3 className="font-black text-xs uppercase tracking-widest text-slate-900 mb-4 flex items-center">
                    <span className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] flex items-center justify-center mr-2">2</span>
                    Map Fields
                  </h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-4">
                    Select a field, then click its position on the template.
                  </p>
                  <div className="space-y-2">
                    {FIELD_OPTIONS.map(field => {
                      const isMapped   = !!fields[field.id];
                      const isSelected = selectedField === field.id;
                      return (
                        <button
                          key={field.id}
                          onClick={() => setSelectedField(isSelected ? null : field.id)}
                          disabled={!templatePath}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                            isSelected
                              ? 'bg-blue-50 border-blue-300 text-blue-700'
                              : isMapped
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center">
                            <MapPin className={`w-3.5 h-3.5 mr-2 ${isSelected ? 'text-blue-500' : isMapped ? 'text-emerald-500' : 'text-slate-400'}`} />
                            {field.label}
                          </div>
                          {isMapped && <CheckCircle className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mapped coords readout */}
                {Object.keys(fields).length > 0 && (
                  <div className="bg-slate-900 p-5 rounded-3xl text-white">
                    <h3 className="font-black text-xs uppercase tracking-widest mb-3 text-emerald-400">
                      {Object.keys(fields).length} / {FIELD_OPTIONS.length} Mapped
                    </h3>
                    <div className="space-y-1.5 text-[10px] font-mono">
                      {Object.entries(fields).map(([id, coords]) => (
                        <div key={id} className="flex justify-between border-b border-slate-800 pb-1">
                          <span className="text-slate-400">{id}</span>
                          <span>X:{coords.x} Y:{coords.y}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Template Preview */}
              <div className="xl:col-span-3 bg-white p-4 rounded-3xl shadow-sm border border-slate-200 min-h-[600px] flex items-center justify-center overflow-auto">
                {!templatePath ? (
                  <div className="text-center text-slate-400">
                    <Layers className="w-14 h-14 mx-auto mb-4 opacity-20" />
                    <p className="font-black uppercase tracking-widest text-sm">No Template Uploaded</p>
                    <p className="text-[10px] font-bold mt-1">Upload a PNG or JPG to start mapping fields</p>
                  </div>
                ) : (
                  <div
                    className={`relative inline-block border-2 ${selectedField ? 'border-blue-500 cursor-crosshair' : 'border-slate-200'}`}
                    onClick={handleImageClick}
                  >
                    <img
                      ref={imageRef}
                      src={templatePath}
                      alt="Invoice Template"
                      className="max-w-full h-auto object-contain"
                      onLoad={() => setImageLoaded(true)}
                      crossOrigin="anonymous"
                    />
                    {imageLoaded && renderMarkers()}
                    {selectedField && (
                      <div className="absolute top-3 left-3 bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest shadow-xl animate-pulse pointer-events-none z-30">
                        Click to place: {FIELD_OPTIONS.find(f => f.id === selectedField)?.label}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── TAB: Data Safety ─── */}
      {activeTab === 'data' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Backup panel */}
          <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
            <div className="px-8 py-6 bg-slate-950 flex items-center justify-between">
              <div className="flex items-center space-x-3 text-white">
                <Database className="w-5 h-5 text-blue-500" />
                <h3 className="text-lg font-black uppercase tracking-tighter">Data Safety</h3>
              </div>
              <button
                onClick={handleManualBackup}
                className="px-4 py-2 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all"
              >
                Run Backup Now
              </button>
            </div>
            <div className="p-8 space-y-8">
              {/* Restore */}
              <div className="flex items-center justify-between p-6 bg-slate-50 rounded-3xl border border-slate-100">
                <div className="flex items-center space-x-4">
                  <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-sm">
                    <Upload className="w-6 h-6 text-orange-500" />
                  </div>
                  <div>
                    <p className="text-sm font-black uppercase tracking-tight text-slate-900">Restore System</p>
                    <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Upload .db file to overwrite current data</p>
                  </div>
                </div>
                <label className="cursor-pointer px-6 py-3 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest hover:bg-orange-600 transition-all shadow-xl hover:shadow-orange-500/20">
                  {restoring ? 'Restoring...' : 'Select File'}
                  <input type="file" className="hidden" accept=".db" onChange={handleRestore} disabled={restoring} />
                </label>
              </div>

              {/* Backup list */}
              <div className="space-y-4">
                <div className="flex items-center space-x-2">
                  <History className="w-4 h-4 text-slate-400" />
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">Available Restoration Points</h4>
                </div>
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-3xl overflow-hidden bg-slate-50">
                  {backups.map(backup => (
                    <div key={backup} className="px-6 py-4 flex items-center justify-between hover:bg-white transition-all">
                      <span className="text-sm font-bold text-slate-700">{backup}</span>
                      <div className="w-2 h-2 rounded-full bg-green-500" />
                    </div>
                  ))}
                  {backups.length === 0 && (
                    <div className="p-8 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest">
                      No backup snapshots detected
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Emergency / Security panels */}
          <div className="space-y-6">
            <div className="bg-red-50 p-8 rounded-3xl border border-red-100">
              <div className="flex items-center space-x-3 mb-4 text-red-600">
                <AlertTriangle className="w-6 h-6" />
                <h3 className="text-xl font-black uppercase tracking-tighter">Emergency Protocols</h3>
              </div>
              <p className="text-sm font-bold text-red-700 mb-6 leading-relaxed uppercase tracking-tight">
                A database restore is a destructive action. Ensure all laboratory operations are suspended before initiating a recovery.
              </p>
              <div className="p-4 bg-white/50 rounded-2xl border border-red-200">
                <div className="flex items-center space-x-2 text-red-600">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-600" />
                  <p className="text-[10px] font-black uppercase tracking-widest">Restore Lock Engaged</p>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 p-8 rounded-3xl shadow-xl text-white">
              <ShieldCheck className="w-10 h-10 text-blue-400 mb-6" />
              <h3 className="text-xl font-black uppercase tracking-tighter mb-4">Security Audits</h3>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest leading-relaxed mb-6">
                Every database interaction is logged to logs/app.log. In case of system instability, refer to these audit trails for forensic analysis.
              </p>
              <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest">Logging Level</span>
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 bg-blue-600 rounded-md">VERIFIED</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
