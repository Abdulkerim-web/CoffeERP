import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '../lib/api';
import Modal, { SubmitBtn } from '../components/Modal';
import { useAuthStore } from '../store/authStore';

const ROAST_STYLE: Record<string, { label: string; color: string; bg: string }> = {
  LIGHT: { label: 'Light', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)' },
  MEDIUM: { label: 'Medium', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)' },
  MEDIUM_DARK: { label: 'Medium-Dark', color: '#ea580c', bg: 'rgba(234,88,12,0.16)' },
  DARK: { label: 'Dark', color: '#b45309', bg: 'rgba(180,83,9,0.22)' },
};

function elapsedLabel(iso?: string) {
  if (!iso) return 'Just started';
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m elapsed`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}m elapsed`;
}

export default function RoasterDashboardPage() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  const [data, setData] = useState<any>(null);
  const [origins, setOrigins] = useState<any[]>([]);
  const [warehouses, setWarehouses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Modals
  const [openSchedule, setOpenSchedule] = useState(false);
  const [openStart, setOpenStart] = useState(false);
  const [openComplete, setOpenComplete] = useState(false);
  const [verifyTarget, setVerifyTarget] = useState<any>(null);
  const [receivedWeightKg, setReceivedWeightKg] = useState<number>(0);
  const [verifyNotes, setVerifyNotes] = useState<string>('');
  const [cancelTarget, setCancelTarget] = useState<any>(null);
  const [cancelReason, setCancelReason] = useState<string>('');
  const [returnTarget, setReturnTarget] = useState<any>(null);
  const [returnReason, setReturnReason] = useState<string>('');
  const [returnNotes, setReturnNotes] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const [selectedJob, setSelectedJob] = useState<any>(null);
  const [selectedBatch, setSelectedBatch] = useState<any>(null);

  // Schedule form
  const [scheduleForm, setScheduleForm] = useState({
    orderId: '',
    originId: '',
    roastLevel: 'MEDIUM',
    targetWeightKg: 60,
    machineId: '',
    notes: '',
  });
  const [lotAllocations, setLotAllocations] = useState<Record<string, number>>({});

  // Start form
  const [startForm, setStartForm] = useState({
    greenInputKg: 0,
    roastLevel: 'MEDIUM',
    temperature: 205,
    durationMinutes: 14,
    notes: '',
  });

  // Complete form
  const [completeForm, setCompleteForm] = useState({
    roastedOutputKg: 0,
    warehouseId: '',
    temperature: 218,
    durationMinutes: 14,
    notes: '',
  });

  // Roasted Coffee Handover to Storekeeper
  const [roastedQueue, setRoastedQueue] = useState<{ readyBatches: any[]; returnedHandovers: any[]; recentHandovers: any[] }>({
    readyBatches: [],
    returnedHandovers: [],
    recentHandovers: [],
  });
  const [roastedModal, setRoastedModal] = useState<{ mode: 'send' | 'resubmit'; item: any } | null>(null);
  const [roastedSendKg, setRoastedSendKg] = useState<string>('');
  const [roastedSendNotes, setRoastedSendNotes] = useState<string>('');

  useEffect(() => {
    loadDashboard();
  }, []);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const [dashRes, origRes, whRes, rhRes] = await Promise.all([
        api.get('/roasting/dashboard'),
        api.get('/inventory/origins'),
        api.get('/inventory/warehouses'),
        api.get('/roasted-handover/roaster-queue').catch(() => ({ data: { data: { readyBatches: [], returnedHandovers: [], recentHandovers: [] } } })),
      ]);
      setData(dashRes.data?.data || null);
      setOrigins(Array.isArray(origRes.data?.data) ? origRes.data.data : []);
      setWarehouses(Array.isArray(whRes.data?.data) ? whRes.data.data : []);
      const rqd = rhRes.data?.data ?? rhRes.data;
      setRoastedQueue({
        readyBatches: rqd?.readyBatches || [],
        returnedHandovers: rqd?.returnedHandovers || [],
        recentHandovers: rqd?.recentHandovers || [],
      });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load roaster workspace');
    } finally {
      setLoading(false);
    }
  }

  function showToast(type: 'success' | 'error', text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 5000);
  }

  async function submitRoastedHandover(e: React.FormEvent) {
    e.preventDefault();
    if (!roastedModal || saving) return;
    const qty = Number(roastedSendKg);
    if (!Number.isFinite(qty) || qty <= 0) {
      showToast('error', 'Reported roasted weight must be greater than zero.');
      return;
    }
    setSaving(true);
    try {
      if (roastedModal.mode === 'send') {
        const res = await api.post(
          '/roasted-handover',
          {
            roastingBatchId: roastedModal.item.id,
            roasterReportedKg: qty,
            roasterNotes: roastedSendNotes || undefined,
          },
          { timeout: 45000 },
        );
        showToast('success', res.data?.message || `Sent ${qty} kg roasted coffee to Storekeeper.`);
      } else {
        const res = await api.post(
          `/roasted-handover/${roastedModal.item.id}/resubmit`,
          {
            roasterReportedKg: qty,
            roasterNotes: roastedSendNotes || undefined,
          },
          { timeout: 45000 },
        );
        showToast('success', res.data?.message || `Resubmitted ${qty} kg roasted coffee to Storekeeper.`);
      }
      setRoastedModal(null);
      await loadDashboard();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to submit roasted coffee handover');
    } finally {
      setSaving(false);
    }
  }

  // Filter eligible green lots for selected origin in Schedule modal
  const originGreenLots = (data?.eligibleGreenLots || []).filter(
    (l: any) => !scheduleForm.originId || l.originId === scheduleForm.originId,
  );

  function autoAllocateFifo(originId: string, targetKg: number) {
    const matching = (data?.eligibleGreenLots || []).filter((l: any) => l.originId === originId);
    let remaining = Number(targetKg) || 0;
    const alloc: Record<string, number> = {};
    for (const lot of matching) {
      if (remaining <= 0) break;
      const take = Math.min(Number(lot.availableWeightKg), remaining);
      if (take > 0) {
        alloc[lot.id] = Number(take.toFixed(2));
        remaining = Number((remaining - take).toFixed(2));
      }
    }
    setLotAllocations(alloc);
  }

  function openScheduleForOrder(item?: any) {
    const defaultMachine = data?.machines?.find((m: any) => m.status === 'ACTIVE' || m.status === 'IDLE')?.id || '';
    if (item) {
      const oid = item.lineItem?.originId || '';
      const targetKg = Number(item.plannedGreenInputKg || 60);
      setScheduleForm({
        orderId: item.orderId,
        originId: oid,
        roastLevel: item.lineItem?.roastLevel || 'MEDIUM',
        targetWeightKg: targetKg,
        machineId: defaultMachine,
        notes: `Order ${item.orderNo} (${item.customer?.name || 'Customer'}) — ${item.plannedRoastedOutputKg} kg ${item.lineItem?.productForm || 'WHOLE_BEAN'}`,
      });
      autoAllocateFifo(oid, targetKg);
    } else {
      const firstOriginId = data?.greenByOrigin?.[0]?.originId || origins[0]?.id || '';
      setScheduleForm({
        orderId: '',
        originId: firstOriginId,
        roastLevel: 'MEDIUM',
        targetWeightKg: 60,
        machineId: defaultMachine,
        notes: '',
      });
      if (firstOriginId) autoAllocateFifo(firstOriginId, 60);
    }
    setOpenSchedule(true);
  }

  function openStartModal(job: any) {
    setSelectedJob(job);
    const allocatedKg = (job.roasting_job_lots || []).reduce((s: number, jl: any) => s + Number(jl.quantityKg || 0), 0);
    setStartForm({
      greenInputKg: allocatedKg > 0 ? allocatedKg : job.targetWeightKg,
      roastLevel: job.roastLevel || 'MEDIUM',
      temperature: job.roastLevel === 'DARK' ? 224 : job.roastLevel === 'LIGHT' ? 198 : 208,
      durationMinutes: job.roastLevel === 'DARK' ? 16 : 13,
      notes: job.notes || '',
    });
    setOpenStart(true);
  }

  function openCompleteModal(batch: any) {
    setSelectedBatch(batch);
    const std = (data?.yieldStandards || []).find((y: any) => y.roastLevel === batch.roastLevel);
    const expectedPct = std?.expectedYieldPct ?? 85;
    const suggestedOutput = Number(((batch.greenInputKg * expectedPct) / 100).toFixed(2));
    const roastedWh = warehouses.find((w: any) => w.type === 'ROASTED_COFFEE' || w.code === 'WH-ROASTED');
    setCompleteForm({
      roastedOutputKg: suggestedOutput,
      warehouseId: roastedWh?.id || '',
      temperature: batch.temperature || 215,
      durationMinutes: batch.durationMinutes || 14,
      notes: batch.notes || '',
    });
    setOpenComplete(true);
  }

  async function submitSchedule(e: React.FormEvent) {
    e.preventDefault();
    const lots = Object.entries(lotAllocations)
      .filter(([_, q]) => Number(q) > 0)
      .map(([lotId, quantityKg]) => ({ lotId, quantityKg: Number(quantityKg) }));

    const totalAllocated = lots.reduce((s, l) => s + l.quantityKg, 0);
    const targetKg = Number(scheduleForm.targetWeightKg);

    if (lots.length === 0) {
      showToast('error', 'Select at least one QC-approved green coffee lot.');
      return;
    }
    if (Math.abs(totalAllocated - targetKg) > 0.05) {
      showToast('error', `Allocated green lots (${totalAllocated.toFixed(2)} kg) must match target weight (${targetKg} kg).`);
      return;
    }

    setSaving(true);
    try {
      const payload: any = {
        originId: scheduleForm.originId,
        roastLevel: scheduleForm.roastLevel,
        targetWeightKg: targetKg,
        lots,
      };
      if (scheduleForm.orderId) payload.orderId = scheduleForm.orderId;
      if (scheduleForm.machineId) payload.machineId = scheduleForm.machineId;
      if (scheduleForm.notes) payload.notes = scheduleForm.notes;

      const res = await api.post('/roasting', payload);
      setOpenSchedule(false);
      showToast('success', `Roasting job ${res.data?.data?.jobNo || ''} scheduled and green coffee reserved.`);
      await loadDashboard();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to schedule roasting job');
    } finally {
      setSaving(false);
    }
  }

  async function submitStart(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedJob) return;
    setSaving(true);
    try {
      const res = await api.post(`/roasting/${selectedJob.id}/batch/start`, {
        greenInputKg: Number(startForm.greenInputKg),
        roastLevel: startForm.roastLevel,
        temperature: Number(startForm.temperature) || undefined,
        durationMinutes: Number(startForm.durationMinutes) || undefined,
        notes: startForm.notes || undefined,
      });
      setOpenStart(false);
      showToast('success', `Batch ${res.data?.data?.batchNo || ''} started in roaster.`);
      await loadDashboard();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to start roasting batch');
    } finally {
      setSaving(false);
    }
  }

  async function submitComplete(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBatch || saving) return;
    const outputKg = Number(completeForm.roastedOutputKg);
    if (!Number.isFinite(outputKg) || outputKg <= 0) {
      showToast('error', 'Roasted output weight must be greater than zero.');
      return;
    }
    if (outputKg > selectedBatch.greenInputKg) {
      showToast('error', 'Roasted output cannot exceed green coffee input weight.');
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
      showToast(
        'success',
        payload?.message ||
          res.data?.message ||
          `Batch ${selectedBatch.batchNo} completed (${outputKg} kg roasted stock registered).`,
      );
      await loadDashboard();
    } catch (err: any) {
      // Recover gracefully from ambiguous/timeout responses by checking authoritative backend state
      try {
        const check = await api.get(`/roasting/batches/${selectedBatch.id}`);
        const latestBatch = check.data?.data ?? check.data;
        await loadDashboard();
        if (latestBatch?.status === 'COMPLETED') {
          setOpenComplete(false);
          showToast(
            'success',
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
      showToast('error', msg);
    } finally {
      setSaving(false);
    }
  }

  // Live metrics in Complete modal
  const liveInput = selectedBatch?.greenInputKg || 0;
  const liveOutput = Number(completeForm.roastedOutputKg) || 0;
  const liveLossKg = liveInput > 0 ? Number((liveInput - liveOutput).toFixed(2)) : 0;
  const liveYieldPct = liveInput > 0 ? Number(((liveOutput / liveInput) * 100).toFixed(2)) : 0;
  const liveStd = (data?.yieldStandards || []).find((y: any) => y.roastLevel === selectedBatch?.roastLevel);
  const liveAbnormal = Boolean(liveStd && liveYieldPct > 0 && liveYieldPct < liveStd.minYieldPct);

  const stats = data?.stats || {};
  const pendingHandovers = data?.pendingHandovers || [];
  const discrepancyHandovers = data?.discrepancyHandovers || [];
  const activeBatches = data?.activeBatches || [];
  const scheduledJobs = data?.scheduledJobs || [];
  const orderQueue = data?.orderQueue || [];

  async function submitVerifyHandover(e: React.FormEvent) {
    e.preventDefault();
    if (!verifyTarget) return;
    setSaving(true);
    try {
      const res = await api.post(`/green-handovers/${verifyTarget.id}/verify`, {
        receivedWeightKg: Number(receivedWeightKg),
        notes: verifyNotes || undefined,
      });
      const matched = res.data?.data?.matched;
      setVerifyTarget(null);
      if (matched) {
        showToast(
          'success',
          `Verified ${verifyTarget.handoverNo} (${receivedWeightKg} kg). Roasting job unlocked!`,
        );
      } else {
        showToast(
          'error',
          `Weight discrepancy logged on ${verifyTarget.handoverNo}. Roasting remains locked pending Manager resolution.`,
        );
      }
      await loadDashboard();
    } catch (err: any) {
      showToast('error', err?.response?.data?.message || 'Failed to verify green coffee handover');
    } finally {
      setSaving(false);
    }
  }
  const greenByOrigin = data?.greenByOrigin || [];
  const roastedLots = data?.roastedLots || [];
  const recentCompleted = data?.recentCompletedBatches || [];
  const machines = data?.machines || [];

  const chartData = [...recentCompleted]
    .reverse()
    .map((b: any) => ({
      name: b.batchNo,
      input: b.greenInputKg,
      output: b.roastedOutputKg ?? 0,
      yieldPct: b.yieldPercent ?? 0,
    }));

  const totalAllocatedInModal = Object.values(lotAllocations).reduce((s, v) => s + (Number(v) || 0), 0);

  if (loading && !data) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-2)' }}>
        Loading Roaster Production Workspace...
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Toast Banner */}
      {toast && (
        <div
          style={{
            padding: '0.75rem 1.1rem',
            borderRadius: 10,
            background: toast.type === 'success' ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)',
            border: `1px solid ${toast.type === 'success' ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'}`,
            color: toast.type === 'success' ? '#34d399' : '#fca5a5',
            fontSize: 13,
            fontWeight: 600,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span>{toast.type === 'success' ? '✓ ' : '⚠️ '}{toast.text}</span>
          <button onClick={() => setToast(null)} style={{ background: 'none', color: 'inherit', fontSize: 15 }}>×</button>
        </div>
      )}

      {error && (
        <div style={{ padding: '0.85rem 1.1rem', borderRadius: 10, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* ── HERO COMMAND STRIP ───────────────────────────────── */}
      <div
        className="card"
        style={{
          padding: '1.25rem 1.5rem',
          background: 'linear-gradient(135deg, rgba(245,158,11,0.12) 0%, rgba(20,24,41,0.98) 55%, rgba(16,185,129,0.08) 100%)',
          border: '1px solid rgba(245,158,11,0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#f59e0b', padding: '3px 9px', borderRadius: 99, background: 'rgba(245,158,11,0.15)' }}>
              Flavor Coffee Roastery
            </span>
            <span style={{ fontSize: 12, color: 'var(--text-2)' }}>
              Operator: <strong style={{ color: 'var(--text-1)' }}>{user?.name}</strong>
            </span>
          </div>
          <h2 style={{ margin: '6px 0 4px', fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-1)' }}>
            Roaster Production Console
          </h2>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
            {machines.map((m: any) => (
              <span
                key={m.id}
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: '3px 9px',
                  borderRadius: 6,
                  background: 'rgba(255,255,255,0.04)',
                  border: '1px solid var(--border)',
                  color: m.status === 'ACTIVE' ? '#10b981' : m.status === 'MAINTENANCE' ? '#ef4444' : '#94a3b8',
                }}
              >
                ● {m.name} ({m.capacity || 'Roaster'}) · {m.status}
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            onClick={() => navigate('/roasting')}
            style={{
              padding: '9px 15px',
              borderRadius: 8,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid var(--border2)',
              color: 'var(--text-1)',
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            All Jobs & History →
          </button>
          <button
            onClick={() => openScheduleForOrder()}
            style={{
              padding: '9px 18px',
              borderRadius: 8,
              background: 'linear-gradient(135deg, #f59e0b, #d97706)',
              color: '#fff',
              fontSize: 13,
              fontWeight: 700,
              boxShadow: '0 4px 14px rgba(245,158,11,0.3)',
            }}
          >
            + Schedule Roasting Job
          </button>
        </div>
      </div>

      {/* ── 5 OPERATIONAL KPI CARDS ─────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 12 }}>
        <div className="card" style={{ padding: '1rem 1.15rem', borderTop: '3px solid #f59e0b' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase' }}>Production Queue</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: 'var(--text-1)', marginTop: 4 }}>
            {scheduledJobs.length + (stats.pendingOrdersCount || 0)}
          </div>
          <div style={{ fontSize: 11, color: '#fbbf24', marginTop: 4 }}>
            {scheduledJobs.length} scheduled · {stats.pendingOrdersCount || 0} approved orders
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.15rem', borderTop: '3px solid #ea580c' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase' }}>Active in Drum</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: activeBatches.length > 0 ? '#fb923c' : 'var(--text-1)', marginTop: 4 }}>
            {activeBatches.length}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 4 }}>
            {activeBatches.length > 0 ? 'Roasting in progress right now' : 'No active drum batch'}
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.15rem', borderTop: '3px solid #10b981' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase' }}>QC-Approved Green</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#34d399', marginTop: 4 }}>
            {(stats.greenAvailableKg || 0).toLocaleString()} <span style={{ fontSize: 13, fontWeight: 600 }}>kg</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 4 }}>
            Across {greenByOrigin.length} Ethiopian origins
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.15rem', borderTop: '3px solid #06b6d4' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase' }}>Average Roast Yield</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#22d3ee', marginTop: 4 }}>
            {stats.avgYield ? `${stats.avgYield}%` : '—'}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 4 }}>
            Avg loss: {stats.avgLossPercent ? `${stats.avgLossPercent}%` : '—'} ({stats.totalBatches || 0} batches)
          </div>
        </div>

        <div className="card" style={{ padding: '1rem 1.15rem', borderTop: '3px solid #8b5cf6' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-2)', textTransform: 'uppercase' }}>Ready for Packaging</div>
          <div style={{ fontSize: 28, fontWeight: 900, color: '#a78bfa', marginTop: 4 }}>
            {(stats.roastedAvailableKg || 0).toLocaleString()} <span style={{ fontSize: 13, fontWeight: 600 }}>kg</span>
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 4 }}>
            {stats.roastedLotCount || 0} roasted lots · {stats.pendingPackingJobs || 0} packing jobs
          </div>
        </div>
      </div>

      {/* ── GREEN COFFEE AWAITING RECEIPT & VERIFICATION ───── */}
      <div className="card" style={{ padding: '1.15rem 1.25rem', borderLeft: '4px solid #3b82f6' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: 'var(--text-1)' }}>
              📥 Green Coffee Awaiting Receipt &amp; Verification ({pendingHandovers.length})
            </h3>
            <div style={{ fontSize: 11.5, color: 'var(--text-2)', marginTop: 2 }}>
              Independently weigh green coffee sent by Storekeeper before roasting is authorized (±0.05 kg tolerance)
            </div>
          </div>
        </div>

        {pendingHandovers.length === 0 ? (
          <div style={{ padding: '1rem', borderRadius: 8, background: 'rgba(255,255,255,0.02)', color: 'var(--text-2)', fontSize: 12.5 }}>
            No green coffee handovers awaiting weighing right now. Approved orders appear here once Storekeeper weighs and sends green lots.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {pendingHandovers.map((h: any) => (
              <div
                key={h.id}
                style={{
                  padding: '0.9rem 1rem',
                  borderRadius: 10,
                  background: h.isUrgent ? 'rgba(239,68,68,0.08)' : 'rgba(59,130,246,0.08)',
                  border: h.isUrgent ? '1px solid rgba(239,68,68,0.45)' : '1px solid rgba(59,130,246,0.35)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#60a5fa' }}>{h.handoverNo}</span>
                    {h.isUrgent && (
                      <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: 'rgba(239,68,68,0.25)', color: '#f87171' }}>
                        🚨 URGENT (≤20kg)
                      </span>
                    )}
                    <strong style={{ fontSize: 13.5 }}>{h.order?.orderNo || '🛡️ Reserve Replenishment'}</strong>
                    {!h.order && (
                      <span style={{ padding: '1px 7px', borderRadius: 99, fontSize: 10, fontWeight: 800, background: 'rgba(16,185,129,0.16)', color: '#34d399' }}>
                        RESERVE
                      </span>
                    )}
                    {Number(h.returnCount || 0) > 0 && (
                      <span style={{ padding: '1px 8px', borderRadius: 99, fontSize: 10, fontWeight: 800, background: 'rgba(139,92,246,0.2)', color: '#c4b5fd', border: '1px solid rgba(139,92,246,0.4)' }}>
                        🔄 Resubmitted (Rev #{h.returnCount})
                      </span>
                    )}
                    <span style={{ fontSize: 12.5, color: 'var(--text-2)' }}>
                      · {h.coffee_origins?.name} ({h.roastLevel} · {h.productForm})
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
                    Target Roasted: <strong style={{ color: 'var(--text-1)' }}>{h.targetRoastedKg} kg</strong> ·
                    Required Green: <strong style={{ color: '#60a5fa' }}>{Number(h.requiredGreenKg || 0).toFixed(2)} kg</strong> ·
                    Dispatched: <strong style={{ color: Number(h.dispatchedWeightKg || 0) + 0.05 < Number(h.requiredGreenKg || 0) ? '#f87171' : '#34d399' }}>{h.dispatchedWeightKg} kg</strong> ·
                    Lots: {(h.lots || []).map((l: any) => `${l.inventory_lot?.lotNo} (${l.quantityKg} kg)`).join(', ')} ·
                    By: {h.storekeeper?.name || 'Storekeeper'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    onClick={() => {
                      setReturnTarget(h);
                      setReturnReason('');
                      setReturnNotes('');
                    }}
                    style={{
                      padding: '8px 13px',
                      borderRadius: 8,
                      border: '1px solid rgba(245,158,11,0.45)',
                      background: 'rgba(245,158,11,0.12)',
                      color: '#fbbf24',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                    }}
                  >
                    ↩️ Return for Correction
                  </button>
                  <button
                    onClick={() => {
                      setVerifyTarget(h);
                      setReceivedWeightKg(Number(h.dispatchedWeightKg || 0));
                      setVerifyNotes('');
                    }}
                    style={{
                      padding: '8px 16px',
                      borderRadius: 8,
                      border: 'none',
                      background: h.isUrgent
                        ? 'linear-gradient(135deg,#dc2626,#ea580c)'
                        : 'linear-gradient(135deg,#2563eb,#4f46e5)',
                      color: '#fff',
                      fontWeight: 800,
                      fontSize: 12.5,
                      cursor: 'pointer',
                    }}
                  >
                    ⚖️ Receive &amp; Weigh Green Coffee
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {discrepancyHandovers.length > 0 && (
          <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.35)' }}>
            <strong style={{ fontSize: 12.5, color: '#f87171' }}>
              ⚠️ Weight Discrepancies — Roasting Locked Pending Manager Resolution ({discrepancyHandovers.length})
            </strong>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              {discrepancyHandovers.map((dh: any) => (
                <div key={dh.id} style={{ fontSize: 12, color: 'var(--text-2)' }}>
                  <strong>{dh.handoverNo}</strong> ({dh.order?.orderNo || 'Reserve Replenishment'} · {dh.coffee_origins?.name}): Sent{' '}
                  <strong>{dh.dispatchedWeightKg} kg</strong> vs Received{' '}
                  <strong>{dh.receivedWeightKg} kg</strong> (Variance:{' '}
                  <strong style={{ color: '#f87171' }}>{dh.weightDifferenceKg} kg</strong>)
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── MAIN WORKSPACE: ACTIVE + SCHEDULED | ORDER QUEUE ─── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 16 }}>
        {/* Left: Active Batches + Scheduled Jobs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Active in Roaster */}
          <div className="card" style={{ padding: '1.15rem 1.25rem', borderLeft: '4px solid #ea580c' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
                🔥 Active Roasting Batches ({activeBatches.length})
              </h3>
              <span style={{ fontSize: 11, color: 'var(--text-2)' }}>Weigh output when drop completes</span>
            </div>

            {activeBatches.length === 0 ? (
              <div style={{ padding: '1.25rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 8, color: 'var(--text-2)', fontSize: 13 }}>
                No batch is currently in the roaster. Start a scheduled job below.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {activeBatches.map((b: any) => {
                  const rs = ROAST_STYLE[b.roastLevel] || ROAST_STYLE.MEDIUM;
                  const job = b.roasting_jobs;
                  return (
                    <div
                      key={b.id}
                      style={{
                        padding: '0.9rem 1rem',
                        borderRadius: 10,
                        background: 'rgba(234,88,12,0.08)',
                        border: '1px solid rgba(234,88,12,0.28)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#fb923c', fontSize: 13 }}>{b.batchNo}</span>
                          <span style={{ fontWeight: 700, color: 'var(--text-1)', fontSize: 13 }}>{job?.coffee_origins?.name}</span>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: rs.bg, color: rs.color }}>
                            {rs.label}
                          </span>
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
                          Input: <strong style={{ color: 'var(--text-1)' }}>{b.greenInputKg} kg</strong>
                          {job?.machines?.name ? ` · ${job.machines.name}` : ''}
                          {b.temperature ? ` · ${b.temperature}°C` : ''}
                          {` · ${elapsedLabel(b.startedAt)}`}
                        </div>
                        {job?.roasting_job_lots?.length > 0 && (
                          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 3 }}>
                            Source Lots: {job.roasting_job_lots.map((jl: any) => jl.inventory_lots?.lotNo).join(', ')}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => openCompleteModal(b)}
                        style={{
                          padding: '8px 14px',
                          borderRadius: 8,
                          background: 'linear-gradient(135deg, #10b981, #059669)',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        ✓ Complete & Weigh Output
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Roasted Coffee Handover to Storekeeper */}
          {(roastedQueue.readyBatches.length > 0 || roastedQueue.returnedHandovers.length > 0) && (
            <div className="card" style={{ padding: '1.15rem 1.25rem', borderLeft: '4px solid #10b981' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
                  📦 Roasted Coffee Handover to Storekeeper ({roastedQueue.readyBatches.length + roastedQueue.returnedHandovers.length})
                </h3>
                <span style={{ fontSize: 11, color: 'var(--text-2)' }}>Weigh output and transfer custody</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {roastedQueue.returnedHandovers.map((h: any) => (
                  <div
                    key={h.id}
                    style={{
                      padding: '0.9rem 1rem',
                      borderRadius: 10,
                      background: 'rgba(239,68,68,0.08)',
                      border: '1px solid rgba(239,68,68,0.35)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#f87171', fontSize: 13 }}>{h.handoverNo}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: 'rgba(239,68,68,0.2)', color: '#fca5a5' }}>
                          RETURNED FOR REVIEW
                        </span>
                        <span style={{ fontWeight: 700, fontSize: 13 }}>{h.coffee_origins?.name} · {h.roastLevel}</span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
                        Reported: <strong>{h.roasterReportedKg} kg</strong> · Storekeeper weighed: <strong style={{ color: '#f87171' }}>{h.storekeeperReceivedKg} kg</strong> · Reason: <strong>{h.returnReason}</strong>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setRoastedModal({ mode: 'resubmit', item: h });
                        setRoastedSendKg(String(h.storekeeperReceivedKg ?? h.roasterReportedKg ?? ''));
                        setRoastedSendNotes('');
                      }}
                      className="btn-primary"
                      style={{ padding: '7px 14px', fontSize: 12, fontWeight: 700, background: 'linear-gradient(135deg,#f59e0b,#d97706)' }}
                    >
                      ✏️ Correct & Resubmit
                    </button>
                  </div>
                ))}

                {roastedQueue.readyBatches.map((b: any) => (
                  <div
                    key={b.id}
                    style={{
                      padding: '0.9rem 1rem',
                      borderRadius: 10,
                      background: 'rgba(16,185,129,0.08)',
                      border: '1px solid rgba(16,185,129,0.3)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#34d399', fontSize: 13 }}>{b.batchNo}</span>
                        <span style={{ fontWeight: 700, fontSize: 13 }}>{b.roasting_jobs?.coffee_origins?.name} · {b.roastLevel}</span>
                        {b.output_lot?.lotNo && (
                          <span style={{ fontSize: 11, fontFamily: 'monospace', color: '#94a3b8' }}>Lot {b.output_lot.lotNo}</span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
                        Actual Roasted Output: <strong style={{ color: '#34d399' }}>{b.roastedOutputKg} kg</strong>
                        {b.roasting_jobs?.orders ? ` · Order ${b.roasting_jobs.orders.orderNo}` : ''}
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setRoastedModal({ mode: 'send', item: b });
                        setRoastedSendKg(String(b.roastedOutputKg ?? ''));
                        setRoastedSendNotes('');
                      }}
                      className="btn-primary"
                      style={{ padding: '7px 14px', fontSize: 12, fontWeight: 800, background: 'linear-gradient(135deg,#10b981,#059669)' }}
                    >
                      📤 SEND ROASTED COFFEE TO STOREKEEPER
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Scheduled Jobs Ready to Start */}
          <div className="card" style={{ padding: '1.15rem 1.25rem', borderLeft: '4px solid #f59e0b' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
                📋 Scheduled Roasting Queue ({scheduledJobs.length})
              </h3>
              <span style={{ fontSize: 11, color: 'var(--text-2)' }}>Green stock reserved</span>
            </div>

            {scheduledJobs.length === 0 ? (
              <div style={{ padding: '1.25rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 8, color: 'var(--text-2)', fontSize: 13 }}>
                No scheduled roasting jobs waiting. Schedule from an approved order or create a new job.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {scheduledJobs.map((j: any) => {
                  const rs = ROAST_STYLE[j.roastLevel] || ROAST_STYLE.MEDIUM;
                  const hasLots = (j.roasting_job_lots || []).length > 0;
                  return (
                    <div
                      key={j.id}
                      style={{
                        padding: '0.85rem 1rem',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.025)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#fbbf24', fontSize: 13 }}>{j.jobNo}</span>
                          <span style={{ fontWeight: 700, color: 'var(--text-1)', fontSize: 13 }}>{j.coffee_origins?.name}</span>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: rs.bg, color: rs.color }}>
                            {rs.label}
                          </span>
                          {j.orders?.isUrgent && (
                            <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 7px', borderRadius: 99, background: 'rgba(239,68,68,0.2)', color: '#f87171', border: '1px solid rgba(239,68,68,0.45)' }}>
                              🚨 URGENT
                            </span>
                          )}
                          {j.orders?.orderNo && (
                            <span style={{ fontSize: 11, color: '#818cf8', fontFamily: 'monospace' }}>
                              {j.orders.orderNo}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
                          Target Output: <strong style={{ color: 'var(--text-1)' }}>{j.targetWeightKg} kg</strong>
                          {j.green_handover && (
                            <> · Handover <strong style={{ color: '#34d399' }}>{j.green_handover.handoverNo}</strong> ({j.green_handover.receivedWeightKg || j.green_handover.dispatchedWeightKg} kg verified)</>
                          )}
                          {j.machines?.name ? ` · ${j.machines.name}` : ''}
                          {hasLots
                            ? ` · Lot: ${j.roasting_job_lots.map((jl: any) => `${jl.inventory_lots?.lotNo} (${jl.quantityKg}kg)`).join(', ')}`
                            : ' · ⚠️ No green lot assigned'}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        {j.handoverVerified === false ? (
                          <span
                            style={{
                              padding: '6px 12px',
                              borderRadius: 8,
                              background: 'rgba(239,68,68,0.14)',
                              border: '1px solid rgba(239,68,68,0.35)',
                              color: '#f87171',
                              fontSize: 11.5,
                              fontWeight: 800,
                            }}
                          >
                            🔒 Locked · Awaiting Handover Verification
                          </span>
                        ) : hasLots ? (
                          <button
                            onClick={() => openStartModal(j)}
                            style={{
                              padding: '7px 14px',
                              borderRadius: 8,
                              background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                              color: '#fff',
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            🔥 Start Roast
                          </button>
                        ) : (
                          <button
                            onClick={() => navigate('/roasting')}
                            style={{
                              padding: '7px 12px',
                              borderRadius: 8,
                              background: 'rgba(239,68,68,0.15)',
                              border: '1px solid rgba(239,68,68,0.35)',
                              color: '#fca5a5',
                              fontSize: 12,
                              fontWeight: 700,
                            }}
                          >
                            Assign Green Lot →
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setCancelTarget(j);
                            setCancelReason('');
                          }}
                          style={{
                            padding: '7px 11px',
                            borderRadius: 8,
                            background: 'rgba(244,63,94,0.12)',
                            border: '1px solid rgba(244,63,94,0.35)',
                            color: '#fb7185',
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Approved Customer Orders Awaiting Production */}
        <div className="card" style={{ padding: '1.15rem 1.25rem', borderLeft: '4px solid #6366f1' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
                📦 Verified Demand Ready to Roast ({orderQueue.length})
              </h3>
              <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
                Verified Storekeeper handovers ready for roasting execution
              </div>
            </div>
          </div>

          {orderQueue.length === 0 ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', background: 'rgba(255,255,255,0.02)', borderRadius: 8, color: 'var(--text-2)', fontSize: 13 }}>
              All approved customer orders currently have roasting jobs scheduled.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {orderQueue.map((item: any) => {
                const rs = ROAST_STYLE[item.lineItem?.roastLevel] || ROAST_STYLE.MEDIUM;
                return (
                  <div
                    key={item.lineItem.id}
                    style={{
                      padding: '0.9rem 1rem',
                      borderRadius: 10,
                      background: 'rgba(255,255,255,0.025)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        {item.isUrgent && (
                          <span style={{ fontSize: 10, fontWeight: 800, padding: '2px 8px', borderRadius: 99, background: 'rgba(239,68,68,0.22)', color: '#f87171', border: '1px solid rgba(239,68,68,0.45)' }}>
                            🚨 URGENT (≤20kg)
                          </span>
                        )}
                        <span style={{ fontFamily: 'monospace', fontWeight: 800, color: '#818cf8', fontSize: 13 }}>{item.orderNo}</span>
                        <span style={{ fontWeight: 700, color: 'var(--text-1)', fontSize: 13 }}>{item.customer?.name}</span>
                        <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: rs.bg, color: rs.color }}>
                          {rs.label}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-2)', marginTop: 4 }}>
                        <strong style={{ color: 'var(--text-1)' }}>{item.lineItem?.coffee_origins?.name}</strong>
                        {` · Ordered ${item.orderedKg ?? item.lineItem?.weightKg} kg`}
                        {item.reservedFromStockKg > 0 ? ` (${item.reservedFromStockKg} kg from stock)` : ''}
                        {` · To Roast: `}
                        <strong style={{ color: '#818cf8' }}>{item.remainingProductionKg ?? item.plannedRoastedOutputKg} kg</strong>
                        {` ${item.lineItem?.productForm} · Req. Green: `}
                        <strong style={{ color: '#fbbf24' }}>{item.plannedGreenInputKg} kg</strong>
                        {` (${item.expectedYieldPct}% yield)`}
                      </div>
                      <div style={{ fontSize: 11, marginTop: 3, color: item.hasEnoughGreen ? '#34d399' : '#f87171' }}>
                        QC-Approved Stock: {item.availableGreenKg} kg {item.hasEnoughGreen ? '✓ Sufficient' : '⚠️ Insufficient'}
                      </div>
                    </div>

                    {item.existingRoastingJob ? (
                      <span style={{ padding: '5px 10px', borderRadius: 6, background: 'rgba(16,185,129,0.14)', color: '#34d399', fontSize: 11, fontWeight: 700 }}>
                        ✓ {item.existingRoastingJob.jobNo} ({item.existingRoastingJob.status})
                      </span>
                    ) : item.hasEnoughGreen ? (
                      <button
                        onClick={() => openScheduleForOrder(item)}
                        style={{
                          padding: '7px 14px',
                          borderRadius: 8,
                          background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 700,
                        }}
                      >
                        Schedule & Reserve
                      </button>
                    ) : (
                      <span style={{ padding: '5px 10px', borderRadius: 6, background: 'rgba(239,68,68,0.14)', color: '#fca5a5', fontSize: 11, fontWeight: 700 }}>
                        Need Green + QC
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── GREEN COFFEE BY ORIGIN + BATCH YIELD CHART ──────── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 16 }}>
        {/* Eligible Green Coffee by Origin */}
        <div className="card" style={{ padding: '1.15rem 1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
                🌿 Eligible Green Coffee by Origin
              </h3>
              <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
                Only Storekeeper-accepted & QC-passed lots (holding/rejected lots strictly excluded)
              </div>
            </div>
            <button
              onClick={() => navigate('/roasting')}
              style={{ fontSize: 11, fontWeight: 700, color: '#34d399', background: 'rgba(16,185,129,0.12)', padding: '5px 10px', borderRadius: 6 }}
            >
              Inspect Lots →
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {greenByOrigin.map((o: any) => {
              const total = o.availableKg + o.reservedKg;
              const pctAvail = total > 0 ? Math.round((o.availableKg / total) * 100) : 100;
              return (
                <div key={o.originId} style={{ padding: '0.7rem 0.9rem', borderRadius: 8, background: 'rgba(255,255,255,0.025)', border: '1px solid var(--border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <div>
                      <span style={{ fontWeight: 700, color: 'var(--text-1)', fontSize: 13 }}>{o.originName}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-2)', marginLeft: 8 }}>{o.lotCount} accepted lot(s)</span>
                    </div>
                    <div style={{ fontSize: 12 }}>
                      <strong style={{ color: '#34d399' }}>{o.availableKg.toLocaleString()} kg</strong>
                      <span style={{ color: 'var(--text-2)' }}> avail</span>
                      {o.reservedKg > 0 && (
                        <span style={{ color: '#fbbf24', marginLeft: 8 }}>· {o.reservedKg.toLocaleString()} kg reserved</span>
                      )}
                    </div>
                  </div>
                  <div style={{ height: 6, borderRadius: 99, background: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
                    <div style={{ width: `${pctAvail}%`, height: '100%', background: 'linear-gradient(90deg, #10b981, #34d399)' }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Batch Yield & Loss Chart */}
        <div className="card" style={{ padding: '1.15rem 1.25rem', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
                📊 Recent Batch Output & Yield (%)
              </h3>
              <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
                Actual green input vs roasted output across completed batches
              </div>
            </div>
          </div>

          {chartData.length === 0 ? (
            <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
              No completed roasting batches yet.
            </div>
          ) : (
            <div style={{ width: '100%', height: 240, minWidth: 0 }}>
              <ResponsiveContainer width="100%" height={240}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="name" stroke="#8b92b2" fontSize={11} />
                  <YAxis yAxisId="left" stroke="#8b92b2" fontSize={11} unit="kg" />
                  <YAxis yAxisId="right" orientation="right" stroke="#22d3ee" fontSize={11} domain={[65, 100]} unit="%" />
                  <Tooltip
                    contentStyle={{ background: '#141829', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 8, fontSize: 12 }}
                  />
                  <Bar yAxisId="left" dataKey="input" name="Green Input (kg)" fill="#475569" radius={[4, 4, 0, 0]} />
                  <Bar yAxisId="left" dataKey="output" name="Roasted Output (kg)" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="right" type="monotone" dataKey="yieldPct" name="Yield (%)" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 4 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* ── ROASTED OUTPUT AWAITING PACKAGING ───────────────── */}
      <div className="card" style={{ padding: '1.15rem 1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, color: 'var(--text-1)' }}>
              ☕ Roasted Coffee Output Available for Packaging ({roastedLots.length})
            </h3>
            <div style={{ fontSize: 11, color: 'var(--text-2)', marginTop: 2 }}>
              Traceable roasted lots registered in Roasted Coffee Store — ready for downstream packaging
            </div>
          </div>
          <button
            onClick={() => navigate('/packaging')}
            style={{
              padding: '7px 14px',
              borderRadius: 8,
              background: 'rgba(139,92,246,0.16)',
              border: '1px solid rgba(139,92,246,0.35)',
              color: '#c4b5fd',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            📦 Open Packaging Handoff →
          </button>
        </div>

        {roastedLots.length === 0 ? (
          <div style={{ padding: '1.25rem', textAlign: 'center', color: 'var(--text-2)', fontSize: 13 }}>
            No unallocated roasted coffee lots waiting for packaging.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-2)', fontSize: 11, textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Lot No</th>
                  <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Origin</th>
                  <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Roast Level</th>
                  <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Source Batch</th>
                  <th style={{ padding: '0.6rem 0.75rem', textAlign: 'right' }}>Available (kg)</th>
                  <th style={{ padding: '0.6rem 0.75rem', textAlign: 'left' }}>Warehouse</th>
                </tr>
              </thead>
              <tbody>
                {roastedLots.map((lot: any) => {
                  const rs = ROAST_STYLE[lot.roastLevel] || ROAST_STYLE.MEDIUM;
                  return (
                    <tr key={lot.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                      <td style={{ padding: '0.7rem 0.75rem', fontFamily: 'monospace', fontWeight: 800, color: '#a78bfa' }}>{lot.lotNo}</td>
                      <td style={{ padding: '0.7rem 0.75rem', fontWeight: 600, color: 'var(--text-1)' }}>{lot.coffee_origins?.name}</td>
                      <td style={{ padding: '0.7rem 0.75rem' }}>
                        <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 99, background: rs.bg, color: rs.color }}>
                          {rs.label}
                        </span>
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem', fontFamily: 'monospace', color: 'var(--text-2)' }}>
                        {lot.roasting_batch_output?.batchNo || '—'}
                        {lot.roasting_batch_output?.yieldPercent ? ` (${lot.roasting_batch_output.yieldPercent}%)` : ''}
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem', textAlign: 'right', fontWeight: 800, color: '#34d399' }}>
                        {lot.availableWeightKg.toFixed(2)} kg
                      </td>
                      <td style={{ padding: '0.7rem 0.75rem', color: 'var(--text-2)' }}>{lot.warehouses?.name || 'Roasted Store'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── MODAL: SCHEDULE ROASTING JOB ────────────────────── */}
      <Modal open={openSchedule} onClose={() => setOpenSchedule(false)} title="🔥 Schedule Roasting Job & Reserve Green Coffee" width={640}>
        <form onSubmit={submitSchedule} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Coffee Origin *</label>
              <select
                className="form-input"
                value={scheduleForm.originId}
                required
                onChange={(e) => {
                  const oid = e.target.value;
                  setScheduleForm({ ...scheduleForm, originId: oid });
                  autoAllocateFifo(oid, scheduleForm.targetWeightKg);
                }}
              >
                <option value="">Select origin...</option>
                {origins.map((o: any) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Target Roast Level *</label>
              <select
                className="form-input"
                value={scheduleForm.roastLevel}
                onChange={(e) => setScheduleForm({ ...scheduleForm, roastLevel: e.target.value })}
              >
                <option value="LIGHT">Light</option>
                <option value="MEDIUM">Medium</option>
                <option value="MEDIUM_DARK">Medium-Dark</option>
                <option value="DARK">Dark</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Planned Green Input (kg) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                className="form-input"
                value={scheduleForm.targetWeightKg}
                required
                onChange={(e) => setScheduleForm({ ...scheduleForm, targetWeightKg: Number(e.target.value) })}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Roasting Machine</label>
              <select
                className="form-input"
                value={scheduleForm.machineId}
                onChange={(e) => setScheduleForm({ ...scheduleForm, machineId: e.target.value })}
              >
                <option value="">Any available roaster</option>
                {machines.map((m: any) => (
                  <option key={m.id} value={m.id}>{m.name} ({m.status})</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)' }}>
                QC-Approved Green Lots (Allocated: {totalAllocatedInModal.toFixed(2)} / {scheduleForm.targetWeightKg} kg)
              </label>
              <button
                type="button"
                onClick={() => autoAllocateFifo(scheduleForm.originId, scheduleForm.targetWeightKg)}
                style={{ fontSize: 11, fontWeight: 700, color: '#fbbf24', background: 'rgba(245,158,11,0.14)', padding: '3px 9px', borderRadius: 6 }}
              >
                Auto-Allocate FIFO
              </button>
            </div>
            {originGreenLots.length === 0 ? (
              <div style={{ padding: '0.8rem', borderRadius: 8, background: 'rgba(239,68,68,0.1)', color: '#fca5a5', fontSize: 12 }}>
                No QC-approved green lots available for this origin.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 170, overflowY: 'auto' }}>
                {originGreenLots.map((lot: any) => (
                  <div
                    key={lot.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.5rem 0.75rem',
                      borderRadius: 8,
                      background: 'rgba(255,255,255,0.03)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    <div>
                      <div style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: 12, color: '#34d399' }}>{lot.lotNo}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-2)' }}>
                        Avail: {lot.availableWeightKg} kg · {lot.grade || 'Standard'} · {lot.warehouses?.name || 'Green Warehouse'}
                      </div>
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max={lot.availableWeightKg}
                      placeholder="0 kg"
                      className="form-input"
                      style={{ width: 110, textAlign: 'right' }}
                      value={lotAllocations[lot.id] || ''}
                      onChange={(e) => setLotAllocations({ ...lotAllocations, [lot.id]: Number(e.target.value) })}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Roasting Notes / Instructions</label>
            <input
              className="form-input"
              value={scheduleForm.notes}
              onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })}
              placeholder="Profile notes, charge temp, customer instructions..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" onClick={() => setOpenSchedule(false)} className="btn-secondary">Cancel</button>
            <SubmitBtn loading={saving} label="Reserve Lots & Schedule" />
          </div>
        </form>
      </Modal>

      {/* ── MODAL: START ROASTING BATCH ─────────────────────── */}
      <Modal open={openStart} onClose={() => setOpenStart(false)} title={`🔥 Start Batch — ${selectedJob?.jobNo || ''}`} width={480}>
        <form onSubmit={submitStart} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.25)', fontSize: 12, color: 'var(--text-1)' }}>
            Origin: <strong>{selectedJob?.coffee_origins?.name}</strong> · Target: <strong>{selectedJob?.targetWeightKg} kg</strong>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Green Input (kg) *</label>
              <input
                type="number"
                step="any"
                min="0.01"
                className="form-input"
                value={startForm.greenInputKg}
                required
                onChange={(e) => setStartForm({ ...startForm, greenInputKg: Number(e.target.value) })}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Roast Level</label>
              <select
                className="form-input"
                value={startForm.roastLevel}
                onChange={(e) => setStartForm({ ...startForm, roastLevel: e.target.value })}
              >
                <option value="LIGHT">Light</option>
                <option value="MEDIUM">Medium</option>
                <option value="MEDIUM_DARK">Medium-Dark</option>
                <option value="DARK">Dark</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Charge Temp (°C)</label>
              <input
                type="number"
                className="form-input"
                value={startForm.temperature}
                onChange={(e) => setStartForm({ ...startForm, temperature: Number(e.target.value) })}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Target Duration (min)</label>
              <input
                type="number"
                className="form-input"
                value={startForm.durationMinutes}
                onChange={(e) => setStartForm({ ...startForm, durationMinutes: Number(e.target.value) })}
              />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Batch Notes</label>
            <input
              className="form-input"
              value={startForm.notes}
              onChange={(e) => setStartForm({ ...startForm, notes: e.target.value })}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" onClick={() => setOpenStart(false)} className="btn-secondary">Cancel</button>
            <SubmitBtn loading={saving} label="🔥 Start Roasting" />
          </div>
        </form>
      </Modal>

      {/* ── MODAL: COMPLETE BATCH & WEIGH OUTPUT ────────────── */}
      <Modal open={openComplete} onClose={() => setOpenComplete(false)} title={`✓ Complete Batch — ${selectedBatch?.batchNo || ''}`} width={520}>
        <form onSubmit={submitComplete} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, padding: '0.8rem', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>Green Input</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-1)' }}>{liveInput} kg</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>Roast Yield</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: liveAbnormal ? '#ef4444' : '#22d3ee' }}>{liveYieldPct}%</div>
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-2)' }}>Moisture Loss</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: '#f59e0b' }}>{liveLossKg} kg</div>
            </div>
          </div>

          {liveAbnormal && (
            <div style={{ padding: '0.65rem 0.85rem', borderRadius: 8, background: 'rgba(239,68,68,0.14)', border: '1px solid rgba(239,68,68,0.35)', color: '#fca5a5', fontSize: 12 }}>
              ⚠️ Yield ({liveYieldPct}%) is below standard minimum ({liveStd?.minYieldPct}%) for {selectedBatch?.roastLevel}. Managers will be alerted on completion.
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Actual Roasted Output (kg) *</label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                max={liveInput}
                className="form-input"
                value={completeForm.roastedOutputKg}
                required
                onChange={(e) => setCompleteForm({ ...completeForm, roastedOutputKg: Number(e.target.value) })}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Destination Warehouse</label>
              <select
                className="form-input"
                value={completeForm.warehouseId}
                onChange={(e) => setCompleteForm({ ...completeForm, warehouseId: e.target.value })}
              >
                {warehouses.map((w: any) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Drop Temp (°C)</label>
              <input
                type="number"
                className="form-input"
                value={completeForm.temperature}
                onChange={(e) => setCompleteForm({ ...completeForm, temperature: Number(e.target.value) })}
              />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Roast Duration (min)</label>
              <input
                type="number"
                className="form-input"
                value={completeForm.durationMinutes}
                onChange={(e) => setCompleteForm({ ...completeForm, durationMinutes: Number(e.target.value) })}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 5 }}>Final Roasting Notes</label>
            <input
              className="form-input"
              value={completeForm.notes}
              onChange={(e) => setCompleteForm({ ...completeForm, notes: e.target.value })}
              placeholder="First crack time, development notes, cupping remarks..."
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" onClick={() => setOpenComplete(false)} className="btn-secondary">Cancel</button>
            <SubmitBtn loading={saving} label="Finalize & Register Roasted Lot" />
          </div>
        </form>
      </Modal>

      {/* ── MODAL: INDEPENDENT GREEN RECEIPT & WEIGHING ────── */}
      <Modal
        open={!!verifyTarget}
        onClose={() => setVerifyTarget(null)}
        title={`⚖️ Receive & Weigh Green Handover — ${verifyTarget?.handoverNo || ''}`}
        width={540}
      >
        {verifyTarget && (() => {
          const dispatched = Number(verifyTarget.dispatchedWeightKg || 0);
          const rec = Number(receivedWeightKg || 0);
          const diff = Number((rec - dispatched).toFixed(2));
          const tol = Number(verifyTarget.toleranceKg || 0.05);
          const isMatch = rec > 0 && Math.abs(diff) <= tol;
          return (
            <form onSubmit={submitVerifyHandover} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ padding: 12, borderRadius: 8, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)', fontSize: 13 }}>
                <div><strong>Order:</strong> {verifyTarget.order?.orderNo} ({verifyTarget.coffee_origins?.name} · {verifyTarget.roastLevel} · {verifyTarget.productForm})</div>
                <div><strong>Customer Target Roasted:</strong> {verifyTarget.targetRoastedKg} kg</div>
                <div><strong>Storekeeper Dispatched Weight:</strong> <strong style={{ color: '#34d399' }}>{dispatched.toFixed(2)} kg</strong></div>
                <div><strong>Lots:</strong> {(verifyTarget.lots || []).map((l: any) => `${l.inventory_lot?.lotNo} (${l.quantityKg} kg)`).join(', ')}</div>
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
                  Actual Weight Received (kg) — Independent Roaster Scale *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className="form-input"
                  value={receivedWeightKg}
                  onChange={(e) => setReceivedWeightKg(Number(e.target.value))}
                />
              </div>

              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 8,
                  fontSize: 12.5,
                  fontWeight: 700,
                  background: isMatch ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)',
                  color: isMatch ? '#34d399' : '#f87171',
                  border: `1px solid ${isMatch ? 'rgba(16,185,129,0.4)' : 'rgba(239,68,68,0.4)'}`,
                }}
              >
                Difference: {diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} kg · Tolerance: ±{tol} kg →{' '}
                {isMatch
                  ? '✓ Within tolerance — Verifies receipt & unlocks roasting job'
                  : '⚠️ Exceeds tolerance — Flags discrepancy & blocks roasting until Manager resolution'}
              </div>

              <div>
                <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
                  Verification / Inspection Notes
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Optional bag condition or scale remarks"
                  value={verifyNotes}
                  onChange={(e) => setVerifyNotes(e.target.value)}
                />
              </div>

              <SubmitBtn
                loading={saving}
                label={isMatch ? '✅ Confirm Receipt & Unlock Roasting' : '⚠️ Submit Weight & Log Discrepancy'}
              />
            </form>
          );
        })()}
      </Modal>
      {/* ── MODAL: CANCEL ROASTING JOB ──────────────────────── */}
      <Modal
        open={!!cancelTarget}
        onClose={() => setCancelTarget(null)}
        title={`✕ Cancel Roasting Job — ${cancelTarget?.jobNo || ''}`}
        width={480}
      >
        {cancelTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              setSaving(true);
              try {
                const res = await api.post(`/roasting/${cancelTarget.id}/cancel`, {
                  reason: cancelReason.trim() || 'Cancelled by Head Roaster',
                });
                const released = Number(res.data?.releasedQuantityKg ?? res.data?.data?.releasedQuantityKg ?? 0);
                showToast(
                  'success',
                  `Cancelled ${cancelTarget.jobNo} and released ${released.toFixed(2)} kg green coffee back to Storekeeper.`,
                );
                setCancelTarget(null);
                await loadDashboard();
              } catch (err: any) {
                showToast('error', err?.response?.data?.message || 'Failed to cancel roasting job.');
              } finally {
                setSaving(false);
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.5 }}>
              Cancelling <strong>{cancelTarget.jobNo}</strong> ({cancelTarget.coffee_origins?.name} · {cancelTarget.roastLevel}) will:
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                <li>Release reserved green coffee back to available stock.</li>
                <li>Cancel the linked Storekeeper handover so it can be re-prepared and resent.</li>
                <li>Notify the Storekeeper immediately.</li>
              </ul>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
                Cancellation Reason *
              </label>
              <input
                type="text"
                required
                minLength={3}
                className="form-input"
                placeholder="e.g., Roaster maintenance, wrong roast profile, bag issue"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <SubmitBtn
              loading={saving}
              label="Confirm Cancel & Release Green Coffee"
              onCancel={() => setCancelTarget(null)}
            />
          </form>
        )}
      </Modal>

      {/* ── MODAL: RETURN HANDOVER TO STOREKEEPER FOR CORRECTION ── */}
      <Modal
        open={!!returnTarget}
        onClose={() => setReturnTarget(null)}
        title={`↩️ Return to Storekeeper for Correction — ${returnTarget?.handoverNo || ''}`}
        width={520}
      >
        {returnTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (saving) return;
              if (returnReason.trim().length < 5) {
                showToast('error', 'Please enter a return reason of at least 5 characters.');
                return;
              }
              setSaving(true);
              try {
                await api.post(`/green-handovers/${returnTarget.id}/return-for-correction`, {
                  reason: returnReason.trim(),
                  notes: returnNotes.trim() || undefined,
                });
                showToast(
                  'success',
                  `Returned ${returnTarget.handoverNo} to Storekeeper for correction & resubmission.`,
                );
                setReturnTarget(null);
                await loadDashboard();
              } catch (err: any) {
                showToast('error', err?.response?.data?.message || 'Failed to return handover for correction.');
              } finally {
                setSaving(false);
              }
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div style={{ padding: 12, borderRadius: 8, background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', fontSize: 12.5 }}>
              <div><strong>Context:</strong> {returnTarget.order?.orderNo || 'Standalone Reserve Replenishment'} · {returnTarget.coffee_origins?.name} ({returnTarget.roastLevel})</div>
              <div style={{ marginTop: 4 }}>
                <strong>Required Green:</strong> {Number(returnTarget.requiredGreenKg || 0).toFixed(2)} kg ·{' '}
                <strong>Dispatched:</strong> {Number(returnTarget.dispatchedWeightKg || 0).toFixed(2)} kg ·{' '}
                <strong>Variance:</strong>{' '}
                <span style={{ color: Number(returnTarget.dispatchedWeightKg || 0) < Number(returnTarget.requiredGreenKg || 0) ? '#f87171' : '#34d399', fontWeight: 800 }}>
                  {(Number(returnTarget.dispatchedWeightKg || 0) - Number(returnTarget.requiredGreenKg || 0)).toFixed(2)} kg
                </span>
              </div>
              <div style={{ marginTop: 4, color: 'var(--text-2)' }}>
                <strong>Lots:</strong> {(returnTarget.lots || []).map((l: any) => `${l.inventory_lot?.lotNo} (${l.quantityKg} kg)`).join(', ')}
              </div>
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
                Return Reason (Required, min 5 chars) *
              </label>
              <textarea
                required
                minLength={5}
                rows={3}
                className="form-input"
                placeholder="Explain why this handover must be corrected by Storekeeper (e.g. missing yield loss for 20 kg reserve)"
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              />
            </div>

            <div>
              <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
                Additional Notes (Optional)
              </label>
              <input
                type="text"
                className="form-input"
                placeholder="Optional instructions for Storekeeper"
                value={returnNotes}
                onChange={(e) => setReturnNotes(e.target.value)}
              />
            </div>

            <SubmitBtn
              loading={saving}
              label="↩️ Return to Storekeeper for Correction"
              onCancel={() => setReturnTarget(null)}
            />
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(roastedModal)}
        onClose={() => { if (!saving) setRoastedModal(null); }}
        title={roastedModal?.mode === 'send' ? `📤 Send Roasted Coffee to Storekeeper — ${roastedModal?.item?.batchNo}` : `✏️ Correct & Resubmit — ${roastedModal?.item?.handoverNo}`}
        width={480}
      >
        <form onSubmit={submitRoastedHandover} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {roastedModal?.mode === 'resubmit' && (
            <div style={{ padding: '0.75rem', borderRadius: 8, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', fontSize: 12, color: '#fca5a5' }}>
              <strong>Storekeeper Return Reason:</strong> {roastedModal.item.returnReason}<br />
              Storekeeper weighed: <strong>{roastedModal.item.storekeeperReceivedKg} kg</strong> (vs previously reported {roastedModal.item.roasterReportedKg} kg)
            </div>
          )}
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
              Actual Roasted Weight Weighed by Head Roaster (kg) *
            </label>
            <input
              type="number"
              step="any"
              min="0.01"
              required
              className="form-input"
              value={roastedSendKg}
              onChange={(e) => setRoastedSendKg(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-2)', display: 'block', marginBottom: 4 }}>
              Handover Notes
            </label>
            <input
              type="text"
              className="form-input"
              placeholder="Bag count, moisture, or correction notes..."
              value={roastedSendNotes}
              onChange={(e) => setRoastedSendNotes(e.target.value)}
            />
          </div>
          <SubmitBtn
            loading={saving}
            label={roastedModal?.mode === 'send' ? 'SEND ROASTED COFFEE TO STOREKEEPER' : 'RESUBMIT TO STOREKEEPER'}
            onCancel={() => setRoastedModal(null)}
          />
        </form>
      </Modal>
    </div>
  );
}
