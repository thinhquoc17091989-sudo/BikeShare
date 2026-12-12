// @doppel:begin block=technician-page req=R7 design=bike-share
const body = document.querySelector('#reports tbody');
const message = document.getElementById('message');

function cell(text) {
  const td = document.createElement('td');
  td.textContent = String(text);
  return td;
}

// @doppel:req R7 -- mark one report fixed
async function markFixed(id) {
  const res = await fetch(`/api/reports/${id}/fixed`, { method: 'POST' });
  message.textContent = res.ok ? `Report ${id} marked fixed` : `Could not mark report ${id} fixed`;
  await refresh();
}

// @doppel:req R7 -- list the reported slots and bikes
async function refresh() {
  const res = await fetch('/api/reports');
  const reports = await res.json();
  body.replaceChildren(...reports.map((r) => {
    const tr = document.createElement('tr');
    const button = document.createElement('button');
    button.textContent = 'Mark fixed';
    button.addEventListener('click', () => markFixed(r.id));
    const action = document.createElement('td');
    action.append(button);
    const what = r.kind === 'slot' ? `Slot ${r.slot}${r.outOfOrder ? ' (out of order)' : ''}` : `Bike ${r.bikeId}`;
    tr.append(cell(r.id), cell(what), cell(r.dockId ?? ''), action);
    return tr;
  }));
}

refresh().catch((e) => { message.textContent = `Error: ${e.message}`; });
setInterval(() => refresh().catch(() => {}), 5000);
// @doppel:end block=technician-page
