import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const baseline=fileURLToPath(new URL('../../mysql/0001_baseline.sql',import.meta.url));
const output=fileURLToPath(new URL('../../mysql/install-phpmyadmin.sql',import.meta.url));
const source=readFileSync(baseline,'utf8').replace(/\r\n/g,'\n');
const hash=createHash('sha256').update(source).digest('hex');
const installation=`-- Ironclad fresh installation for phpMyAdmin / MySQL 8.\n-- Select a NEW, EMPTY game database before importing this file.\n-- Never import over an existing player database; later updates use migrate.mjs.\n\n${source}\nCREATE TABLE ironclad_schema_migrations (\n  name VARCHAR(160) PRIMARY KEY,\n  sha256 CHAR(64) NOT NULL,\n  status VARCHAR(16) NOT NULL,\n  applied_at VARCHAR(32) NULL\n) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;\n\nINSERT INTO ironclad_schema_migrations(name,sha256,status,applied_at)\nVALUES ('0001_baseline.sql','${hash}','applied',UTC_TIMESTAMP());\n`;
writeFileSync(output,installation);
console.log(`Generated ${output} for baseline SHA-256 ${hash}.`);
