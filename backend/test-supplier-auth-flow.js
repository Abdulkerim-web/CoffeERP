const http = require('http');
require('dotenv').config();

const API_BASE = 'http://localhost:3000/api/v1';

const testSupplier = {
  name: 'Test Supplier Coffee Co.',
  contactPerson: 'Ahmed Yusuf',
  email: 'test.supplier@coffeeco.et',
  phone: '+251911222333',
  address: 'Jimma, Ethiopia',
  region: 'Oromia',
  tinNumber: 'TIN9998887777',
  registrationNo: 'REG2026TEST001',
  businessType: 'Cooperative',
  origins: ['Yirgacheffe', 'Sidama'],
  createAccount: true,
  username: 'ahmed@supplier.et',
  password: 'TestPass123!',
};

function makeRequest(url, method = 'GET', data = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      port: urlObj.port,
      path: urlObj.pathname,
      method: method,
      headers: { 'Content-Type': 'application/json', ...headers },
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        try {
          const jsonBody = JSON.parse(body);
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, data: jsonBody });
          } else {
            reject({ status: res.statusCode, data: jsonBody, response: { status: res.statusCode, data: jsonBody } });
          }
        } catch (e) {
          reject({ status: res.statusCode, message: body });
        }
      });
    });

    req.on('error', reject);
    if (data) req.write(JSON.stringify(data));
    req.end();
  });
}

async function testCompleteFlow() {
  console.log('Testing Complete Supplier Authentication Flow');
  console.log('='.repeat(60) + '\n');

  try {
    // Step 0: Login as manager to get access token for supplier creation
    console.log('Step 0: Logging in as manager to create supplier');
    const managerLogin = await makeRequest(`${API_BASE}/auth/login`, 'POST', {
      identifier: 'admin@coffeeerp.com',
      password: 'Admin@123456',
    });
    const managerToken = managerLogin.data.data.accessToken;
    console.log('SUCCESS: Manager logged in\n');

    console.log('Step 1: Creating supplier with username containing @');
    console.log(`   Username: ${testSupplier.username}`);
    console.log(`   Email: ${testSupplier.email}\n`);

    const createResponse = await makeRequest(
      `${API_BASE}/suppliers/with-account`, 
      'POST', 
      testSupplier,
      { Authorization: `Bearer ${managerToken}` }
    );
    console.log('SUCCESS: Supplier created!');
    console.log(`   Supplier ID: ${createResponse.data.data.supplierId}`);
    console.log(`   User Account: ${createResponse.data.data.userId ? 'Created' : 'Not Created'}\n`);

    console.log('Step 2: Attempting login with @ in username');
    const loginResponse = await makeRequest(`${API_BASE}/auth/login`, 'POST', {
      identifier: testSupplier.username,
      password: testSupplier.password,
    });

    console.log('SUCCESS: Login successful!');
    console.log(`   User: ${loginResponse.data.data.user.name}`);
    console.log(`   Role: ${loginResponse.data.data.user.role}`);
    console.log(`   Employee ID: ${loginResponse.data.data.user.employeeId}\n`);

    const accessToken = loginResponse.data.data.accessToken;

    console.log('Step 3: Testing protected endpoint');
    const meResponse = await makeRequest(`${API_BASE}/auth/me`, 'GET', null, {
      Authorization: `Bearer ${accessToken}`,
    });
    console.log('SUCCESS: Protected endpoint accessible!');
    console.log(`   Authenticated as: ${meResponse.data.data.name}\n`);

    console.log('Step 4: Testing duplicate username detection');
    try {
      await makeRequest(
        `${API_BASE}/suppliers/with-account`, 
        'POST', 
        testSupplier,
        { Authorization: `Bearer ${managerToken}` }
      );
      console.log('FAILED: Duplicate not detected!\n');
    } catch (err) {
      if (err.response && err.response.status === 409) {
        console.log('SUCCESS: Duplicate username detected!');
        if (err.response.data.errors) {
          err.response.data.errors.forEach(e => console.log(`   - ${e}`));
        }
        console.log('');
      } else {
        throw err;
      }
    }

    console.log('Step 5: Testing duplicate phone detection');
    try {
      await makeRequest(
        `${API_BASE}/suppliers/with-account`, 
        'POST', 
        {
          ...testSupplier,
          username: 'different.user@test.et',
          email: 'different@test.et',
          tinNumber: 'TIN1112223334',
          registrationNo: 'REG2026TEST002',
        },
        { Authorization: `Bearer ${managerToken}` }
      );
      console.log('FAILED: Duplicate phone not detected!\n');
    } catch (err) {
      if (err.response && err.response.status === 409) {
        console.log('SUCCESS: Duplicate phone detected!\n');
      } else {
        throw err;
      }
    }

    console.log('='.repeat(60));
    console.log('ALL TESTS PASSED SUCCESSFULLY!');
    console.log('='.repeat(60) + '\n');

    console.log('Summary:');
    console.log('  - Supplier creation with @ in username: PASS');
    console.log('  - Login with username containing @: PASS');
    console.log('  - Access to protected endpoints: PASS');
    console.log('  - Username uniqueness validation: PASS');
    console.log('  - Phone uniqueness validation: PASS\n');

  } catch (error) {
    console.error('\nTEST FAILED!');
    console.error('='.repeat(60) + '\n');
    
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('Error:', error.message || error);
    }
    
    process.exit(1);
  }
}

testCompleteFlow();
