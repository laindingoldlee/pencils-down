import './rules.js';
import { createTable } from './table.mjs';

export default function createGame(api) {
  return createTable(api, window.SplendorRules);
}
