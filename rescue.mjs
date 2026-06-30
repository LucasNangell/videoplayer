import fs from 'fs';

const buf = fs.readFileSync('apps/api/data/app.db');

function parseVarInt(buffer, offset) {
    let value = 0n;
    for (let i = 0; i < 9; i++) {
        if (offset + i >= buffer.length) break;
        const b = buffer[offset + i];
        if (i === 8) {
            value = (value << 8n) | BigInt(b);
            return { val: Number(value), len: 9 };
        }
        value = (value << 7n) | BigInt(b & 0x7f);
        if ((b & 0x80) === 0) {
            return { val: Number(value), len: i + 1 };
        }
    }
    return { val: Number(value), len: 9 };
}

const markers = [];

for (let i = 0; i < buf.length - 100; i++) {
    if (buf[i] >= 0x30 && buf[i] <= 0x66 && buf[i + 8] === 0x2d && buf[i + 13] === 0x2d && buf[i + 18] === 0x2d && buf[i + 23] === 0x2d) {
        const id = buf.toString('utf8', i, i + 36);
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) continue;

        // Some timestamps could overlap, so just check if video_id is 40 chars
        const videoId = buf.toString('utf8', i + 36, i + 36 + 40);
        if (!/^[0-9a-f]{40}$/i.test(videoId)) continue;

        for (let back = 1; back < 50; back++) {
            let hdrStart = i - back;
            if (hdrStart < 0) break;

            let { val: hdrLen, len } = parseVarInt(buf, hdrStart);
            if (hdrLen !== back) continue;

            let parseOff = hdrStart + len;

            let cols = [];
            while (parseOff - hdrStart < hdrLen && cols.length < 8) {
                let col = parseVarInt(buf, parseOff);
                cols.push(col.val);
                parseOff += col.len;
            }

            if (cols[0] !== 85 || cols[1] !== 93) continue;

            let dataOff = i + 36 + 40;

            // Col 2: time_ms
            let col2 = cols[2];
            let timeLen = 0, timeMs = 0;
            if (col2 === 0) timeMs = null;
            else if (col2 === 1) { timeMs = buf.readInt8(dataOff); timeLen = 1; }
            else if (col2 === 2) { timeMs = buf.readInt16BE(dataOff); timeLen = 2; }
            else if (col2 === 3) { timeMs = (buf[dataOff] << 16) | (buf[dataOff + 1] << 8) | buf[dataOff + 2]; if (timeMs & 0x800000) timeMs -= 0x1000000; timeLen = 3; }
            else if (col2 === 4) { timeMs = buf.readInt32BE(dataOff); timeLen = 4; }
            else if (col2 === 5) { timeMs = buf.readIntBE(dataOff, 6); timeLen = 6; }
            else if (col2 === 6) { timeMs = Number(buf.readBigInt64BE(dataOff)); timeLen = 8; }
            else if (col2 === 8) { timeMs = 0; timeLen = 0; }
            else if (col2 === 9) { timeMs = 1; timeLen = 0; }
            dataOff += timeLen;

            // Col 3: title
            let col3 = cols[3];
            let titleLen = col3 >= 13 ? (col3 - 13) / 2 : 0;
            let title = col3 >= 13 ? buf.toString('utf8', dataOff, dataOff + titleLen) : null;
            dataOff += titleLen;

            let group_name = null;
            let keywords = null;

            // If table had 6 columns originally (id, video_id, time_ms, title, created_at, updated_at)
            // Then col 4 is created_at and col 5 is updated_at
            // If it had 8 columns (with group_name and keywords)
            // Then col 4 is group_name, col 5 is keywords

            if (cols.length === 6) {
                // group_name and keywords were NULL since they are later schemas
            } else if (cols.length === 8) {
                let col4 = cols[4];
                let groupLen = col4 >= 13 ? (col4 - 13) / 2 : 0;
                group_name = col4 >= 13 ? buf.toString('utf8', dataOff, dataOff + groupLen) : null;
                dataOff += groupLen;

                let col5 = cols[5];
                let keyLen = col5 >= 13 ? (col5 - 13) / 2 : 0;
                keywords = col5 >= 13 ? buf.toString('utf8', dataOff, dataOff + keyLen) : null;
                dataOff += keyLen;
            }

            markers.push({
                id,
                video_id: videoId,
                time_ms: timeMs,
                title,
                group_name,
                keywords
            });
            break;
        }
    }
}

const uniqueMarkers = Array.from(new Map(markers.map(m => [m.id, m])).values());
console.log(`Recovered ${uniqueMarkers.length} markers!`);
fs.writeFileSync('recovered_markers.json', JSON.stringify(uniqueMarkers, null, 2));
