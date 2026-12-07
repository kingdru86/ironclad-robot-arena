import {createMySqlAdapter} from './mysql-adapter.mjs';

// The self-hosted Vite build aliases cloudflare:workers to this module.
// Sites builds retain the real Cloudflare binding and never import mysql2.
let database;
export const env={
 get DB(){return database??=createMySqlAdapter();},
 get ACCOUNT_IP_SALT(){return process.env.ACCOUNT_IP_SALT;},
 // Allow a developer and owner account behind the same household connection.
 get ACCOUNT_IP_LIMIT(){return 2;},
 get ADMIN_USER_IDS(){return process.env.ADMIN_USER_IDS||'';},
 get ADMIN_OWNER_USER_ID(){return process.env.ADMIN_OWNER_USER_ID||'';},
};
