import { useState, useEffect } from 'react';
import api from '../lib/api';

interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  exchangeRate: number;
  isBase: boolean;
  isActive: boolean;
  lastUpdated: string;
}

const card = { background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16, padding: '1.5rem' };
const inp = { width: '100%', padding: '10px 14px', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: 'var(--text-primary)' as const, fontSize: 13, outline: 'none', boxSizing: 'border-box' as const };
const lbl = { fontSize: 11, fontWeight: 700 as const, color: 'var(--text-muted)' as const, display: 'block' as const, marginBottom: 6, textTransform: 'uppercase' as const, letterSpacing: '0.08em' };

export default function CurrenciesPage() {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Currency | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [form, setForm] = useState({
    code: '',
    name: '',
    symbol: '',
    exchangeRate: 1,
    isBase: false,
  });

  // Currency converter
  const [converter, setConverter] = useState({
    amount: 100,
    fromCurrency: 'ETB',
    toCurrency: 'USD',
    result: null as number | null,
  });

  useEffect(() => {
    loadCurrencies();
  }, []);

  async function loadCurrencies() {
    try {
      setLoading(true);
      const response = await api.get('/company/currencies');
      setCurrencies(response.data);
      
      // Set default currencies for converter
      if (response.data.length > 0) {
        const base = response.data.find((c: Currency) => c.isBase);
        const other = response.data.find((c: Currency) => !c.isBase);
        if (base) setConverter(prev => ({ ...prev, fromCurrency: base.code }));
        if (other) setConverter(prev => ({ ...prev, toCurrency: other.code }));
      }
    } catch (error) {
      console.error('Failed to load currencies:', error);
    } finally {
      setLoading(false);
    }
  }

  function openModal(currency?: Currency) {
    if (currency) {
      setEditing(currency);
      setForm({
        code: currency.code,
        name: currency.name,
        symbol: currency.symbol,
        exchangeRate: currency.exchangeRate,
        isBase: currency.isBase,
      });
    } else {
      setEditing(null);
      setForm({ code: '', name: '', symbol: '', exchangeRate: 1, isBase: false });
    }
    setShowModal(true);
  }

  async function saveCurrency(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/company/currencies', form);
      await loadCurrencies();
      setShowModal(false);
    } catch (error) {
      console.error('Failed to save currency:', error);
      alert('Failed to save currency');
    } finally {
      setSaving(false);
    }
  }

  async function updateExchangeRate(code: string, rate: number) {
    try {
      await api.put(`/company/currencies/${code}/rate`, { rate });
      await loadCurrencies();
    } catch (error) {
      console.error('Failed to update exchange rate:', error);
      alert('Failed to update exchange rate');
    }
  }

  async function convertCurrency() {
    try {
      const response = await api.post('/company/currencies/convert', {
        amount: converter.amount,
        fromCurrency: converter.fromCurrency,
        toCurrency: converter.toCurrency,
      });
      setConverter(prev => ({ ...prev, result: response.data.convertedAmount }));
    } catch (error) {
      console.error('Failed to convert currency:', error);
    }
  }

  const baseCurrency = currencies.find(c => c.isBase);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>💱 Currency Management</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
            Manage currencies and exchange rates for multi-currency support
          </p>
        </div>
        <button
          onClick={() => openModal()}
          style={{ padding: '10px 20px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
        >
          ➕ Add Currency
        </button>
      </div>

      {/* Base Currency Info */}
      {baseCurrency && (
        <div style={{ ...card, background: 'linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.1))', borderColor: 'rgba(99,102,241,0.3)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 32 }}>🏦</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-muted)' }}>BASE CURRENCY</div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: 4 }}>
                {baseCurrency.symbol} {baseCurrency.name} ({baseCurrency.code})
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                All exchange rates are relative to this currency
              </div>
            </div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem' }}>
        {/* Currencies List */}
        <div style={card}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1rem' }}>
            Active Currencies
          </h3>

          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading...</div>
          ) : currencies.length === 0 ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No currencies configured</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {currencies.map(currency => (
                <div
                  key={currency.id}
                  style={{ padding: '14px', background: 'rgba(255,255,255,0.03)', borderRadius: 12, border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', gap: 12 }}
                >
                  <div style={{ fontSize: 28, width: 40, textAlign: 'center' }}>{currency.symbol}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                        {currency.code}
                      </span>
                      {currency.isBase && (
                        <span style={{ padding: '2px 8px', borderRadius: 20, background: 'rgba(99,102,241,0.15)', color: '#a5b4fc', fontSize: 10, fontWeight: 800 }}>
                          BASE
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{currency.name}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {currency.isBase ? '1.00' : currency.exchangeRate.toFixed(4)}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                      {currency.isBase ? 'Base rate' : `per ${baseCurrency?.code || 'base'}`}
                    </div>
                  </div>
                  {!currency.isBase && (
                    <button
                      onClick={() => {
                        const newRate = prompt(`Update exchange rate for ${currency.code}:`, currency.exchangeRate.toString());
                        if (newRate) {
                          updateExchangeRate(currency.code, parseFloat(newRate));
                        }
                      }}
                      style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.05)', color: 'var(--text-secondary)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}
                    >
                      📝 Edit Rate
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Currency Converter */}
        <div style={card}>
          <h3 style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '1rem' }}>
            💹 Currency Converter
          </h3>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={lbl}>Amount</label>
              <input
                type="number"
                value={converter.amount}
                onChange={e => setConverter(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
                style={inp}
              />
            </div>

            <div>
              <label style={lbl}>From Currency</label>
              <select
                value={converter.fromCurrency}
                onChange={e => setConverter(prev => ({ ...prev, fromCurrency: e.target.value }))}
                style={{ ...inp, cursor: 'pointer' }}
              >
                {currencies.map(c => (
                  <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                ))}
              </select>
            </div>

            <div style={{ textAlign: 'center', fontSize: 20 }}>⬇️</div>

            <div>
              <label style={lbl}>To Currency</label>
              <select
                value={converter.toCurrency}
                onChange={e => setConverter(prev => ({ ...prev, toCurrency: e.target.value }))}
                style={{ ...inp, cursor: 'pointer' }}
              >
                {currencies.map(c => (
                  <option key={c.code} value={c.code}>{c.code} - {c.name}</option>
                ))}
              </select>
            </div>

            <button
              onClick={convertCurrency}
              style={{ padding: '10px', borderRadius: 10, border: 'none', background: 'linear-gradient(135deg,#10b981,#059669)', color: '#fff', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}
            >
              🔄 Convert
            </button>

            {converter.result !== null && (
              <div style={{ padding: '16px', borderRadius: 12, background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', textAlign: 'center' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#6ee7b7', marginBottom: 6 }}>RESULT</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981' }}>
                  {converter.result.toFixed(2)} {converter.toCurrency}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}
          onClick={e => { if (e.target === e.currentTarget) setShowModal(false); }}
        >
          <div style={{ ...card, width: '100%', maxWidth: 480, padding: '1.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-primary)', fontWeight: 800 }}>
                {editing ? '✏️ Edit Currency' : '➕ Add Currency'}
              </h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>

            <form onSubmit={saveCurrency} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label style={lbl}>Currency Code *</label>
                <input
                  value={form.code}
                  onChange={e => setForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))}
                  style={inp}
                  placeholder="USD, EUR, GBP..."
                  required
                  maxLength={3}
                  disabled={!!editing}
                />
              </div>

              <div>
                <label style={lbl}>Currency Name *</label>
                <input
                  value={form.name}
                  onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                  style={inp}
                  placeholder="US Dollar"
                  required
                />
              </div>

              <div>
                <label style={lbl}>Symbol *</label>
                <input
                  value={form.symbol}
                  onChange={e => setForm(prev => ({ ...prev, symbol: e.target.value }))}
                  style={inp}
                  placeholder="$"
                  required
                />
              </div>

              <div>
                <label style={lbl}>Exchange Rate (per {baseCurrency?.code || 'base'})</label>
                <input
                  type="number"
                  step="0.0001"
                  value={form.exchangeRate}
                  onChange={e => setForm(prev => ({ ...prev, exchangeRate: parseFloat(e.target.value) || 1 }))}
                  style={inp}
                  disabled={form.isBase}
                  required
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                  Example: If 1 ETB = 0.018 USD, enter 0.018
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0' }}>
                <input
                  type="checkbox"
                  id="isBase"
                  checked={form.isBase}
                  onChange={e => setForm(prev => ({ ...prev, isBase: e.target.checked, exchangeRate: 1 }))}
                  style={{ width: 18, height: 18, cursor: 'pointer' }}
                />
                <label htmlFor="isBase" style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', cursor: 'pointer' }}>
                  Set as base currency (will unset current base)
                </label>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{ flex: 1, padding: '10px', borderRadius: 8, border: '1px solid rgba(255,255,255,.1)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 700, fontSize: 13 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ flex: 2, padding: '10px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: '#fff', fontWeight: 800, fontSize: 13, cursor: saving ? 'wait' : 'pointer', opacity: saving ? 0.7 : 1 }}
                >
                  {saving ? 'Saving...' : 'Save Currency'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
