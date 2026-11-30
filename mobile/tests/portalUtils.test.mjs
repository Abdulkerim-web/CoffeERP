import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const rootDir = path.resolve(import.meta.dirname, '..');

function loadTsModule(relPath) {
  const fullPath = path.join(rootDir, relPath);
  const source = fs.readFileSync(fullPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const tmpFile = path.join(os.tmpdir(), `flavor-mobile-${path.basename(relPath, '.ts')}.cjs`);
  fs.writeFileSync(tmpFile, transpiled.outputText, 'utf8');
  return require(tmpFile);
}

const { strokesToPngDataUrl } = loadTsModule('src/utils/signaturePng.ts');
const { getNotificationOutcomeBadge, getNotificationTarget } = loadTsModule('src/utils/notificationNav.ts');
const { extractApiError, formatETB, getGreeting, getInitials } = loadTsModule('src/utils/formatters.ts');
const {
  extractLanHostFromCandidate,
  isLoopbackOrEmulatorOrigin,
  isValidHttpOrigin,
  normalizeOrigin,
  resolveMetroBackendOrigin,
} = loadTsModule('src/utils/serverOrigin.ts');
const { computeResponsiveMetrics } = loadTsModule('src/utils/responsive.ts');

test('strokesToPngDataUrl produces a valid PNG base64 data URI', () => {
  const dataUrl = strokesToPngDataUrl(
    [
      [
        { x: 10, y: 20 },
        { x: 80, y: 45 },
        { x: 160, y: 30 },
      ],
    ],
    320,
    150,
  );

  assert.ok(dataUrl.startsWith('data:image/png;base64,'));
  const b64 = dataUrl.slice('data:image/png;base64,'.length);
  const bytes = Buffer.from(b64, 'base64');

  assert.deepEqual(Array.from(bytes.subarray(0, 8)), [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(bytes.subarray(12, 16).toString('ascii'), 'IHDR');
  assert.equal(bytes.subarray(bytes.length - 8, bytes.length - 4).toString('ascii'), 'IEND');
});

test('getNotificationTarget routes Customer, Supplier, and Driver notifications accurately', () => {
  assert.deepEqual(
    getNotificationTarget({ entityType: 'ORDER', entityId: 'ord-1', type: 'ORDER' }, 'CUSTOMER'),
    { screen: 'OrderDetail', params: { orderId: 'ord-1' } },
  );
  assert.deepEqual(
    getNotificationTarget({ entityType: 'CustomerReceivable', type: 'PAYMENT' }, 'CUSTOMER'),
    { screen: 'Invoices' },
  );
  assert.deepEqual(
    getNotificationTarget({ entityType: 'SupplierPayment', type: 'PAYMENT' }, 'SUPPLIER'),
    { screen: 'SupplierPortal', params: { tab: 'payments' } },
  );
  assert.deepEqual(
    getNotificationTarget({ entityType: 'PURCHASE_REQUEST', type: 'PURCHASE_REQUEST' }, 'SUPPLIER'),
    { screen: 'SupplierPortal', params: { tab: 'requests' } },
  );
  assert.deepEqual(
    getNotificationTarget({ entityType: 'DeliveryRecord', type: 'DELIVERY' }, 'DELIVERY_DRIVER'),
    { screen: 'DriverDeliveries' },
  );
});

test('getNotificationOutcomeBadge detects alert, action required, and completed states', () => {
  assert.equal(
    getNotificationOutcomeBadge({ title: 'Delivery Failed', message: 'Customer closed' })?.label,
    'Alert',
  );
  assert.equal(
    getNotificationOutcomeBadge({ title: 'Confirm Receipt Required', message: 'Awaiting review' })?.label,
    'Action Required',
  );
  assert.equal(
    getNotificationOutcomeBadge({ title: 'Order Delivered', message: 'POD confirmed' })?.label,
    'Delivered',
  );
});

test('formatters compute ETB strings, initials, and greetings cleanly', () => {
  assert.equal(formatETB(12500), 'ETB 12,500');
  assert.equal(formatETB(1250.5, 2), 'ETB 1,250.50');
  assert.equal(getInitials('Yonas Tadesse'), 'YT');
  assert.ok(['Good morning', 'Good afternoon', 'Good evening'].includes(getGreeting()));
});

test('serverOrigin resolves Metro LAN hosts and skips loopback/tunnel URLs', () => {
  assert.equal(normalizeOrigin(' http://10.199.151.125:3000/api/v1/ '), 'http://10.199.151.125:3000');
  assert.equal(isValidHttpOrigin('http://10.199.151.125:3000'), true);
  assert.equal(isValidHttpOrigin('ftp://10.199.151.125:3000'), false);

  assert.equal(extractLanHostFromCandidate('http://10.199.151.125:8081/index.ts.bundle'), '10.199.151.125');
  assert.equal(extractLanHostFromCandidate('exp://192.168.1.50:8081'), '192.168.1.50');
  assert.equal(extractLanHostFromCandidate('10.199.151.125:8081'), '10.199.151.125');
  assert.equal(extractLanHostFromCandidate('http://localhost:8081'), null);
  assert.equal(extractLanHostFromCandidate('http://10.0.2.2:8081'), null);
  assert.equal(extractLanHostFromCandidate('exp://u8-abc.anonymous.8081.exp.direct:80'), null);

  assert.equal(
    resolveMetroBackendOrigin([undefined, 'http://localhost:8081', '10.199.151.125:8081']),
    'http://10.199.151.125:3000',
  );
  assert.equal(isLoopbackOrEmulatorOrigin('http://10.0.2.2:3000'), true);
  assert.equal(isLoopbackOrEmulatorOrigin('http://10.199.151.125:3000'), false);
});

test('extractApiError reports target backend URL clearly on Network Error', () => {
  const errMsg = extractApiError({
    message: 'Network Error',
    code: 'ERR_NETWORK',
    config: { baseURL: 'http://10.0.2.2:3000/api/v1' },
  });
  assert.ok(errMsg.includes('http://10.0.2.2:3000'));
  assert.ok(errMsg.includes('API Server'));
});

test('computeResponsiveMetrics adapts breakpoints cleanly across phone, compact, and tablet widths', () => {
  const compact = computeResponsiveMetrics(360, 740);
  assert.equal(compact.isCompact, true);
  assert.equal(compact.kpiColumns, 2);
  assert.equal(compact.cardColumns, 1);
  assert.equal(compact.isWide, false);

  const phoneLandscape = computeResponsiveMetrics(740, 390);
  assert.equal(phoneLandscape.isLandscape, true);
  assert.equal(phoneLandscape.kpiColumns, 4);
  assert.equal(phoneLandscape.cardColumns, 2);

  const tablet = computeResponsiveMetrics(1024, 768);
  assert.equal(tablet.isTablet, true);
  assert.equal(tablet.isWide, true);
  assert.equal(tablet.drawerWidth, 272);
  assert.equal(tablet.metaColumns, 4);
});

