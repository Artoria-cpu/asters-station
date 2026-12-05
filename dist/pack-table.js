// Put the felt on the same scrolling surface as the pack and the landing cards.
export function mountPackTable(stage){
  if(!stage?.parentElement || stage.querySelector(':scope > .pack-table')) return;
  const doc=stage.ownerDocument;
  const table=doc.createElement('div');
  table.className='pack-table';
  table.setAttribute('aria-hidden','true');

  const line=doc.createElement('span');
  line.className='pack-table-line';
  const print=doc.createElement('span');
  print.className='pack-table-print';
  print.textContent='PLAYER FIRST  ·  HOUSE OF ASTER  ·  DEALER STANDS ON 8';
  table.append(line,print);
  stage.prepend(table);
}
