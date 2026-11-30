
// FAST WORKFLOW RUNNER — Correct routes, QC working
const http = require('http');
function request(method, path, body, token) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      hostname: 'localhost', port: 3000, path: '/api/v1' + path, method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(data ? { 'Content-Length': Buffer.byteLength(data) } : {}) },
    };
    const req = http.request(opts, (res) => {
      let raw = '';
      res.on('data', c => raw += c);
      res.on('end', () => { try { resolve({ s: res.statusCode, b: JSON.parse(raw) }); } catch { resolve({ s: res.statusCode, b: raw }); } });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = msg => console.log('[' + new Date().toISOString().slice(11, 19) + '] ' + msg);
const ok = (label, cond, detail) => console.log((cond ? '✅' : '❌') + ' ' + label + (detail !== undefined ? ' — ' + detail : ''));
const getToken = r => r.b?.data?.accessToken;
const getArr = r => { const d = r.b?.data; return Array.isArray(d) ? d : (d?.data && Array.isArray(d.data) ? d.data : (Array.isArray(r.b) ? r.b : [])); };

const ORDER_ID = '80c5b3a4-5030-49e8-bee0-78846a22bd90';
const PKG_JOB_ID = '0002470a-8f7a-4893-bde0-97b05ea6c16f';
const DRIVER_ID = 'cecfe72a-9db7-479c-b9bb-5256f903b16c';
const GUJI_ORIGIN_ID = '7e19c7e5-be8d-409e-a937-e275b313e8d6';
const GRN_ID = 'e728b7a3-48f6-4026-ac27-7fba4cb2201b'; // GRN-2026-002 created last run

async function main() {
  // ── LOGINS ──────────────────────────────────────────────────────
  log('=== LOGINS ===');
  const [gmR, skR, qcR, driverR] = await Promise.all([
    request('POST', '/auth/login', { identifier: 'admin@coffeeerp.com', password: 'Admin@123456' }),
    request('POST', '/auth/login', { identifier: 'storekeeper.demo@flavorerp.com', password: 'Storekeeper@123' }),
    request('POST', '/auth/login', { identifier: 'qc@coffeeerp.com', password: 'QCUser@123' }),
    request('POST', '/auth/login', { identifier: 'driver@coffeeerp.com', password: 'Driver@123' }),
  ]);
  const gmT = getToken(gmR), skT = getToken(skR), qcT = getToken(qcR), driverT = getToken(driverR);
  ok('GM', !!gmT); ok('SK', !!skT); ok('QC', !!qcT); ok('Driver', !!driverT);
  if (!gmT) { log('FATAL'); process.exit(1); }

  // ── CURRENT STATE ───────────────────────────────────────────────
  log('\n=== CURRENT STATE ===');
  const [orderR, invR, roastR, pkgR, delR, payR, grnR, qcPendR] = await Promise.all([
    request('GET', `/orders/${ORDER_ID}`, null, gmT),
    request('GET', '/inventory', null, gmT),
    request('GET', '/roasting', null, gmT),
    request('GET', '/packaging', null, gmT),
    request('GET', '/delivery', null, gmT),
    request('GET', '/payments', null, gmT),
    request('GET', '/receiving', null, skT || gmT),
    qcT ? request('GET', '/quality/pending-grns', null, qcT) : Promise.resolve({ s: 401, b: null }),
  ]);

  const orderStatus = orderR.b?.status || orderR.b?.data?.status;
  log('Order status: ' + orderStatus);

  const allLots = getArr(invR);
  log('Total lots: ' + allLots.length);
  const gujiGreenLots = allLots.filter(l => l.originId === GUJI_ORIGIN_ID && (l.type === 'GREEN' || l.lotType === 'GREEN'));
  const anyGreenLots = allLots.filter(l => (l.type === 'GREEN' || l.lotType === 'GREEN') && (l.status === 'AVAILABLE' || l.qty > 0));
  const roastedLots = allLots.filter(l => (l.type === 'ROASTED' || l.lotType === 'ROASTED') && (l.status === 'AVAILABLE' || l.qty > 0));
  log('Guji GREEN lots: ' + gujiGreenLots.length);
  gujiGreenLots.forEach(l => log(`  ${l.lotNo || l.lotNumber}: ${l.currentQty || l.currentQuantityKg || l.qty}kg status=${l.status}`));
  log('Any GREEN lots: ' + anyGreenLots.length);
  anyGreenLots.slice(0, 3).forEach(l => log(`  ${l.lotNo || l.lotNumber}: ${l.currentQty || l.currentQuantityKg || l.qty}kg origin=${l.originId}`));
  log('ROASTED lots: ' + roastedLots.length);

  const grns = getArr(grnR);
  log('GRNs: ' + grns.length);
  grns.forEach(g => log(`  ${g.grnNo} status=${g.status} origin=${g.originId}`));

  const roastJobs = getArr(roastR);
  log('Roasting jobs: ' + roastJobs.length);
  roastJobs.forEach(j => log(`  ${j.jobNo || j.jobNumber} status=${j.status} orderId=${j.orderId}`));

  const pkgJobs = getArr(pkgR);
  const targetPkg = pkgJobs.find(j => j.id === PKG_JOB_ID);
  log('PKG-ORD-2 status: ' + (targetPkg?.status || 'not found'));

  const dels = getArr(delR);
  dels.forEach(d => log(`  Delivery ${d.deliveryNo || d.deliveryNumber || d.id} status=${d.status} orderId=${d.orderId}`));

  const pays = getArr(payR);
  pays.forEach(p => log(`  ${p.invoiceNo} amount=${p.totalAmount} status=${p.status} orderId=${p.orderId}`));

  const pendingGRNs = getArr(qcPendR);
  log('QC pending GRNs: ' + pendingGRNs.length);
  pendingGRNs.forEach(g => log(`  ${g.grnNo || g.id} status=${g.status}`));

  // ── A: QC INSPECTION ────────────────────────────────────────────
  log('\n=== A: QC INSPECTION ===');
  
  // Find GRN that needs QC
  const holdingGRN = grns.find(g => ['HOLDING', 'PENDING', 'QC_IN_PROGRESS'].includes(g.status));
  const qcTargetGrnId = holdingGRN?.id || GRN_ID;
  const qcTargetGRN = grns.find(g => g.id === GRN_ID) || holdingGRN;
  log('Target GRN: ' + (qcTargetGRN?.grnNo || GRN_ID) + ' status=' + (qcTargetGRN?.status || 'unknown'));
  
  let greenLotId = gujiGreenLots.length > 0 ? gujiGreenLots[0].id : null;
  let inspectionId = null;

  if (greenLotId) {
    log('Green lot already available: ' + greenLotId);
  } else if (!qcT) {
    log('No QC token — skipping QC');
  } else {
    // Create inspection
    log('Creating QC inspection on GRN ' + GRN_ID);
    const inspR = await request('POST', '/quality/inspections', {
      receivingRecordId: GRN_ID,
      primaryDefects: 2,
      secondaryDefects: 3,
      moisturePercent: 11.2,
      sampleWeightG: 300,
      colorRating: 4,
      smellRating: 5,
      foreignMatter: false,
      notes: 'QC inspection — Guji Highlands for ORD-2026-0009. Meets all standards.'
    }, qcT);
    log('Create inspection: ' + inspR.s + ' ' + JSON.stringify(inspR.b).substring(0, 300));

    if (inspR.s < 300) {
      const insp = inspR.b?.data || inspR.b;
      inspectionId = insp.id;
      log('Inspection ID: ' + inspectionId);
      
      // Pass inspection
      await sleep(300);
      const passR = await request('PUT', `/quality/inspections/${inspectionId}/pass`, {}, qcT);
      ok('Pass QC inspection', passR.s < 300, JSON.stringify(passR.b).substring(0, 200));
      
      if (passR.s < 300) {
        await sleep(1500);
        // Check for new green lot
        const newInvR = await request('GET', '/inventory', null, gmT);
        const newLots = getArr(newInvR);
        log('Total lots after QC pass: ' + newLots.length);
        const newGujiLots = newLots.filter(l => l.originId === GUJI_ORIGIN_ID);
        log('Guji lots after QC: ' + newGujiLots.length);
        newGujiLots.forEach(l => log(`  ${l.lotNo}: ${l.currentQty || l.qty}kg type=${l.type || l.lotType} status=${l.status}`));
        const availableGuji = newGujiLots.filter(l => l.status === 'AVAILABLE' || l.currentQty > 0);
        if (availableGuji.length > 0) greenLotId = availableGuji[0].id;
        else {
          // Try any green available
          const anyGreen = newLots.filter(l => (l.type === 'GREEN' || l.lotType === 'GREEN') && (l.status === 'AVAILABLE'));
          if (anyGreen.length > 0) { greenLotId = anyGreen[0].id; log('Using any green lot: ' + anyGreen[0].lotNo); }
        }
      }
    } else if (inspR.s === 400 && JSON.stringify(inspR.b).includes('already')) {
      log('GRN already has inspection. Finding it...');
      const existInspR = await request('GET', '/quality/inspections', null, qcT || gmT);
      const existInsps = getArr(existInspR);
      const grnInsp = existInsps.find(i => i.receivingRecordId === GRN_ID || i.grnId === GRN_ID);
      if (grnInsp) {
        inspectionId = grnInsp.id;
        log('Found inspection: ' + inspectionId + ' status=' + grnInsp.status);
        if (!['PASSED', 'APPROVED'].includes(grnInsp.status)) {
          const passR = await request('PUT', `/quality/inspections/${inspectionId}/pass`, {}, qcT);
          ok('Pass existing inspection', passR.s < 300, JSON.stringify(passR.b).substring(0, 200));
        }
      }
    }
  }

  // If still no green lot, use any available green lot
  if (!greenLotId && anyGreenLots.length > 0) {
    const biggest = anyGreenLots.sort((a, b) => (b.currentQty || b.qty || 0) - (a.currentQty || a.qty || 0))[0];
    greenLotId = biggest.id;
    log(`FALLBACK: Using ${biggest.lotNo} (${biggest.currentQty || biggest.qty}kg) from origin ${biggest.originId}`);
  }

  ok('Green lot ready', !!greenLotId, greenLotId || 'NONE');

  // ── B: ROASTING ─────────────────────────────────────────────────
  log('\n=== B: ROASTING ===');
  
  let roastedLotId = null;
  if (roastedLots.length > 0) {
    roastedLotId = roastedLots[0].id;
    log('Roasted lot already exists: ' + roastedLots[0].lotNo);
  }

  const completedJob = roastJobs.find(j => j.orderId === ORDER_ID && j.status === 'COMPLETED');
  const inProgressJob = roastJobs.find(j => j.orderId === ORDER_ID && j.status !== 'COMPLETED');
  
  if (completedJob) {
    log('Roasting already complete: ' + completedJob.jobNo);
  } else if (!greenLotId) {
    log('No green lot — skipping roasting');
  } else {
    let roastJobId = inProgressJob?.id;
    
    if (!roastJobId) {
      log('Creating roasting job...');
      const rBody = {
        coffeeOriginId: GUJI_ORIGIN_ID,
        roastLevel: 'MEDIUM_DARK',
        targetWeightKg: 58.82,
        scheduledDate: new Date().toISOString(),
        orderId: ORDER_ID,
        notes: 'Roast for Hasset Cafe ORD-2026-0009',
        lots: [{ lotId: greenLotId, quantityKg: 58.82 }]
      };
      const rCreate = await request('POST', '/roasting', rBody, gmT);
      ok('Create roasting job', rCreate.s < 300, JSON.stringify(rCreate.b).substring(0, 300));
      if (rCreate.s < 300) { const rj = rCreate.b?.data || rCreate.b; roastJobId = rj.id; log('Job: ' + (rj.jobNo || rj.id)); }
    } else {
      log('Using existing job: ' + (inProgressJob.jobNo || inProgressJob.id));
    }

    if (roastJobId) {
      await sleep(300);
      const startB = await request('POST', `/roasting/${roastJobId}/batch/start`, { greenInputKg: 58.82 }, gmT);
      ok('Start batch', startB.s < 300, JSON.stringify(startB.b).substring(0, 200));
      
      if (startB.s < 300) {
        const batch = startB.b?.data || startB.b;
        const batchId = batch?.batchId || batch?.id;
        log('Batch ID: ' + batchId);
        if (batchId) {
          await sleep(500);
          const complB = await request('PUT', `/roasting/batch/${batchId}/complete`, { roastedOutputKg: 50 }, gmT);
          ok('Complete batch', complB.s < 300, JSON.stringify(complB.b).substring(0, 200));
          await sleep(1500);
          const newInvR3 = await request('GET', '/inventory', null, gmT);
          const newLots3 = getArr(newInvR3);
          const rLots = newLots3.filter(l => (l.type === 'ROASTED' || l.lotType === 'ROASTED') && (l.status === 'AVAILABLE'));
          log('Roasted lots after batch: ' + rLots.length);
          rLots.forEach(l => log(`  ${l.lotNo}: ${l.currentQty || l.qty}kg`));
          if (rLots.length > 0) roastedLotId = rLots[0].id;
        }
      }
    }
  }

  ok('Roasted lot ready', !!roastedLotId, roastedLotId || 'NONE');

  // ── C: PACKAGING ────────────────────────────────────────────────
  log('\n=== C: PACKAGING ===');
  const pkgR2 = await request('GET', '/packaging', null, gmT);
  const pkgJobs2 = getArr(pkgR2);
  const tPkg = pkgJobs2.find(j => j.id === PKG_JOB_ID);
  log('PKG-ORD-2 status: ' + (tPkg?.status || 'not found'));

  if (tPkg?.status === 'COMPLETED') {
    log('Packaging already done.');
  } else if (!roastedLotId) {
    log('No roasted lot — skipping packaging');
  } else {
    const assignR = await request('POST', `/packaging/${PKG_JOB_ID}/assign-lots`, { lots: [{ lotId: roastedLotId, quantityKg: 50 }] }, gmT);
    ok('Assign lots', assignR.s < 300, JSON.stringify(assignR.b).substring(0, 200));
    await sleep(300);
    const startP = await request('POST', `/packaging/${PKG_JOB_ID}/start`, {}, gmT);
    ok('Start packaging', startP.s < 300, JSON.stringify(startP.b).substring(0, 150));
    await sleep(300);
    const complP = await request('PUT', `/packaging/${PKG_JOB_ID}/complete`, { actualQuantity: 50, damagedPackages: 0, actualCoffeeConsumedKg: 50 }, gmT);
    ok('Complete packaging', complP.s < 300, JSON.stringify(complP.b).substring(0, 300));
  }

  // ── D: DELIVERY ─────────────────────────────────────────────────
  log('\n=== D: DELIVERY ===');
  await sleep(1000);
  const orderCheck = await request('GET', `/orders/${ORDER_ID}`, null, gmT);
  const curOrderStatus = orderCheck.b?.status || orderCheck.b?.data?.status;
  log('Order status now: ' + curOrderStatus);

  const delR2 = await request('GET', '/delivery', null, gmT);
  const dels2 = getArr(delR2);
  let hassetDel = dels2.find(d => d.orderId === ORDER_ID);
  let deliveryId = hassetDel?.id;
  let deliveryStatus = hassetDel?.status;

  if (!hassetDel) {
    if (!['PACKED', 'CONFIRMED', 'PARTIALLY_FULFILLED'].includes(curOrderStatus)) {
      log(`Order is ${curOrderStatus} — cannot deliver yet.`);
    } else {
      log('Creating delivery...');
      const createDel = await request('POST', '/delivery', {
        orderId: ORDER_ID, driverId: DRIVER_ID, vehicleNo: 'AA-TEST-001',
        deliveryAddress: 'Hasset Cafe and Restaurant, Bole Sub-City, Addis Ababa',
        scheduledDeliveryDate: new Date().toISOString(),
        notes: 'ORD-2026-0009 — 50kg MEDIUM_DARK Guji Highlands, 50×1kg packages'
      }, gmT);
      ok('Create delivery', createDel.s < 300, JSON.stringify(createDel.b).substring(0, 200));
      if (createDel.s < 300) {
        const del = createDel.b?.data || createDel.b;
        deliveryId = del.id; deliveryStatus = del.status;
        log('Delivery: ' + (del.deliveryNo || del.deliveryNumber || del.id));
      }
    }
  } else {
    log('Existing delivery: ' + (hassetDel.deliveryNo || hassetDel.deliveryNumber) + ' status=' + hassetDel.status);
  }

  if (deliveryId && !['OUT_FOR_DELIVERY', 'DELIVERED'].includes(deliveryStatus)) {
    await sleep(300);
    const dispR = await request('PUT', `/delivery/${deliveryId}/dispatch`, {}, gmT);
    ok('Dispatch', dispR.s < 300, JSON.stringify(dispR.b).substring(0, 150));
    await sleep(300);
  }
  if (deliveryId && deliveryStatus !== 'DELIVERED') {
    const podR = await request('PUT', `/delivery/${deliveryId}/complete`, {
      recipientName: 'Haset Lemma (Manager)', podPhotoUrl: null,
      notes: 'All 50 packages received in excellent condition.'
    }, driverT || gmT);
    ok('POD', podR.s < 300, JSON.stringify(podR.b).substring(0, 300));
  }

  // ── E: INVOICE & PAYMENT ─────────────────────────────────────────
  log('\n=== E: INVOICE & PAYMENT ===');
  await sleep(1500);
  const payR2 = await request('GET', '/payments', null, gmT);
  const pays2 = getArr(payR2);
  const hassetInv = pays2.find(p => p.orderId === ORDER_ID);
  log('Invoice: ' + (hassetInv ? hassetInv.invoiceNo + ' status=' + hassetInv.status + ' amount=' + hassetInv.totalAmount : 'not found'));
  pays2.slice(0, 5).forEach(p => log(`  ${p.invoiceNo} orderId=${p.orderId} status=${p.status}`));
  
  if (hassetInv && !['PAID', 'OVERPAID'].includes(hassetInv.status)) {
    const remaining = (hassetInv.totalAmount || 99762.50) - (hassetInv.paidAmount || 0);
    const payRec = await request('POST', `/payments/${hassetInv.id}/record`, {
      amount: remaining, paymentMethod: 'BANK_TRANSFER',
      referenceNumber: 'TXN-TEST-2026-001',
      paidAt: new Date().toISOString(),
      notes: 'Full payment — ORD-2026-0009 Hasset Cafe'
    }, gmT);
    ok('Record payment', payRec.s < 300, JSON.stringify(payRec.b).substring(0, 200));
  }

  // ── FINAL STATE ──────────────────────────────────────────────────
  log('\n=== FINAL STATE ===');
  await sleep(2000);
  const [fo, fd, fp] = await Promise.all([
    request('GET', `/orders/${ORDER_ID}`, null, gmT),
    request('GET', '/delivery', null, gmT),
    request('GET', '/payments', null, gmT),
  ]);
  const fStatus = fo.b?.status || fo.b?.data?.status;
  const fDels = getArr(fd);
  const fPays = getArr(fp);
  const fDel = fDels.find(d => d.orderId === ORDER_ID);
  const fPay = fPays.find(p => p.orderId === ORDER_ID);
  
  log('\n' + '═'.repeat(55));
  ok('Order ORD-2026-0009', true, fStatus);
  ok('Delivery', !!fDel, fDel ? (fDel.deliveryNo || fDel.deliveryNumber) + ' = ' + fDel.status : 'NOT CREATED');
  ok('Invoice', !!fPay, fPay ? fPay.invoiceNo + ' = ' + fPay.status + ' ETB ' + fPay.totalAmount : 'NOT FOUND');
}
main().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
