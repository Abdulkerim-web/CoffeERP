import React, { useState } from 'react';
import api from '../lib/api';

export function EncryptionPage() {
  const [activeTab, setActiveTab] = useState<'encrypt' | 'decrypt' | 'mask' | 'compliance'>('encrypt');
  const [plaintext, setPlaintext] = useState('');
  const [ciphertext, setCiphertext] = useState('');
  const [decrypted, setDecrypted] = useState('');
  const [dataToMask, setDataToMask] = useState('');
  const [maskedData, setMaskedData] = useState('');
  const [maskType, setMaskType] = useState<'email' | 'phone' | 'card' | 'identifier'>('email');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showCiphertext, setShowCiphertext] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleEncrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!plaintext.trim()) {
      setMessage('Please enter data to encrypt');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/encryption/encrypt', { data: plaintext });
      if (response.data.success) {
        setCiphertext(response.data.data.ciphertext);
        setMessage('Data encrypted successfully');
      } else {
        setMessage(`Error: ${response.data.message}`);
      }
    } catch (error) {
      setMessage('Encryption failed');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleDecrypt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ciphertext.trim()) {
      setMessage('Please enter encrypted data');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/encryption/decrypt', { ciphertext });
      if (response.data.success) {
        setDecrypted(response.data.data.plaintext);
        setMessage('Data decrypted successfully');
      } else {
        setMessage(`Error: ${response.data.message}`);
      }
    } catch (error) {
      setMessage('Decryption failed');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleMask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataToMask.trim()) {
      setMessage('Please enter data to mask');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/encryption/mask', {
        data: dataToMask,
        type: maskType,
      });
      if (response.data.success) {
        setMaskedData(response.data.data.masked);
        setMessage('Data masked successfully');
      } else {
        setMessage(`Error: ${response.data.message}`);
      }
    } catch (error) {
      setMessage('Masking failed');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div style={{ padding: '2rem' }}>
      <div style={{ marginBottom: '2rem' }}>
        <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', marginBottom: '0.5rem' }}>
          🔒 Encryption & Security
        </h1>
        <p style={{ color: '#666', fontSize: '0.875rem' }}>
          Manage encryption, data masking, and GDPR compliance
        </p>
      </div>

      {message && (
        <div
          style={{
            padding: '1rem',
            marginBottom: '1.5rem',
            borderRadius: '0.5rem',
            backgroundColor: message.includes('Error') ? '#fee2e2' : '#ecfdf5',
            borderLeft: `4px solid ${message.includes('Error') ? '#dc2626' : '#10b981'}`,
            color: message.includes('Error') ? '#991b1b' : '#065f46',
          }}
        >
          {message}
        </div>
      )}

      {/* Tabs */}
      <div style={{ marginBottom: '2rem', borderBottom: '1px solid #e5e7eb' }}>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {(['encrypt', 'decrypt', 'mask', 'compliance'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '0.75rem 1.5rem',
                borderBottom: activeTab === tab ? '2px solid #3b82f6' : 'none',
                backgroundColor: 'transparent',
                border: 'none',
                cursor: 'pointer',
                textTransform: 'capitalize',
                fontWeight: activeTab === tab ? 'bold' : 'normal',
                color: activeTab === tab ? '#3b82f6' : '#666',
              }}
            >
              {tab === 'encrypt' && '🔐 Encrypt'}
              {tab === 'decrypt' && '👁️ Decrypt'}
              {tab === 'mask' && '🎭 Mask Data'}
              {tab === 'compliance' && '✅ GDPR Compliance'}
            </button>
          ))}
        </div>
      </div>

      {/* Encrypt Tab */}
      {activeTab === 'encrypt' && (
        <div style={{ maxWidth: '800px' }}>
          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              Encrypt Data
            </h2>
            <form onSubmit={handleEncrypt}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Plaintext Data
                </label>
                <textarea
                  placeholder="Enter data to encrypt (e.g., email, phone, sensitive info)"
                  value={plaintext}
                  onChange={(e) => setPlaintext(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.375rem',
                    minHeight: '100px',
                    fontFamily: 'monospace',
                    fontSize: '0.875rem',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !plaintext}
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: loading || !plaintext ? '#d1d5db' : '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.375rem',
                  cursor: loading || !plaintext ? 'default' : 'pointer',
                  fontWeight: '500',
                }}
              >
                {loading ? 'Encrypting...' : 'Encrypt Data'}
              </button>

              {ciphertext && (
                <div style={{ marginTop: '1.5rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Encrypted Result
                  </label>
                  <div
                    style={{
                      padding: '1rem',
                      backgroundColor: '#f3f4f6',
                      border: '1px solid #d1d5db',
                      borderRadius: '0.375rem',
                      position: 'relative',
                      wordBreak: 'break-all',
                      fontFamily: 'monospace',
                      fontSize: '0.75rem',
                    }}
                  >
                    {showCiphertext ? ciphertext : '•'.repeat(60)}
                    <div style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', display: 'flex', gap: '0.5rem' }}>
                      <button
                        onClick={() => setShowCiphertext(!showCiphertext)}
                        style={{
                          padding: '0.25rem 0.5rem',
                          backgroundColor: '#e5e7eb',
                          border: 'none',
                          borderRadius: '0.25rem',
                          cursor: 'pointer',
                          fontSize: '0.75rem',
                        }}
                      >
                        {showCiphertext ? '🙈' : '👁️'}
                      </button>
                      <button
                        onClick={() => copyToClipboard(ciphertext)}
                        style={{
                          padding: '0.25rem 0.5rem',
                          backgroundColor: copied ? '#10b981' : '#e5e7eb',
                          color: copied ? 'white' : 'black',
                          border: 'none',
                          borderRadius: '0.25rem',
                          cursor: 'pointer',
                          fontSize: '0.75rem',
                        }}
                      >
                        {copied ? '✓ Copied' : '📋 Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Decrypt Tab */}
      {activeTab === 'decrypt' && (
        <div style={{ maxWidth: '800px' }}>
          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              Decrypt Data
            </h2>
            <form onSubmit={handleDecrypt}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Encrypted Data
                </label>
                <textarea
                  placeholder="Paste encrypted data (IV:authTag:ciphertext format)"
                  value={ciphertext}
                  onChange={(e) => setCiphertext(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.375rem',
                    minHeight: '100px',
                    fontFamily: 'monospace',
                    fontSize: '0.875rem',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !ciphertext}
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: loading || !ciphertext ? '#d1d5db' : '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.375rem',
                  cursor: loading || !ciphertext ? 'default' : 'pointer',
                  fontWeight: '500',
                }}
              >
                {loading ? 'Decrypting...' : 'Decrypt Data'}
              </button>

              {decrypted && (
                <div style={{ marginTop: '1.5rem', padding: '1rem', backgroundColor: '#f0fdf4', border: '1px solid #86efac', borderRadius: '0.375rem' }}>
                  <p style={{ fontWeight: '500', marginBottom: '0.5rem' }}>✓ Decrypted Successfully</p>
                  <code style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{decrypted}</code>
                  <button
                    onClick={() => copyToClipboard(decrypted)}
                    style={{
                      display: 'block',
                      marginTop: '0.75rem',
                      padding: '0.5rem 1rem',
                      backgroundColor: '#10b981',
                      color: 'white',
                      border: 'none',
                      borderRadius: '0.375rem',
                      cursor: 'pointer',
                      fontSize: '0.875rem',
                    }}
                  >
                    📋 Copy
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* Mask Data Tab */}
      {activeTab === 'mask' && (
        <div style={{ maxWidth: '800px' }}>
          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              Mask Sensitive Data
            </h2>
            <p style={{ fontSize: '0.875rem', color: '#666', marginBottom: '1.5rem' }}>
              Mask sensitive information for display without full encryption
            </p>
            <form onSubmit={handleMask}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Data Type
                </label>
                <select
                  value={maskType}
                  onChange={(e) => setMaskType(e.target.value as any)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.375rem',
                  }}
                >
                  <option value="email">Email Address</option>
                  <option value="phone">Phone Number</option>
                  <option value="card">Card Number</option>
                  <option value="identifier">Personal Identifier</option>
                </select>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                  Data to Mask
                </label>
                <input
                  type="text"
                  placeholder={
                    maskType === 'email'
                      ? 'john.doe@example.com'
                      : maskType === 'phone'
                        ? '+1234567890'
                        : maskType === 'card'
                          ? '1234567890123456'
                          : 'ABC123456'
                  }
                  value={dataToMask}
                  onChange={(e) => setDataToMask(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.375rem',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !dataToMask}
                style={{
                  padding: '0.75rem 1.5rem',
                  backgroundColor: loading || !dataToMask ? '#d1d5db' : '#3b82f6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.375rem',
                  cursor: loading || !dataToMask ? 'default' : 'pointer',
                  fontWeight: '500',
                }}
              >
                {loading ? 'Masking...' : 'Mask Data'}
              </button>

              {maskedData && (
                <div style={{ marginTop: '1.5rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '500' }}>
                    Masked Result
                  </label>
                  <div
                    style={{
                      padding: '1rem',
                      backgroundColor: '#dbeafe',
                      border: '1px solid #93c5fd',
                      borderRadius: '0.375rem',
                    }}
                  >
                    <code style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{maskedData}</code>
                  </div>
                  <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' }}>
                    Original data is hidden, only partial information visible
                  </p>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* GDPR Compliance Tab */}
      {activeTab === 'compliance' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', maxWidth: '1200px' }}>
          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              🔒 Security Features
            </h3>
            <ul style={{ listStyle: 'none', padding: 0 }}>
              {[
                'AES-256-GCM Encryption',
                'PBKDF2 Key Derivation',
                'Field-Level Encryption',
                'Data Masking',
                'Audit Logging',
              ].map((feature) => (
                <li key={feature} style={{ marginBottom: '0.75rem', display: 'flex', gap: '0.5rem' }}>
                  <span>✓</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            style={{
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1rem' }}>
              ✅ GDPR Compliance
            </h3>
            <div style={{ marginBottom: '1rem' }}>
              <p style={{ fontWeight: '500', marginBottom: '0.5rem' }}>Data Rights</p>
              <ul style={{ listStyle: 'disc', listStylePosition: 'inside', fontSize: '0.875rem', color: '#666' }}>
                <li>Right to Access</li>
                <li>Right to Rectification</li>
                <li>Right to Erasure</li>
                <li>Right to Data Portability</li>
              </ul>
            </div>
            <div>
              <p style={{ fontWeight: '500', marginBottom: '0.5rem' }}>Retention Policy</p>
              <p style={{ fontSize: '0.875rem', color: '#666' }}>
                7 years for financial records, 1 year for audit logs
              </p>
            </div>
          </div>

          <div
            style={{
              gridColumn: '1 / -1',
              padding: '2rem',
              border: '1px solid #e5e7eb',
              borderRadius: '0.5rem',
              backgroundColor: '#f9fafb',
            }}
          >
            <h3 style={{ fontSize: '1.125rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>
              Data Protection Measures
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              <div style={{ borderLeft: '4px solid #3b82f6', paddingLeft: '1rem' }}>
                <p style={{ fontWeight: '500' }}>Encryption at Rest</p>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  All sensitive data is encrypted using AES-256-GCM with unique IVs
                </p>
              </div>
              <div style={{ borderLeft: '4px solid #10b981', paddingLeft: '1rem' }}>
                <p style={{ fontWeight: '500' }}>Field-Level Masking</p>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Personal identifiers are masked in logs and reports
                </p>
              </div>
              <div style={{ borderLeft: '4px solid #8b5cf6', paddingLeft: '1rem' }}>
                <p style={{ fontWeight: '500' }}>Audit Trail</p>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  All encryption/decryption operations are logged for compliance
                </p>
              </div>
              <div style={{ borderLeft: '4px solid #f59e0b', paddingLeft: '1rem' }}>
                <p style={{ fontWeight: '500' }}>Key Rotation</p>
                <p style={{ fontSize: '0.875rem', color: '#666', marginTop: '0.25rem' }}>
                  Encryption keys are rotated quarterly, managed via AWS KMS
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default EncryptionPage;
