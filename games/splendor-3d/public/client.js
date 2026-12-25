import '../rules.js';
import { createTable } from '../table.mjs';
import salon from './table.js';

export default function createGame(api) {
  const table = createTable(api, window.SplendorRules, salon);
  return {
    ...table,
    settings: st => '<div class="lb-invite"><strong>Lantern Bay</strong><span>Use Look to turn in your seat or Overhead for a closer view. Voice is optional and starts off.</span></div>' + table.settings(st)
  };
}
