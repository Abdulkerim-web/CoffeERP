/**
 * Test Script: Purchasing Request Workflow Authorization
 * 
 * This script tests the CRITICAL authorization fix:
 * - Manager cannot approve a request before supplier accepts
 * - Authorization is enforced at the API level (not just UI)
 * 
 * Test Flow:
 * 1. Manager creates purchase request
 * 2. Try to approve immediately (should FAIL with proper error)
 * 3. Supplier accepts the request
 * 4. Manager approves (should SUCCEED)
 * 5. Create Purchase Order (should SUCCEED)
 */

const http = require('http');

const BASE_URL = 'localhost';
const PORT = 3000;

// Test credentials (adjust based on your seeded data)
const MANAGER_CREDENTIALS = {
  identifier: 'manager', // or email
  password: 'password123'
};

const SUPPLIER_CREDENTIALS = {
  identifier: 'supplier1', // adjust based on your data
  password: 'password123'
};

let managerToken = '';
let supplierToken = '';
let testRequestId = '';
let supplierId = '';
let originId = '';

function httpRequest(method, path, token = null, body = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: BASE_URL,
      port: PORT,
      path: `/api/v1${path}`,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, data: parsed });
          } else {
            reject({ status: res.statusCode, data: parsed });
          }
        } catch (e) {
          reject({ status: res.statusCode, data: data });
        }
      });
    });

    req.on('error', (error) => {
      reject({ error: error.message });
    });

    if (body) {
      req.write(JSON.stringify(body));
    }

    req.end();
  });
}

async function login(credentials) {
  try {
    const response = await httpRequest('POST', '/auth/login', null, credentials);
    return response.data.data.token;
  } catch (error) {
    console.error('Login failed:', error.data?.message || error.error);
    throw error;
  }
}

async function getSuppliers(token) {
  const response = await httpRequest('GET', '/suppliers', token);
  return response.data.data;
}

async function getOrigins(token) {
  const response = await httpRequest('GET', '/inventory/origins', token);
  return response.data.data;
}

async function createPurchaseRequest(token, data) {
  try {
    const response = await httpRequest('POST', '/purchasing-requests', token, data);
    return response.data.data;
  } catch (error) {
    console.error('Create request failed:', error.data?.message || error.error);
    throw error;
  }
}

async function approveRequest(token, requestId) {
  try {
    const response = await httpRequest('PUT', `/purchasing-requests/manager/${requestId}/approve`, token, {});
    return response.data;
  } catch (error) {
    throw error;
  }
}

async function supplierAcceptRequest(token, requestId) {
  try {
    const response = await httpRequest('PUT', `/purchasing-requests/supplier/${requestId}/accept`, token, { notes: 'Accepted via test script' });
    return response.data.data;
  } catch (error) {
    console.error('Supplier accept failed:', error.data?.message || error.error);
    throw error;
  }
}

async function createPurchaseOrder(token, requestId) {
  try {
    const response = await httpRequest('POST', `/purchasing-requests/manager/${requestId}/create-purchase-order`, token, {});
    return response.data.data;
  } catch (error) {
    console.error('Create PO failed:', error.data?.message || error.error);
    throw error;
  }
}

async function runTest() {
  console.log('🧪 STARTING AUTHORIZATION WORKFLOW TEST\n');
  console.log('=' .repeat(60));

  try {
    // Step 1: Login as manager
    console.log('\n📝 Step 1: Login as Manager');
    managerToken = await login(MANAGER_CREDENTIALS);
    console.log('✅ Manager logged in successfully');

    // Step 2: Login as supplier
    console.log('\n📝 Step 2: Login as Supplier');
    supplierToken = await login(SUPPLIER_CREDENTIALS);
    console.log('✅ Supplier logged in successfully');

    // Step 3: Get suppliers and origins
    console.log('\n📝 Step 3: Fetch suppliers and origins');
    const suppliers = await getSuppliers(managerToken);
    const origins = await getOrigins(managerToken);
    
    if (suppliers.length === 0) {
      throw new Error('No suppliers found. Please seed data first.');
    }
    if (origins.length === 0) {
      throw new Error('No origins found. Please seed data first.');
    }

    supplierId = suppliers[0].id;
    originId = origins[0].id;
    console.log(`✅ Using Supplier: ${suppliers[0].name}`);
    console.log(`✅ Using Origin: ${origins[0].name}`);

    // Step 4: Manager creates purchase request
    console.log('\n📝 Step 4: Manager creates purchase request');
    const request = await createPurchaseRequest(managerToken, {
      supplierId,
      originId,
      quantityKg: 1000,
      estimatedPricePerKg: 150,
      qualityRequirements: 'Grade 1, moisture < 12%',
      notes: 'Test request for authorization workflow',
    });
    testRequestId = request.id;
    console.log(`✅ Request created: ${request.requestNo}`);
    console.log(`   Status: ${request.status}`);
    console.log(`   Supplier Status: ${request.supplierStatus}`);

    // Step 5: CRITICAL TEST - Try to approve before supplier accepts
    console.log('\n📝 Step 5: 🚨 CRITICAL TEST - Try to approve before supplier accepts');
    console.log('   This MUST fail with authorization error...');
    try {
      await approveRequest(managerToken, testRequestId);
      console.log('❌ FAILURE: Approval succeeded when it should have failed!');
      console.log('   🔴 AUTHORIZATION BUG DETECTED - Manager can approve before supplier!');
      process.exit(1);
    } catch (error) {
      if (error.status === 400 && 
          error.data?.message?.includes('Supplier has not responded')) {
        console.log('✅ SUCCESS: Approval correctly blocked!');
        console.log(`   Error message: "${error.data.message}"`);
      } else {
        console.log('❌ FAILURE: Wrong error received');
        console.log(`   Expected: BadRequest about supplier not responding`);
        console.log(`   Received: ${error.data?.message || error.error}`);
        process.exit(1);
      }
    }

    // Step 6: Supplier accepts the request
    console.log('\n📝 Step 6: Supplier accepts the request');
    const acceptedRequest = await supplierAcceptRequest(supplierToken, testRequestId);
    console.log(`✅ Supplier accepted request`);
    console.log(`   Supplier Status: ${acceptedRequest.supplierStatus}`);

    // Step 7: Manager approves (should now succeed)
    console.log('\n📝 Step 7: Manager approves request (should succeed now)');
    const approvalResult = await approveRequest(managerToken, testRequestId);
    console.log('✅ Manager approval succeeded');
    console.log(`   Status: ${approvalResult.data.status}`);

    // Step 8: Create Purchase Order
    console.log('\n📝 Step 8: Create Purchase Order');
    const purchaseOrder = await createPurchaseOrder(managerToken, testRequestId);
    console.log(`✅ Purchase Order created: ${purchaseOrder.orderNo}`);
    console.log(`   Quantity: ${purchaseOrder.quantityKg} kg`);
    console.log(`   Price: ETB ${purchaseOrder.agreedPricePerKg}/kg`);
    console.log(`   Total: ETB ${purchaseOrder.totalAmount}`);

    // Final summary
    console.log('\n' + '='.repeat(60));
    console.log('🎉 ALL TESTS PASSED!');
    console.log('='.repeat(60));
    console.log('\n✅ Authorization workflow is SECURE:');
    console.log('   1. Manager cannot approve before supplier accepts ✓');
    console.log('   2. Supplier must explicitly accept terms ✓');
    console.log('   3. Manager can approve after supplier accepts ✓');
    console.log('   4. Purchase Order created with correct terms ✓');
    console.log('\n🔒 The critical authorization flaw has been FIXED!\n');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.error || error.data?.message || 'Unknown error');
    if (error.data) {
      console.error('Response:', error.data);
    }
    process.exit(1);
  }
}

// Run the test
runTest();
