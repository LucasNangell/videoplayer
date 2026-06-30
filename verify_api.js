
const fetch = require('node-fetch');

async function checkMarkers() {
    try {
        const response = await fetch('http://localhost:4000/api/markers');
        const data = await response.json();

        if (!data.items || data.items.length === 0) {
            console.log('No markers found to verify.');
            return;
        }

        const firstMarker = data.items[0];
        console.log('First marker:', {
            id: firstMarker.id,
            video_title: firstMarker.video_title,
            video_created_at: firstMarker.video_created_at
        });

        if (firstMarker.video_created_at) {
            console.log('SUCCESS: video_created_at is present.');
        } else {
            console.error('FAILURE: video_created_at is MISSING.');
            process.exit(1);
        }

    } catch (error) {
        console.error('Error fetching markers:', error);
        process.exit(1);
    }
}

checkMarkers();
