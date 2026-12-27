// node gerar-previa.mjs <pasta-de-saida>  -> previa.html com dados inventados (nada do banco)
import { writeFileSync, mkdirSync } from 'node:fs';
import { renderPagina } from '../src/pagina.js';
import { FICTICIOS, AGORA } from './dados-ficticios.mjs';

const saida = process.argv[2] || '.';
mkdirSync(saida, { recursive: true });
writeFileSync(`${saida}/previa.html`, renderPagina(FICTICIOS, new Date(AGORA), { previa: true }));
console.log('ok', `${saida}/previa.html`);
