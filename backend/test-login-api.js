const axios = require('axios');

async function testLogin() {
  try {
    console.log('Testing login API...\n');
    
    const response = await axios.post('http://localhost:3000/api/v1/auth/login', {
      email: 'admin@coffeeerp.com',
      password: 'Admin@123456'
    });
    
    console.log('✅ Login successful!');
    console.log('Access Token:', response.data.data.accessToken.substring(0, 50) + '...');
    console.log('User:', response.data.data.user.name);
    console.log('Role:', response.data.data.user.role);
    
  } catch (error) {
    console.error('❌ Login failed:');
    if (error.response) {
      console.error('Status:', error.response.status);
      console.error('Data:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error('Error:', error.message);
    }
  }
}

testLogin();
