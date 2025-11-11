
(async () => {
  async function sha256(message) {
    const enc = new TextEncoder();
    const data = enc.encode(message);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  const db = {
    phase: 'registration',
    voters: {},
    proposals: [],
    pending: [],
    chain: []
  };

  async function computeBlockHash(block) {
    const str = block.index + '|' + block.timestamp + '|' + block.prevHash + '|' + JSON.stringify(block.transactions) + '|' + block.nonce;
    return await sha256(str);
  }

  async function createGenesis() {
    const block = { index:0, timestamp: Date.now(), prevHash: '0'.repeat(64), transactions: [], nonce:0, hash:'' };
    block.hash = await computeBlockHash(block);
    db.chain.push(block);
  }

  async function minePending() {
    if (db.pending.length === 0) return { ok:false, msg:'No pending votes' };
    const index = db.chain.length;
    const prevHash = db.chain[db.chain.length - 1].hash;
    const block = { index, timestamp: Date.now(), prevHash, transactions: db.pending.splice(0), nonce: 0, hash: '' };
    const target = '00';
    while (true) {
      block.nonce++;
      block.hash = await computeBlockHash(block);
      if (block.hash.startsWith(target) || block.nonce > 200000) break;
    }
    db.chain.push(block);
    return { ok:true, block };
  }

  function addVoter(addr) {
    const a = String(addr || '').trim();
    if (!a) return { ok:false, msg:'Empty address' };
    if (db.voters[a] && db.voters[a].registered) return { ok:false, msg:'Already registered' };
    db.voters[a] = { registered:true, voted:false };
    return { ok:true, msg:'Registered' };
  }

  function addProposal(name) {
    const n = String(name || '').trim();
    if (!n) return { ok:false, msg:'Empty name' };
    const id = db.proposals.length;
    db.proposals.push({ id, name:n });
    return { ok:true, id };
  }

  function createVote(from, proposalId) {
    if (!db.voters[from] || !db.voters[from].registered) return { ok:false, msg:'Not registered' };
    if (db.voters[from].voted) return { ok:false, msg:'Already voted' };
    if (!(proposalId >=0 && proposalId < db.proposals.length)) return { ok:false, msg:'Invalid candidate' };
    const tx = { from, proposalId, timestamp: Date.now() };
    db.pending.push(tx);
    db.voters[from].voted = true;
    return { ok:true, tx };
  }

  function tallyResults() {
    const counts = db.proposals.map(p => ({ name:p.name, votes:0 }));
    for (let i=1;i<db.chain.length;i++) {
      const blk = db.chain[i];
      for (const tx of blk.transactions) {
        if (tx && typeof tx.proposalId === 'number' && counts[tx.proposalId]) {
          counts[tx.proposalId].votes++;
        }
      }
    }
    return counts;
  }

  // UI
  const phaseSelect = document.getElementById('phaseSelect');
  const setPhaseBtn = document.getElementById('setPhaseBtn');
  const addVoterBtn = document.getElementById('addVoterBtn');
  const voterAddrInput = document.getElementById('voterAddr');
  const addProposalBtn = document.getElementById('addProposalBtn');
  const proposalNameInput = document.getElementById('proposalName');
  const mineBlockBtn = document.getElementById('mineBlockBtn');

  const loginAddr = document.getElementById('loginAddr');
  const loginBtn = document.getElementById('loginBtn');
  const voterArea = document.getElementById('voterArea');
  const registeredStatus = document.getElementById('registeredStatus');
  const candidateList = document.getElementById('candidateList');
  const castVoteBtn = document.getElementById('castVoteBtn');

  const chainView = document.getElementById('chainView');
  const resultsTableBody = document.querySelector('#resultsTable tbody');
  const pendingCount = document.getElementById('pendingCount');
  const blockCount = document.getElementById('blockCount');
  const phaseBadge = document.getElementById('phaseBadge');

  const adminMessage = document.getElementById('adminMessage');
  const voterMessage = document.getElementById('voterMessage');

  function showAdmin(msg, ok=true) {
    adminMessage.textContent = msg;
    adminMessage.style.color = ok ? '#9ca3af' : '#ff7b7b';
    setTimeout(()=> adminMessage.textContent = '', 3500);
  }
  function showVoter(msg, ok=true) {
    voterMessage.textContent = msg;
    voterMessage.style.color = ok ? '#9ca3af' : '#ff7b7b';
    setTimeout(()=> voterMessage.textContent = '', 3500);
  }

  function refreshAll() {
    phaseSelect.value = db.phase;
    phaseBadge.textContent = db.phase.charAt(0).toUpperCase() + db.phase.slice(1);

    // pending & blocks
    pendingCount.textContent = db.pending.length;
    blockCount.textContent = db.chain.length;

    // chain view
    chainView.innerHTML = '';
    db.chain.forEach(blk => {
      const div = document.createElement('div'); div.className='block';
      const h = document.createElement('h4'); h.textContent = `#${blk.index}`;
      const meta = document.createElement('div'); meta.className='txs';
      meta.textContent = `${blk.transactions.length} tx(s) • ${new Date(blk.timestamp).toLocaleString()}`;
      const txs = document.createElement('div'); txs.className='txs';
      blk.transactions.forEach(t => {
        const d = document.createElement('div');
        d.textContent = `${t.from} → ${db.proposals[t.proposalId]?.name || ('#'+t.proposalId)}`;
        txs.appendChild(d);
      });
      div.appendChild(h); div.appendChild(meta); div.appendChild(txs);
      chainView.appendChild(div);
    });

    // results
    const counts = tallyResults();
    resultsTableBody.innerHTML = '';
    counts.forEach(c => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${c.name}</td><td class="right">${c.votes}</td>`;
      resultsTableBody.appendChild(tr);
    });

    // candidates for voter
    candidateList.innerHTML = '';
    db.proposals.forEach(p => {
      const li = document.createElement('li');
      li.innerHTML = `<span>${p.name}</span><label><input type="radio" name="candidate" value="${p.id}"></label>`;
      candidateList.appendChild(li);
    });
  }

  // handlers
  setPhaseBtn.addEventListener('click', () => {
    db.phase = phaseSelect.value;
    showAdmin(`Phase set to ${db.phase}`);
    refreshAll();
  });

  addVoterBtn.addEventListener('click', () => {
    const a = voterAddrInput.value.trim();
    const r = addVoter(a);
    if (r.ok) { showAdmin(`Registered ${a}`); voterAddrInput.value=''; } else { showAdmin(r.msg, false); }
    refreshAll();
  });

  addProposalBtn.addEventListener('click', () => {
    const name = proposalNameInput.value.trim();
    const r = addProposal(name);
    if (r.ok) { showAdmin(`Added "${name}"`); proposalNameInput.value=''; } else { showAdmin(r.msg, false); }
    refreshAll();
  });

  mineBlockBtn.addEventListener('click', async () => {
    const r = await minePending();
    if (!r.ok) showAdmin(r.msg, false); else showAdmin(`Mined block #${r.block.index}`);
    refreshAll();
  });

  let current = null;
  loginBtn.addEventListener('click', () => {
    const a = loginAddr.value.trim();
    if (!a) return;
    current = a;
    voterArea.classList.remove('hidden');
    const reg = db.voters[a] && db.voters[a].registered;
    registeredStatus.textContent = 'Registered: ' + (reg ? 'Yes' : 'No');
    showVoter(`Logged in as ${a}`);
    refreshAll();
  });

  castVoteBtn.addEventListener('click', () => {
    if (!current) return showVoter('Login first', false);
    if (db.phase !== 'voting') return showVoter('Voting is not active', false);
    const sel = document.querySelector('input[name="candidate"]:checked');
    if (!sel) return showVoter('Select a candidate', false);
    const pid = Number(sel.value);
    const r = createVote(current, pid);
    if (r.ok) showVoter('Vote queued');
    else showVoter(r.msg, false);
    refreshAll();
  });

  // initialize
  await createGenesis();
  // keep initial sample proposals but minimal
  addProposal('Alice'); addProposal('Bob');
  refreshAll();

  // keyboard accessibility: Enter triggers buttons
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const el = document.activeElement;
      if (el && el.tagName === 'BUTTON') el.click();
    }
  });

})();
