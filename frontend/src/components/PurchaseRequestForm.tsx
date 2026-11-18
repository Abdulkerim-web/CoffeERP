import { useState, useEffect, useMemo } from 'react';
import api from '../lib/api';
import EthiopianDatePicker from './EthiopianDatePicker';

interface PurchaseRequestFormProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

interface Supplier {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  contactPerson?: string;
  tinNumber?: string;
  address?: string;
  isActive: boolean;
}

interface Origin {
  id: string;
  name: string;
  region?: string;
  description?: string;
}

interface FormData {
  supplierId: string;
  originId: string;
  quantityKg: string;
  estimatedPricePerKg: string;
  currency: string;
  responseDeadline: string;
  qualityRequirements: string;
  deliveryLocation: string;
  paymentTerms: string;
  notes: string;
  expectedDeliveryDate: string; // ISO date string
}

export default function PurchaseRequestForm({ open, onClose, onSuccess }: PurchaseRequestFormProps) {
  const [step, setStep] = useState(1);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [origins, setOrigins] = useState<Origin[]>([]);
  const [loadingSuppliers, setLoadingSuppliers] = useState(true);
  const [loadingOrigins, setLoadingOrigins] = useState(true);
  const [supplierSearch, setSupplierSearch] = useState('');
  const [originSearch, setOriginSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const [formData, setFormData] = useState<FormData>({
    supplierId: '',
    originId: '',
    quantityKg: '1000',
    estimatedPricePerKg: '150',
    currency: 'ETB',
    responseDeadline: '',
    qualityRequirements: '',
    deliveryLocation: '',
    paymentTerms: 'Net 30',
    notes: '',
    expectedDeliveryDate: '',
  });

  // Load suppliers and origins on mount
  useEffect(() => {
    if (open) {
      loadData();
    }
  }, [open]);

  async function loadData() {
    setLoadingSuppliers(true);
    setLoadingOrigins(true);
    
    try {
      const [suppliersRes, originsRes] = await Promise.all([
        api.get('/suppliers'),
        api.get('/inventory/origins'),
      ]);
      
      const supplierData = Array.isArray(suppliersRes.data?.data) ? suppliersRes.data.data : [];
      const originData = Array.isArray(originsRes.data?.data) ? originsRes.data.data : [];
      
      // Filter only active suppliers
      setSuppliers(supplierData.filter((s: Supplier) => s.isActive !== false));
      setOrigins(originData);
    } catch (error) {
      console.error('Failed to load suppliers and origins:', error);
      setSuppliers([]);
      setOrigins([]);
    } finally {
      setLoadingSuppliers(false);
      setLoadingOrigins(false);
    }
  }

  // Filtered suppliers based on search
  const filteredSuppliers = useMemo(() => {
    if (!supplierSearch.trim()) return suppliers;
    const search = supplierSearch.toLowerCase();
    return suppliers.filter(s =>
      s.name?.toLowerCase().includes(search) ||
      s.email?.toLowerCase().includes(search) ||
      s.phone?.includes(search) ||
      s.contactPerson?.toLowerCase().includes(search)
    );
  }, [suppliers, supplierSearch]);

  // Filtered origins based on search
  const filteredOrigins = useMemo(() => {
    if (!originSearch.trim()) return origins;
    const search = originSearch.toLowerCase();
    return origins.filter(o =>
      o.name?.toLowerCase().includes(search) ||
      o.region?.toLowerCase().includes(search)
    );
  }, [origins, originSearch]);

  const selectedSupplier = suppliers.find(s => s.id === formData.supplierId);
  const selectedOrigin = origins.find(o => o.id === formData.originId);

  const estimatedTotal = useMemo(() => {
    const qty = parseFloat(formData.quantityKg) || 0;
    const price = parseFloat(formData.estimatedPricePerKg) || 0;
    return qty * price;
  }, [formData.quantityKg, formData.estimatedPricePerKg]);

  function updateField(field: keyof FormData, value: string) {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  }

  function validateStep(stepNum: number): boolean {
    const newErrors: Record<string, string> = {};

    if (stepNum === 1) {
      if (!formData.supplierId) newErrors.supplierId = 'Please select a supplier';
    }

    if (stepNum === 2) {
      if (!formData.originId) newErrors.originId = 'Please select a coffee origin';
      if (!formData.quantityKg || parseFloat(formData.quantityKg) <= 0) {
        newErrors.quantityKg = 'Quantity must be greater than 0';
      }
    }

    if (stepNum === 3) {
      if (!formData.estimatedPricePerKg || parseFloat(formData.estimatedPricePerKg) <= 0) {
        newErrors.estimatedPricePerKg = 'Price must be greater than 0';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function goNext() {
    if (validateStep(step)) {
      setStep(prev => Math.min(prev + 1, 4));
    }
  }

  function goBack() {
    setStep(prev => Math.max(prev - 1, 1));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    
    if (!validateStep(1) || !validateStep(2) || !validateStep(3)) {
      setStep(1);
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        supplierId: formData.supplierId,
        originId: formData.originId,
        quantityKg: parseFloat(formData.quantityKg),
        estimatedPricePerKg: parseFloat(formData.estimatedPricePerKg),
        currency: formData.currency,
        responseDeadline: formData.responseDeadline ? new Date(formData.responseDeadline).toISOString() : undefined,
        qualityRequirements: formData.qualityRequirements || undefined,
        deliveryLocation: formData.deliveryLocation || undefined,
        paymentTerms: formData.paymentTerms || undefined,
        notes: formData.notes || undefined,
        expectedDeliveryDate: formData.expectedDeliveryDate || undefined,
      };

      await api.post('/purchasing-requests', payload);
      
      // Reset form
      setFormData({
        supplierId: '',
        originId: '',
        quantityKg: '1000',
        estimatedPricePerKg: '150',
        currency: 'ETB',
        responseDeadline: '',
        qualityRequirements: '',
        deliveryLocation: '',
        paymentTerms: 'Net 30',
        notes: '',
        expectedDeliveryDate: '',
      });
      setStep(1);
      setErrors({});
      
      onSuccess();
      onClose();
    } catch (error: any) {
      const message = error?.response?.data?.message || 'Failed to create purchase request';
      setErrors({ submit: message });
    } finally {
      setSubmitting(false);
    }
  }

  function handleClose() {
    if (!submitting) {
      setStep(1);
      setErrors({});
      onClose();
    }
  }

  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.85)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '1.5rem',
      }}
      onClick={e => { if (e.target === e.currentTarget) handleClose(); }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: 900,
          background: 'linear-gradient(135deg, rgba(30, 30, 40, 0.98), rgba(20, 20, 30, 0.98))',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 20,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          maxHeight: '95vh',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '1.75rem 2rem',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.15))',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 800, color: '#fff', display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: '2rem' }}>📝</span>
                New Purchase Request
              </h2>
              <p style={{ margin: '0.5rem 0 0', color: 'rgba(255, 255, 255, 0.6)', fontSize: '0.95rem' }}>
                Create a procurement request for your supplier
              </p>
            </div>
            <button
              onClick={handleClose}
              disabled={submitting}
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                borderRadius: 10,
                width: 40,
                height: 40,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: submitting ? 'not-allowed' : 'pointer',
                color: '#fff',
                fontSize: 20,
                transition: 'all 0.2s',
              }}
            >
              ✕
            </button>
          </div>

          {/* Progress Steps */}
          <div style={{ display: 'flex', gap: 8 }}>
            {[
              { num: 1, label: 'Supplier' },
              { num: 2, label: 'Coffee' },
              { num: 3, label: 'Terms' },
              { num: 4, label: 'Review' },
            ].map((s) => (
              <div
                key={s.num}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  background: step >= s.num
                    ? 'linear-gradient(90deg, #6366f1, #8b5cf6)'
                    : 'rgba(255, 255, 255, 0.15)',
                  transition: 'all 0.3s',
                  position: 'relative',
                }}
              >
                <div
                  style={{
                    position: 'absolute',
                    top: -30,
                    left: 0,
                    fontSize: 11,
                    fontWeight: 600,
                    color: step >= s.num ? '#a5b4fc' : 'rgba(255, 255, 255, 0.4)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {s.num}. {s.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: '2rem' }}>
            
            {/* Step 1: Supplier Selection */}
            {step === 1 && (
              <div style={{ animation: 'fadeIn 0.3s' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>🏢</span> Select Supplier
                </h3>
                <p style={{ color: 'rgba(255, 255, 255, 0.6)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                  Choose the supplier you want to send this purchase request to
                </p>

                {/* Search */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <input
                    type="text"
                    placeholder="🔍 Search suppliers by name, email, phone..."
                    value={supplierSearch}
                    onChange={e => setSupplierSearch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 10,
                      color: '#fff',
                      fontSize: '0.95rem',
                      outline: 'none',
                    }}
                  />
                </div>

                {/* Loading State */}
                {loadingSuppliers && (
                  <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                    <div style={{ fontSize: 40, marginBottom: 12 }}>⏳</div>
                    <div>Loading suppliers...</div>
                  </div>
                )}

                {/* Empty State */}
                {!loadingSuppliers && suppliers.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>📭</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: 8 }}>No Suppliers Found</div>
                    <div style={{ fontSize: '0.9rem' }}>Create a supplier account first to send purchase requests</div>
                  </div>
                )}

                {/* Supplier Grid */}
                {!loadingSuppliers && filteredSuppliers.length > 0 && (
                  <div style={{ display: 'grid', gap: '1rem', maxHeight: 400, overflowY: 'auto', paddingRight: 8 }}>
                    {filteredSuppliers.map((supplier) => (
                      <div
                        key={supplier.id}
                        onClick={() => updateField('supplierId', supplier.id)}
                        style={{
                          padding: '1.25rem',
                          background: formData.supplierId === supplier.id
                            ? 'linear-gradient(135deg, rgba(99, 102, 241, 0.2), rgba(139, 92, 246, 0.2))'
                            : 'rgba(255, 255, 255, 0.03)',
                          border: formData.supplierId === supplier.id
                            ? '2px solid #6366f1'
                            : '1px solid rgba(255, 255, 255, 0.08)',
                          borderRadius: 12,
                          cursor: 'pointer',
                          transition: 'all 0.2s',
                        }}
                        onMouseEnter={e => {
                          if (formData.supplierId !== supplier.id) {
                            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
                            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.15)';
                          }
                        }}
                        onMouseLeave={e => {
                          if (formData.supplierId !== supplier.id) {
                            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                            e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
                          }
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 8 }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff' }}>
                            {supplier.name}
                          </div>
                          {formData.supplierId === supplier.id && (
                            <div style={{
                              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                              padding: '4px 10px',
                              borderRadius: 20,
                              fontSize: 11,
                              fontWeight: 700,
                              color: '#fff',
                            }}>
                              SELECTED
                            </div>
                          )}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 8, fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.6)' }}>
                          {supplier.contactPerson && (
                            <div>👤 {supplier.contactPerson}</div>
                          )}
                          {supplier.email && (
                            <div>📧 {supplier.email}</div>
                          )}
                          {supplier.phone && (
                            <div>📞 {supplier.phone}</div>
                          )}
                          {supplier.tinNumber && (
                            <div>🏷️ TIN: {supplier.tinNumber}</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!loadingSuppliers && suppliers.length > 0 && filteredSuppliers.length === 0 && (
                  <div style={{ textAlign: 'center', padding: '3rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
                    <div>No suppliers match your search</div>
                  </div>
                )}

                {errors.supplierId && (
                  <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 8, color: '#f87171', fontSize: '0.9rem' }}>
                    ⚠️ {errors.supplierId}
                  </div>
                )}

                {/* Selected Supplier Summary */}
                {selectedSupplier && (
                  <div style={{ marginTop: '1.5rem', padding: '1.25rem', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 12 }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#10b981', marginBottom: 8 }}>✓ SUPPLIER SELECTED</div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#fff', marginBottom: 6 }}>{selectedSupplier.name}</div>
                    {selectedSupplier.address && (
                      <div style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.7)' }}>
                        📍 {selectedSupplier.address}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Coffee Requirements */}
            {step === 2 && (
              <div style={{ animation: 'fadeIn 0.3s' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>☕</span> Coffee Requirements
                </h3>
                <p style={{ color: 'rgba(255, 255, 255, 0.6)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                  Specify the coffee origin, quantity, and quality requirements
                </p>

                {/* Coffee Origin */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Coffee Origin *
                  </label>
                  
                  {/* Search */}
                  <input
                    type="text"
                    placeholder="🔍 Search origins..."
                    value={originSearch}
                    onChange={e => setOriginSearch(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      marginBottom: '1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 8,
                      color: '#fff',
                      fontSize: '0.9rem',
                      outline: 'none',
                    }}
                  />

                  {loadingOrigins && (
                    <div style={{ textAlign: 'center', padding: '2rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                      <div style={{ fontSize: 32, marginBottom: 8 }}>⏳</div>
                      <div>Loading coffee origins...</div>
                    </div>
                  )}

                  {!loadingOrigins && origins.length === 0 && (
                    <div style={{ textAlign: 'center', padding: '2rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                      <div style={{ fontSize: 40, marginBottom: 8 }}>📭</div>
                      <div>No coffee origins registered</div>
                    </div>
                  )}

                  {!loadingOrigins && filteredOrigins.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '0.75rem' }}>
                      {filteredOrigins.map((origin) => (
                        <div
                          key={origin.id}
                          onClick={() => updateField('originId', origin.id)}
                          style={{
                            padding: '1rem',
                            background: formData.originId === origin.id
                              ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(251, 146, 60, 0.2))'
                              : 'rgba(255, 255, 255, 0.03)',
                            border: formData.originId === origin.id
                              ? '2px solid #f59e0b'
                              : '1px solid rgba(255, 255, 255, 0.08)',
                            borderRadius: 10,
                            cursor: 'pointer',
                            transition: 'all 0.2s',
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ fontSize: '2rem', marginBottom: 6 }}>☕</div>
                          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#fff', marginBottom: 4 }}>
                            {origin.name}
                          </div>
                          {origin.region && (
                            <div style={{ fontSize: '0.75rem', color: 'rgba(255, 255, 255, 0.5)' }}>
                              {origin.region}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {errors.originId && (
                    <div style={{ marginTop: '0.75rem', color: '#f87171', fontSize: '0.85rem' }}>
                      ⚠️ {errors.originId}
                    </div>
                  )}
                </div>

                {/* Quantity */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Required Quantity (kg) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    step="1"
                    value={formData.quantityKg}
                    onChange={e => updateField('quantityKg', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 10,
                      color: '#fff',
                      fontSize: '1rem',
                      outline: 'none',
                    }}
                    placeholder="e.g., 1000"
                  />
                  {errors.quantityKg && (
                    <div style={{ marginTop: '0.5rem', color: '#f87171', fontSize: '0.85rem' }}>
                      ⚠️ {errors.quantityKg}
                    </div>
                  )}
                </div>

                {/* Quality Requirements */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Quality Requirements
                  </label>
                  <textarea
                    value={formData.qualityRequirements}
                    onChange={e => updateField('qualityRequirements', e.target.value)}
                    rows={3}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 10,
                      color: '#fff',
                      fontSize: '0.9rem',
                      outline: 'none',
                      resize: 'vertical',
                      fontFamily: 'inherit',
                    }}
                    placeholder="Specify grade, moisture content, defect limits, cupping score, etc."
                  />
                </div>
              </div>
            )}

            {/* Step 3: Commercial Terms */}
            {step === 3 && (
              <div style={{ animation: 'fadeIn 0.3s' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>💰</span> Commercial Terms
                </h3>
                <p style={{ color: 'rgba(255, 255, 255, 0.6)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                  Define pricing, payment terms, and delivery details
                </p>

                {/* Price and Currency */}
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Estimated Price per kg *
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      value={formData.estimatedPricePerKg}
                      onChange={e => updateField('estimatedPricePerKg', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.875rem 1rem',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: 10,
                        color: '#fff',
                        fontSize: '1rem',
                        outline: 'none',
                      }}
                      placeholder="150.00"
                    />
                    {errors.estimatedPricePerKg && (
                      <div style={{ marginTop: '0.5rem', color: '#f87171', fontSize: '0.85rem' }}>
                        ⚠️ {errors.estimatedPricePerKg}
                      </div>
                    )}
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Currency
                    </label>
                    <select
                      value={formData.currency}
                      onChange={e => updateField('currency', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '0.875rem 1rem',
                        background: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid rgba(255, 255, 255, 0.1)',
                        borderRadius: 10,
                        color: '#fff',
                        fontSize: '1rem',
                        outline: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <option value="ETB" style={{ background: '#1a1a2e', color: '#fff' }}>Ethiopian Birr (ETB)</option>
                      <option value="USD" style={{ background: '#1a1a2e', color: '#fff' }}>US Dollar (USD)</option>
                      <option value="EUR" style={{ background: '#1a1a2e', color: '#fff' }}>Euro (EUR)</option>
                    </select>
                  </div>
                </div>

                {/* Total Estimate */}
                {estimatedTotal > 0 && (
                  <div style={{
                    padding: '1.25rem',
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15), rgba(139, 92, 246, 0.15))',
                    border: '1px solid rgba(99, 102, 241, 0.3)',
                    borderRadius: 12,
                    marginBottom: '1.5rem',
                  }}>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#a5b4fc', marginBottom: 6 }}>
                      ESTIMATED TOTAL COST
                    </div>
                    <div style={{ fontSize: '2rem', fontWeight: 800, color: '#fff' }}>
                      {formData.currency} {estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.6)', marginTop: 6 }}>
                      {formData.quantityKg} kg × {formData.currency} {parseFloat(formData.estimatedPricePerKg).toFixed(2)}/kg
                    </div>
                  </div>
                )}

                {/* Payment Terms */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={formData.paymentTerms}
                    onChange={e => updateField('paymentTerms', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 10,
                      color: '#fff',
                      fontSize: '0.95rem',
                      outline: 'none',
                    }}
                    placeholder="e.g., Net 30, 50% upfront, COD"
                  />
                </div>

                {/* Delivery Location */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Delivery Location
                  </label>
                  <input
                    type="text"
                    value={formData.deliveryLocation}
                    onChange={e => updateField('deliveryLocation', e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 10,
                      color: '#fff',
                      fontSize: '0.95rem',
                      outline: 'none',
                    }}
                    placeholder="e.g., Addis Ababa Warehouse, Bole Road"
                  />
                </div>

                {/* Expected Delivery Date - Ethiopian Calendar */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <EthiopianDatePicker
                    label="Expected Delivery Date"
                    value={formData.expectedDeliveryDate}
                    onChange={(isoDate) => {
                      const deliveryDate = new Date(isoDate);
                      const today = new Date();
                      today.setHours(0, 0, 0, 0);
                      
                      if (deliveryDate < today) {
                        setErrors(prev => ({
                          ...prev,
                          expectedDeliveryDate: 'Invalid delivery date. The delivery date cannot be earlier than today. Please select today or a future date.'
                        }));
                      } else {
                        updateField('expectedDeliveryDate', isoDate);
                      }
                    }}
                    minDate={new Date()}
                    error={errors.expectedDeliveryDate}
                  />
                </div>

                {/* Response Deadline */}
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Response Deadline
                  </label>
                  <input
                    type="date"
                    value={formData.responseDeadline}
                    onChange={e => updateField('responseDeadline', e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    style={{
                      width: '100%',
                      padding: '0.875rem 1rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 10,
                      color: '#fff',
                      fontSize: '0.95rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>
            )}

            {/* Step 4: Review & Submit */}
            {step === 4 && (
              <div style={{ animation: 'fadeIn 0.3s' }}>
                <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>✓</span> Review & Submit
                </h3>
                <p style={{ color: 'rgba(255, 255, 255, 0.6)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
                  Review your purchase request before submitting
                </p>

                {/* Summary Sections */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  
                  {/* Supplier */}
                  <div style={{ padding: '1.25rem', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 12 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255, 255, 255, 0.5)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      🏢 Supplier
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#fff', marginBottom: 6 }}>
                      {selectedSupplier?.name}
                    </div>
                    {selectedSupplier?.contactPerson && (
                      <div style={{ fontSize: '0.9rem', color: 'rgba(255, 255, 255, 0.6)' }}>
                        Contact: {selectedSupplier.contactPerson}
                      </div>
                    )}
                  </div>

                  {/* Coffee Requirements */}
                  <div style={{ padding: '1.25rem', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 12 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255, 255, 255, 0.5)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      ☕ Coffee Requirements
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)', marginBottom: 4 }}>Origin</div>
                        <div style={{ fontSize: '1rem', fontWeight: 600, color: '#fff' }}>{selectedOrigin?.name}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)', marginBottom: 4 }}>Quantity</div>
                        <div style={{ fontSize: '1rem', fontWeight: 600, color: '#fff' }}>{formData.quantityKg} kg</div>
                      </div>
                    </div>
                    {formData.qualityRequirements && (
                      <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)', marginBottom: 6 }}>Quality Requirements</div>
                        <div style={{ fontSize: '0.9rem', color: 'rgba(255, 255, 255, 0.8)', whiteSpace: 'pre-wrap' }}>
                          {formData.qualityRequirements}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Commercial Terms */}
                  <div style={{ padding: '1.25rem', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(52, 211, 153, 0.1))', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 12 }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#10b981', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      💰 Commercial Terms
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)', marginBottom: 4 }}>Price/kg</div>
                        <div style={{ fontSize: '1rem', fontWeight: 600, color: '#fff' }}>
                          {formData.currency} {parseFloat(formData.estimatedPricePerKg).toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.8rem', color: 'rgba(255, 255, 255, 0.5)', marginBottom: 4 }}>Total Estimate</div>
                        <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#10b981' }}>
                          {formData.currency} {estimatedTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    </div>
                    {(formData.paymentTerms || formData.deliveryLocation || formData.responseDeadline) && (
                      <div style={{ paddingTop: '1rem', borderTop: '1px solid rgba(16, 185, 129, 0.2)', display: 'grid', gap: '0.75rem' }}>
                        {formData.paymentTerms && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <span style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.5)' }}>Payment:</span>
                            <span style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.9)' }}>{formData.paymentTerms}</span>
                          </div>
                        )}
                        {formData.deliveryLocation && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <span style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.5)' }}>Delivery:</span>
                            <span style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.9)' }}>{formData.deliveryLocation}</span>
                          </div>
                        )}
                        {formData.responseDeadline && (
                          <div style={{ display: 'flex', gap: 8 }}>
                            <span style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.5)' }}>Deadline:</span>
                            <span style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.9)' }}>
                              {new Date(formData.responseDeadline).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Additional Notes */}
                  {formData.notes && (
                    <div style={{ padding: '1.25rem', background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: 12 }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'rgba(255, 255, 255, 0.5)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        📝 Additional Notes
                      </div>
                      <div style={{ fontSize: '0.9rem', color: 'rgba(255, 255, 255, 0.8)', whiteSpace: 'pre-wrap' }}>
                        {formData.notes}
                      </div>
                    </div>
                  )}

                  {/* Additional Notes Input */}
                  {!formData.notes && (
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'rgba(255, 255, 255, 0.7)', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        Additional Notes (Optional)
                      </label>
                      <textarea
                        value={formData.notes}
                        onChange={e => updateField('notes', e.target.value)}
                        rows={3}
                        style={{
                          width: '100%',
                          padding: '0.875rem 1rem',
                          background: 'rgba(255, 255, 255, 0.05)',
                          border: '1px solid rgba(255, 255, 255, 0.1)',
                          borderRadius: 10,
                          color: '#fff',
                          fontSize: '0.9rem',
                          outline: 'none',
                          resize: 'vertical',
                          fontFamily: 'inherit',
                        }}
                        placeholder="Any special instructions or requirements..."
                      />
                    </div>
                  )}
                </div>

                {errors.submit && (
                  <div style={{ marginTop: '1rem', padding: '1rem', background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: 10, color: '#f87171' }}>
                    ⚠️ {errors.submit}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div
            style={{
              padding: '1.5rem 2rem',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '1rem',
            }}
          >
            {step > 1 && (
              <button
                type="button"
                onClick={goBack}
                disabled={submitting}
                style={{
                  padding: '0.875rem 1.75rem',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: 10,
                  color: 'rgba(255, 255, 255, 0.9)',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                ← Back
              </button>
            )}

            <div style={{ flex: 1 }} />

            {step < 4 && (
              <button
                type="button"
                onClick={goNext}
                style={{
                  padding: '0.875rem 2.5rem',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  border: 'none',
                  borderRadius: 10,
                  color: '#fff',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: '0 4px 12px rgba(99, 102, 241, 0.3)',
                }}
              >
                Continue →
              </button>
            )}

            {step === 4 && (
              <button
                type="submit"
                disabled={submitting}
                style={{
                  padding: '0.875rem 2.5rem',
                  background: submitting
                    ? 'rgba(16, 185, 129, 0.5)'
                    : 'linear-gradient(135deg, #10b981, #059669)',
                  border: 'none',
                  borderRadius: 10,
                  color: '#fff',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s',
                  boxShadow: submitting ? 'none' : '0 4px 12px rgba(16, 185, 129, 0.3)',
                }}
              >
                {submitting ? (
                  <>
                    <span style={{ display: 'inline-block', marginRight: 8 }}>⏳</span>
                    Submitting...
                  </>
                ) : (
                  <>✓ Submit Request</>
                )}
              </button>
            )}
          </div>
        </form>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
