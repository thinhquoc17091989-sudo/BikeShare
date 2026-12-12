// @doppel:begin block=status-page req=R8,R16 design=bike-share
const body = document.querySelector('#docks tbody');

function cell(text, className) {
  const td = document.createElement('td');
  td.textContent = String(text);
  if (className) td.className = className;
  return td;
}

// @doppel:req R8,R16 -- show each dock's free slots, bikes and low-battery bikes
async function refresh() {
  const res = await fetch('/api/docks');
  const docks = await res.json();
  body.replaceChildren(...docks.map((d) => {
    const tr = document.createElement('tr');
    tr.append(cell(d.dockId), cell(d.freeSlots, d.freeSlots === 0 ? 'none-free' : ''), cell(d.bikes), cell(d.outOfOrder), cell(d.lowBattery ?? 0));
    return tr;
  }));
  document.getElementById('updated').textContent = `Updated ${new Date().toLocaleTimeString()}`;
}

refresh().catch((e) => { document.getElementById('updated').textContent = `Error: ${e.message}`; });
setInterval(() => refresh().catch(() => {}), 5000);
// @doppel:end block=status-page
