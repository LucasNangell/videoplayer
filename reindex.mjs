// Script para disparar a re-indexação no servidor (ESM)
// Execute com: node reindex.mjs
import http from 'node:http';

const options = {
    hostname: 'localhost',
    port: 4000,
    path: '/api/reindex',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json'
    }
};

const req = http.request(options, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Resposta:', data);
        if (res.statusCode === 200) {
            console.log('\u2705 Re-indexação concluída com sucesso!');
        } else {
            console.log('\u274C Falha na re-indexação.');
        }
    });
});

req.on('error', (e) => {
    console.error(`\u274C Erro na requisição: ${e.message}`);
    console.log('Certifique-se de que o backend (porta 4000) está rodando.');
});

req.write(JSON.stringify({}));
req.end();
