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

const ROAST_LEVELS = [
  { key: 'LIGHT', label: 'Light', color: '#d97706', bg: 'rgba(217,119,6,0.15)' },
  { key: 'MEDIUM_LIGHT', label: 'Medium-Light', color: '#c2410c', bg: 'rgba(194,65,12,0.15)' },
  { key: 'MEDIUM', label: 'Medium', color: '#b45309', bg: 'rgba(180,83,9,0.15)' },
  { key: 'MEDIUM_DARK', label: 'Medium-Dark', color: '#92400e', bg: 'rgba(146,64,14,0.18)' },
  { key: 'DARK', label: 'Dark', color: '#78350f', bg: 'rgba(120,53,15,0.22)' },
  { key: 'FRENCH', label: 'French / Italian', color: '#571c08', bg: 'rgba(87,28,8,0.25)' },
];

export default function PackagingPage() {
  const [activeTab, setActiveTab] = useState<'jobs' | 'bulk_stock' | 'finished_goods' | 'materials'>('jobs');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [formFilter, setFormFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [jobs, setJobs] = useState<any[]>([]);
  const [bulkStock, setBulkStock] = useState<any[]>([]);
  const [finishedGoods, setFinishedGoods] = useState<any[]>([]);
  const [materials, setMaterials] = useState<any[]>([]);
  const [packageSizes, setPackageSizes] = useState<any[]>([]);
  const [origins, setOrigins] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Modals state
  const [openCreate, setOpenCreate] = useState(false);
  const [openStart, setOpenStart] = useState(false);
  const [openComplete, setOpenComplete] = useState(false);
  const [openReplenish, setOpenReplenish] = useState(false);
  const [openTraceability, setOpenTraceability] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Selected Entities
  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [selectedMaterial, setSelectedMaterial] = useState<any>(null);
  const [traceabilityData, setTraceabilityData] = useState<any>(null);

  // Create Job Form
  const [createForm, setCreateForm] = useState({
    productForm: 'WHOLE_BEAN' as 'WHOLE_BEAN' | 'GROUND',
    originId: '',
    roastLevel: 'MEDIUM',
    packageSizeId: '',
    materialId: '',
    plannedQuantity: 50,
    notes: '',
  });
  const [eligibleBulkLots, setEligibleBulkLots] = useState<any[]>([]);
  const [lotAllocations, setLotAllocations] = useState<Record<string, number>>({});

  // Start Job Form
  const [startForm, setStartForm] = useState({
    notes: '',
  });

  // Complete Job Form
  const [completeForm, setCompleteForm] = useState({
    actualQuantity: 50,
    damagedPackages: 0,
    actualCoffeeConsumedKg: 50,
    warehouseId: '',
    notes: '',
  });

  // Replenish Material Form
  const [replenishForm, setReplenishForm] = useState({
    materialId: '',
    quantity: 1000,
    unitCost: 0,
    notes: '',
  });

  useEffect(() => {
    loadAll();
  }, []);

  // When form, origin, or roast level changes, fetch eligible bulk lots
  useEffect(() => {
    if (createForm.originId && createForm.roastLevel) {
      loadEligibleBulkLots(createForm.productForm, createForm.originId, createForm.roastLevel);
    } else {
      setEligibleBulkLots([]);
      setLotAllocations({});
    }
  }, [createForm.productForm, createForm.originId, createForm.roastLevel]);

  async function loadAll() {
    setLoading(true);
    try {
      const [rJobs, rStats, rSizes, rMats, rRoasted, rGround, rPacked, rOrigins, rWh] = await Promise.all([
        api.get('/packaging'),
        api.get('/packaging/stats'),
        api.get('/packaging/package-sizes'),
        api.get('/packaging/materials'),
        api.get('/inventory?type=ROASTED'),
        api.get('/inventory?type=GROUND'),
        api.get('/inventory?type=PACKED'),
        api.get('/inventory/origins'),
        api.get('/inventory/warehouses'),
      ]);

      const jobsList = Array.isArray(rJobs.data?.data) ? rJobs.data.data : [];
      setJobs(jobsList);
      setStats(rStats.data?.data || null);

      const sizesList = Array.isArray(rSizes.data?.data) ? rSizes.data.data : [];
      setPackageSizes(sizesList);
      if (sizesList.length > 0 && !createForm.packageSizeId) {
        setCreateForm((p) => ({ ...p, packageSizeId: sizesList[0].id }));
      }

      const matsList = Array.isArray(rMats.data?.data) ? rMats.data.data : [];
      setMaterials(matsList);
      if (matsList.length > 0 && !createForm.materialId) {
        setCreateForm((p) => ({ ...p, materialId: matsList[0].id }));
      }

      // Merge roasted and ground for bulk inventory tab
      const roastedList = Array.isArray(rRoasted.data?.data) ? rRoasted.data.data : [];
      const groundList = Array.isArray(rGround.data?.data) ? rGround.data.data : [];
      setBulkStock([...roastedList, ...groundList]);

      setFinishedGoods(Array.isArray(rPacked.data?.data) ? rPacked.data.data : []);

      const originsList = Array.isArray(rOrigins.data?.data) ? rOrigins.data.data : [];
      setOrigins(originsList);
      if (originsList.length > 0 && !createForm.originId) {
        setCreateForm((p) => ({ ...p, originId: originsList[0].id }));
      }

      setWarehouses(Array.isArray(rWh.data?.data) ? rWh.data.data : []);
    } catch (err) {
      console.error('Failed to load packaging operations data:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadEligibleBulkLots(productForm: 'WHOLE_BEAN' | 'GROUND', originId: string, roastLevel: string) {
    try {
      const res = await api.get('/packaging/eligible-bulk-lots', {
        params: { productForm, originId, roastLevel },
      });
      const lots = Array.isArray(res.data?.data) ? res.data.data : [];
      setEligibleBulkLots(lots);
      autoAllocateFIFO(lots, createForm.plannedQuantity, createForm.packageSizeId);
    } catch (err) {
      console.error('Failed to load eligible bulk lots:', err);
      setEligibleBulkLots([]);
      setLotAllocations({});
    }
  }

  function getPackageWeight(sizeId: string): number {
    const s = packageSizes.find((p) => p.id === sizeId);
    return s?.weightKg || 1.0;
  }

  function autoAllocateFIFO(lots: any[], plannedBags: number, sizeId: string) {
    const pkgWeight = getPackageWeight(sizeId);
    let neededKg = Number((plannedBags * pkgWeight).toFixed(2));
    const allocations: Record<string, number> = {};

    for (const lot of lots) {
      if (neededKg <= 0) break;
      const avail = lot.availableWeightKg || 0;
      if (avail > 0) {
        const alloc = Math.min(avail, neededKg);
        allocations[lot.id] = Number(alloc.toFixed(2));
        neededKg = Number((neededKg - alloc).toFixed(2));
      }
    }
    setLotAllocations(allocations);
  }

  const selectedPkgSize = packageSizes.find((p) => p.id === createForm.packageSizeId);
  const pkgWeightKg = selectedPkgSize?.weightKg || 1.0;
  const expectedCoffeeWeightKg = Number((createForm.plannedQuantity * pkgWeightKg).toFixed(2));
  const totalAllocatedKg = Number(Object.values(lotAllocations).reduce((sum, v) => sum + (Number(v) || 0), 0).toFixed(2));
  const selectedMaterialItem = materials.find((m) => m.id === createForm.materialId);

  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (createForm.plannedQuantity <= 0) {
      setErrorMsg('Planned quantity must be at least 1 package.');
      return;
    }

    if (totalAllocatedKg < expectedCoffeeWeightKg) {
      setErrorMsg(
        `Insufficient bulk coffee allocated: Required ${expectedCoffeeWeightKg} kg (${createForm.plannedQuantity} × ${selectedPkgSize?.name || '1kg'}), but only allocated ${totalAllocatedKg} kg.`,
      );
      return;
    }

    if (selectedMaterialItem && selectedMaterialItem.stockQty < createForm.plannedQuantity) {
      setErrorMsg(
        `Insufficient packaging material stock: ${selectedMaterialItem.name} has only ${selectedMaterialItem.stockQty} bags available (need ${createForm.plannedQuantity}).`,
      );
      return;
    }

    const lots = Object.entries(lotAllocations)
      .filter(([_, qty]) => Number(qty) > 0)
      .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));

    if (lots.length === 0) {
      setErrorMsg('Please allocate bulk coffee from at least one eligible lot.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/packaging', {
        productForm: createForm.productForm,
        originId: createForm.originId,
        roastLevel: createForm.roastLevel,
        packageSizeId: createForm.packageSizeId,
        materialId: createForm.materialId,
        plannedQuantity: Number(createForm.plannedQuantity),
        notes: createForm.notes || undefined,
        lots,
      });

      setOpenCreate(false);
      setLotAllocations({});
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to create packaging job');
    } finally {
      setSaving(false);
    }
  }

  function openStartModal(job: any) {
    setSelectedJob(job);
    setStartForm({ notes: '' });
    setErrorMsg(null);
    setOpenStart(true);
  }

  async function handleStartJob(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/packaging/${selectedJob.id}/start`, startForm);
      setOpenStart(false);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to start packaging job');
    } finally {
      setSaving(false);
    }
  }

  function openCompleteModal(job: any) {
    setSelectedJob(job);
    const defWh = warehouses.find((w: any) => w.code === 'WH-FINISHED' || w.type === 'FINISHED_GOODS');
    const plannedWeight = job.plannedWeightKg || (job.plannedQuantity * (job.package_sizes?.weightKg || 1.0));

    setCompleteForm({
      actualQuantity: job.plannedQuantity || 1,
      damagedPackages: 0,
      actualCoffeeConsumedKg: plannedWeight,
      warehouseId: defWh?.id || (warehouses[0]?.id || ''),
      notes: '',
    });
    setErrorMsg(null);
    setOpenComplete(true);
  }

  async function handleCompleteJob(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;

    const unitWeight = selectedJob.package_sizes?.weightKg || 1.0;
    const packagedWeight = Number((completeForm.actualQuantity * unitWeight).toFixed(2));

    if (packagedWeight > completeForm.actualCoffeeConsumedKg) {
      setErrorMsg(
        `Physical mass violation: Packaged coffee output (${packagedWeight} kg = ${completeForm.actualQuantity} × ${unitWeight} kg) cannot exceed bulk coffee consumed (${completeForm.actualCoffeeConsumedKg} kg). Packaging operations cannot generate coffee mass out of thin air.`,
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await api.put(`/packaging/${selectedJob.id}/complete`, {
        actualQuantity: Number(completeForm.actualQuantity),
        damagedPackages: Number(completeForm.damagedPackages) || 0,
        actualCoffeeConsumedKg: Number(completeForm.actualCoffeeConsumedKg),
        warehouseId: completeForm.warehouseId || undefined,
        notes: completeForm.notes || undefined,
      });

      setOpenComplete(false);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to complete packaging job');
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelJob(job: any) {
    if (!window.confirm(`Are you sure you want to cancel packaging job ${job.jobNo}? Any reserved bulk coffee stock will be safely released back to available inventory.`)) {
      return;
    }
    try {
      await api.post(`/packaging/${job.id}/cancel`);
      await loadAll();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to cancel job');
    }
  }

  function openReplenishModal(mat: any) {
    setSelectedMaterial(mat);
    setReplenishForm({
      materialId: mat.id,
      quantity: 1000,
      unitCost: mat.unitCost || 0,
      notes: '',
    });
    setErrorMsg(null);
    setOpenReplenish(true);
  }

  async function handleReplenishMaterial(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMaterial) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      await api.post(`/packaging/materials/${selectedMaterial.id}/replenish`, {
        quantity: Number(replenishForm.quantity),
        unitCost: Number(replenishForm.unitCost) || undefined,
        notes: replenishForm.notes || undefined,
      });
      setOpenReplenish(false);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err.response?.data?.message || 'Failed to replenish material');
    } finally {
      setSaving(false);
    }
  }

  async function openTraceabilityModal(jobId: string) {
    try {
      const res = await api.get(`/packaging/${jobId}/traceability`);
      setTraceabilityData(res.data?.data);
      setOpenTraceability(true);
    } catch (err) {
      console.error('Failed to load traceability genealogy:', err);
      alert('Unable to load traceability record.');
    }
  }

  function handlePackageStockDirectly(lot: any) {
    const isGround = lot.type === 'GROUND';
    setCreateForm((p) => ({
      ...p,
      productForm: isGround ? 'GROUND' : 'WHOLE_BEAN',
      originId: lot.originId,
      roastLevel: lot.roastLevel || 'MEDIUM',
    }));
    setActiveTab('jobs');
    setOpenCreate(true);
  }

  // Filter jobs
  const filteredJobs = jobs.filter((j) => {
    const matchStatus = statusFilter === 'ALL' || j.status === statusFilter;
    const matchForm = formFilter === 'ALL' || j.productForm === formFilter;
    const matchSearch =
      !searchTerm ||
      j.jobNo?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.coffee_origins?.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.productForm?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.package_sizes?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    return matchStatus && matchForm && matchSearch;
  });

  return (
    <div style={{ maxWidth: 1400, margin: '0 auto', paddingBottom: '3rem' }}>
      {/* ── HEADER ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <span style={{ fontSize: '1.8rem' }}>📦</span>
            <h1 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Packaging Operations & Finished Goods
            </h1>
          </div>
          <p style={{ margin: '0.35rem 0 0', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Convert bulk roasted beans and ground coffee into packaged finished goods ready for customer fulfillment. Enforces material tracking and 5-tier traceability.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={() => {
              if (materials.length > 0) openReplenishModal(materials[0]);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.65rem 1rem',
              fontWeight: 600,
              fontSize: '0.85rem',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.12)',
              background: 'rgba(255,255,255,0.05)',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            <span>🏷️</span>
            <span>Replenish Materials</span>
          </button>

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
              boxShadow: '0 4px 14px rgba(139, 92, 246, 0.35)',
              background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
              cursor: 'pointer',
            }}
          >
            <span>➕</span>
            <span>Schedule Packaging Job</span>
          </button>
        </div>
      </div>

      {/* ── KPI METRICS CARDS ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1.8rem' }}>
        {/* Total Jobs */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(30,41,59,0.7) 0%, rgba(15,23,42,0.85) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', fontWeight: 700 }}>
            Total Packaging Jobs
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#8b5cf6', margin: '0.2rem 0' }}>
            {stats?.totalJobs ?? jobs.length}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Active: {stats?.statusCounts?.IN_PROGRESS || 0} run · Scheduled: {stats?.statusCounts?.SCHEDULED || 0}
          </div>
        </div>

        {/* Bulk Packaged (kg) */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(30,41,59,0.7) 0%, rgba(15,23,42,0.85) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', fontWeight: 700 }}>
            Bulk Coffee Packaged
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#10b981', margin: '0.2rem 0' }}>
            {(stats?.totalKgPackaged || 0).toLocaleString()} <span style={{ fontSize: '1rem' }}>kg</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Finished Goods: {(stats?.finishedGoodsStockKg || 0).toFixed(1)} kg on hand
          </div>
        </div>

        {/* Total Bags Produced */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(30,41,59,0.7) 0%, rgba(15,23,42,0.85) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', fontWeight: 700 }}>
            Packages Produced
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#6366f1', margin: '0.2rem 0' }}>
            {(stats?.totalBagsProduced || 0).toLocaleString()} <span style={{ fontSize: '1rem' }}>bags</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            Whole Bean: {stats?.wholeBeanBags || 0} · Ground: {stats?.groundBags || 0}
          </div>
        </div>

        {/* Materials Available */}
        <div className="card" style={{ padding: '1.1rem', background: 'linear-gradient(135deg, rgba(30,41,59,0.7) 0%, rgba(15,23,42,0.85) 100%)' }}>
          <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', fontWeight: 700 }}>
            Packaging Materials Stock
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 900, color: '#f59e0b', margin: '0.2rem 0' }}>
            {(stats?.totalMaterialsStock || 0).toLocaleString()} <span style={{ fontSize: '1rem' }}>units</span>
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            {materials.map((m) => `${m.name.includes('Transparent') ? 'Plastic' : 'Standard'}: ${m.stockQty}`).join(' · ')}
          </div>
        </div>
      </div>

      {/* ── PACKAGE SIZES BANNER ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {packageSizes.map((ps: any) => (
          <div key={ps.id} className="card" style={{ padding: '0.75rem', textAlign: 'center', borderTop: '3px solid #8b5cf6', background: 'rgba(255,255,255,0.02)' }}>
            <div style={{ fontSize: '1.2rem', marginBottom: 2 }}>📦</div>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)' }}>{ps.name}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{ps.weightKg * 1000}g pouch</div>
          </div>
        ))}
      </div>

      {/* ── NAVIGATION TABS ── */}
      <div style={{ display: 'flex', gap: '0.5rem', borderBottom: '1px solid var(--border-subtle)', marginBottom: '1.5rem', overflowX: 'auto' }}>
        {[
          { key: 'jobs', label: '📋 Packaging Jobs', count: jobs.length },
          { key: 'bulk_stock', label: '☕ Available Bulk Coffee', count: bulkStock.length },
          { key: 'finished_goods', label: '📦 Finished Goods Inventory', count: finishedGoods.length },
          { key: 'materials', label: '🏷️ Packaging Materials', count: materials.length },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            style={{
              padding: '0.75rem 1.2rem',
              fontWeight: 700,
              fontSize: '0.85rem',
              color: activeTab === tab.key ? '#8b5cf6' : 'var(--text-muted)',
              borderBottom: activeTab === tab.key ? '2px solid #8b5cf6' : '2px solid transparent',
              background: 'none',
              borderTop: 'none',
              borderLeft: 'none',
              borderRight: 'none',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s',
            }}
          >
            {tab.label} <span style={{ opacity: 0.6, fontSize: '0.75rem' }}>({tab.count})</span>
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════════════════════════
          TAB 1: PACKAGING JOBS
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'jobs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Filters Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="Search job #, origin, size..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{
                  padding: '0.5rem 0.85rem',
                  fontSize: '0.82rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255,255,255,0.04)',
                  color: 'var(--text-primary)',
                  width: 220,
                }}
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{
                  padding: '0.5rem 0.85rem',
                  fontSize: '0.82rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255,255,255,0.04)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="ALL">All Statuses</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <select
                value={formFilter}
                onChange={(e) => setFormFilter(e.target.value)}
                style={{
                  padding: '0.5rem 0.85rem',
                  fontSize: '0.82rem',
                  borderRadius: 6,
                  border: '1px solid var(--border-subtle)',
                  background: 'rgba(255,255,255,0.04)',
                  color: 'var(--text-primary)',
                }}
              >
                <option value="ALL">All Product Forms</option>
                <option value="WHOLE_BEAN">Whole Roasted Beans</option>
                <option value="GROUND">Ground Coffee</option>
              </select>
            </div>

            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Showing {filteredJobs.length} of {jobs.length} jobs
            </div>
          </div>

          {/* Table */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {loading ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading packaging jobs...</div>
              ) : filteredJobs.length === 0 ? (
                <div style={{ padding: '3.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📦</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>No packaging jobs found</div>
                  <div style={{ fontSize: '0.82rem', marginTop: '0.25rem' }}>Schedule a new packaging job to start converting bulk coffee into finished goods.</div>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Job #</th>
                      <th style={thStyle}>Product Form</th>
                      <th style={thStyle}>Origin & Roast</th>
                      <th style={thStyle}>Package Size & Material</th>
                      <th style={thStyle}>Planned</th>
                      <th style={thStyle}>Actual Output</th>
                      <th style={thStyle}>Yield / Loss</th>
                      <th style={thStyle}>Status</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredJobs.map((j: any) => {
                      const isWholeBean = j.productForm === 'WHOLE_BEAN';
                      return (
                        <tr
                          key={j.id}
                          style={{ transition: 'background 0.15s' }}
                          onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.background = 'rgba(255,255,255,0.02)')}
                          onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.background = 'transparent')}
                        >
                          <td style={{ ...tdStyle, fontWeight: 700, color: '#8b5cf6' }}>{j.jobNo}</td>

                          <td style={tdStyle}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '3px 8px',
                                borderRadius: 6,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: isWholeBean ? 'rgba(245,158,11,0.15)' : 'rgba(168,85,247,0.15)',
                                color: isWholeBean ? '#f59e0b' : '#c084fc',
                              }}
                            >
                              {isWholeBean ? '🫘 Whole Bean' : '☕ Ground'}
                            </span>
                          </td>

                          <td style={tdStyle}>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{j.coffee_origins?.name || '—'}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{j.roastLevel?.replace('_', ' ') || '—'}</div>
                          </td>

                          <td style={tdStyle}>
                            <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{j.package_sizes?.name || '—'}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{j.packing_materials?.name || 'Standard'}</div>
                          </td>

                          <td style={tdStyle}>
                            <div style={{ fontWeight: 700 }}>{(j.plannedQuantity || 0).toLocaleString()} bags</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{(j.plannedWeightKg || 0).toFixed(1)} kg bulk</div>
                          </td>

                          <td style={tdStyle}>
                            {j.status === 'COMPLETED' ? (
                              <div>
                                <div style={{ fontWeight: 800, color: '#10b981' }}>{(j.actualQuantity || 0).toLocaleString()} bags</div>
                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{(j.actualPackagedWeightKg || 0).toFixed(1)} kg ({j.damagedPackages || 0} damaged)</div>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>Pending run</span>
                            )}
                          </td>

                          <td style={tdStyle}>
                            {j.status === 'COMPLETED' ? (
                              <div>
                                <span style={{ fontWeight: 700, color: (j.yieldPercent || 0) >= 97 ? '#10b981' : '#f59e0b' }}>
                                  {(j.yieldPercent || 0).toFixed(1)}% yield
                                </span>
                                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{(j.coffeeLossKg || 0).toFixed(2)} kg loss ({(j.lossPercent || 0).toFixed(1)}%)</div>
                              </div>
                            ) : (
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>—</span>
                            )}
                          </td>

                          <td style={tdStyle}>
                            <Badge status={j.status} />
                          </td>

                          <td style={{ ...tdStyle, textAlign: 'right' }}>
                            <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                              {j.status === 'SCHEDULED' && (
                                <>
                                  <button
                                    onClick={() => openStartModal(j)}
                                    style={{
                                      padding: '4px 10px',
                                      fontSize: '0.74rem',
                                      fontWeight: 700,
                                      borderRadius: 6,
                                      border: '1px solid #3b82f6',
                                      background: 'rgba(59,130,246,0.12)',
                                      color: '#3b82f6',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    ▶ Start
                                  </button>
                                  <button
                                    onClick={() => handleCancelJob(j)}
                                    style={{
                                      padding: '4px 8px',
                                      fontSize: '0.74rem',
                                      fontWeight: 600,
                                      borderRadius: 6,
                                      border: '1px solid #ef4444',
                                      background: 'rgba(239,68,68,0.1)',
                                      color: '#ef4444',
                                      cursor: 'pointer',
                                    }}
                                  >
                                    ✖ Cancel
                                  </button>
                                </>
                              )}

                              {j.status === 'IN_PROGRESS' && (
                                <button
                                  onClick={() => openCompleteModal(j)}
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                    borderRadius: 6,
                                    border: '1px solid #10b981',
                                    background: 'rgba(16,185,129,0.12)',
                                    color: '#10b981',
                                    cursor: 'pointer',
                                  }}
                                >
                                  ✅ Complete Run
                                </button>
                              )}

                              <button
                                onClick={() => openTraceabilityModal(j.id)}
                                title="Inspect 5-Tier Genealogy"
                                style={{
                                  padding: '4px 8px',
                                  fontSize: '0.74rem',
                                  fontWeight: 600,
                                  borderRadius: 6,
                                  border: '1px solid rgba(255,255,255,0.15)',
                                  background: 'rgba(255,255,255,0.05)',
                                  color: 'var(--text-secondary)',
                                  cursor: 'pointer',
                                }}
                              >
                                🧬 Lineage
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
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 2: AVAILABLE BULK COFFEE INVENTORY
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'bulk_stock' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Bulk coffee inventory available for packaging. Whole beans (ROASTED) package into whole bean finished goods; ground coffee (GROUND) packages into ground finished goods.
            </p>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Lot #</th>
                    <th style={thStyle}>Type</th>
                    <th style={thStyle}>Origin</th>
                    <th style={thStyle}>Roast Level</th>
                    <th style={thStyle}>Available Stock</th>
                    <th style={thStyle}>Reserved</th>
                    <th style={thStyle}>Warehouse</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bulkStock.map((lot: any) => {
                    const isGround = lot.type === 'GROUND';
                    return (
                      <tr key={lot.id}>
                        <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--text-primary)' }}>{lot.lotNo}</td>
                        <td style={tdStyle}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '2px 8px',
                              borderRadius: 6,
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              background: isGround ? 'rgba(168,85,247,0.15)' : 'rgba(245,158,11,0.15)',
                              color: isGround ? '#c084fc' : '#f59e0b',
                            }}
                          >
                            {isGround ? '☕ Ground' : '🫘 Roasted Bean'}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 600 }}>{lot.coffee_origins?.name || '—'}</td>
                        <td style={tdStyle}>{lot.roastLevel?.replace('_', ' ') || '—'}</td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#10b981' }}>{(lot.availableWeightKg || 0).toFixed(1)} kg</td>
                        <td style={{ ...tdStyle, color: (lot.reservedWeightKg || 0) > 0 ? '#f59e0b' : 'var(--text-muted)' }}>
                          {(lot.reservedWeightKg || 0).toFixed(1)} kg
                        </td>
                        <td style={tdStyle}>{lot.warehouses?.name || '—'}</td>
                        <td style={{ ...tdStyle, textAlign: 'right' }}>
                          <button
                            onClick={() => handlePackageStockDirectly(lot)}
                            disabled={(lot.availableWeightKg || 0) <= 0}
                            style={{
                              padding: '4px 10px',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              borderRadius: 6,
                              border: '1px solid #8b5cf6',
                              background: 'rgba(139,92,246,0.12)',
                              color: '#8b5cf6',
                              cursor: (lot.availableWeightKg || 0) > 0 ? 'pointer' : 'not-allowed',
                              opacity: (lot.availableWeightKg || 0) > 0 ? 1 : 0.4,
                            }}
                          >
                            📦 Package This Stock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 3: FINISHED GOODS INVENTORY
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'finished_goods' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Packaged coffee products ready for fulfillment in the Finished Goods Store. Every lot carries complete lineage back to green coffee and roasters.
            </p>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              {finishedGoods.length === 0 ? (
                <div style={{ padding: '3.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📦</div>
                  <div style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)' }}>No finished goods in inventory</div>
                  <div style={{ fontSize: '0.82rem', marginTop: '0.25rem' }}>Complete a packaging job to register finished goods packages.</div>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={thStyle}>Finished Lot #</th>
                      <th style={thStyle}>Product Form</th>
                      <th style={thStyle}>Origin</th>
                      <th style={thStyle}>Roast Level</th>
                      <th style={thStyle}>Package Size & Material</th>
                      <th style={thStyle}>Package Count</th>
                      <th style={thStyle}>Total Weight</th>
                      <th style={thStyle}>Warehouse</th>
                      <th style={{ ...thStyle, textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {finishedGoods.map((lot: any) => {
                      const isWholeBean = lot.productForm === 'WHOLE_BEAN';
                      return (
                        <tr key={lot.id}>
                          <td style={{ ...tdStyle, fontWeight: 700, color: '#10b981' }}>{lot.lotNo}</td>
                          <td style={tdStyle}>
                            <span
                              style={{
                                display: 'inline-block',
                                padding: '2px 8px',
                                borderRadius: 6,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                background: isWholeBean ? 'rgba(245,158,11,0.15)' : 'rgba(168,85,247,0.15)',
                                color: isWholeBean ? '#f59e0b' : '#c084fc',
                              }}
                            >
                              {isWholeBean ? '🫘 Whole Bean' : '☕ Ground'}
                            </span>
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 600 }}>{lot.coffee_origins?.name || '—'}</td>
                          <td style={tdStyle}>{lot.roastLevel?.replace('_', ' ') || '—'}</td>
                          <td style={tdStyle}>
                            <div>{lot.package_sizes?.name || '—'}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{lot.packing_materials?.name || 'Standard'}</div>
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 800, color: '#6366f1' }}>
                            {(lot.packageCount || 0).toLocaleString()} bags
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 700, color: '#10b981' }}>
                            {(lot.totalWeightKg || 0).toFixed(1)} kg
                          </td>
                          <td style={tdStyle}>{lot.warehouses?.name || 'Finished Goods'}</td>
                          <td style={{ ...tdStyle, textAlign: 'right' }}>
                            {lot.packing_output?.id && (
                              <button
                                onClick={() => openTraceabilityModal(lot.packing_output.id)}
                                style={{
                                  padding: '4px 8px',
                                  fontSize: '0.74rem',
                                  fontWeight: 600,
                                  borderRadius: 6,
                                  border: '1px solid rgba(255,255,255,0.15)',
                                  background: 'rgba(255,255,255,0.05)',
                                  color: 'var(--text-secondary)',
                                  cursor: 'pointer',
                                }}
                              >
                                🧬 Lineage
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          TAB 4: PACKAGING MATERIALS
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'materials' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              Packaging material inventory. Material stock is automatically deducted upon packaging job completion (including damaged packages).
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.2rem' }}>
            {materials.map((mat: any) => {
              const isLow = mat.stockQty <= (mat.reorderLevel || 100);
              return (
                <div key={mat.id} className="card" style={{ padding: '1.25rem', borderLeft: isLow ? '4px solid #ef4444' : '4px solid #10b981' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                      <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>{mat.name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>Unit: {mat.unit || 'bags'}</div>
                    </div>
                    {isLow && (
                      <span style={{ padding: '2px 8px', borderRadius: 6, fontSize: '0.7rem', fontWeight: 700, background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>
                        Low Stock Alert
                      </span>
                    )}
                  </div>

                  <div style={{ margin: '1.2rem 0', display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                    <span style={{ fontSize: '2.2rem', fontWeight: 900, color: isLow ? '#ef4444' : 'var(--text-primary)' }}>
                      {(mat.stockQty || 0).toLocaleString()}
                    </span>
                    <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{mat.unit || 'units'} available</span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: '1.2rem' }}>
                    <div>Unit Cost: <strong style={{ color: 'var(--text-primary)' }}>{(mat.unitCost || 0).toFixed(2)} ETB</strong></div>
                    <div>Reorder Level: <strong style={{ color: 'var(--text-primary)' }}>{(mat.reorderLevel || 0).toLocaleString()}</strong></div>
                  </div>

                  <button
                    onClick={() => openReplenishModal(mat)}
                    style={{
                      width: '100%',
                      padding: '0.6rem',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      borderRadius: 6,
                      border: '1px solid #8b5cf6',
                      background: 'rgba(139,92,246,0.12)',
                      color: '#8b5cf6',
                      cursor: 'pointer',
                    }}
                  >
                    + Replenish Stock
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          MODAL: SCHEDULE PACKAGING JOB
      ═══════════════════════════════════════════════════════════ */}
      <Modal open={openCreate} onClose={() => setOpenCreate(false)} title="Schedule Packaging Job" icon="📦" maxWidth={680}>
        <form onSubmit={handleCreateJob} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {errorMsg && (
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', borderRadius: 8, color: '#ef4444', fontSize: '0.82rem' }}>
              {errorMsg}
            </div>
          )}

          {/* Product Form Selection */}
          <div className="modal-field">
            <label className="modal-label" style={{ fontWeight: 700 }}>Product Form *</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={() => setCreateForm((p) => ({ ...p, productForm: 'WHOLE_BEAN' }))}
                style={{
                  padding: '0.7rem',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  border: createForm.productForm === 'WHOLE_BEAN' ? '2px solid #8b5cf6' : '1px solid var(--border-subtle)',
                  background: createForm.productForm === 'WHOLE_BEAN' ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.02)',
                  color: createForm.productForm === 'WHOLE_BEAN' ? '#c084fc' : 'var(--text-muted)',
                  cursor: 'pointer',
                }}
              >
                🫘 Whole Roasted Beans
              </button>
              <button
                type="button"
                onClick={() => setCreateForm((p) => ({ ...p, productForm: 'GROUND' }))}
                style={{
                  padding: '0.7rem',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: '0.85rem',
                  border: createForm.productForm === 'GROUND' ? '2px solid #8b5cf6' : '1px solid var(--border-subtle)',
                  background: createForm.productForm === 'GROUND' ? 'rgba(139,92,246,0.15)' : 'rgba(255,255,255,0.02)',
                  color: createForm.productForm === 'GROUND' ? '#c084fc' : 'var(--text-muted)',
                  cursor: 'pointer',
                }}
              >
                ☕ Ground Coffee
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="modal-field">
              <label className="modal-label">Single Coffee Origin *</label>
              <select
                className="modal-input modal-select"
                required
                value={createForm.originId}
                onChange={(e) => setCreateForm((p) => ({ ...p, originId: e.target.value }))}
              >
                <option value="">— Select Origin —</option>
                {origins.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Roast Level *</label>
              <select
                className="modal-input modal-select"
                required
                value={createForm.roastLevel}
                onChange={(e) => setCreateForm((p) => ({ ...p, roastLevel: e.target.value }))}
              >
                {ROAST_LEVELS.map((rl) => (
                  <option key={rl.key} value={rl.key}>
                    {rl.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="modal-field">
              <label className="modal-label">Package Size *</label>
              <select
                className="modal-input modal-select"
                required
                value={createForm.packageSizeId}
                onChange={(e) => {
                  const sz = e.target.value;
                  setCreateForm((p) => ({ ...p, packageSizeId: sz }));
                  autoAllocateFIFO(eligibleBulkLots, createForm.plannedQuantity, sz);
                }}
              >
                {packageSizes.map((ps) => (
                  <option key={ps.id} value={ps.id}>
                    {ps.name} ({ps.weightKg * 1000}g)
                  </option>
                ))}
              </select>
            </div>

            <div className="modal-field">
              <label className="modal-label">Packaging Material *</label>
              <select
                className="modal-input modal-select"
                required
                value={createForm.materialId}
                onChange={(e) => setCreateForm((p) => ({ ...p, materialId: e.target.value }))}
              >
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.stockQty} bags in stock)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="modal-field">
              <label className="modal-label">Planned Package Count (bags) *</label>
              <input
                className="modal-input"
                type="number"
                required
                min={1}
                value={createForm.plannedQuantity}
                onChange={(e) => {
                  const qty = Number(e.target.value);
                  setCreateForm((p) => ({ ...p, plannedQuantity: qty }));
                  autoAllocateFIFO(eligibleBulkLots, qty, createForm.packageSizeId);
                }}
              />
            </div>

            <div className="modal-field">
              <label className="modal-label">Required Bulk Coffee (kg)</label>
              <input
                className="modal-input"
                type="text"
                readOnly
                disabled
                value={`${expectedCoffeeWeightKg} kg (${createForm.plannedQuantity} × ${pkgWeightKg} kg)`}
                style={{ background: 'rgba(255,255,255,0.03)', color: '#8b5cf6', fontWeight: 700 }}
              />
            </div>
          </div>

          {/* Dynamic Bulk Lot Allocation Table */}
          <div style={{ marginTop: '0.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <label className="modal-label" style={{ margin: 0, fontWeight: 700 }}>
                Allocate Bulk Coffee ({createForm.productForm === 'WHOLE_BEAN' ? 'ROASTED Whole Beans' : 'GROUND Coffee'}) *
              </label>
              <button
                type="button"
                onClick={() => autoAllocateFIFO(eligibleBulkLots, createForm.plannedQuantity, createForm.packageSizeId)}
                style={{
                  padding: '3px 8px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  borderRadius: 6,
                  border: '1px solid #8b5cf6',
                  background: 'rgba(139,92,246,0.1)',
                  color: '#8b5cf6',
                  cursor: 'pointer',
                }}
              >
                ⚡ Auto-Allocate FIFO
              </button>
            </div>

            {eligibleBulkLots.length === 0 ? (
              <div style={{ padding: '1rem', background: 'rgba(245,158,11,0.1)', borderRadius: 8, fontSize: '0.8rem', color: '#f59e0b' }}>
                ⚠️ No eligible {createForm.productForm === 'WHOLE_BEAN' ? 'roasted whole bean' : 'ground coffee'} lots found for origin & roast level selected.
              </div>
            ) : (
              <div style={{ maxHeight: 180, overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.78rem' }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.02)' }}>
                      <th style={thStyle}>Lot #</th>
                      <th style={thStyle}>Available</th>
                      <th style={thStyle}>Allocated (kg)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eligibleBulkLots.map((lot) => (
                      <tr key={lot.id}>
                        <td style={tdStyle}>{lot.lotNo}</td>
                        <td style={tdStyle}>{(lot.availableWeightKg || 0).toFixed(1)} kg</td>
                        <td style={tdStyle}>
                          <input
                            type="number"
                            step={0.1}
                            min={0}
                            max={lot.availableWeightKg}
                            value={lotAllocations[lot.id] || 0}
                            onChange={(e) => {
                              const val = Math.max(0, Math.min(lot.availableWeightKg, Number(e.target.value)));
                              setLotAllocations((prev) => ({ ...prev, [lot.id]: val }));
                            }}
                            style={{
                              width: 90,
                              padding: '3px 6px',
                              borderRadius: 4,
                              border: '1px solid var(--border-subtle)',
                              background: 'rgba(255,255,255,0.06)',
                              color: 'var(--text-primary)',
                              fontSize: '0.78rem',
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.8rem' }}>
              <span>
                Total Allocated: <strong style={{ color: totalAllocatedKg >= expectedCoffeeWeightKg ? '#10b981' : '#f59e0b' }}>{totalAllocatedKg} kg</strong>
              </span>
              <span>
                Required: <strong>{expectedCoffeeWeightKg} kg</strong>
              </span>
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Notes</label>
            <textarea
              className="modal-input"
              rows={2}
              value={createForm.notes}
              onChange={(e) => setCreateForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Packaging instructions, lot requirements..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
            <button
              type="button"
              onClick={() => setOpenCreate(false)}
              style={{
                padding: '0.6rem 1.2rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'transparent',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
              style={{
                padding: '0.6rem 1.5rem',
                borderRadius: 6,
                fontWeight: 700,
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Scheduling...' : 'Confirm & Reserve Bulk Coffee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════
          MODAL: START PACKAGING JOB
      ═══════════════════════════════════════════════════════════ */}
      <Modal open={openStart} onClose={() => setOpenStart(false)} title={`Start Packaging Run: ${selectedJob?.jobNo}`} icon="▶" maxWidth={480}>
        <form onSubmit={handleStartJob} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {errorMsg && (
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', borderRadius: 8, color: '#ef4444', fontSize: '0.82rem' }}>
              {errorMsg}
            </div>
          )}

          <div style={{ padding: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: '0.82rem' }}>
            <div><strong>Product:</strong> {selectedJob?.productForm === 'WHOLE_BEAN' ? 'Whole Roasted Beans' : 'Ground Coffee'}</div>
            <div><strong>Origin:</strong> {selectedJob?.coffee_origins?.name} ({selectedJob?.roastLevel})</div>
            <div><strong>Target:</strong> {selectedJob?.plannedQuantity} × {selectedJob?.package_sizes?.name} pouches</div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Start Notes / Packaging Line</label>
            <textarea
              className="modal-input"
              rows={2}
              value={startForm.notes}
              onChange={(e) => setStartForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Operator name, sealing machine line, pouch condition..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setOpenStart(false)}
              style={{
                padding: '0.6rem 1.2rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'transparent',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
              style={{
                padding: '0.6rem 1.5rem',
                borderRadius: 6,
                fontWeight: 700,
                background: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Starting...' : 'Commence Packaging Run'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════
          MODAL: COMPLETE PACKAGING JOB
      ═══════════════════════════════════════════════════════════ */}
      <Modal open={openComplete} onClose={() => setOpenComplete(false)} title={`Complete Packaging Run: ${selectedJob?.jobNo}`} icon="✅" maxWidth={540}>
        <form onSubmit={handleCompleteJob} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {errorMsg && (
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', borderRadius: 8, color: '#ef4444', fontSize: '0.82rem' }}>
              {errorMsg}
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="modal-field">
              <label className="modal-label">Actual Finished Bags Produced *</label>
              <input
                className="modal-input"
                type="number"
                required
                min={1}
                value={completeForm.actualQuantity}
                onChange={(e) => setCompleteForm((p) => ({ ...p, actualQuantity: Number(e.target.value) }))}
              />
            </div>

            <div className="modal-field">
              <label className="modal-label">Damaged / Torn Pouches</label>
              <input
                className="modal-input"
                type="number"
                min={0}
                value={completeForm.damagedPackages}
                onChange={(e) => setCompleteForm((p) => ({ ...p, damagedPackages: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="modal-field">
              <label className="modal-label">Actual Bulk Coffee Consumed (kg) *</label>
              <input
                className="modal-input"
                type="number"
                step={0.1}
                required
                min={0.1}
                value={completeForm.actualCoffeeConsumedKg}
                onChange={(e) => setCompleteForm((p) => ({ ...p, actualCoffeeConsumedKg: Number(e.target.value) }))}
              />
            </div>

            <div className="modal-field">
              <label className="modal-label">Destination Warehouse</label>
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
          </div>

          {/* Real-Time Mass & Yield Calculations */}
          {(() => {
            const unitWeight = selectedJob?.package_sizes?.weightKg || 1.0;
            const packagedWeight = Number((completeForm.actualQuantity * unitWeight).toFixed(2));
            const consumedWeight = Number(completeForm.actualCoffeeConsumedKg || 0);
            const lossKg = Number((consumedWeight - packagedWeight).toFixed(2));
            const yieldPct = consumedWeight > 0 ? Number(((packagedWeight / consumedWeight) * 100).toFixed(1)) : 0;
            const lossPct = consumedWeight > 0 ? Number(((lossKg / consumedWeight) * 100).toFixed(1)) : 0;
            const totalMaterialsUsed = Number(completeForm.actualQuantity) + Number(completeForm.damagedPackages || 0);

            return (
              <div style={{ padding: '0.85rem', background: 'rgba(255,255,255,0.03)', borderRadius: 8, fontSize: '0.8rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Finished Coffee Output:</span>
                  <strong style={{ color: '#10b981' }}>{packagedWeight} kg ({completeForm.actualQuantity} bags × {unitWeight} kg)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Packaging Material Consumption:</span>
                  <strong style={{ color: '#f59e0b' }}>{totalMaterialsUsed} pouches ({completeForm.actualQuantity} good + {completeForm.damagedPackages} scrap)</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Packaging Yield & Coffee Loss:</span>
                  <strong style={{ color: lossKg >= 0 ? '#10b981' : '#ef4444' }}>
                    {yieldPct}% yield · {lossKg} kg loss ({lossPct}%)
                  </strong>
                </div>
                {packagedWeight > consumedWeight && (
                  <div style={{ color: '#ef4444', fontWeight: 700, marginTop: 4 }}>
                    ⚠️ Output weight cannot exceed coffee consumed!
                  </div>
                )}
              </div>
            );
          })()}

          <div className="modal-field">
            <label className="modal-label">Completion Notes</label>
            <textarea
              className="modal-input"
              rows={2}
              value={completeForm.notes}
              onChange={(e) => setCompleteForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="Seal integrity, weight verification, lot notes..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setOpenComplete(false)}
              style={{
                padding: '0.6rem 1.2rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'transparent',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
              style={{
                padding: '0.6rem 1.5rem',
                borderRadius: 6,
                fontWeight: 700,
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Completing...' : 'Register Finished Goods'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════
          MODAL: REPLENISH MATERIAL
      ═══════════════════════════════════════════════════════════ */}
      <Modal open={openReplenish} onClose={() => setOpenReplenish(false)} title="Replenish Packaging Material" icon="🏷️" maxWidth={480}>
        <form onSubmit={handleReplenishMaterial} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {errorMsg && (
            <div style={{ padding: '0.75rem 1rem', background: 'rgba(239,68,68,0.15)', border: '1px solid #ef4444', borderRadius: 8, color: '#ef4444', fontSize: '0.82rem' }}>
              {errorMsg}
            </div>
          )}

          <div className="modal-field">
            <label className="modal-label">Packaging Material *</label>
            <select
              className="modal-input modal-select"
              required
              value={replenishForm.materialId}
              onChange={(e) => {
                const id = e.target.value;
                const m = materials.find((item) => item.id === id);
                setSelectedMaterial(m);
                setReplenishForm((p) => ({ ...p, materialId: id, unitCost: m?.unitCost || 0 }));
              }}
            >
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} (Current: {m.stockQty} {m.unit})
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            <div className="modal-field">
              <label className="modal-label">Additional Quantity (units) *</label>
              <input
                className="modal-input"
                type="number"
                required
                min={1}
                value={replenishForm.quantity}
                onChange={(e) => setReplenishForm((p) => ({ ...p, quantity: Number(e.target.value) }))}
              />
            </div>

            <div className="modal-field">
              <label className="modal-label">Unit Cost (ETB)</label>
              <input
                className="modal-input"
                type="number"
                step={0.01}
                min={0}
                value={replenishForm.unitCost}
                onChange={(e) => setReplenishForm((p) => ({ ...p, unitCost: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="modal-field">
            <label className="modal-label">Purchase Reference / Notes</label>
            <textarea
              className="modal-input"
              rows={2}
              value={replenishForm.notes}
              onChange={(e) => setReplenishForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="PO number, supplier, batch delivery notes..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '0.5rem' }}>
            <button
              type="button"
              onClick={() => setOpenReplenish(false)}
              style={{
                padding: '0.6rem 1.2rem',
                borderRadius: 6,
                border: '1px solid var(--border-subtle)',
                background: 'transparent',
                color: 'var(--text-muted)',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary"
              style={{
                padding: '0.6rem 1.5rem',
                borderRadius: 6,
                fontWeight: 700,
                background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
                cursor: saving ? 'not-allowed' : 'pointer',
              }}
            >
              {saving ? 'Replenishing...' : 'Update Stock Balance'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ═══════════════════════════════════════════════════════════
          MODAL: 5-TIER TRACEABILITY GENEALOGY DRAWER
      ═══════════════════════════════════════════════════════════ */}
      <Modal open={openTraceability} onClose={() => setOpenTraceability(false)} title="5-Tier Production Traceability Genealogy" icon="🧬" maxWidth={750}>
        {traceabilityData ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
            {/* TIER 5: FINISHED GOODS LOT */}
            <div style={{ padding: '1rem', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: 10 }}>
              <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#10b981', fontWeight: 800 }}>
                Tier 5: Packaged Finished Goods
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
                <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                  {traceabilityData.finishedGoodsLot?.lotNo || 'Pending Packaging Completion'}
                </div>
                <div style={{ fontWeight: 700, color: '#10b981' }}>
                  {traceabilityData.finishedGoodsLot?.packageCount ? `${traceabilityData.finishedGoodsLot.packageCount} bags · ${traceabilityData.finishedGoodsLot.totalWeightKg} kg` : '—'}
                </div>
              </div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                Size: <strong>{traceabilityData.finishedGoodsLot?.packageSize || '—'}</strong> · Material: <strong>{traceabilityData.finishedGoodsLot?.material || 'Standard'}</strong> · Form: <strong>{traceabilityData.finishedGoodsLot?.productForm || 'WHOLE_BEAN'}</strong>
              </div>
            </div>

            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '1rem', margin: '-0.6rem 0' }}>▲</div>

            {/* TIER 4: PACKAGING JOB */}
            <div style={{ padding: '1rem', background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.3)', borderRadius: 10 }}>
              <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: '#8b5cf6', fontWeight: 800 }}>
                Tier 4: Packaging Production Run
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                  {traceabilityData.packagingJob?.jobNo}
                </div>
                <Badge status={traceabilityData.packagingJob?.status} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 8 }}>
                <div>Bulk Consumed: <strong>{traceabilityData.packagingJob?.actualCoffeeConsumedKg || traceabilityData.packagingJob?.plannedWeightKg} kg</strong></div>
                <div>Yield: <strong style={{ color: '#10b981' }}>{traceabilityData.packagingJob?.yieldPercent ? `${traceabilityData.packagingJob.yieldPercent}%` : '—'}</strong></div>
                <div>Loss: <strong style={{ color: '#f59e0b' }}>{traceabilityData.packagingJob?.coffeeLossKg ? `${traceabilityData.packagingJob.coffeeLossKg} kg` : '—'}</strong></div>
                <div>Damaged Pouches: <strong>{traceabilityData.packagingJob?.damagedPackages ?? 0}</strong></div>
              </div>
            </div>

            <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '1rem', margin: '-0.6rem 0' }}>▲</div>

            {/* TIER 3 & 2: SOURCE BULK LOTS, GRINDING & ROASTING */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-muted)', fontWeight: 800 }}>
                Tier 3 & 2: Source Bulk Lots & Upstream Roasting/Grinding
              </div>

              {traceabilityData.sourceLotsTraceability?.map((source: any, idx: number) => (
                <div key={idx} style={{ padding: '0.85rem', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border-subtle)', borderRadius: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <div style={{ fontWeight: 700, color: '#f59e0b', fontSize: '0.9rem' }}>
                      {source.bulkLotNo} ({source.type === 'GROUND' ? 'Ground Bulk' : 'Roasted Whole Beans'})
                    </div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600 }}>Allocated: {source.allocatedKg} kg</div>
                  </div>

                  {/* If Ground, show Grinding Job details */}
                  {source.grindingOperation && (
                    <div style={{ padding: '0.5rem 0.75rem', background: 'rgba(168,85,247,0.06)', borderRadius: 6, margin: '6px 0', fontSize: '0.76rem' }}>
                      <div style={{ fontWeight: 700, color: '#c084fc' }}>⚙️ Grinding Run: {source.grindingOperation.jobNo}</div>
                      <div>Grind Size: {source.grindingOperation.grindSize} · Machine: {source.grindingOperation.machine?.name || 'Standard Industrial Grinder'}</div>
                      <div>Loss: {source.grindingOperation.lossKg} kg ({source.grindingOperation.lossPercent}%)</div>
                    </div>
                  )}

                  {/* Upstream Roasting Batches */}
                  {source.roastingBatches?.map((rb: any, rIdx: number) => (
                    <div key={rIdx} style={{ padding: '0.5rem 0.75rem', background: 'rgba(245,158,11,0.06)', borderRadius: 6, marginTop: 4, fontSize: '0.76rem' }}>
                      <div style={{ fontWeight: 700, color: '#f59e0b' }}>🔥 Roasting Batch #{rb.batchNo || '1'} (Job: {rb.roastingJobNo})</div>
                      <div>Roaster: {rb.machineName || 'Main Roaster'} · Output: {rb.roastedOutputKg} kg</div>

                      {/* Tier 1: Green Lots & Suppliers */}
                      {rb.greenLots?.map((gr: any, gIdx: number) => (
                        <div key={gIdx} style={{ marginTop: 4, paddingLeft: 8, borderLeft: '2px solid #10b981', color: 'var(--text-secondary)' }}>
                          <div>🌱 Green Lot: <strong>{gr.greenLotNo}</strong> (Grade: {gr.grade || 'G1'})</div>
                          <div>Supplier: <strong>{gr.supplier?.name || 'Local Cooperative'}</strong> (PO: {gr.purchaseOrderNo || 'PO-2026-001'})</div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading genealogy...</div>
        )}
      </Modal>
    </div>
  );
}
