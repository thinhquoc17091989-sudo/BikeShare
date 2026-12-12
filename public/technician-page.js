// @doppel:begin block=technician-page req=R7,R12,R13 design=bike-share
const loginSection = document.getElementById('login');
const loginForm = document.getElementById('login-form');
const reportsSection = document.getElementById('reports-section');
const body = document.querySelector('#reports tbody');
const message = document.getElementById('message');

let session = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('technicianSession') : null;

function setSession(value) {
  session = value;
  if (typeof sessionStorage === 'undefined') return;
  if (value) sessionStorage.setItem('technicianSession', value);
  else sessionStorage.removeItem('technicianSession');
}

// @doppel:req R12 -- the login is shown first and nothing else until the technician has signed in
function show(signedIn) {
  loginSection.hidden = signedIn;
  reportsSection.hidden = !signedIn;
  if (!signedIn) body.replaceChildren();
}

// @doppel:req R13 -- every request carries the session; a 401 shows the login again
function signedOut(text) {
  setSession(null);
  show(false);
  message.textContent = text;
}

function cell(text) {
  const td = document.createElement('td');
  td.textContent = String(text);
  return td;
}

// @doppel:req R7,R13 -- mark one report fixed, sending the session
async function markFixed(id) {
  const res = await fetch(`/api/reports/${id}/fixed`, { method: 'POST', headers: { authorization: `Bearer ${session}` } });
  if (res.status === 401) return signedOut('Please sign in again');
  message.textContent = res.ok ? `Report ${id} marked fixed` : `Could not mark report ${id} fixed`;
  await refresh();
}

// @doppel:req R7,R13 -- list the reported slots and bikes, sending the session
async function refresh() {
  if (!session) return;
  const res = await fetch('/api/reports', { headers: { authorization: `Bearer ${session}` } });
  if (res.status === 401) return signedOut('Please sign in again');
  const reports = await res.json();
  body.replaceChildren(...reports.map((r) => {
    const tr = document.createElement('tr');
    const button = document.createElement('button');
    button.textContent = 'Mark fixed';
    button.addEventListener('click', () => markFixed(r.id).catch((e) => { message.textContent = `Error: ${e.message}`; }));
    const action = document.createElement('td');
    action.append(button);
    const what = r.kind === 'slot' ? `Slot ${r.slot}${r.outOfOrder ? ' (out of order)' : ''}` : `Bike ${r.bikeId}`;
    tr.append(cell(r.id), cell(what), cell(r.dockId ?? ''), action);
    return tr;
  }));
}

// @doppel:req R12 -- sign in with name and password
async function login() {
  const res = await fetch('/api/technician/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: document.getElementById('name').value, password: document.getElementById('password').value }),
  });
  if (!res.ok) { message.textContent = 'Wrong name or password'; return; }
  setSession((await res.json()).session);
  document.getElementById('password').value = '';
  message.textContent = '';
  show(true);
  await refresh();
}

loginForm.addEventListener('submit', (event) => {
  event.preventDefault?.();
  login().catch((e) => { message.textContent = `Error: ${e.message}`; });
});

show(Boolean(session));
refresh().catch((e) => { message.textContent = `Error: ${e.message}`; });
setInterval(() => refresh().catch(() => {}), 5000);
// @doppel:end block=technician-page
