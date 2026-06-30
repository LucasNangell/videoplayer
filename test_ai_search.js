
const http = require('http');

const data = JSON.stringify({
    query: "instalação apogee"
});

const options = {
    hostname: 'localhost',
    port: 4000,
    path: '/api/search/transcripts',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
    }
};

const req = http.request(options, res => {
    console.log(`statusCode: ${res.statusCode}`);
    let responseData = '';

    res.on('data', d => {
        responseData += d;
    });

    res.on('end', () => {
        console.log('Response:', responseData);
    });
});

req.on('error', error => {
    console.error('Error:', error.message);
});

req.write(data);
req.end();
