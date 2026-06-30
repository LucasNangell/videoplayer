
const http = require('http');
const fs = require('fs');

// Path from the previous verification output
const videoPath = '/media/2025%20Mes10%2014%2013h31%20-%20Apogee%20Instala%C3%A7ao%20Server%20(Felipe).mp4';

const options = {
    hostname: 'localhost',
    port: 4000,
    path: videoPath,
    method: 'HEAD',
};

const req = http.request(options, res => {
    console.log(`statusCode: ${res.statusCode}`);
    console.log('Headers:', JSON.stringify(res.headers, null, 2));

    const output = {
        statusCode: res.statusCode,
        headers: res.headers
    };
    fs.writeFileSync('verify_media_output.json', JSON.stringify(output, null, 2));
});

req.on('error', error => {
    console.error('Error:', error.message);
});

req.end();
