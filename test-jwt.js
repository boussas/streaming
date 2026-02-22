const jwt = require('jsonwebtoken');
const token = jwt.sign({ userId: 'cf6a3f66-f064-4548-8769-7cee70e838f3', role: 'TEACHER' }, 'supersecret123');
const decoded = jwt.verify(token, 'supersecret123');
console.log(decoded);
