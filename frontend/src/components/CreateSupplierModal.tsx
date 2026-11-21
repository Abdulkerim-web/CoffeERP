import { useState } from 'react';
import api from '../lib/api';

const REGIONS = ['Sidama', 'Yirgacheffe', 'Harrar', 'Bench Maji', 'Limu', 'Kaffa', 'Jimma', 'Guji', 'Gedeo', 'Other'];
const BUSINESS_TYPES = ['Farmer Cooperative', 'Individual Farmer', 'Private Company', 'Export Company', 'Other'];
const COFFEE_ORIGINS = ['Sidama', 'Yirgacheffe', 'Harrar', 'Guji', 'Gedeo', 'Limu', 'Kaffa', 'Jimma', 'Bench Maji', 'Shakiso', 'Nekemte'];

interface CreateSupplierModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function CreateSupplierModal({ open, onClose, onSuccess }: CreateSupplierModalProps) {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [successData, setSuccessData] = useState<any>(null);
  
  const [form, setForm] = useState({
    name: '',
    businessType: 'Farmer Cooperative',
    contactPerson: '',
    email: '',
    phone: '',
    address: '',
    region: 'Sidama',
    registrationNo: '',
    tinNumber: '',
    taxId: '',
    bankName: '',
    bankAccountNo: '',
    origins: [] as string[],
    notes: '',
    createAccount: true,
    username: '',
    password: '',
    confirmPassword: '',
  });

  const updateField = (field: string, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
    setError('');
  };

  const toggleOrigin = (origin: string) => {
    setForm(prev => ({
      ...prev,
      origins: prev.origins.includes(origin)
        ? prev.origins.filter(o => o !== origin)
        : [...prev.origins, origin]
    }));
  };

  const validateStep1 = () => {
    if (!form.name.trim()) return 'Business name is required';
    if (!form.phone.trim()) return 'Phone number is required';
    if (!form.email.trim()) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Invalid email format';
    return null;
  };

  const validateStep3 = () => {
    if (!form.createAccount) return null;
    if (!form.username.trim()) return 'Username is required';
    if (form.username.length < 4) return 'Username must be at least 4 characters';
    // Allow @ in usernames to match backend DTO: /^[a-zA-Z0-9@._-]+$/
    if (!/^[a-zA-Z0-9@._-]+$/.test(form.username)) return 'Username can only contain letters, numbers, @, dots, underscores, and hyphens';
    if (!form.password) return 'Password is required';
    if (form.password.length < 8) return 'Password must be at least 8 characters';
    if (form.password !== form.confirmPassword) return 'Passwords do not match';
    return null;
  };

  const handleNext = () => {
    const validationError = step === 1 ? validateStep1() : null;
    if (validationError) {
      setError(validationError);
      return;
    }
    setStep(step + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const validationError = validateStep3();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    setError('');
    
    try {
      const response = await api.post('/suppliers/with-account', {
        name: form.name,
        businessType: form.businessType,
        contactPerson: form.contactPerson,
        email: form.email,
        phone: form.phone,
        address: form.address,
        region: form.region,
        registrationNo: form.registrationNo,
        tinNumber: form.tinNumber,
        taxId: form.taxId,
        bankName: form.bankName,
        bankAccountNo: form.bankAccountNo,
        origins: form.origins,
        notes: form.notes,
        createAccount: form.createAccount,
        username: form.username,
        password: form.password,
      });
      
      // Show success confirmation instead of immediately closing
      setSuccessData(response.data?.data);
    } catch (err: any) {
      // Extract the most useful error message:
      // - ConflictException returns {message, errors[]} — show the message string
      // - ValidationPipe returns {message: string[]} — join them
      // - Other errors return a simple message string
      const responseData = err?.response?.data;
      let errorMessage = 'Failed to create supplier. Please try again.';
      if (responseData) {
        if (typeof responseData.message === 'string') {
          errorMessage = responseData.message;
        } else if (Array.isArray(responseData.message)) {
          errorMessage = responseData.message.join('. ');
        } else if (responseData.errors && Array.isArray(responseData.errors)) {
          errorMessage = responseData.errors.map((e: any) =>
            typeof e === 'string' ? e : e.message
          ).join('. ');
        }
      }
      setError(errorMessage);
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setForm({
      name: '',
      businessType: 'Farmer Cooperative',
      contactPerson: '',
      email: '',
      phone: '',
      address: '',
      region: 'Sidama',
      registrationNo: '',
      tinNumber: '',
      taxId: '',
      bankName: '',
      bankAccountNo: '',
      origins: [],
      notes: '',
      createAccount: true,
      username: '',
      password: '',
      confirmPassword: '',
    });
    setStep(1);
    setError('');
    setSuccessData(null);
  };

  const handleSuccessClose = () => {
    resetForm();
    onSuccess();
    onClose();
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(8px)',
        display: open ? 'flex' : 'none',
        alignItems: 'flex-start',
        justifyContent: 'center',
        zIndex: 9999,
        padding: '2rem',
        overflowY: 'auto',
      }}
      onClick={handleClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'linear-gradient(145deg, #1a1f2e 0%, #151820 100%)',
          borderRadius: 20,
          maxWidth: 750,
          width: '100%',
          marginTop: '1.5rem',
          marginBottom: '1.5rem',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.1)',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {/* SUCCESS CONFIRMATION SCREEN */}
        {successData ? (
          <div style={{ padding: '2.5rem 2rem', textAlign: 'center' }}>
            <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎉</div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981', marginBottom: '0.5rem' }}>
              Supplier Created Successfully!
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '2rem' }}>
              The supplier and their portal account have been registered.
            </p>

            {/* Confirmation Details */}
            <div style={{
              display: 'grid',
              gap: '0.75rem',
              textAlign: 'left',
              marginBottom: '2rem',
              padding: '1.5rem',
              background: 'rgba(16, 185, 129, 0.08)',
              border: '1px solid rgba(16, 185, 129, 0.25)',
              borderRadius: 14,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Business Name</span>
                <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{successData.name}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Supplier ID</span>
                <span style={{ fontWeight: 700, color: '#10b981', fontFamily: 'monospace' }}>{successData.supplierId}</span>
              </div>
              {successData.accountCreated && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                  <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Portal Username</span>
                  <span style={{ fontWeight: 700, color: '#a5b4fc', fontFamily: 'monospace' }}>{successData.portalUsername}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Account Status</span>
                <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: '0.75rem', fontWeight: 700, background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                  {successData.accountCreated ? '✓ ACTIVE' : 'No Account'}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Portal Access</span>
                <span style={{ fontWeight: 600, color: '#3b82f6', fontSize: '0.85rem' }}>/supplier-portal</span>
              </div>
            </div>

            {successData.accountCreated && (
              <div style={{
                padding: '0.875rem 1rem',
                background: 'rgba(59, 130, 246, 0.08)',
                border: '1px solid rgba(59, 130, 246, 0.2)',
                borderRadius: 10,
                fontSize: '0.82rem',
                color: '#93c5fd',
                marginBottom: '1.5rem',
                lineHeight: 1.6,
                textAlign: 'left',
              }}>
                ℹ️ <strong>Note:</strong> Share the username <strong style={{ color: '#a5b4fc', fontFamily: 'monospace' }}>{successData.portalUsername}</strong> and the initial password with the supplier. They can change their credentials after their first login.
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                onClick={handleSuccessClose}
                style={{
                  flex: 1,
                  padding: '0.875rem',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  border: 'none',
                  borderRadius: 10,
                  color: '#fff',
                  fontSize: '0.9rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)',
                }}
              >
                ✓ Done
              </button>
            </div>
          </div>
        ) : (
          <>
        {/* Header */}
        <div style={{
          background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
          padding: '1.5rem 2rem',
          position: 'relative',
          overflow: 'hidden',
        }}>
          {/* Decorative circles */}
          <div style={{
            position: 'absolute',
            top: -50,
            right: -50,
            width: 150,
            height: 150,
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.1)',
          }} />
          <div style={{
            position: 'absolute',
            bottom: -30,
            left: -30,
            width: 100,
            height: 100,
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.08)',
          }} />
          
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem' }}>
              <div style={{
                width: 48,
                height: 48,
                borderRadius: 14,
                background: 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem',
              }}>
                🌿
              </div>
              <div>
                <h2 style={{
                  fontSize: '1.5rem',
                  fontWeight: 800,
                  color: '#fff',
                  margin: 0,
                  letterSpacing: '-0.02em',
                }}>
                  Register New Supplier
                </h2>
                <p style={{
                  color: 'rgba(255, 255, 255, 0.9)',
                  fontSize: '0.875rem',
                  margin: '2px 0 0',
                  fontWeight: 500,
                }}>
                  Add a new coffee supplier to your network
                </p>
              </div>
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={handleClose}
            style={{
              position: 'absolute',
              top: '1.25rem',
              right: '1.25rem',
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: 'rgba(255, 255, 255, 0.2)',
              border: 'none',
              color: '#fff',
              fontSize: '1.125rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease',
              zIndex: 2,
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.3)';
              e.currentTarget.style.transform = 'scale(1.1)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.2)';
              e.currentTarget.style.transform = 'scale(1)';
            }}
          >
            ✕
          </button>
        </div>

        {/* Progress Steps */}
        <div style={{
          padding: '1.25rem 2rem 1rem',
          background: 'rgba(16, 185, 129, 0.05)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
        }}>
          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
            {[
              { num: 1, label: 'Business Info', icon: '🏢' },
              { num: 2, label: 'Details & Origins', icon: '☕' },
              { num: 3, label: 'Account Setup', icon: '🔐' },
            ].map(({ num, label, icon }) => (
              <div
                key={num}
                style={{
                  flex: 1,
                  maxWidth: 180,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '0.375rem',
                }}
              >
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  background: step >= num
                    ? 'linear-gradient(135deg, #10b981, #059669)'
                    : 'rgba(255, 255, 255, 0.05)',
                  border: `2px solid ${step >= num ? '#10b981' : 'rgba(255, 255, 255, 0.1)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.125rem',
                  transition: 'all 0.3s ease',
                  transform: step === num ? 'scale(1.1)' : 'scale(1)',
                }}>
                  {step > num ? '✓' : icon}
                </div>
                <div style={{
                  fontSize: '0.7rem',
                  fontWeight: step === num ? 700 : 600,
                  color: step >= num ? '#10b981' : 'var(--text-muted)',
                  textAlign: 'center',
                  transition: 'all 0.3s ease',
                }}>
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Error Display */}
        {error && (
          <div style={{
            margin: '1.25rem 2rem 0',
            padding: '0.875rem 1rem',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 10,
            color: '#ef4444',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.625rem',
          }}>
            <span style={{ fontSize: '1.125rem' }}>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Content Area */}
        <div style={{
          padding: '1.5rem 2rem',
          maxHeight: '55vh',
          overflowY: 'auto',
        }}>
          <form onSubmit={handleSubmit} id="supplier-form">
            {step === 1 && <Step1Content form={form} updateField={updateField} />}
            {step === 2 && <Step2Content form={form} updateField={updateField} toggleOrigin={toggleOrigin} />}
            {step === 3 && <Step3Content form={form} updateField={updateField} />}
          </form>
        </div>

        {/* Footer Actions */}
        <div style={{
          padding: '1.25rem 2rem',
          borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          background: 'rgba(0, 0, 0, 0.2)',
          display: 'flex',
          gap: '0.875rem',
        }}>
          {step > 1 && (
            <button
              type="button"
              onClick={() => setStep(step - 1)}
              style={{
                flex: 1,
                padding: '0.75rem 1.25rem',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 10,
                color: 'var(--text-secondary)',
                fontSize: '0.875rem',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)'}
              onMouseLeave={e => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
            >
              ← Back
            </button>
          )}

          {step < 3 ? (
            <button
              type="button"
              onClick={handleNext}
              style={{
                flex: 1,
                padding: '0.75rem 1.25rem',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                border: 'none',
                borderRadius: 10,
                color: '#fff',
                fontSize: '0.875rem',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(16, 185, 129, 0.4)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 4px 12px rgba(16, 185, 129, 0.3)';
              }}
            >
              Continue →
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleClose}
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '0.75rem 1.25rem',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: 10,
                  color: 'var(--text-secondary)',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  cursor: saving ? 'not-allowed' : 'pointer',
                  opacity: saving ? 0.5 : 1,
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                form="supplier-form"
                disabled={saving}
                style={{
                  flex: 1,
                  padding: '0.75rem 1.25rem',
                  background: saving
                    ? 'rgba(100, 100, 100, 0.5)'
                    : 'linear-gradient(135deg, #10b981, #059669)',
                  border: 'none',
                  borderRadius: 10,
                  color: '#fff',
                  fontSize: '0.875rem',
                  fontWeight: 700,
                  cursor: saving ? 'not-allowed' : 'pointer',
                  boxShadow: saving ? 'none' : '0 4px 12px rgba(16, 185, 129, 0.3)',
                }}
              >
                {saving ? (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                    <span>⏳</span> Creating...
                  </span>
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                    <span>✓</span> Create Supplier
                  </span>
                )}
              </button>
            </>
          )}
        </div>
        </>
        )}
      </div>
    </div>
  );
}

// Step 1: Business Information
function Step1Content({ form, updateField }: any) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
      <div style={{
        textAlign: 'center',
        marginBottom: '0.5rem',
        padding: '1rem',
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.05))',
        borderRadius: 14,
        border: '1px solid rgba(16, 185, 129, 0.2)',
      }}>
        <div style={{ fontSize: '2rem', marginBottom: '0.375rem' }}>🏢</div>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.375rem' }}>
          Business Information
        </h3>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
          Tell us about the supplier's business and contact details
        </p>
      </div>

      <FormField
        label="Business Name"
        required
        icon="🏢"
        value={form.name}
        onChange={(v: string) => updateField('name', v)}
        placeholder="Yirgacheffe Farmers Cooperative"
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.125rem' }}>
        <SelectField
          label="Business Type"
          icon="📋"
          value={form.businessType}
          onChange={(v: string) => updateField('businessType', v)}
          options={BUSINESS_TYPES}
        />
        <SelectField
          label="Region"
          icon="🗺️"
          value={form.region}
          onChange={(v: string) => updateField('region', v)}
          options={REGIONS}
        />
      </div>

      <FormField
        label="Contact Person"
        icon="👤"
        value={form.contactPerson}
        onChange={(v: string) => updateField('contactPerson', v)}
        placeholder="Kebede Alemu"
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.125rem' }}>
        <FormField
          label="Email Address"
          required
          icon="📧"
          type="email"
          value={form.email}
          onChange={(v: string) => updateField('email', v)}
          placeholder="contact@supplier.et"
        />
        <FormField
          label="Phone Number"
          required
          icon="📱"
          value={form.phone}
          onChange={(v: string) => updateField('phone', v)}
          placeholder="+251 911 000 000"
        />
      </div>

      <FormField
        label="Business Address"
        icon="📍"
        value={form.address}
        onChange={(v: string) => updateField('address', v)}
        placeholder="Yirgacheffe Town, Gedeo Zone"
      />
    </div>
  );
}

// Step 2: Registration & Coffee Origins
function Step2Content({ form, updateField, toggleOrigin }: any) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
      <div style={{
        textAlign: 'center',
        marginBottom: '0.5rem',
        padding: '1rem',
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.05))',
        borderRadius: 14,
        border: '1px solid rgba(16, 185, 129, 0.2)',
      }}>
        <div style={{ fontSize: '2rem', marginBottom: '0.375rem' }}>☕</div>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.375rem' }}>
          Registration & Supply Details
        </h3>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
          Legal information and coffee origins they supply
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.125rem' }}>
        <FormField
          label="Registration Number"
          icon="📄"
          value={form.registrationNo}
          onChange={(v: string) => updateField('registrationNo', v)}
          placeholder="REG-12345"
        />
        <FormField
          label="TIN Number"
          icon="🔢"
          value={form.tinNumber}
          onChange={(v: string) => updateField('tinNumber', v)}
          placeholder="0012345678"
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
        <FormField
          label="Bank Name"
          icon="🏦"
          value={form.bankName}
          onChange={(v: string) => updateField('bankName', v)}
          placeholder="Commercial Bank of Ethiopia"
        />
        <FormField
          label="Bank Account Number"
          icon="💳"
          value={form.bankAccountNo}
          onChange={(v: string) => updateField('bankAccountNo', v)}
          placeholder="1000123456789"
        />
      </div>

      <div>
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          marginBottom: '1rem',
        }}>
          <span style={{ fontSize: '1.25rem' }}>☕</span>
          Coffee Origins Supplied
        </label>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          gap: '0.75rem',
          padding: '1.5rem',
          background: 'rgba(16, 185, 129, 0.05)',
          borderRadius: 16,
          border: '1px solid rgba(16, 185, 129, 0.2)',
        }}>
          {COFFEE_ORIGINS.map(origin => (
            <label
              key={origin}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.875rem 1rem',
                background: form.origins.includes(origin)
                  ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.15))'
                  : 'rgba(255, 255, 255, 0.03)',
                border: `2px solid ${form.origins.includes(origin) ? '#10b981' : 'rgba(255, 255, 255, 0.1)'}`,
                borderRadius: 12,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                fontSize: '0.9rem',
                fontWeight: form.origins.includes(origin) ? 600 : 500,
                color: form.origins.includes(origin) ? '#10b981' : 'var(--text-secondary)',
              }}
              onMouseEnter={e => {
                if (!form.origins.includes(origin)) {
                  e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.5)';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                }
              }}
              onMouseLeave={e => {
                if (!form.origins.includes(origin)) {
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
                }
              }}
            >
              <input
                type="checkbox"
                checked={form.origins.includes(origin)}
                onChange={() => toggleOrigin(origin)}
                style={{
                  width: 20,
                  height: 20,
                  accentColor: '#10b981',
                  cursor: 'pointer',
                }}
              />
              {origin}
            </label>
          ))}
        </div>
      </div>

      <div>
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
          marginBottom: '0.75rem',
        }}>
          <span style={{ fontSize: '1.25rem' }}>📝</span>
          Additional Notes
        </label>
        <textarea
          value={form.notes}
          onChange={e => updateField('notes', e.target.value)}
          rows={4}
          placeholder="Quality certifications, special agreements, or any other relevant information..."
          style={{
            width: '100%',
            padding: '1rem',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: 12,
            color: 'var(--text-primary)',
            fontSize: '0.9rem',
            fontFamily: 'inherit',
            resize: 'vertical',
            outline: 'none',
            transition: 'all 0.2s ease',
          }}
          onFocus={e => e.currentTarget.style.borderColor = '#10b981'}
          onBlur={e => e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)'}
        />
      </div>
    </div>
  );
}

// Step 3: Account Setup
function Step3Content({ form, updateField }: any) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}>
      <div style={{
        textAlign: 'center',
        marginBottom: '0.5rem',
        padding: '1rem',
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1), rgba(5, 150, 105, 0.05))',
        borderRadius: 14,
        border: '1px solid rgba(16, 185, 129, 0.2)',
      }}>
        <div style={{ fontSize: '2rem', marginBottom: '0.375rem' }}>🔐</div>
        <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 0.375rem' }}>
          Portal Account Setup
        </h3>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
          Create login credentials for the supplier portal
        </p>
      </div>

      <label style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.875rem',
        padding: '1rem 1.25rem',
        background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(5, 150, 105, 0.1))',
        border: '2px solid rgba(16, 185, 129, 0.3)',
        borderRadius: 14,
        cursor: 'pointer',
        transition: 'all 0.2s ease',
      }}
        onMouseEnter={e => e.currentTarget.style.borderColor = '#10b981'}
        onMouseLeave={e => e.currentTarget.style.borderColor = 'rgba(16, 185, 129, 0.3)'}
      >
        <input
          type="checkbox"
          checked={form.createAccount}
          onChange={e => updateField('createAccount', e.target.checked)}
          style={{ width: 20, height: 20, accentColor: '#10b981', cursor: 'pointer' }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 3 }}>
            ✅ Create Supplier Portal Account
          </div>
          <div style={{ fontSize: '0.775rem', color: 'var(--text-muted)' }}>
            Allow this supplier to log in and access their dedicated portal
          </div>
        </div>
      </label>

      {form.createAccount && (
        <>
          <FormField
            label="Username"
            required
            icon="👤"
            value={form.username}
            onChange={(v: string) => updateField('username', v)}
            placeholder="supplier.username or user@domain.com"
            helpText="Min. 4 characters • Letters, numbers, @, dots, underscores, hyphens"
          />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.125rem' }}>
            <FormField
              label="Password"
              required
              icon="🔒"
              type="password"
              value={form.password}
              onChange={(v: string) => updateField('password', v)}
              placeholder="••••••••"
              helpText="Minimum 8 characters"
            />
            <FormField
              label="Confirm Password"
              required
              icon="🔒"
              type="password"
              value={form.confirmPassword}
              onChange={(v: string) => updateField('confirmPassword', v)}
              placeholder="••••••••"
              helpText="Must match password"
            />
          </div>

          <div style={{
            padding: '1rem 1.25rem',
            background: 'rgba(59, 130, 246, 0.1)',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            borderRadius: 12,
            display: 'flex',
            alignItems: 'flex-start',
            gap: '1rem',
          }}>
            <span style={{ fontSize: '1.5rem' }}>ℹ️</span>
            <div style={{ fontSize: '0.85rem', color: '#3b82f6', lineHeight: 1.6 }}>
              <strong>Note:</strong> The supplier can change their username and password after their first login from their portal settings.
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// Reusable Form Field Component
function FormField({ label, required, icon, type = 'text', value, onChange, placeholder, helpText }: any) {
  return (
    <div>
      <label style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        fontSize: '0.8rem',
        fontWeight: 600,
        color: 'var(--text-primary)',
        marginBottom: '0.5rem',
      }}>
        {icon && <span style={{ fontSize: '1.125rem' }}>{icon}</span>}
        {label}
        {required && <span style={{ color: '#ef4444', marginLeft: 2 }}>*</span>}
      </label>
      <input
        type={type}
        required={required}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        style={{
          width: '100%',
          padding: '0.75rem 0.875rem',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 10,
          color: 'var(--text-primary)',
          fontSize: '0.875rem',
          fontFamily: 'inherit',
          outline: 'none',
          transition: 'all 0.2s ease',
        }}
        onFocus={e => {
          e.currentTarget.style.borderColor = '#10b981';
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
        }}
        onBlur={e => {
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
        }}
      />
      {helpText && (
        <div style={{
          fontSize: '0.7rem',
          color: 'var(--text-muted)',
          marginTop: '0.375rem',
          paddingLeft: '0.25rem',
        }}>
          {helpText}
        </div>
      )}
    </div>
  );
}

// Reusable Select Field Component
function SelectField({ label, icon, value, onChange, options }: any) {
  return (
    <div>
      <label style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        fontSize: '0.8rem',
        fontWeight: 600,
        color: 'var(--text-primary)',
        marginBottom: '0.5rem',
      }}>
        {icon && <span style={{ fontSize: '1.125rem' }}>{icon}</span>}
        {label}
      </label>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        style={{
          width: '100%',
          padding: '0.75rem 0.875rem',
          background: 'rgba(255, 255, 255, 0.05)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: 10,
          color: 'var(--text-primary)',
          fontSize: '0.875rem',
          fontFamily: 'inherit',
          outline: 'none',
          cursor: 'pointer',
          transition: 'all 0.2s ease',
          appearance: 'none',
          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%2310b981' d='M6 9L1 4h10z'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'right 0.875rem center',
          paddingRight: '2.25rem',
        }}
        onFocus={e => {
          e.currentTarget.style.borderColor = '#10b981';
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
        }}
        onBlur={e => {
          e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
          e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
        }}
      >
        {options.map((opt: string) => (
          <option key={opt} value={opt} style={{ background: '#1a1f2e', color: '#fff', padding: '0.5rem' }}>
            {opt}
          </option>
        ))}
      </select>
    </div>
  );
}

