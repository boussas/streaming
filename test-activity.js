const axios = require('axios');

async function testActivity() {
    try {
        // Login as admin
        const loginRes = await axios.post('http://localhost:3001/api/users/login', {
            email: 'admin@streaming.local',
            password: 'adminpassword'
        });
        
        const token = loginRes.data.token;
        console.log('Got admin token');

        // Fetch activity
        const activityRes = await axios.get('http://localhost:3005/api/admin/activity', {
            headers: { Authorization: `Bearer ${token}` }
        });
        
        console.log(JSON.stringify(activityRes.data, null, 2));
    } catch (error) {
        console.error('Error:', error.response ? error.response.data : error.message);
    }
}

testActivity();
