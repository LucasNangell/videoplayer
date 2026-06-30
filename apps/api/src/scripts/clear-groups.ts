import { loadConfig } from "../config";
import { openDatabase } from "../db";

async function main() {
    const config = loadConfig();
    const db = openDatabase(config.dbPath);

    try {
        console.log("[Script] Clearing group_name column in markers table...");
        const result = db.exec("UPDATE markers SET group_name = NULL");

        // DatabaseSync.exec doesn't return the number of affected rows directly in a nice way for simple UPDATEs 
        // without using changes() function or prepare.
        const changesCount = db.prepare("SELECT changes() as count").get() as { count: number };

        console.log(`[Script] Success! Cleared group names for ${changesCount.count} markers.`);
    } catch (error) {
        console.error(`[Script] Failed to clear group names: ${error}`);
        process.exit(1);
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});
