import React, { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { SubmitBtn, Badge } from '../components/Modal';

const thStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontSize: '0.7rem',
  fontWeight: 700,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  borderBottom: '1px solid var(--border-subtle)',
  whiteSpace: 'nowrap',
};

const tdStyle: React.CSSProperties = {
  padding: '0.85rem 1rem',
  fontSize: '0.83rem',
  color: 'var(--text-secondary)',
  borderBottom: '1px solid rgba(255,255,255,0.04)',
};

const ROAST_LEVELS = [
  { key: 'LIGHT', label: 'Light', color: '#d97706', bg: 'rgba(217,119,6,0.15)', desc: 'Cinnamon/City — High acidity & floral notes' },
  { key: 'MEDIUM', label: 'Medium', color: '#b45309', bg: 'rgba(180,83,9,0.15)', desc: 'City+ — Balanced sweetness, caramel body' },
  { key: 'MEDIUM_DARK', label: 'Medium-Dark', color: '#92400e', bg: 'rgba(146,64,14,0.18)', desc: 'Full City — Rich chocolate, slight roast notes' },
  { key: 'DARK', label: 'Dark', color: '#78350f', bg: 'rgba(120,53,15,0.22)', desc: 'Vienna/French — Bold, smoky, low acidity' },
];

export default function RoastingPage() {
  const [activeTab, setActiveTab] = useState<'jobs' | 'batches' | 'inventory'>('jobs');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [jobs, setJobs] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [orderQueue, setOrderQueue] = useState<any[]>([]);
  const [eligibleLots, setEligibleLots] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Modals
  const [openCreate, setOpenCreate] = useState(false);
  const [openStart, setOpenStart] = useState(false);
  const [openComplete, setOpenComplete] = useState(false);
  const [openDetail, setOpenDetail] = useState(false);
  const [saving, setSaving] = useState(false);

  // Selected entities for actions
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [selectedBatch, setSelectedBatch] = useState<any>(null);

  // Create Job Form
  const [createForm, setCreateForm] = useState({
    orderId: '',
    originId: '',
    roastLevel: 'MEDIUM',
    targetWeightKg: 100,
    machineId: '',
    scheduledAt: '',
    notes: '',
  });
  const [lotAllocations, setLotAllocations] = useState<Record<string, number>>({});

  // Start Batch Form
  const [startForm, setStartForm] = useState({
    greenInputKg: 0,
    roastLevel: 'MEDIUM',
    temperature: 205,
    durationMinutes: 14,
    notes: '',
  });

  // Complete Batch Form
  const [completeForm, setCompleteForm] = useState({
    roastedOutputKg: 0,
    warehouseId: '',
    temperature: 218,
    durationMinutes: 14,
    notes: '',
  });

  useEffect(() => {
    loadAll();
  }, []);

  // When origin changes during creation, fetch eligible lots for that origin
  useEffect(() => {
    if (createForm.originId) {
      loadEligibleLots(createForm.originId);
    } else {
      setEligibleLots([]);
      setLotAllocations({});
    }
  }, [createForm.originId]);

  async function loadAll() {
    setLoading(true);
    try {
      const [rJobs, rBatches, rStats, rOrigins, rMachines, rWh, rQueue] = await Promise.all([
        api.get('/roasting'),
        api.get('/roasting/batches'),
        api.get('/roasting/stats'),
        api.get('/inventory/origins'),
        api.get('/machines'),
        api.get('/inventory/warehouses'),
        api.get('/roasting/order-queue').catch(() => ({ data: { data: [] } })),
      ]);

      setJobs(Array.isArray(rJobs.data?.data) ? rJobs.data.data : []);
      setBatches(Array.isArray(rBatches.data?.data) ? rBatches.data.data : []);
      setStats(rStats.data?.data || null);
      setOrigins(Array.isArray(rOrigins.data?.data) ? rOrigins.data.data : []);
      setMachines((Array.isArray(rMachines.data?.data) ? rMachines.data.data : []).filter((m: any) => m.type === 'ROASTER'));
      setWarehouses(Array.isArray(rWh.data?.data) ? rWh.data.data : []);
      setOrderQueue(Array.isArray(rQueue.data?.data) ? rQueue.data.data : []);
    } catch (err) {
      console.error('Failed to load roasting data:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadEligibleLots(originId?: string) {
    try {
      const url = originId ? `/roasting/eligible-lots?originId=${originId}` : '/roasting/eligible-lots';
      const res = await api.get(url);
      const fetchedLots = Array.isArray(res.data?.data) ? res.data.data : [];
      setEligibleLots(fetchedLots);

      // Auto-populate single lot allocation if exactly one lot exists
      if (fetchedLots.length === 1 && createForm.targetWeightKg > 0) {
        const lot = fetchedLots[0];
        const alloc = Math.min(lot.availableWeightKg, createForm.targetWeightKg);
        setLotAllocations({ [lot.id]: alloc });
      } else {
        setLotAllocations({});
      }
    } catch (err) {
      console.error('Failed to load eligible lots:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════
  //  FORM SUBMISSIONS
  // ═══════════════════════════════════════════════════════════

  async function submitCreateJob(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const lots = Object.entries(lotAllocations)
        .filter(([_, qty]) => qty > 0)
        .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));

      const totalAllocated = lots.reduce((sum, l) => sum + l.quantityKg, 0);
      const targetKg = Number(createForm.targetWeightKg);

      if (lots.length === 0) {
        alert('Please allocate at least one eligible green coffee lot.');
        setSaving(false);
        return;
      }

      if (Math.abs(totalAllocated - targetKg) > 0.05) {
        alert(`Total allocated quantity (${totalAllocated} kg) must match planned target weight (${targetKg} kg).`);
        setSaving(false);
        return;
      }

      const payload: any = {
        originId: createForm.originId,
        roastLevel: createForm.roastLevel,
        targetWeightKg: targetKg,
        lots,
      };
      if (createForm.orderId) payload.orderId = createForm.orderId;

      if (createForm.machineId) payload.machineId = createForm.machineId;
      if (createForm.scheduledAt) payload.scheduledAt = new Date(createForm.scheduledAt).toISOString();
      if (createForm.notes) payload.notes = createForm.notes;

      await api.post('/roasting', payload);
      setOpenCreate(false);
      resetCreateForm();
      await loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to create roasting job');
    } finally {
      setSaving(false);
    }
  }

  async function submitStartBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    setSaving(true);
    try {
      await api.post(`/roasting/${selectedJob.id}/batch/start`, {
        greenInputKg: Number(startForm.greenInputKg),
        roastLevel: startForm.roastLevel,
        temperature: Number(startForm.temperature) || undefined,
        durationMinutes: Number(startForm.durationMinutes) || undefined,
        notes: startForm.notes || undefined,
      });
      setOpenStart(false);
      await loadAll();
    } catch (err: any) {
      alert(err?.response?.data?.message ?? 'Failed to start batch');
    } finally {
      setSaving(false);
    }
  }

  async function submitCompleteBatch(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBatch || saving) return;
    const outputKg = Number(completeForm.roastedOutputKg);
    if (!Number.isFinite(outputKg) || outputKg <= 0) {
      alert('Roasted output weight must be greater than zero.');
      return;
    }
    if (outputKg > selectedBatch.greenInputKg) {
      alert('Roasted output weight cannot exceed green coffee input weight.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.put(
        `/roasting/batch/${selectedBatch.id}/complete`,
        {
          roastedOutputKg: outputKg,
          warehouseId: completeForm.warehouseId || undefined,
          temperature: Number(completeForm.temperature) || undefined,
          durationMinutes: Number(completeForm.durationMinutes) || undefined,
          notes: completeForm.notes || undefined,
        },
        { timeout: 45000 },
      );

      const payload = res.data?.data ?? res.data;
      setOpenComplete(false);
      await loadAll();
      alert(
        payload?.message ||
          res.data?.message ||
          `Batch ${selectedBatch.batchNo} completed (${outputKg} kg roasted stock registered).`,
      );
    } catch (err: any) {
      // Recover gracefully from ambiguous/timeout responses by checking authoritative backend state
      try {
        const check = await api.get(`/roasting/batches/${selectedBatch.id}`);
        const latestBatch = check.data?.data ?? check.data;
        await loadAll();
        if (latestBatch?.status === 'COMPLETED') {
          setOpenComplete(false);
          alert(
            `Batch ${latestBatch.batchNo} completed (${latestBatch.roastedOutputKg ?? outputKg} kg roasted stock registered).`,
          );
          return;
        }
      } catch {
        // Ignore follow-up check failure and surface primary error below
      }
      const msg =
        err?.response?.data?.message ||
        (err?.code === 'ECONNABORTED'
          ? 'Request timed out before confirmation. Batch is still in progress — please check and retry.'
          : 'Failed to complete roasting batch');
      alert(msg);
    } finally {
      setSaving(false);
    }
  }

  async function cancelJob(jobId: string, jobNo: string) {
    const reason = window.prompt(
      `Cancel Roasting Job ${jobNo}?\nEnter cancellation reason (reserved green coffee will be released back to Storekeeper):`,
      'Cancelled by Head Roaster',
    );
    if (reason === null) return;
    if (saving) return;
    setSaving(true);
    try {
      const res = await api.post(`/roasting/${jobId}/cancel`, {
        reason: reason.trim() || 'Cancelled by Head Roaster',
      });
      await loadAll();
      const released = Number(res.data?.releasedQuantityKg ?? res.data?.data?.releasedQuantityKg ?? 0);
      alert(res.data?.message || `Roasting job ${jobNo} cancelled and ${released.toFixed(2)} kg green coffee released.`);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to cancel roasting job. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  function openStartModal(job: any) {
    setSelectedJob(job);
    setStartForm({
      greenInputKg: job.targetWeightKg || 100,
      roastLevel: job.roastLevel || 'MEDIUM',
      temperature: 205,
      durationMinutes: 14,
      notes: job.notes || '',
    });
    setOpenStart(true);
  }

  function openCompleteModal(batch: any) {
    setSelectedBatch(batch);
    // Suggest 84.5% standard yield output
    const suggestedOutput = Number((batch.greenInputKg * 0.845).toFixed(1));
    // Default to Roasted Coffee Warehouse
    const roastedWh = warehouses.find((w: any) => w.type === 'ROASTED_COFFEE' || w.code === 'WH-ROASTED');
    setCompleteForm({
      roastedOutputKg: suggestedOutput,
      warehouseId: roastedWh?.id || '',
      temperature: 218,
      durationMinutes: 14,
      notes: '',
    });
    setOpenComplete(true);
  }

  function openDetailModal(job: any) {
    setSelectedJob(job);
    setOpenDetail(true);
  }

  function resetCreateForm() {
    setCreateForm({
      orderId: '',
      originId: '',
      roastLevel: 'MEDIUM',
      targetWeightKg: 100,
      machineId: '',
      scheduledAt: '',
      notes: '',
    });
    setLotAllocations({});
  }

  // Filter jobs
  const filteredJobs = jobs.filter((j) => {
    if (statusFilter !== 'ALL' && j.status !== statusFilter) return false;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchNo = j.jobNo?.toLowerCase().includes(q);
      const matchOrigin = j.coffee_origins?.name?.toLowerCase().includes(q) || j.origin?.name?.toLowerCase().includes(q);
      const matchMachine = j.machines?.name?.toLowerCase().includes(q);
      return matchNo || matchOrigin || matchMachine;
    }
    return true;
  });

  const totalAllocatedKg = Object.values(lotAllocations).reduce((sum, q) => sum + (Number(q) || 0), 0);

  // Dynamic calculations for Complete Batch modal
  const liveOutput = Number(completeForm.roastedOutputKg) || 0;
  const liveInput = selectedBatch ? selectedBatch.greenInputKg : 0;
  const liveLossKg = liveInput > 0 ? Number((liveInput - liveOutput).toFixed(2)) : 0;
  const liveYieldPct = liveInput > 0 ? Number(((liveOutput / liveInput) * 100).toFixed(1)) : 0;
  const liveLossPct = liveInput > 0 ? Number(((liveLossKg / liveInput) * 100).toFixed(1)) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* ── HEADER ────────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: '1.8rem' }}>🔥</span>
            <div>
              <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
                Roasting & Production Operations
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '4px 0 0' }}>
                Flavor Coffee Roastery — From Storekeeper-Accepted Green Lots to Traceable Roasted Coffee Inventory
              </p>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button
            onClick={() => loadAll()}
            style={{
              padding: '8px 14px',
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 8,
              color: 'var(--text-secondary)',
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            🔄 Refresh
          </button>
          <button
            onClick={() => {
              setOpenCreate(true);
              loadEligibleLots();
            }}
            style={{
              padding: '8px 20px',
              background: 'linear-gradient(135deg, #f59e0b, #d97706)',
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(245,158,11,0.25)',
            }}
          >
            + Schedule Roasting Job
          </button>
        </div>
      </div>

      {/* ── PRODUCTION METRICS BAR ───────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
        <div className="card" style={{ padding: '1.1rem', borderTop: '3px solid #f59e0b', background: 'var(--card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Batches</span>
            <span style={{ fontSize: 18 }}>🔥</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', marginTop: 6 }}>
            {stats?.totalBatches ?? batches.length}
          </div>
          <div style={{ fontSize: 11, color: '#f59e0b', fontWeight: 600, marginTop: 4 }}>
            {stats?.activeBatches || jobs.filter(j => j.status === 'IN_PROGRESS').length} in roaster right now
          </div>
        </div>

        <div className="card" style={{ padding: '1.1rem', borderTop: '3px solid #10b981', background: 'var(--card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Green Coffee Used</span>
            <span style={{ fontSize: 18 }}>🌿</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', marginTop: 6 }}>
            {stats?.totalGreenUsed ? stats.totalGreenUsed.toLocaleString() : '0'} <span style={{ fontSize: 14, fontWeight: 600 }}>kg</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Single-origin Storekeeper stock
          </div>
        </div>

        <div className="card" style={{ padding: '1.1rem', borderTop: '3px solid #6366f1', background: 'var(--card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Roasted Coffee Output</span>
            <span style={{ fontSize: 18 }}>☕</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', marginTop: 6 }}>
            {stats?.totalRoasted ? stats.totalRoasted.toLocaleString() : '0'} <span style={{ fontSize: 14, fontWeight: 600 }}>kg</span>
          </div>
          <div style={{ fontSize: 11, color: '#6366f1', fontWeight: 600, marginTop: 4 }}>
            Registered in roasted warehouse
          </div>
        </div>

        <div className="card" style={{ padding: '1.1rem', borderTop: '3px solid #06b6d4', background: 'var(--card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Average Yield</span>
            <span style={{ fontSize: 18 }}>📊</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#06b6d4', marginTop: 6 }}>
            {stats?.avgYield ? stats.avgYield.toFixed(1) : '84.5'}%
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Benchmark: 82% – 86%
          </div>
        </div>

        <div className="card" style={{ padding: '1.1rem', borderTop: '3px solid #ec4899', background: 'var(--card-bg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>Total Roast Loss</span>
            <span style={{ fontSize: 18 }}>📉</span>
          </div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#ec4899', marginTop: 6 }}>
            {stats?.totalLossKg ? stats.totalLossKg.toLocaleString() : '0'} <span style={{ fontSize: 14, fontWeight: 600 }}>kg</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            Moisture & shrinkage ({stats?.avgLossPercent ? stats.avgLossPercent.toFixed(1) : '15.5'}%)
          </div>
        </div>
      </div>

      {/* ── APPROVED ORDERS AWAITING PRODUCTION ───────────── */}
      {orderQueue.length > 0 && (
        <div className="card" style={{ padding: '1.1rem 1.25rem', borderLeft: '4px solid #f59e0b' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                📋 Approved Customer Orders Awaiting Production ({orderQueue.length})
              </h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                Calculated green coffee requirements using ERP roast yield standards (QC-approved main warehouse stock only)
              </div>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={thStyle}>Order</th>
                  <th style={thStyle}>Customer</th>
                  <th style={thStyle}>Specification</th>
                  <th style={thStyle}>Planned Roasted</th>
                  <th style={thStyle}>Req. Green (Yield %)</th>
                  <th style={thStyle}>QC-Approved Green Stock</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Production Action</th>
                </tr>
              </thead>
              <tbody>
                {orderQueue.map((item: any) => (
                  <tr key={item.lineItem.id}>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#818cf8', fontFamily: 'monospace' }}>
                      {item.orderNo}
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'sans-serif' }}>{item.orderStatus}</div>
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 600, color: 'var(--text-primary)' }}>{item.customer?.name}</td>
                    <td style={tdStyle}>
                      <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item.lineItem.coffee_origins?.name}</div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {item.lineItem.roastLevel} · {item.lineItem.productForm} · {item.lineItem.packing_materials?.name || 'Standard'}
                      </div>
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{item.plannedRoastedOutputKg} kg</td>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#f59e0b' }}>
                      {item.plannedGreenInputKg} kg
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 400 }}>{item.expectedYieldPct}% yield</div>
                    </td>
                    <td style={tdStyle}>
                      <span style={{ fontWeight: 700, color: item.hasEnoughGreen ? '#10b981' : '#ef4444' }}>
                        {item.availableGreenKg} kg
                      </span>
                    </td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>
                      {item.existingRoastingJob ? (
                        <span style={{ padding: '4px 10px', borderRadius: 6, background: 'rgba(16,185,129,0.14)', color: '#10b981', fontSize: 11, fontWeight: 700 }}>
                          ✓ {item.existingRoastingJob.jobNo} ({item.existingRoastingJob.status})
                        </span>
                      ) : item.hasEnoughGreen ? (
                        <button
                          onClick={() => {
                            setCreateForm({
                              orderId: item.orderId,
                              originId: item.lineItem.originId,
                              roastLevel: item.lineItem.roastLevel,
                              targetWeightKg: item.plannedGreenInputKg,
                              machineId: '',
                              scheduledAt: '',
                              notes: `Order ${item.orderNo} (${item.customer?.name}) — ${item.plannedRoastedOutputKg}kg ${item.lineItem.productForm}`,
                            });
                            setOpenCreate(true);
                          }}
                          style={{
                            padding: '6px 14px',
                            background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                            border: 'none',
                            borderRadius: 6,
                            color: '#fff',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          🔥 Create & Issue Batch
                        </button>
                      ) : (
                        <span style={{ padding: '4px 10px', borderRadius: 6, background: 'rgba(239,68,68,0.12)', color: '#f87171', fontSize: 11, fontWeight: 700 }}>
                          ⚠️ Need Green Coffee + QC
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── WORKFLOW NOTICE BANNER ──────────────────────── */}
      <div
        style={{
          background: 'linear-gradient(90deg, rgba(245,158,11,0.08), rgba(16,185,129,0.08))',
          border: '1px solid rgba(245,158,11,0.25)',
          borderRadius: 10,
          padding: '12px 18px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 20 }}>🛡️</span>
          <div>
            <div style={{ fontSize: 12, fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Flavor Coffee Production Standard
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
              Only Storekeeper-accepted green lots are eligible. Multi-lot allocation enforces 100% single origin. Green stock is reserved immediately and physically deducted only upon verified completion.
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, fontSize: 11 }}>
          <span style={{ padding: '3px 8px', borderRadius: 4, background: 'rgba(16,185,129,0.15)', color: '#10b981', fontWeight: 700 }}>
            ✓ Same-Origin Guaranteed
          </span>
          <span style={{ padding: '3px 8px', borderRadius: 4, background: 'rgba(99,102,241,0.15)', color: '#6366f1', fontWeight: 700 }}>
            ✓ FIFO Consumption
          </span>
          <span style={{ padding: '3px 8px', borderRadius: 4, background: 'rgba(6,182,212,0.15)', color: '#06b6d4', fontWeight: 700 }}>
            ✓ Exact Loss Tracking
          </span>
        </div>
      </div>

      {/* ── TAB BAR ─────────────────────────────────────── */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 8, flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => setActiveTab('jobs')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeTab === 'jobs' ? 'var(--primary-color, #6366f1)' : 'transparent',
              color: activeTab === 'jobs' ? '#fff' : 'var(--text-muted)',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            📋 Roasting Jobs ({jobs.length})
          </button>
          <button
            onClick={() => setActiveTab('batches')}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeTab === 'batches' ? 'var(--primary-color, #6366f1)' : 'transparent',
              color: activeTab === 'batches' ? '#fff' : 'var(--text-muted)',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            🔥 Batch History & Yield ({batches.length})
          </button>
          <button
            onClick={() => {
              setActiveTab('inventory');
              loadEligibleLots();
            }}
            style={{
              padding: '8px 16px',
              borderRadius: 8,
              border: 'none',
              background: activeTab === 'inventory' ? 'var(--primary-color, #6366f1)' : 'transparent',
              color: activeTab === 'inventory' ? '#fff' : 'var(--text-muted)',
              fontSize: 13,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            🌿 Usable Green Coffee Stock
          </button>
        </div>

        {activeTab === 'jobs' && (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Search by job #, origin, machine..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                padding: '6px 12px',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'var(--input-bg, rgba(255,255,255,0.05))',
                color: 'var(--text-primary)',
                fontSize: 12,
                width: 220,
              }}
            />
            {['ALL', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                style={{
                  padding: '4px 10px',
                  borderRadius: 6,
                  border: statusFilter === st ? '1px solid #6366f1' : '1px solid var(--border-subtle)',
                  background: statusFilter === st ? 'rgba(99,102,241,0.15)' : 'transparent',
                  color: statusFilter === st ? '#6366f1' : 'var(--text-muted)',
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {st}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── TAB 1: ROASTING JOBS ────────────────────────── */}
      {activeTab === 'jobs' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            {loading ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading roasting jobs...</div>
            ) : filteredJobs.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No roasting jobs match your criteria. Click "+ Schedule Roasting Job" to create one.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Job Reference', 'Coffee Origin', 'Target Weight', 'Roast Level', 'Machine', 'Allocated Lots', 'Batches', 'Status', 'Actions'].map((h) => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.map((j) => {
                    const originName = j.coffee_origins?.name || j.origin?.name || '—';
                    const originRegion = j.coffee_origins?.region || '';
                    const roastCfg = ROAST_LEVELS.find((r) => r.key === j.roastLevel) || { color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' };
                    const allocatedLots = j.roasting_job_lots || [];
                    const activeBatch = j.roasting_batches?.find((b: any) => b.status === 'IN_PROGRESS');

                    return (
                      <tr
                        key={j.id}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.02)'; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                      >
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#f59e0b', fontSize: '0.8rem' }}>
                          {j.jobNo}
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{originName}</div>
                          {originRegion && <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{originRegion}</div>}
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: 'var(--text-primary)' }}>
                          {j.targetWeightKg} kg
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              padding: '3px 9px',
                              borderRadius: 16,
                              fontSize: 11,
                              fontWeight: 700,
                              background: roastCfg.bg,
                              color: roastCfg.color,
                              display: 'inline-block',
                            }}
                          >
                            {j.roastLevel?.replace('_', ' ')}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <div style={{ fontWeight: 600 }}>{j.machines?.name || 'Any Roaster'}</div>
                          {j.machines?.model && <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{j.machines.model}</div>}
                        </td>
                        <td style={tdStyle}>
                          {allocatedLots.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                              {allocatedLots.map((al: any) => (
                                <span
                                  key={al.id}
                                  style={{
                                    padding: '2px 6px',
                                    borderRadius: 4,
                                    fontSize: 10,
                                    fontWeight: 700,
                                    background: 'rgba(16,185,129,0.12)',
                                    color: '#10b981',
                                    border: '1px solid rgba(16,185,129,0.25)',
                                  }}
                                  title={`Lot ${al.inventory_lots?.lotNo}: ${al.quantityKg} kg allocated`}
                                >
                                  {al.inventory_lots?.lotNo} ({al.quantityKg} kg)
                                </span>
                              ))}
                            </div>
                          ) : j.inventory_lots ? (
                            <span style={{ fontSize: 11, color: '#10b981', fontWeight: 600 }}>
                              {j.inventory_lots.lotNo} ({j.targetWeightKg} kg)
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>No lots assigned</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          {j.roasting_batches && j.roasting_batches.length > 0 ? (
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#6366f1' }}>
                              {j.roasting_batches.length} batch(es)
                            </span>
                          ) : (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>0 batches</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <Badge status={j.status} />
                        </td>
                        <td style={tdStyle}>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            {j.status === 'SCHEDULED' && (
                              <>
                                <button
                                  onClick={() => openStartModal(j)}
                                  style={{
                                    padding: '4px 10px',
                                    borderRadius: 6,
                                    border: 'none',
                                    background: 'linear-gradient(135deg, #10b981, #059669)',
                                    color: '#fff',
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: 'pointer',
                                  }}
                                >
                                  ▶️ Start
                                </button>
                                <button
                                  onClick={() => cancelJob(j.id, j.jobNo)}
                                  style={{
                                    padding: '4px 8px',
                                    borderRadius: 6,
                                    border: '1px solid rgba(244,63,94,0.3)',
                                    background: 'rgba(244,63,94,0.1)',
                                    color: '#f43f5e',
                                    fontSize: 11,
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                >
                                  Cancel
                                </button>
                              </>
                            )}

                            {j.status === 'IN_PROGRESS' && activeBatch && (
                              <button
                                onClick={() => openCompleteModal(activeBatch)}
                                style={{
                                  padding: '4px 12px',
                                  borderRadius: 6,
                                  border: 'none',
                                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                                  color: '#fff',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  boxShadow: '0 2px 8px rgba(245,158,11,0.3)',
                                }}
                              >
                                ⚡ Complete Batch
                              </button>
                            )}

                            <button
                              onClick={() => openDetailModal(j)}
                              style={{
                                padding: '4px 8px',
                                borderRadius: 6,
                                border: '1px solid var(--border-subtle)',
                                background: 'transparent',
                                color: 'var(--text-secondary)',
                                fontSize: 11,
                                fontWeight: 600,
                                cursor: 'pointer',
                              }}
                            >
                              Traceability
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 2: BATCH HISTORY & YIELD ───────────────── */}
      {activeTab === 'batches' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            {batches.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No completed roasting batches recorded yet. Complete your first roasting batch to see yield and loss history.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Batch #', 'Origin', 'Roast Level', 'Green Input', 'Roasted Output', 'Roast Loss', 'Yield %', 'Loss %', 'Roasted Lot', 'Status', 'Completed'].map((h) => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {batches.map((b) => {
                    const originName = b.roasting_jobs?.coffee_origins?.name || '—';
                    const roastCfg = ROAST_LEVELS.find((r) => r.key === b.roastLevel) || { color: '#f59e0b', bg: 'rgba(245,158,11,0.15)' };
                    const outputKg = b.roastedOutputKg ?? 0;
                    const lossKg = b.roastLossKg !== undefined ? b.roastLossKg : (b.greenInputKg - outputKg);
                    const yieldPct = b.yieldPercent !== undefined ? b.yieldPercent : ((outputKg / b.greenInputKg) * 100);
                    const lossPct = b.lossPercent !== undefined ? b.lossPercent : ((lossKg / b.greenInputKg) * 100);

                    return (
                      <tr
                        key={b.id}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.02)'; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                      >
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#f59e0b', fontSize: '0.8rem' }}>
                          {b.batchNo}
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>
                          {originName}
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 14,
                              fontSize: 10,
                              fontWeight: 700,
                              background: roastCfg.bg,
                              color: roastCfg.color,
                            }}
                          >
                            {b.roastLevel?.replace('_', ' ')}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: '#10b981' }}>
                          {b.greenInputKg} kg
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: '#6366f1' }}>
                          {outputKg > 0 ? `${outputKg} kg` : '—'}
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: '#ec4899' }}>
                          {b.status === 'COMPLETED' ? `${lossKg.toFixed(1)} kg` : '—'}
                        </td>
                        <td style={tdStyle}>
                          {b.status === 'COMPLETED' ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ fontWeight: 800, color: yieldPct >= 83 ? '#10b981' : '#f59e0b' }}>
                                {yieldPct.toFixed(1)}%
                              </span>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          {b.status === 'COMPLETED' ? (
                            <span style={{ fontWeight: 700, color: '#ec4899' }}>{lossPct.toFixed(1)}%</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          {b.output_lot ? (
                            <span
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                background: 'rgba(99,102,241,0.15)',
                                color: '#6366f1',
                                fontWeight: 700,
                                fontSize: 11,
                              }}
                            >
                              📦 {b.output_lot.lotNo}
                            </span>
                          ) : b.status === 'IN_PROGRESS' ? (
                            <button
                              onClick={() => openCompleteModal(b)}
                              style={{
                                padding: '3px 8px',
                                borderRadius: 6,
                                background: 'rgba(245,158,11,0.18)',
                                border: 'none',
                                color: '#f59e0b',
                                fontSize: 10,
                                fontWeight: 700,
                                cursor: 'pointer',
                              }}
                            >
                              ⚡ Record Output
                            </button>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <Badge status={b.status} />
                        </td>
                        <td style={{ ...tdStyle, fontSize: '0.75rem' }}>
                          {b.completedAt ? new Date(b.completedAt).toLocaleDateString() : 'In Progress'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ── TAB 3: USABLE GREEN COFFEE STOCK ─────────────── */}
      {activeTab === 'inventory' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-subtle)', background: 'rgba(16,185,129,0.04)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#10b981' }}>
                  🌿 Storekeeper-Accepted Green Coffee Ready for Roasting
                </h3>
                <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Only coffee that has passed QC inspection and received final Storekeeper acceptance appears here. Coffee in temporary holding or quarantine cannot be accessed.
                </p>
              </div>
              <button
                onClick={() => setOpenCreate(true)}
                style={{
                  padding: '6px 14px',
                  background: '#10b981',
                  border: 'none',
                  borderRadius: 6,
                  color: '#fff',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                + Roasting Job from Stock
              </button>
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            {eligibleLots.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                No green coffee lots currently available. Confirm deliveries through Storekeeper final acceptance first.
              </div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    {['Lot Number', 'Origin & Region', 'Warehouse', 'Grade', 'Available Stock', 'Total Stock', 'GRN & Acceptance', 'Supplier', 'Action'].map((h) => (
                      <th key={h} style={thStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {eligibleLots.map((l) => (
                    <tr
                      key={l.id}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.02)'; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                    >
                      <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>{l.lotNo}</td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{l.coffee_origins?.name || '—'}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{l.coffee_origins?.region || ''}</div>
                      </td>
                      <td style={tdStyle}>{l.warehouses?.name || '—'}</td>
                      <td style={{ ...tdStyle, fontWeight: 600 }}>{l.grade || 'GRADE_1'}</td>
                      <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>
                        {l.availableWeightKg?.toLocaleString()} kg
                      </td>
                      <td style={{ ...tdStyle, color: 'var(--text-muted)' }}>
                        {l.totalWeightKg?.toLocaleString()} kg
                      </td>
                      <td style={tdStyle}>
                        {l.receiving_records ? (
                          <div>
                            <span style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b' }}>
                              {l.receiving_records.grnNo}
                            </span>
                            <div style={{ fontSize: 10, color: '#10b981' }}>✓ Storekeeper Accepted</div>
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Direct Lot</span>
                        )}
                      </td>
                      <td style={{ ...tdStyle, fontSize: '0.8rem' }}>
                        {l.receiving_records?.suppliers?.name || '—'}
                      </td>
                      <td style={tdStyle}>
                        <button
                          onClick={() => {
                            setCreateForm((p) => ({
                              ...p,
                              originId: l.originId,
                              targetWeightKg: Math.min(l.availableWeightKg, 100),
                            }));
                            setLotAllocations({ [l.id]: Math.min(l.availableWeightKg, 100) });
                            setOpenCreate(true);
                          }}
                          style={{
                            padding: '4px 10px',
                            background: 'rgba(245,158,11,0.15)',
                            border: '1px solid rgba(245,158,11,0.3)',
                            borderRadius: 6,
                            color: '#f59e0b',
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          🔥 Roast This Lot
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  MODAL 1: SCHEDULE ROASTING JOB (Multi-Lot Allocation)   */}
      {/* ═══════════════════════════════════════════════════════ */}
      <Modal
        open={openCreate}
        onClose={() => {
          setOpenCreate(false);
          resetCreateForm();
        }}
        title="Schedule Roasting Job — Single Origin Allocation"
        icon="🔥"
        width={720}
      >
        <form onSubmit={submitCreateJob} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ background: 'rgba(245,158,11,0.06)', border: '1px solid rgba(245,158,11,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: 'var(--text-secondary)' }}>
            <span style={{ fontWeight: 800, color: '#f59e0b' }}>Single Origin Guarantee:</span> Select one coffee origin. Multiple eligible lots of that origin can be allocated to reach your target batch weight.
          </div>

          <div className="modal-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="modal-field">
              <label className="modal-label">Coffee Origin *</label>
              <select
                className="modal-input modal-select"
                required
                value={createForm.originId}
                onChange={(e) => setCreateForm((p) => ({ ...p, originId: e.target.value }))}
              >
                <option value="">— Select Coffee Origin —</option>
                {origins.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.region})
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Target Green Coffee Weight (kg) *</label>
              <input
                className="modal-input"
                type="number"
                required
                min={1}
                value={createForm.targetWeightKg}
                onChange={(e) => setCreateForm((p) => ({ ...p, targetWeightKg: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="modal-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="modal-field">
              <label className="modal-label">Roast Level *</label>
              <select
                className="modal-input modal-select"
                required
                value={createForm.roastLevel}
                onChange={(e) => setCreateForm((p) => ({ ...p, roastLevel: e.target.value }))}
              >
                {ROAST_LEVELS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label} — {r.desc}
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Roasting Machine</label>
              <select
                className="modal-input modal-select"
                value={createForm.machineId}
                onChange={(e) => setCreateForm((p) => ({ ...p, machineId: e.target.value }))}
              >
                <option value="">— Any Available Roaster —</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.model})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* ── LIVE GREEN LOT ALLOCATION TABLE ──────────────── */}
          <div style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="modal-label" style={{ margin: 0, fontWeight: 800 }}>
                Eligible Green Lots of Selected Origin ({eligibleLots.length} available)
              </label>
              <div style={{ fontSize: 12, fontWeight: 800 }}>
                Allocated:{' '}
                <span style={{ color: Math.abs(totalAllocatedKg - createForm.targetWeightKg) < 0.05 ? '#10b981' : '#f43f5e' }}>
                  {totalAllocatedKg} kg
                </span>{' '}
                / {createForm.targetWeightKg} kg target
              </div>
            </div>

            {!createForm.originId ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 8, color: 'var(--text-muted)', fontSize: 12 }}>
                Please select a coffee origin above to view eligible inventory lots.
              </div>
            ) : eligibleLots.length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', background: 'rgba(244,63,94,0.06)', borderRadius: 8, color: '#f43f5e', fontSize: 12 }}>
                No available green coffee lots found for this origin. Please check green coffee receiving or select another origin.
              </div>
            ) : (
              <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 8, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <tr>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>Lot #</th>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>Grade</th>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>GRN / Supplier</th>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>Available (kg)</th>
                      <th style={{ ...thStyle, padding: '6px 10px', width: 140 }}>Allocate (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eligibleLots.map((l) => {
                      const currentAlloc = lotAllocations[l.id] || 0;
                      return (
                        <tr key={l.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                          <td style={{ ...tdStyle, padding: '6px 10px', fontWeight: 700, color: '#10b981' }}>{l.lotNo}</td>
                          <td style={{ ...tdStyle, padding: '6px 10px' }}>{l.grade || 'GRADE_1'}</td>
                          <td style={{ ...tdStyle, padding: '6px 10px', fontSize: 11 }}>
                            {l.receiving_records?.grnNo || 'Direct'}
                            {l.receiving_records?.suppliers?.name && (
                              <div style={{ color: 'var(--text-muted)', fontSize: 10 }}>{l.receiving_records.suppliers.name}</div>
                            )}
                          </td>
                          <td style={{ ...tdStyle, padding: '6px 10px', fontWeight: 700 }}>
                            {l.availableWeightKg.toLocaleString()}
                          </td>
                          <td style={{ ...tdStyle, padding: '6px 10px' }}>
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                              <input
                                type="number"
                                min={0}
                                max={l.availableWeightKg}
                                step="any"
                                value={currentAlloc > 0 ? currentAlloc : ''}
                                placeholder="0"
                                onChange={(e) => {
                                  const val = Number(e.target.value) || 0;
                                  setLotAllocations((prev) => ({
                                    ...prev,
                                    [l.id]: Math.min(val, l.availableWeightKg),
                                  }));
                                }}
                                style={{
                                  padding: '4px 8px',
                                  borderRadius: 4,
                                  border: currentAlloc > 0 ? '1px solid #10b981' : '1px solid var(--border-subtle)',
                                  background: 'var(--input-bg, rgba(255,255,255,0.05))',
                                  color: 'var(--text-primary)',
                                  width: '100%',
                                  fontSize: 12,
                                  fontWeight: 700,
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const needed = Math.max(0, createForm.targetWeightKg - (totalAllocatedKg - currentAlloc));
                                  const toAssign = Math.min(needed, l.availableWeightKg);
                                  setLotAllocations((prev) => ({ ...prev, [l.id]: toAssign }));
                                }}
                                style={{
                                  padding: '3px 6px',
                                  borderRadius: 4,
                                  border: 'none',
                                  background: 'rgba(255,255,255,0.08)',
                                  color: 'var(--text-secondary)',
                                  fontSize: 10,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                }}
                                title="Auto-fill remaining needed"
                              >
                                Max
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="modal-field">
            <label className="modal-label">Scheduled Date / Time</label>
            <input
              className="modal-input"
              type="datetime-local"
              value={createForm.scheduledAt}
              onChange={(e) => setCreateForm((p) => ({ ...p, scheduledAt: e.target.value }))}
            />
          </div>

          <div className="modal-field">
            <label className="modal-label">Production & Roast Notes</label>
            <textarea
              className="modal-input"
              value={createForm.notes}
              onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              placeholder="e.g. Charge at 205°C, target 13 min roast curve, maintain clean acidity..."
            />
          </div>

          <SubmitBtn
            loading={saving}
            label={`Schedule Job & Reserve ${totalAllocatedKg} kg Green`}
            onCancel={() => {
              setOpenCreate(false);
              resetCreateForm();
            }}
          />
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  MODAL 2: START ROASTING BATCH                         */}
      {/* ═══════════════════════════════════════════════════════ */}
      <Modal
        open={openStart}
        onClose={() => setOpenStart(false)}
        title={`Start Roasting Batch — ${selectedJob?.jobNo || ''}`}
        icon="⚡"
        width={500}
      >
        <form onSubmit={submitStartBatch} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ background: 'rgba(16,185,129,0.06)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
            <div style={{ fontWeight: 800, color: '#10b981' }}>
              Origin: {selectedJob?.coffee_origins?.name || selectedJob?.origin?.name}
            </div>
            <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
              Roast Level: <strong>{selectedJob?.roastLevel}</strong> · Machine: <strong>{selectedJob?.machines?.name || 'Default Roaster'}</strong>
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Green Coffee Input (kg) *</label>
            <input
              className="modal-input"
              type="number"
              required
              step="any"
              min={0.01}
              value={startForm.greenInputKg}
              onChange={(e) => setStartForm((p) => ({ ...p, greenInputKg: Number(e.target.value) }))}
            />
          </div>

          <div className="modal-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="modal-field">
              <label className="modal-label">Charge Temperature (°C)</label>
              <input
                className="modal-input"
                type="number"
                value={startForm.temperature}
                onChange={(e) => setStartForm((p) => ({ ...p, temperature: Number(e.target.value) }))}
              />
            </div>
            <div className="modal-field">
              <label className="modal-label">Planned Duration (mins)</label>
              <input
                className="modal-input"
                type="number"
                value={startForm.durationMinutes}
                onChange={(e) => setStartForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Batch Notes / Roaster Remarks</label>
            <textarea
              className="modal-input"
              value={startForm.notes}
              onChange={(e) => setStartForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              placeholder="Airflow settings, burner modulation, first crack observations..."
            />
          </div>

          <SubmitBtn
            loading={saving}
            label="Ignite & Start Roasting Batch"
            onCancel={() => setOpenStart(false)}
          />
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  MODAL 3: COMPLETE BATCH & RECORD ACTUAL PRODUCTION    */}
      {/* ═══════════════════════════════════════════════════════ */}
      <Modal
        open={openComplete}
        onClose={() => setOpenComplete(false)}
        title={`Complete Roasting Batch — ${selectedBatch?.batchNo || ''}`}
        icon="✅"
        width={620}
      >
        <form onSubmit={submitCompleteBatch} style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div style={{ background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12 }}>
            <div style={{ fontWeight: 800, color: '#6366f1' }}>
              Origin: {selectedBatch?.roasting_jobs?.coffee_origins?.name || 'Single Origin'}
            </div>
            <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>
              Green Input: <strong>{selectedBatch?.greenInputKg} kg</strong> · Roast Level: <strong>{selectedBatch?.roastLevel}</strong>
            </div>
          </div>

          {/* ── ACTUAL OUTPUT INPUT & REAL-TIME CALCULATOR ──── */}
          <div className="modal-field">
            <label className="modal-label" style={{ fontWeight: 800, fontSize: '0.85rem' }}>
              Actual Roasted Output Weight (kg) *
            </label>
            <input
              className="modal-input"
              type="number"
              required
              step="any"
              min={0.1}
              max={selectedBatch?.greenInputKg || 9999}
              value={completeForm.roastedOutputKg}
              onChange={(e) => setCompleteForm((p) => ({ ...p, roastedOutputKg: Number(e.target.value) }))}
              style={{ fontSize: 18, fontWeight: 900, color: '#10b981', padding: '10px 14px' }}
            />
          </div>

          {/* ── LIVE YIELD & LOSS DASHBOARD ────────────────── */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 10,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 8,
              padding: '12px',
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Roast Loss
              </div>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#ec4899', marginTop: 4 }}>
                {liveLossKg} kg
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Input - Output</div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Roast Yield
              </div>
              <div style={{ fontSize: 20, fontWeight: 900, color: liveYieldPct >= 82 ? '#10b981' : '#f59e0b', marginTop: 4 }}>
                {liveYieldPct}%
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Target: 82%–86%</div>
            </div>

            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>
                Loss Percentage
              </div>
              <div style={{ fontSize: 20, fontWeight: 900, color: '#ec4899', marginTop: 4 }}>
                {liveLossPct}%
              </div>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>Moisture shrink</div>
            </div>
          </div>

          {liveOutput > (selectedBatch?.greenInputKg || 0) && (
            <div style={{ padding: '8px 12px', borderRadius: 6, background: 'rgba(244,63,94,0.15)', color: '#f43f5e', fontSize: 12, fontWeight: 700 }}>
              ⚠️ Error: Roasted output weight cannot exceed green coffee input weight.
            </div>
          )}

          <div className="modal-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div className="modal-field">
              <label className="modal-label">Destination Warehouse (Roasted Store) *</label>
              <select
                className="modal-input modal-select"
                value={completeForm.warehouseId}
                onChange={(e) => setCompleteForm((p) => ({ ...p, warehouseId: e.target.value }))}
              >
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} ({w.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Drop Temperature (°C)</label>
              <input
                className="modal-input"
                type="number"
                value={completeForm.temperature}
                onChange={(e) => setCompleteForm((p) => ({ ...p, temperature: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Actual Roast Duration (minutes)</label>
            <input
              className="modal-input"
              type="number"
              value={completeForm.durationMinutes}
              onChange={(e) => setCompleteForm((p) => ({ ...p, durationMinutes: Number(e.target.value) }))}
            />
          </div>

          <div className="modal-field">
            <label className="modal-label">Roasting Notes & Sensory Observations</label>
            <textarea
              className="modal-input"
              value={completeForm.notes}
              onChange={(e) => setCompleteForm((p) => ({ ...p, notes: e.target.value }))}
              rows={2}
              placeholder="e.g. Even development, chocolate and jasmine fragrance, cooled in 3 mins..."
            />
          </div>

          <SubmitBtn
            loading={saving}
            label={`Finalize Batch & Register ${liveOutput} kg Roasted Stock`}
            onCancel={() => setOpenComplete(false)}
          />
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════ */}
      {/*  MODAL 4: FULL JOB & LOT TRACEABILITY DRAWER           */}
      {/* ═══════════════════════════════════════════════════════ */}
      <Modal
        open={openDetail}
        onClose={() => setOpenDetail(false)}
        title={`Production & Traceability — ${selectedJob?.jobNo || ''}`}
        icon="🔍"
        width={680}
      >
        {selectedJob && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', fontSize: 13 }}>
            {/* Header summary */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: 12 }}>
              <div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Origin</span>
                <div style={{ fontWeight: 800, color: 'var(--text-primary)' }}>
                  {selectedJob.coffee_origins?.name || selectedJob.origin?.name}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Roast Profile</span>
                <div style={{ fontWeight: 800, color: '#f59e0b' }}>{selectedJob.roastLevel}</div>
              </div>
              <div>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Status</span>
                <div><Badge status={selectedJob.status} /></div>
              </div>
            </div>

            {/* Source Green Lots */}
            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 800, color: '#10b981', textTransform: 'uppercase' }}>
                🌿 Allocated Source Green Coffee Lots
              </h4>
              <div style={{ border: '1px solid var(--border-subtle)', borderRadius: 8, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead style={{ background: 'rgba(255,255,255,0.04)' }}>
                    <tr>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>Lot #</th>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>GRN Ref</th>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>Supplier</th>
                      <th style={{ ...thStyle, padding: '6px 10px' }}>Allocated (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedJob.roasting_job_lots || []).map((jl: any) => (
                      <tr key={jl.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                        <td style={{ ...tdStyle, padding: '6px 10px', fontWeight: 700, color: '#10b981' }}>
                          {jl.inventory_lots?.lotNo}
                        </td>
                        <td style={{ ...tdStyle, padding: '6px 10px' }}>
                          {jl.inventory_lots?.receiving_records?.grnNo || 'Accepted'}
                        </td>
                        <td style={{ ...tdStyle, padding: '6px 10px' }}>
                          {jl.inventory_lots?.receiving_records?.suppliers?.name || '—'}
                        </td>
                        <td style={{ ...tdStyle, padding: '6px 10px', fontWeight: 800 }}>
                          {jl.quantityKg} kg
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Executed Batches */}
            <div>
              <h4 style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 800, color: '#6366f1', textTransform: 'uppercase' }}>
                🔥 Roasting Batches & Registered Roasted Stock
              </h4>
              {(!selectedJob.roasting_batches || selectedJob.roasting_batches.length === 0) ? (
                <div style={{ padding: '1rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 8, color: 'var(--text-muted)' }}>
                  No batches started for this job yet. Click "Start" to begin roasting.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selectedJob.roasting_batches.map((b: any) => (
                    <div
                      key={b.id}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        background: 'rgba(99,102,241,0.05)',
                        border: '1px solid rgba(99,102,241,0.2)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 800, color: '#f59e0b' }}>{b.batchNo}</div>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                          Input: <strong>{b.greenInputKg} kg</strong> → Output: <strong>{b.roastedOutputKg ? `${b.roastedOutputKg} kg` : 'In Progress'}</strong>
                          {b.yieldPercent && (
                            <span style={{ marginLeft: 8, color: '#10b981', fontWeight: 700 }}>
                              (Yield: {b.yieldPercent}%)
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        {b.output_lot && (
                          <span style={{ padding: '3px 8px', borderRadius: 6, background: '#6366f1', color: '#fff', fontSize: 11, fontWeight: 700 }}>
                            📦 Roasted Lot: {b.output_lot.lotNo}
                          </span>
                        )}
                        <Badge status={b.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
