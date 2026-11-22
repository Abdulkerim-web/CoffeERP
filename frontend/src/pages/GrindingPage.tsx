import React, { useState, useEffect } from 'react';
import api from '../lib/api';
import Modal, { Badge } from '../components/Modal';

const thStyle: React.CSSProperties = {
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontSize: '0.72rem',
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

const GRIND_SIZES = [
  { key: 'ESPRESSO', label: 'Espresso (Fine)', microns: '200–400 µm', desc: 'High extraction, 9-bar brewing' },
  { key: 'DRIP_FILTER', label: 'Drip / Filter (Medium)', microns: '600–800 µm', desc: 'V60, Chemex, standard batch brew' },
  { key: 'FRENCH_PRESS', label: 'French Press (Coarse)', microns: '1000–1400 µm', desc: 'Immersion brewing, mesh filters' },
  { key: 'TURKISH', label: 'Turkish (Extra Fine)', microns: '100–200 µm', desc: 'Flour-like powdery grind' },
  { key: 'COLD_BREW', label: 'Cold Brew (Extra Coarse)', microns: '1200–1600 µm', desc: 'Extended 16–24 hr steep' },
];

const ROAST_LEVELS = [
  { key: 'LIGHT', label: 'Light', color: '#d97706', bg: 'rgba(217,119,6,0.15)' },
  { key: 'MEDIUM_LIGHT', label: 'Medium-Light', color: '#c2410c', bg: 'rgba(194,65,12,0.15)' },
  { key: 'MEDIUM', label: 'Medium', color: '#b45309', bg: 'rgba(180,83,9,0.15)' },
  { key: 'MEDIUM_DARK', label: 'Medium-Dark', color: '#92400e', bg: 'rgba(146,64,14,0.18)' },
  { key: 'DARK', label: 'Dark', color: '#78350f', bg: 'rgba(120,53,15,0.22)' },
  { key: 'FRENCH', label: 'French / Italian', color: '#571c08', bg: 'rgba(87,28,8,0.25)' },
];

export default function GrindingPage() {
  const [activeTab, setActiveTab] = useState<'jobs' | 'roasted_stock' | 'ground_inventory'>('jobs');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [jobs, setJobs] = useState<any[]>([]);
  const [roastedStock, setRoastedStock] = useState<any[]>([]);
  const [groundInventory, setGroundInventory] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Modals state
  const [openCreate, setOpenCreate] = useState(false);
  const [openStart, setOpenStart] = useState(false);
  const [openComplete, setOpenComplete] = useState(false);
  const [openTraceability, setOpenTraceability] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected Entities
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [traceabilityData, setTraceabilityData] = useState<any>(null);

  // Create Job Form
  const [createForm, setCreateForm] = useState({
    originId: '',
    roastLevel: 'MEDIUM',
    plannedInputKg: 50,
    grindSize: 'DRIP_FILTER',
    machineId: '',
    notes: '',
  });
  const [eligibleRoastedLots, setEligibleRoastedLots] = useState<any[]>([]);
  const [lotAllocations, setLotAllocations] = useState<Record<string, number>>({});

  // Start Job Form
  const [startForm, setStartForm] = useState({
    machineId: '',
    grindSize: 'DRIP_FILTER',
    notes: '',
  });

  // Complete Job Form
  const [completeForm, setCompleteForm] = useState({
    actualInputKg: 0,
    actualOutputKg: 0,
    warehouseId: '',
    notes: '',
  });

  useEffect(() => {
    loadAll();
  }, []);

  // When origin or roast level changes during job creation, fetch eligible roasted lots
  useEffect(() => {
    if (createForm.originId && createForm.roastLevel) {
      loadEligibleRoastedLots(createForm.originId, createForm.roastLevel);
    } else {
      setEligibleRoastedLots([]);
      setLotAllocations({});
    }
  }, [createForm.originId, createForm.roastLevel]);

  async function loadAll() {
    setLoading(true);
    try {
      const [rJobs, rStats, rRoasted, rGround, rOrigins, rMachines, rWh] = await Promise.all([
        api.get('/grinding'),
        api.get('/grinding/stats'),
        api.get('/grinding/eligible-lots'),
        api.get('/inventory?type=GROUND'),
        api.get('/inventory/origins'),
        api.get('/machines'),
        api.get('/inventory/warehouses'),
      ]);

      setJobs(Array.isArray(rJobs.data?.data) ? rJobs.data.data : []);
      setStats(rStats.data?.data || null);
      setRoastedStock(Array.isArray(rRoasted.data?.data) ? rRoasted.data.data : []);
      setGroundInventory(Array.isArray(rGround.data?.data) ? rGround.data.data : []);
      setOrigins(Array.isArray(rOrigins.data?.data) ? rOrigins.data.data : []);
      setMachines((Array.isArray(rMachines.data?.data) ? rMachines.data.data : []).filter((m: any) => m.type === 'GRINDER' || m.name?.toLowerCase().includes('grind')));
      setWarehouses(Array.isArray(rWh.data?.data) ? rWh.data.data : []);
    } catch (err) {
      console.error('Failed to load grinding workspace data:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadEligibleRoastedLots(originId: string, roastLevel: string) {
    try {
      const res = await api.get(`/grinding/eligible-lots?originId=${originId}&roastLevel=${roastLevel}`);
      const lots = Array.isArray(res.data?.data) ? res.data.data : [];
      setEligibleRoastedLots(lots);
      setLotAllocations({});
    } catch (err) {
      console.error('Failed to load eligible roasted lots:', err);
      setEligibleRoastedLots([]);
    }
  }

  function handleAutoAllocateFIFO(targetKg: number) {
    let remaining = targetKg;
    const newAlloc: Record<string, number> = {};

    for (const lot of eligibleRoastedLots) {
      if (remaining <= 0) break;
      const alloc = Math.min(lot.availableWeightKg, remaining);
      if (alloc > 0) {
        newAlloc[lot.id] = alloc;
        remaining -= alloc;
      }
    }
    setLotAllocations(newAlloc);
  }

  const totalAllocatedKg = Object.values(lotAllocations).reduce((sum, v) => sum + (Number(v) || 0), 0);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (totalAllocatedKg <= 0) {
      setErrorMsg('Please allocate at least one roasted coffee lot.');
      return;
    }

    if (Math.abs(totalAllocatedKg - createForm.plannedInputKg) > 0.05) {
      setErrorMsg(`Allocated weight (${totalAllocatedKg.toFixed(1)} kg) must match planned input weight (${createForm.plannedInputKg} kg).`);
      return;
    }

    const lots = Object.entries(lotAllocations)
      .filter(([_, qty]) => Number(qty) > 0)
      .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));

    setSaving(true);
    try {
      await api.post('/grinding', {
        originId: createForm.originId,
        roastLevel: createForm.roastLevel,
        plannedInputKg: createForm.plannedInputKg,
        grindSize: createForm.grindSize,
        machineId: createForm.machineId || undefined,
        notes: createForm.notes,
        lots,
      });

      setOpenCreate(false);
      setCreateForm({
        originId: '',
        roastLevel: 'MEDIUM',
        plannedInputKg: 50,
        grindSize: 'DRIP_FILTER',
        machineId: '',
        notes: '',
      });
      setLotAllocations({});
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to create grinding job');
    } finally {
      setSaving(false);
    }
  }

  function openStartModal(job: any) {
    setSelectedJob(job);
    setStartForm({
      machineId: job.machineId || (machines[0]?.id || ''),
      grindSize: job.grindSize || 'DRIP_FILTER',
      notes: '',
    });
    setErrorMsg(null);
    setOpenStart(true);
  }

  async function handleStartJob(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/grinding/${selectedJob.id}/start`, startForm);
      setOpenStart(false);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to start grinding job');
    } finally {
      setSaving(false);
    }
  }

  function openCompleteModal(job: any) {
    setSelectedJob(job);
    const defWh = warehouses.find((w: any) => w.code === 'WH-GROUND' || w.type === 'GROUND_COFFEE');
    setCompleteForm({
      actualInputKg: job.plannedInputKg,
      actualOutputKg: Number((job.plannedInputKg * 0.985).toFixed(1)), // Estimated ~1.5% loss standard
      warehouseId: defWh?.id || (warehouses[0]?.id || ''),
      notes: '',
    });
    setErrorMsg(null);
    setOpenComplete(true);
  }

  async function handleCompleteJob(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;

    if (completeForm.actualOutputKg > completeForm.actualInputKg) {
      setErrorMsg(`Ground coffee output (${completeForm.actualOutputKg} kg) cannot exceed input (${completeForm.actualInputKg} kg). Physical grinding operations incur loss.`);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/grinding/${selectedJob.id}/complete`, completeForm);
      setOpenComplete(false);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to complete grinding job');
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelJob(job: any) {
    if (!window.confirm(`Are you sure you want to cancel grinding job ${job.jobNo}? Any reserved roasted coffee stock will be safely released.`)) {
      return;
    }
    try {
      await api.post(`/grinding/${job.id}/cancel`);
      await loadAll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel job');
    }
  }

  async function openTraceabilityModal(jobId: string) {
    try {
      const res = await api.get(`/grinding/${jobId}/traceability`);
      setTraceabilityData(res.data?.data);
      setOpenTraceability(true);
    } catch (err) {
      console.error('Failed to load traceability genealogy:', err);
      alert('Unable to load traceability record.');
    }
  }

  // Filter jobs
  const filteredJobs = jobs.filter((j) => {
    const matchStatus = statusFilter === 'ALL' || j.status === statusFilter;
    const matchSearch =
      !searchTerm ||
      j.jobNo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.coffee_origins?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.grindSize?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto', paddingBottom: '3rem' }}>
      {/* ── HEADER ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.8rem' }}>☕</span>
            <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Grinding & Ground Coffee Production
            </h1>
          </div>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Turn roasted whole beans into precision-ground coffee inventory. Enforces single-origin & single-roast controls with 5-tier traceability.
          </p>
        </div>

        <button
          onClick={() => {
            setErrorMsg(null);
            setOpenCreate(true);
          }}
          className="btn-primary"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1.25rem',
            fontWeight: 700,
            borderRadius: 8,
            boxShadow: '0 4px 14px rgba(217, 119, 6, 0.35)',
            cursor: 'pointer',
          }}
        >
          <span>➕</span>
          <span>Schedule Grinding Job</span>
        </button>
      </div>

      {/* ── KPI METRICS CARDS ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.8rem' }}>
        {/* Total Jobs */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(30,41,59,0.7) 0%, rgba(15,23,42,0.85) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', fontWeight: 700 }}>
            Grinding Jobs
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0.25rem 0' }}>
            {stats?.totalJobs || 0}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', gap: '0.6rem' }}>
            <span style={{ color: '#3b82f6' }}>● {stats?.scheduledJobs || 0} Sched</span>
            <span style={{ color: '#f59e0b' }}>● {stats?.inProgressJobs || 0} Active</span>
            <span style={{ color: '#10b981' }}>● {stats?.completedJobs || 0} Done</span>
          </div>
        </div>

        {/* Roasted Beans Used */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(180,83,9,0.12) 0%, rgba(30,41,59,0.7) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#f59e0b', fontWeight: 700 }}>
            Roasted Beans Used
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#f59e0b', margin: '0.25rem 0' }}>
            {(stats?.totalRoastedBeansUsedKg || 0).toLocaleString()} <span style={{ fontSize: '0.95rem' }}>kg</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Available in Stock: <strong>{(stats?.roastedStock?.availableKg || 0).toLocaleString()} kg</strong>
          </div>
        </div>

        {/* Ground Coffee Produced */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(168,85,247,0.12) 0%, rgba(30,41,59,0.7) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#c084fc', fontWeight: 700 }}>
            Ground Coffee Produced
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#c084fc', margin: '0.25rem 0' }}>
            {(stats?.totalGroundCoffeeProducedKg || 0).toLocaleString()} <span style={{ fontSize: '0.95rem' }}>kg</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Stored in WH-GROUND: <strong>{(stats?.groundStock?.availableKg || 0).toLocaleString()} kg</strong>
          </div>
        </div>

        {/* Average Yield & Grinding Loss */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(16,185,129,0.12) 0%, rgba(30,41,59,0.7) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#10b981', fontWeight: 700 }}>
            Grinding Yield & Loss
          </div>
          <div style={{ fontSize: '1.7rem', fontWeight: 800, color: '#10b981', margin: '0.25rem 0' }}>
            {stats?.avgGrindingYieldPercent ? `${stats.avgGrindingYieldPercent}%` : '—'}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            Total Grinding Loss: <strong style={{ color: '#ef4444' }}>{(stats?.totalGrindingLossKg || 0).toLocaleString()} kg</strong> ({stats?.avgGrindingLossPercent || 0}%)
          </div>
        </div>
      </div>

      {/* ── TABS NAVIGATION ── */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', marginBottom: '1.5rem' }}>
        <button
          onClick={() => setActiveTab('jobs')}
          style={{
            padding: '0.65rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'jobs' ? '2px solid var(--primary-color)' : '2px solid transparent',
            color: activeTab === 'jobs' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <span>📋</span>
          <span>Grinding Jobs ({jobs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('roasted_stock')}
          style={{
            padding: '0.65rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'roasted_stock' ? '2px solid var(--primary-color)' : '2px solid transparent',
            color: activeTab === 'roasted_stock' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <span>☕</span>
          <span>Available Roasted Stock ({roastedStock.length} Lots)</span>
        </button>

        <button
          onClick={() => setActiveTab('ground_inventory')}
          style={{
            padding: '0.65rem 1.25rem',
            background: 'none',
            border: 'none',
            borderBottom: activeTab === 'ground_inventory' ? '2px solid var(--primary-color)' : '2px solid transparent',
            color: activeTab === 'ground_inventory' ? 'var(--text-primary)' : 'var(--text-muted)',
            fontWeight: 700,
            fontSize: '0.88rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          <span>📦</span>
          <span>Ground Coffee Inventory ({groundInventory.length} Lots)</span>
        </button>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          TAB 1: GRINDING JOBS
         ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'jobs' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          {/* Filters Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Search job #, origin, grind size..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.25)',
                  color: 'var(--text-primary)',
                  fontSize: '0.82rem',
                  width: 260,
                }}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '0.45rem 0.85rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.25)',
                  color: 'var(--text-primary)',
                  fontSize: '0.82rem',
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>

            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Showing {filteredJobs.length} of {jobs.length} grinding jobs
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading grinding jobs...</div>
          ) : filteredJobs.length === 0 ? (
            <div style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>☕</div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>No Grinding Jobs Found</div>
              <p style={{ margin: '0.5rem 0 1.25rem', fontSize: '0.85rem' }}>
                Schedule your first production grinding run from available roasted whole bean coffee lots.
              </p>
              <button
                onClick={() => setOpenCreate(true)}
                className="btn-primary"
                style={{ padding: '0.5rem 1.2rem', fontWeight: 700, borderRadius: 6 }}
              >
                + Schedule Grinding Job
              </button>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Job No</th>
                    <th style={thStyle}>Origin</th>
                    <th style={thStyle}>Roast Level</th>
                    <th style={thStyle}>Grind Specification</th>
                    <th style={thStyle}>Input (kg)</th>
                    <th style={thStyle}>Output (kg)</th>
                    <th style={thStyle}>Yield / Loss</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Ground Output Lot</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredJobs.map((j) => {
                    const rLvl = ROAST_LEVELS.find((r) => r.key === j.roastLevel);
                    return (
                      <tr key={j.id}>
                        <td style={tdStyle}>
                          <span style={{ fontWeight: 800, color: 'var(--text-primary)' }}>{j.jobNo}</span>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {new Date(j.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: 'var(--text-primary)' }}>{j.coffee_origins?.name || '—'}</strong>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {j.grinding_job_lots?.length || 0} source lot(s)
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 4,
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              background: rLvl?.bg || 'rgba(255,255,255,0.08)',
                              color: rLvl?.color || 'var(--text-secondary)',
                            }}
                          >
                            {rLvl?.label || j.roastLevel}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <span style={{ fontWeight: 600, color: '#c084fc' }}>{j.grindSize?.replace(/_/g, ' ') || 'STANDARD'}</span>
                          {j.machines && (
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                              ⚙️ {j.machines.name}
                            </div>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: 'var(--text-primary)' }}>
                            {j.actualInputKg !== null ? j.actualInputKg : j.plannedInputKg} kg
                          </strong>
                        </td>
                        <td style={tdStyle}>
                          {j.actualOutputKg !== null ? (
                            <strong style={{ color: '#10b981' }}>{j.actualOutputKg} kg</strong>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          {j.status === 'COMPLETED' ? (
                            <div>
                              <span style={{ fontWeight: 700, color: '#10b981' }}>{j.yieldPercent}% yield</span>
                              <div style={{ fontSize: '0.72rem', color: '#ef4444' }}>
                                -{j.lossKg} kg ({j.lossPercent}%)
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>—</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <Badge status={j.status} />
                        </td>
                        <td style={tdStyle}>
                          {j.output_lot ? (
                            <span
                              style={{
                                padding: '2px 7px',
                                borderRadius: 4,
                                background: 'rgba(168,85,247,0.18)',
                                color: '#a855f7',
                                fontWeight: 700,
                                fontSize: '0.75rem',
                              }}
                            >
                              📦 {j.output_lot.lotNo}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Pending completion</span>
                          )}
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '0.4rem', alignItems: 'center' }}>
                            {j.status === 'SCHEDULED' && (
                              <button
                                onClick={() => openStartModal(j)}
                                style={{
                                  padding: '0.35rem 0.75rem',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  borderRadius: 5,
                                  background: '#f59e0b',
                                  color: '#000',
                                  border: 'none',
                                  cursor: 'pointer',
                                }}
                              >
                                ▶ Start
                              </button>
                            )}

                            {j.status === 'IN_PROGRESS' && (
                              <button
                                onClick={() => openCompleteModal(j)}
                                style={{
                                  padding: '0.35rem 0.75rem',
                                  fontSize: '0.75rem',
                                  fontWeight: 700,
                                  borderRadius: 5,
                                  background: '#10b981',
                                  color: '#fff',
                                  border: 'none',
                                  cursor: 'pointer',
                                }}
                              >
                                ✓ Complete
                              </button>
                            )}

                            <button
                              onClick={() => openTraceabilityModal(j.id)}
                              title="View 5-Tier Upstream Genealogy"
                              style={{
                                padding: '0.35rem 0.65rem',
                                fontSize: '0.75rem',
                                borderRadius: 5,
                                background: 'rgba(255,255,255,0.06)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--border-subtle)',
                                cursor: 'pointer',
                              }}
                            >
                              🔍 Lineage
                            </button>

                            {(j.status === 'SCHEDULED' || j.status === 'IN_PROGRESS') && (
                              <button
                                onClick={() => handleCancelJob(j)}
                                title="Cancel Job & Release Reservation"
                                style={{
                                  padding: '0.35rem 0.65rem',
                                  fontSize: '0.75rem',
                                  borderRadius: 5,
                                  background: 'rgba(239,68,68,0.12)',
                                  color: '#ef4444',
                                  border: '1px solid rgba(239,68,68,0.3)',
                                  cursor: 'pointer',
                                }}
                              >
                                ✕
                              </button>
                            )}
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
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          TAB 2: AVAILABLE ROASTED STOCK
         ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'roasted_stock' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)', fontWeight: 700 }}>
                Roasted Coffee Lots Eligible for Grinding
              </h3>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                These whole bean lots have completed roasting and are stored in roasted warehouses ready for grinding.
              </p>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Total Active Roasted Lots: <strong>{roastedStock.length}</strong>
            </div>
          </div>

          {roastedStock.length === 0 ? (
            <div style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🌰</div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>No Roasted Stock Available</div>
              <p style={{ margin: '0.5rem 0 1.25rem', fontSize: '0.85rem' }}>
                Complete a roasting batch first to produce roasted coffee inventory lots.
              </p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Roasted Lot No</th>
                    <th style={thStyle}>Origin</th>
                    <th style={thStyle}>Roast Level</th>
                    <th style={thStyle}>Roasting Batch</th>
                    <th style={thStyle}>Warehouse</th>
                    <th style={thStyle}>Total Weight</th>
                    <th style={thStyle}>Reserved</th>
                    <th style={thStyle}>Available for Grinding</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {roastedStock.map((lot) => {
                    const rLvl = ROAST_LEVELS.find((r) => r.key === lot.roastLevel);
                    return (
                      <tr key={lot.id}>
                        <td style={tdStyle}>
                          <span style={{ fontWeight: 800, color: 'var(--text-primary)' }}>{lot.lotNo}</span>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {new Date(lot.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: 'var(--text-primary)' }}>{lot.coffee_origins?.name || '—'}</strong>
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 4,
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              background: rLvl?.bg || 'rgba(255,255,255,0.08)',
                              color: rLvl?.color || 'var(--text-secondary)',
                            }}
                          >
                            {rLvl?.label || lot.roastLevel}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          {lot.roasting_batch_output ? (
                            <span style={{ color: '#f59e0b', fontWeight: 600 }}>
                              🔥 {lot.roasting_batch_output.batchNo}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Opening stock</span>
                          )}
                        </td>
                        <td style={tdStyle}>{lot.warehouses?.name || 'Roasted Store'}</td>
                        <td style={tdStyle}>{lot.totalWeightKg} kg</td>
                        <td style={tdStyle}>
                          {lot.reservedWeightKg > 0 ? (
                            <span style={{ color: '#f59e0b', fontWeight: 700 }}>{lot.reservedWeightKg} kg</span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>0 kg</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: '#10b981', fontSize: '0.9rem' }}>{lot.availableWeightKg} kg</strong>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          <button
                            onClick={() => {
                              setCreateForm({
                                originId: lot.originId,
                                roastLevel: lot.roastLevel || 'MEDIUM',
                                plannedInputKg: Math.min(lot.availableWeightKg, 50),
                                grindSize: 'DRIP_FILTER',
                                machineId: '',
                                notes: '',
                              });
                              setLotAllocations({ [lot.id]: Math.min(lot.availableWeightKg, 50) });
                              setOpenCreate(true);
                            }}
                            className="btn-primary"
                            style={{
                              padding: '0.35rem 0.75rem',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              borderRadius: 5,
                              cursor: 'pointer',
                            }}
                          >
                            ☕ Grind This Lot
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          TAB 3: GROUND COFFEE INVENTORY
         ══════════════════════════════════════════════════════════════════════ */}
      {activeTab === 'ground_inventory' && (
        <div className="card" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.2rem', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--text-primary)', fontWeight: 700 }}>
                Ground Coffee Inventory (WH-GROUND)
              </h3>
              <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Fully processed ground coffee lots registered in Ground Coffee Warehouse, ready for future packaging or dispatch.
              </p>
            </div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Active Ground Lots: <strong>{groundInventory.length}</strong>
            </div>
          </div>

          {groundInventory.length === 0 ? (
            <div style={{ padding: '3.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>📦</div>
              <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>No Ground Coffee in Inventory</div>
              <p style={{ margin: '0.5rem 0 1.25rem', fontSize: '0.85rem' }}>
                Complete a grinding production run to register ground coffee lots.
              </p>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Ground Lot No</th>
                    <th style={thStyle}>Origin</th>
                    <th style={thStyle}>Roast Level</th>
                    <th style={thStyle}>Warehouse</th>
                    <th style={thStyle}>Available Weight</th>
                    <th style={thStyle}>Total Weight</th>
                    <th style={thStyle}>Source Grinding Job</th>
                    <th style={thStyle}>Registered At</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Lineage</th>
                  </tr>
                </thead>
                <tbody>
                  {groundInventory.map((lot) => {
                    const rLvl = ROAST_LEVELS.find((r) => r.key === lot.roastLevel);
                    return (
                      <tr key={lot.id}>
                        <td style={tdStyle}>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: 4,
                              background: 'rgba(168,85,247,0.18)',
                              color: '#c084fc',
                              fontWeight: 800,
                              fontSize: '0.8rem',
                            }}
                          >
                            📦 {lot.lotNo}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: 'var(--text-primary)' }}>{lot.coffee_origins?.name || '—'}</strong>
                        </td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              padding: '2px 8px',
                              borderRadius: 4,
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              background: rLvl?.bg || 'rgba(255,255,255,0.08)',
                              color: rLvl?.color || 'var(--text-secondary)',
                            }}
                          >
                            {rLvl?.label || lot.roastLevel}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <span style={{ color: '#38bdf8', fontWeight: 600 }}>
                            🏢 {lot.warehouses?.name || 'Ground Coffee Store'}
                          </span>
                        </td>
                        <td style={tdStyle}>
                          <strong style={{ color: '#10b981', fontSize: '0.9rem' }}>{lot.availableWeightKg} kg</strong>
                        </td>
                        <td style={tdStyle}>{lot.totalWeightKg} kg</td>
                        <td style={tdStyle}>
                          {lot.grinding_output ? (
                            <span style={{ color: '#c084fc', fontWeight: 600 }}>
                              ☕ {lot.grinding_output.jobNo} ({lot.grinding_output.grindSize || 'DRIP'})
                            </span>
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>Initial ground batch</span>
                          )}
                        </td>
                        <td style={tdStyle}>
                          {new Date(lot.createdAt).toLocaleDateString()}
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          {lot.grinding_output?.id ? (
                            <button
                              onClick={() => openTraceabilityModal(lot.grinding_output.id)}
                              style={{
                                padding: '0.35rem 0.65rem',
                                fontSize: '0.75rem',
                                borderRadius: 5,
                                background: 'rgba(255,255,255,0.06)',
                                color: 'var(--text-secondary)',
                                border: '1px solid var(--border-subtle)',
                                cursor: 'pointer',
                              }}
                            >
                              🔍 View Lineage
                            </button>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Direct entry</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 1: SCHEDULE GRINDING JOB
         ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        open={openCreate}
        onClose={() => setOpenCreate(false)}
        title="Schedule Grinding Production Job"
        icon="☕"
        maxWidth={780}
      >
        <form onSubmit={handleCreateJob}>
          {errorMsg && (
            <div
              style={{
                padding: '0.75rem 1rem',
                borderRadius: 6,
                background: 'rgba(239,68,68,0.15)',
                border: '1px solid rgba(239,68,68,0.3)',
                color: '#ef4444',
                fontSize: '0.83rem',
                marginBottom: '1rem',
              }}
            >
              ⚠️ {errorMsg}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            {/* Origin Selection */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Coffee Origin <span style={{ color: '#ef4444' }}>*</span> (Single Origin Only)
              </label>
              <select
                value={createForm.originId}
                onChange={(e) => setCreateForm({ ...createForm, originId: e.target.value })}
                required
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              >
                <option value="">Select Coffee Origin...</option>
                {origins.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.region})
                  </option>
                ))}
              </select>
            </div>

            {/* Roast Level Selection */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Roast Level <span style={{ color: '#ef4444' }}>*</span> (Same Roast Level Only)
              </label>
              <select
                value={createForm.roastLevel}
                onChange={(e) => setCreateForm({ ...createForm, roastLevel: e.target.value })}
                required
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              >
                {ROAST_LEVELS.map((r) => (
                  <option key={r.key} value={r.key}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            {/* Planned Input Weight */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Planned Input Weight (kg) <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="number"
                min={1}
                step={0.5}
                value={createForm.plannedInputKg}
                onChange={(e) => setCreateForm({ ...createForm, plannedInputKg: Number(e.target.value) })}
                required
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            {/* Grind Size Specification */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Target Grind Size / Profile <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <select
                value={createForm.grindSize}
                onChange={(e) => setCreateForm({ ...createForm, grindSize: e.target.value })}
                required
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              >
                {GRIND_SIZES.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label} ({g.microns})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.25rem' }}>
            {/* Machine Selection */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Grinder Equipment
              </label>
              <select
                value={createForm.machineId}
                onChange={(e) => setCreateForm({ ...createForm, machineId: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              >
                <option value="">Auto-Assign / Default Grinder</option>
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.model || 'Commercial Grinder'})
                  </option>
                ))}
              </select>
            </div>

            {/* Notes */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Production Notes & Instructions
              </label>
              <input
                type="text"
                placeholder="e.g. Set burrs to notch #3.5, check moisture"
                value={createForm.notes}
                onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })}
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>
          </div>

          {/* ── SOURCE ROASTED LOTS ALLOCATION TABLE ── */}
          <div style={{ marginBottom: '1.25rem', border: '1px solid var(--border-subtle)', borderRadius: 8, padding: '1rem', background: 'rgba(0,0,0,0.2)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
              <div>
                <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                  Allocate Roasted Whole Bean Lots ({createForm.roastLevel})
                </strong>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Only lots matching the selected origin and roast level are shown. Stock is reserved atomically.
                </div>
              </div>

              {eligibleRoastedLots.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleAutoAllocateFIFO(createForm.plannedInputKg)}
                  style={{
                    padding: '0.3rem 0.75rem',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    borderRadius: 5,
                    background: 'rgba(217, 119, 6, 0.2)',
                    color: '#f59e0b',
                    border: '1px solid rgba(217, 119, 6, 0.4)',
                    cursor: 'pointer',
                  }}
                >
                  ⚡ Auto-Allocate FIFO
                </button>
              )}
            </div>

            {!createForm.originId ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.83rem' }}>
                Please select a coffee origin above to view eligible roasted lots.
              </div>
            ) : eligibleRoastedLots.length === 0 ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: '#f59e0b', fontSize: '0.83rem' }}>
                ⚠️ No roasted lots found for this origin and roast level with available stock.
              </div>
            ) : (
              <div style={{ maxHeight: 220, overflowY: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Lot Number</th>
                      <th style={thStyle}>Roast Batch</th>
                      <th style={thStyle}>Warehouse</th>
                      <th style={thStyle}>Available</th>
                      <th style={{ ...thStyle, width: 140 }}>Allocate (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eligibleRoastedLots.map((lot) => {
                      const currentAlloc = lotAllocations[lot.id] || 0;
                      return (
                        <tr key={lot.id}>
                          <td style={tdStyle}>
                            <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{lot.lotNo}</span>
                          </td>
                          <td style={tdStyle}>
                            <span style={{ color: '#f59e0b' }}>
                              {lot.roasting_batch_output?.batchNo || 'Batch N/A'}
                            </span>
                          </td>
                          <td style={tdStyle}>{lot.warehouses?.name || 'Roasted Store'}</td>
                          <td style={tdStyle}>
                            <strong style={{ color: '#10b981' }}>{lot.availableWeightKg} kg</strong>
                          </td>
                          <td style={tdStyle}>
                            <input
                              type="number"
                              min={0}
                              max={lot.availableWeightKg}
                              step={0.5}
                              value={currentAlloc || ''}
                              placeholder="0"
                              onChange={(e) => {
                                const val = Number(e.target.value) || 0;
                                setLotAllocations({
                                  ...lotAllocations,
                                  [lot.id]: Math.min(val, lot.availableWeightKg),
                                });
                              }}
                              style={{
                                width: '100%',
                                padding: '0.4rem',
                                borderRadius: 5,
                                border: currentAlloc > 0 ? '1px solid #10b981' : '1px solid var(--border-subtle)',
                                background: currentAlloc > 0 ? 'rgba(16,185,129,0.1)' : 'rgba(0,0,0,0.3)',
                                color: 'var(--text-primary)',
                                fontSize: '0.85rem',
                                fontWeight: 700,
                              }}
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Allocation summary footer */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '0.75rem',
                borderTop: '1px solid var(--border-subtle)',
                marginTop: '0.75rem',
                fontSize: '0.83rem',
              }}
            >
              <div>
                Total Allocated:{' '}
                <strong
                  style={{
                    color: totalAllocatedKg === createForm.plannedInputKg ? '#10b981' : '#f59e0b',
                  }}
                >
                  {totalAllocatedKg.toFixed(1)} / {createForm.plannedInputKg} kg
                </strong>
              </div>
              {totalAllocatedKg !== createForm.plannedInputKg && (
                <div style={{ color: '#f59e0b', fontSize: '0.78rem' }}>
                  {totalAllocatedKg < createForm.plannedInputKg
                    ? `Allocate ${(createForm.plannedInputKg - totalAllocatedKg).toFixed(1)} kg more`
                    : `Reduce ${(totalAllocatedKg - createForm.plannedInputKg).toFixed(1)} kg`}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setOpenCreate(false)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: 6,
                background: 'rgba(255,255,255,0.08)',
                color: 'var(--text-secondary)',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || totalAllocatedKg !== createForm.plannedInputKg}
              className="btn-primary"
              style={{
                padding: '0.55rem 1.4rem',
                borderRadius: 6,
                fontWeight: 700,
                cursor: saving || totalAllocatedKg !== createForm.plannedInputKg ? 'not-allowed' : 'pointer',
                opacity: saving || totalAllocatedKg !== createForm.plannedInputKg ? 0.6 : 1,
              }}
            >
              {saving ? 'Scheduling & Reserving Stock...' : 'Confirm Grinding Job'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 2: START GRINDING JOB
         ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        open={openStart}
        onClose={() => setOpenStart(false)}
        title={`Start Grinding Job: ${selectedJob?.jobNo}`}
        icon="▶"
        maxWidth={520}
      >
        <form onSubmit={handleStartJob}>
          {errorMsg && (
            <div style={{ padding: '0.75rem', borderRadius: 6, background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: '0.83rem', marginBottom: '1rem' }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div style={{ marginBottom: '1rem', padding: '0.85rem', borderRadius: 6, background: 'rgba(0,0,0,0.25)', fontSize: '0.83rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: 'var(--text-muted)' }}>Origin:</span>
              <strong>{selectedJob?.coffee_origins?.name}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <span style={{ color: 'var(--text-muted)' }}>Roast Level:</span>
              <strong>{selectedJob?.roastLevel}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-muted)' }}>Planned Input:</span>
              <strong style={{ color: '#f59e0b' }}>{selectedJob?.plannedInputKg} kg</strong>
            </div>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
              Grinder Equipment
            </label>
            <select
              value={startForm.machineId}
              onChange={(e) => setStartForm({ ...startForm, machineId: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.3)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
              }}
            >
              <option value="">Select Grinder...</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.model || 'Standard'})
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
              Confirm Grind Size Profile
            </label>
            <select
              value={startForm.grindSize}
              onChange={(e) => setStartForm({ ...startForm, grindSize: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.3)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
              }}
            >
              {GRIND_SIZES.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label} ({g.microns})
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
              Operator Run Notes
            </label>
            <input
              type="text"
              placeholder="e.g. Grinding started, hopper filled, burrs clean"
              value={startForm.notes}
              onChange={(e) => setStartForm({ ...startForm, notes: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.3)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setOpenStart(false)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: 6,
                background: 'rgba(255,255,255,0.08)',
                color: 'var(--text-secondary)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                padding: '0.55rem 1.3rem',
                borderRadius: 6,
                background: '#f59e0b',
                color: '#000',
                fontWeight: 700,
                border: 'none',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Starting Run...' : 'Start Grinding Run'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 3: COMPLETE GRINDING JOB
         ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        open={openComplete}
        onClose={() => setOpenComplete(false)}
        title={`Complete Grinding Run: ${selectedJob?.jobNo}`}
        icon="✓"
        maxWidth={580}
      >
        <form onSubmit={handleCompleteJob}>
          {errorMsg && (
            <div style={{ padding: '0.75rem', borderRadius: 6, background: 'rgba(239,68,68,0.15)', color: '#ef4444', fontSize: '0.83rem', marginBottom: '1rem' }}>
              ⚠️ {errorMsg}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            {/* Actual Input */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Actual Roasted Input (kg) <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                value={completeForm.actualInputKg}
                onChange={(e) => setCompleteForm({ ...completeForm, actualInputKg: Number(e.target.value) })}
                required
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                }}
              />
            </div>

            {/* Actual Ground Output */}
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
                Actual Ground Output (kg) <span style={{ color: '#ef4444' }}>*</span>
              </label>
              <input
                type="number"
                step={0.1}
                min={0.1}
                max={completeForm.actualInputKg}
                value={completeForm.actualOutputKg}
                onChange={(e) => setCompleteForm({ ...completeForm, actualOutputKg: Number(e.target.value) })}
                required
                style={{
                  width: '100%',
                  padding: '0.55rem',
                  borderRadius: 6,
                  border: completeForm.actualOutputKg > completeForm.actualInputKg ? '1px solid #ef4444' : '1px solid var(--border-subtle)',
                  background: 'rgba(0,0,0,0.3)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                }}
              />
            </div>
          </div>

          {/* Real-time Yield & Loss Calculator Box */}
          {completeForm.actualInputKg > 0 && completeForm.actualOutputKg > 0 && (
            <div
              style={{
                marginBottom: '1rem',
                padding: '0.85rem 1rem',
                borderRadius: 6,
                background:
                  completeForm.actualOutputKg > completeForm.actualInputKg
                    ? 'rgba(239,68,68,0.15)'
                    : 'rgba(16,185,129,0.12)',
                border:
                  completeForm.actualOutputKg > completeForm.actualInputKg
                    ? '1px solid rgba(239,68,68,0.3)'
                    : '1px solid rgba(16,185,129,0.25)',
              }}
            >
              {completeForm.actualOutputKg > completeForm.actualInputKg ? (
                <div style={{ color: '#ef4444', fontSize: '0.82rem', fontWeight: 600 }}>
                  ⚠️ Physical Error: Ground output weight ({completeForm.actualOutputKg} kg) exceeds roasted input weight ({completeForm.actualInputKg} kg). Grinding operations inherently experience retention, fines loss, and chaff separation.
                </div>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Grinding Yield:</span>
                    <strong style={{ marginLeft: 6, color: '#10b981', fontSize: '1rem' }}>
                      {((completeForm.actualOutputKg / completeForm.actualInputKg) * 100).toFixed(2)}%
                    </strong>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Grinding Loss:</span>
                    <strong style={{ marginLeft: 6, color: '#ef4444', fontSize: '0.95rem' }}>
                      {(completeForm.actualInputKg - completeForm.actualOutputKg).toFixed(2)} kg (
                      {(
                        ((completeForm.actualInputKg - completeForm.actualOutputKg) /
                          completeForm.actualInputKg) *
                        100
                      ).toFixed(2)}
                      %)
                    </strong>
                  </div>
                </div>
              )}
            </div>
          )}

          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
              Destination Ground Coffee Warehouse
            </label>
            <select
              value={completeForm.warehouseId}
              onChange={(e) => setCompleteForm({ ...completeForm, warehouseId: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.3)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
              }}
            >
              {warehouses.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: '1.25rem' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 4 }}>
              Completion Notes & Grind Quality
            </label>
            <input
              type="text"
              placeholder="e.g. Consistent particle size distribution, zero clumps"
              value={completeForm.notes}
              onChange={(e) => setCompleteForm({ ...completeForm, notes: e.target.value })}
              style={{
                width: '100%',
                padding: '0.55rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'rgba(0,0,0,0.3)',
                color: 'var(--text-primary)',
                fontSize: '0.85rem',
              }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button
              type="button"
              onClick={() => setOpenComplete(false)}
              style={{
                padding: '0.55rem 1.1rem',
                borderRadius: 6,
                background: 'rgba(255,255,255,0.08)',
                color: 'var(--text-secondary)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || completeForm.actualOutputKg > completeForm.actualInputKg}
              className="btn-primary"
              style={{
                padding: '0.55rem 1.4rem',
                borderRadius: 6,
                fontWeight: 700,
                cursor: saving || completeForm.actualOutputKg > completeForm.actualInputKg ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Completing Run & Registering Stock...' : 'Complete & Register Ground Coffee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ══════════════════════════════════════════════════════════════════════
          MODAL 4: 5-TIER TRACEABILITY LINEAGE
         ══════════════════════════════════════════════════════════════════════ */}
      <Modal
        open={openTraceability}
        onClose={() => setOpenTraceability(false)}
        title="5-Tier Production Traceability Genealogy"
        icon="🔍"
        maxWidth={840}
      >
        {traceabilityData ? (
          <div>
            <div style={{ marginBottom: '1.2rem', padding: '0.85rem 1rem', borderRadius: 8, background: 'rgba(0,0,0,0.25)', border: '1px solid var(--border-subtle)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Grinding Job</span>
                  <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                    {traceabilityData.grindingJob.jobNo}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Origin & Roast</span>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f59e0b' }}>
                    {traceabilityData.grindingJob.origin} — {traceabilityData.grindingJob.roastLevel}
                  </div>
                </div>
              </div>
            </div>

            {/* VISUAL 5-TIER TREE */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Tier 5: Output Ground Coffee Lot */}
              <div style={{ padding: '1rem', borderRadius: 8, background: 'rgba(168,85,247,0.12)', border: '1px solid rgba(168,85,247,0.3)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#c084fc', textTransform: 'uppercase', marginBottom: 4 }}>
                  Tier 5: Produced Ground Coffee Lot
                </div>
                {traceabilityData.groundOutputLot ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <strong style={{ fontSize: '1rem', color: '#c084fc' }}>
                        📦 {traceabilityData.groundOutputLot.lotNo}
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Warehouse: {traceabilityData.groundOutputLot.warehouse}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong style={{ fontSize: '1rem', color: '#10b981' }}>
                        {traceabilityData.groundOutputLot.totalWeightKg} kg
                      </strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Available: {traceabilityData.groundOutputLot.availableWeightKg} kg
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Job in progress — Output lot will be registered upon completion.</div>
                )}
              </div>

              {/* Tier 4: Grinding Operation */}
              <div style={{ padding: '1rem', borderRadius: 8, background: 'rgba(59,130,246,0.1)', border: '1px solid rgba(59,130,246,0.25)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#60a5fa', textTransform: 'uppercase', marginBottom: 4 }}>
                  Tier 4: Grinding Production Parameters
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.5rem', fontSize: '0.82rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Grind Size:</span>{' '}
                    <strong>{traceabilityData.grindingJob.grindSize}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Machine:</span>{' '}
                    <strong>{traceabilityData.grindingJob.machine || 'Standard Grinder'}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Yield:</span>{' '}
                    <strong style={{ color: '#10b981' }}>{traceabilityData.grindingJob.yieldPercent || '—'}%</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>Loss:</span>{' '}
                    <strong style={{ color: '#ef4444' }}>{traceabilityData.grindingJob.lossKg || 0} kg</strong>
                  </div>
                </div>
              </div>

              {/* Tier 3: Source Roasted Lots & Tier 2: Roasting Batches */}
              <div style={{ padding: '1rem', borderRadius: 8, background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#f59e0b', textTransform: 'uppercase', marginBottom: 8 }}>
                  Tiers 3 & 2: Source Roasted Coffee Lots & Roasting Batches
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {traceabilityData.sourceLotsTraceability.map((st: any, idx: number) => (
                    <div key={idx} style={{ padding: '0.75rem', borderRadius: 6, background: 'rgba(0,0,0,0.3)', border: '1px solid rgba(255,255,255,0.05)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <div>
                          <strong style={{ color: '#f59e0b' }}>🌰 {st.roastedLot.lotNo}</strong>
                          <span style={{ marginLeft: 8, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            ({st.roastedLot.origin} • {st.roastedLot.roastLevel})
                          </span>
                        </div>
                        <div style={{ fontSize: '0.82rem' }}>
                          Consumed: <strong>{st.consumedInGrindKg || st.allocatedToGrindKg} kg</strong>
                        </div>
                      </div>

                      {st.roastingBatch && (
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                          🔥 Roasting Batch: <strong>{st.roastingBatch.batchNo}</strong> (Input: {st.roastingBatch.greenInputKg} kg green → Output: {st.roastingBatch.roastedOutputKg} kg roasted, Yield: {st.roastingBatch.yieldPercent}%)
                        </div>
                      )}

                      {/* Tier 1: Green Coffee Lineage & Supplier */}
                      <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px dashed rgba(255,255,255,0.08)' }}>
                        <div style={{ fontSize: '0.7rem', color: '#10b981', fontWeight: 700, textTransform: 'uppercase', marginBottom: 3 }}>
                          Tier 1: Green Coffee Receiving & Sourcing
                        </div>
                        {st.greenLots?.length > 0 ? (
                          st.greenLots.map((g: any, gIdx: number) => (
                            <div key={gIdx} style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                              <span>🌿 Lot: <strong>{g.greenLotNo}</strong> {g.grade && `(${g.grade})`}</span>
                              <span>🤝 Supplier: <strong>{g.supplier?.name || 'Direct Farm'}</strong></span>
                              <span>PO: <strong>{g.purchaseOrderNo || 'N/A'}</strong></span>
                              <span>GRN: <strong>{g.grnNumber || 'Accepted'}</strong></span>
                            </div>
                          ))
                        ) : (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Direct inventory lot entry without recorded green batch link.
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading lineage tree...</div>
        )}
      </Modal>
    </div>
  );
}

