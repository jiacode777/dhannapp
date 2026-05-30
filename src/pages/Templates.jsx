import { useState, useEffect, useRef } from 'react';
import api from '../utils/api';
import { Upload, Save, MapPin, CheckCircle } from 'lucide-react';

const FIELD_OPTIONS = [
  { id: 'invoiceNumber', label: 'Invoice Number' },
  { id: 'date', label: 'Date' },
  { id: 'customerName', label: 'Customer Name' },
  { id: 'customerPhone', label: 'Customer Phone' },
  { id: 'customerAddress', label: 'Customer Address' },
  { id: 'total', label: 'Total Amount' },
  { id: 'items', label: 'Items Table Start' }
];

export default function Templates() {
  const [templatePath, setTemplatePath] = useState(null);
  const [fields, setFields] = useState({});
  const [selectedField, setSelectedField] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const imageRef = useRef(null);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      // Try backend first
      const response = await api.get('/system/config/template');
      if (response && response.data) {
        const { template, fields } = response.data;
        setTemplatePath(template);
        setFields(fields || {});
        // keep localStorage in sync
        localStorage.setItem('invoiceTemplateConfig', JSON.stringify({ template, fields }));
        return;
      }
    } catch (err) {
      console.warn('Backend config fetch failed, falling back to localStorage', err);
    }
    // Fallback to localStorage
    const savedConfig = localStorage.getItem('invoiceTemplateConfig');
    if (savedConfig) {
      try {
        const parsed = JSON.parse(savedConfig);
        setTemplatePath(parsed.template);
        setFields(parsed.fields || {});
      } catch (err) {
        console.error('Failed to parse saved template config', err);
      }
    }
  };

  const handleUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target.result;
      setTemplatePath(dataUrl);
      setFields({}); // reset fields for new template
      setUploading(false);
    };
    reader.onerror = () => {
      alert('Failed to read file');
      setUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleImageClick = (e) => {
    if (!selectedField || !imageRef.current) return;

    // Get click coordinates relative to the image
    const rect = imageRef.current.getBoundingClientRect();

    // Calculate scaling factor between displayed size and actual image size
    const scaleX = imageRef.current.naturalWidth / rect.width;
    const scaleY = imageRef.current.naturalHeight / rect.height;

    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top) * scaleY);

    setFields({
      ...fields,
      [selectedField]: { x, y }
    });

    setSelectedField(null); // Deselect after placement
  };

  const saveConfig = async () => {
    if (!templatePath) return;
    setSaving(true);
    const config = { template: templatePath, fields };
    try {
      // Persist to backend
      await api.put('/system/config/template', config);
      // Also keep localStorage in sync
      localStorage.setItem('invoiceTemplateConfig', JSON.stringify(config));
      alert('Template configuration saved successfully!');
    } catch (err) {
      console.error('Failed to save config to backend', err);
      alert('Failed to save config');
    } finally {
      setSaving(false);
    }
  };

  const renderMarkers = () => {
    if (!imageRef.current) return null;

    const rect = imageRef.current.getBoundingClientRect();
    const scaleX = rect.width / imageRef.current.naturalWidth;
    const scaleY = rect.height / imageRef.current.naturalHeight;

    return Object.entries(fields).map(([fieldId, coords]) => {
      const fieldInfo = FIELD_OPTIONS.find(f => f.id === fieldId);

      return (
        <div
          key={fieldId}
          className="absolute transform -translate-x-1/2 -translate-y-1/2"
          style={{
            left: coords.x * scaleX,
            top: coords.y * scaleY,
          }}
        >
          <div className="relative group cursor-pointer">
            <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-white shadow-md z-10" />
            <div className="absolute top-5 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 whitespace-nowrap z-20 pointer-events-none transition-opacity">
              {fieldInfo?.label || fieldId} ({coords.x}, {coords.y})
            </div>
          </div>
        </div>
      );
    });
  };

  // Force re-render markers when image loads
  const [imageLoaded, setImageLoaded] = useState(false);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-black text-slate-900 uppercase tracking-tighter">Invoice Templates</h2>
          <p className="text-slate-500 font-bold uppercase text-xs tracking-widest">Map fields onto your custom design</p>
        </div>
        <button
          onClick={saveConfig}
          disabled={saving || !templatePath}
          className="flex items-center px-6 py-3 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-200 disabled:opacity-50"
        >
          <Save className="w-4 h-4 mr-2" />
          {saving ? 'Saving...' : 'Save Configuration'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">

        {/* Sidebar Controls */}
        <div className="xl:col-span-1 space-y-6">
          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            <h3 className="font-black text-sm uppercase tracking-widest text-slate-900 mb-4">1. Upload Template</h3>
            <label className="flex items-center justify-center w-full px-4 py-4 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl cursor-pointer hover:bg-slate-100 hover:border-slate-400 transition-all">
              <Upload className="w-5 h-5 text-slate-400 mr-2" />
              <span className="text-xs font-bold text-slate-600 uppercase tracking-widest">
                {uploading ? 'Uploading...' : 'Select PNG/JPG/PDF'}
              </span>
              <input type="file" className="hidden" accept="image/png, image/jpeg, application/pdf" onChange={handleUpload} disabled={uploading} />
            </label>
          </div>

          <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
            <h3 className="font-black text-sm uppercase tracking-widest text-slate-900 mb-4">2. Map Fields</h3>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-4">
              Select a field below, then click on the template to place it.
            </p>
            <div className="space-y-2">
              {FIELD_OPTIONS.map(field => {
                const isMapped = !!fields[field.id];
                const isSelected = selectedField === field.id;

                return (
                  <button
                    key={field.id}
                    onClick={() => setSelectedField(isSelected ? null : field.id)}
                    className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-xs font-bold transition-all ${isSelected
                        ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm'
                        : isMapped
                          ? 'bg-emerald-50 border-emerald-100 text-emerald-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                  >
                    <div className="flex items-center">
                      <MapPin className={`w-4 h-4 mr-2 ${isSelected ? 'text-blue-500' : isMapped ? 'text-emerald-500' : 'text-slate-400'}`} />
                      {field.label}
                    </div>
                    {isMapped && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                  </button>
                )
              })}
            </div>
          </div>

          {Object.keys(fields).length > 0 && (
            <div className="bg-slate-900 p-6 rounded-3xl shadow-xl text-white">
              <h3 className="font-black text-sm uppercase tracking-widest mb-4 text-emerald-400">Mapped Data</h3>
              <div className="space-y-2 text-[10px] font-mono">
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

        {/* Preview Area */}
        <div className="xl:col-span-3 bg-white p-6 rounded-3xl shadow-sm border border-slate-200 min-h-[600px] flex items-center justify-center overflow-auto">
          {!templatePath ? (
            <div className="text-center text-slate-400">
              <MapPin className="w-12 h-12 mx-auto mb-4 opacity-20" />
              <p className="font-black uppercase tracking-widest text-sm">No Template Selected</p>
              <p className="text-[10px] font-bold">Upload an image to start mapping fields</p>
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
                <div className="absolute top-4 left-4 bg-blue-600 text-white px-4 py-2 rounded-lg text-xs font-black uppercase tracking-widest shadow-xl animate-pulse pointer-events-none z-30">
                  Click on image to place: {FIELD_OPTIONS.find(f => f.id === selectedField)?.label}
                </div>
              )}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
