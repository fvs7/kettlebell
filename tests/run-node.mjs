import { rodar } from './cases.js';
process.exitCode = (await rodar()) ? 1 : 0;
