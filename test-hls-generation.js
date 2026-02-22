const http = require('http');

console.log('Testing HLS Stream Generation...');

// Simulate Teacher starting a stream
const data = JSON.stringify({ email: 'teacher1@edustream.com', password: 'password123' });
const req = http.request('http://localhost:8080/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
    let body = '';
    res.on('data', d => body += d);
    res.on('end', () => {
        const token = JSON.parse(body).token;
        if (!token) return console.log('Login failed');
        
        const streamData = JSON.stringify({ title: 'Math 101 HLS Test', description: 'Testing ffmpeg pipeline' });
        const streamReq = http.request('http://localhost:8080/api/livestreams', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        }, (streamRes) => {
            let streamBody = '';
            streamRes.on('data', d => streamBody += d);
            streamRes.on('end', () => {
                const stream = JSON.parse(streamBody).stream;
                console.log('Stream created:', stream.streamKey);

                const io = require('socket.io-client');
                const socket = io('http://localhost:8080', { auth: { token } });
                
                socket.on('connect', () => {
                   console.log('Socket connected! Starting stream...');
                   socket.emit('stream:start', { streamKey: stream.streamKey });
                   
                   // Simulate sending 2 dummy video chunks to ffmpeg
                   setTimeout(() => {
                       socket.emit('stream:data', { streamKey: stream.streamKey, chunk: Buffer.from('dummy-video-data-1') });
                       setTimeout(() => {
                           socket.emit('stream:data', { streamKey: stream.streamKey, chunk: Buffer.from('dummy-video-data-2') });
                           console.log('Sent 2 dummy chunks. Finishing up.');
                           
                           setTimeout(() => {
                                socket.emit('stream:stop', { streamKey: stream.streamKey });
                                process.exit(0);
                           }, 2000);
                           
                       }, 1000);
                   }, 1000);
                });
            });
        });
        streamReq.write(streamData);
        streamReq.end();
    });
});
req.write(data);
req.end();
