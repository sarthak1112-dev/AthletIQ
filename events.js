(function () {
  let sessionEmail = localStorage.getItem('athletiq:session') || '';
  if (sessionEmail === 'null' || sessionEmail === 'undefined') {
    localStorage.removeItem('athletiq:session');
    sessionEmail = '';
  }

  const rawAcc = sessionEmail ? localStorage.getItem('athletiq:' + sessionEmail) : null;
  const currentUser = rawAcc ? JSON.parse(rawAcc) : { name: sessionEmail ? sessionEmail.split('@')[0] : 'Guest', role: 'player' };

  // Escape text before putting it into HTML (event data comes from other people / outside sources)
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const filterSport = document.getElementById('filterEventSport');
  const filterType = document.getElementById('filterEventType');
  const filterSearch = document.getElementById('filterEventSearch');
  const filterEventDateStart = document.getElementById('filterEventDateStart');
  const filterEventDateEnd = document.getElementById('filterEventDateEnd');
  const filterEventCity = document.getElementById('filterEventCity');
  const eventsGrid = document.getElementById('eventsGrid');

  const hostModal = document.getElementById('hostEventModal');
  const btnOpenHost = document.getElementById('btnOpenHostEvent');
  const closeHostModal = document.getElementById('closeHostModal');
  const hostForm = document.getElementById('hostEventForm');
  const evSport = document.getElementById('evSport');

  if (window.AthletIQ_Sports) {
    window.AthletIQ_Sports.populateSelect(filterSport, { includeAll: true, allLabel: 'All Sports & Esports' });
    window.AthletIQ_Sports.populateSelect(evSport, { includeAll: false });
  }

  // Settings & theme
  const settingsBtn = document.getElementById('settingsBtn');
  const dropdown = document.getElementById('settingsDropdown');
  const darkToggle = document.getElementById('darkModeToggle');
  const signOut = document.getElementById('signOut');

  if (settingsBtn && dropdown) {
    settingsBtn.onclick = (e) => { e.stopPropagation(); dropdown.classList.toggle('active'); };
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.settings-container')) dropdown.classList.remove('active');
    });
  }

  function setDarkMode(enabled) {
    document.body.classList.toggle('dark-mode', enabled);
    localStorage.setItem('darkMode', enabled);
    if (darkToggle) darkToggle.checked = enabled;
  }
  const savedTheme = localStorage.getItem('darkMode');
  setDarkMode(savedTheme === null ? true : savedTheme === 'true');
  if (darkToggle) darkToggle.onchange = () => setDarkMode(darkToggle.checked);

  if (signOut) {
    signOut.onclick = () => {
      if (confirm('Sign out of AthletIQ?')) {
        localStorage.removeItem('athletiq:session');
        window.location.href = 'signin.html';
      }
    };
  }

  // Modal open/close
  btnOpenHost.onclick = () => {
    if (!sessionEmail) { window.location.href = 'signin.html'; return; }
    hostModal.hidden = false;
  };
  closeHostModal.onclick = () => { hostModal.hidden = true; };
  hostModal.onclick = (e) => { if (e.target === hostModal) hostModal.hidden = true; };

  let allEvents = [];

  /* ---------- Outside fixtures (free feed from the server, India only) ---------- */
  let extEvents = [];
  let extState = { loaded: false };
  let extSeq = 0;
  let extTimer = null;
  let extQueryUsesTypedText = false;

  // The sport to look up outside comes only from the sport dropdown.
  function extQuery() {
    const picked = filterSport.value;
    if (picked && picked !== 'all') return { q: picked, typed: false };
    return { q: '', typed: false };
  }

  async function loadExternal() {
    const { q, typed } = extQuery();
    const seq = ++extSeq;
    try {
      const params = new URLSearchParams({ sport: q || 'all' });
      const city = (filterEventCity.value || '').trim();
      if (city) params.set('city', city);
      if (filterEventDateStart.value) params.set('from', filterEventDateStart.value);
      if (filterEventDateEnd.value) params.set('to', filterEventDateEnd.value);

      const res = await fetch('/api/external-events?' + params.toString());
      const data = await res.json();
      if (seq !== extSeq) return;
      extEvents = res.ok && Array.isArray(data.events) ? data.events : [];
      extState = { loaded: true, busy: !!data.busy, warming: !!data.warming, failed: !res.ok, q: q };
      extQueryUsesTypedText = typed;
    } catch (err) {
      if (seq !== extSeq) return;
      extEvents = [];
      extState = { loaded: true, failed: true, q: q };
      extQueryUsesTypedText = typed;
    }
    renderEvents();
  }

  function scheduleExternal() {
    clearTimeout(extTimer);
    extTimer = setTimeout(loadExternal, 700);   // wait until the person stops typing
  }

  async function loadEvents() {
    try {
      allEvents = await window.AthletIQ_API.getEvents(filterSport.value, filterType.value, sessionEmail);
      renderEvents();
    } catch (err) {
      eventsGrid.innerHTML = '<p style="color:#ef4444;">Failed to load events. Make sure the server is running.</p>';
    }
  }

  function formatStart(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  function externalMessage() {
    if (!extState.loaded) return 'Loading live fixtures…';
    if (extState.busy) return 'Live fixtures are busy right now. Try again in a minute.';
    if (extState.failed) return 'Could not load live fixtures right now.';
    if (extState.warming && !extEvents.length) return 'Loading live fixtures… check back in a minute.';
    if (extState.q) return 'No fixtures in India found for “' + extState.q + '” in the next 7 days on the free data source.';
    return 'No fixtures in India found for these filters in the next 7 days.';
  }

  function renderEvents() {
    const q = (filterSearch.value || '').trim().toLowerCase();
    const city = (filterEventCity.value || '').trim().toLowerCase();
    const dateStart = filterEventDateStart ? filterEventDateStart.value : '';
    const dateEnd = filterEventDateEnd ? filterEventDateEnd.value : '';

    // Community events (hosted on AthletIQ): filter by city/state text and date range
    const filtered = allEvents.filter(ev => {
      const locationMatches = city ? (ev.location || '').toLowerCase().includes(city) : true;

      const eventDate = ev.eventDate ? new Date(ev.eventDate) : null;
      let dateMatches = true;
      if (dateStart || dateEnd) {
        if (eventDate && !isNaN(eventDate.getTime())) {
          const startDate = dateStart ? new Date(dateStart) : null;
          const endDate = dateEnd ? new Date(dateEnd) : null;
          if (startDate && eventDate < startDate) dateMatches = false;
          if (endDate && eventDate > endDate) dateMatches = false;
        } else {
          dateMatches = false;
        }
      }

      if (!q) return locationMatches && dateMatches;
      return (
        String(ev.title || '').toLowerCase().includes(q) ||
        String(ev.sport || '').toLowerCase().includes(q) ||
        String(ev.location || '').toLowerCase().includes(q) ||
        String(ev.organizerName || '').toLowerCase().includes(q)
      ) && locationMatches && dateMatches;
    });

    // Outside fixtures: hidden when a specific event type (e.g. Trial) is chosen
    const showExternal = !filterType.value || filterType.value === 'all';
    let externals = showExternal ? extEvents : [];
    if (showExternal && q && !extQueryUsesTypedText) {
      externals = externals.filter(ev =>
        (ev.title + ' ' + ev.sport + ' ' + ev.league + ' ' + ev.location).toLowerCase().includes(q)
      );
    }

    eventsGrid.innerHTML = '';

    if (filtered.length === 0 && externals.length === 0 && !showExternal) {
      eventsGrid.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:48px 20px; background:var(--bg-card); border-radius:16px; border:1px solid var(--border-color);">
          <i class="fa-solid fa-calendar-xmark" style="font-size:36px; color:#10b981; margin-bottom:12px;"></i>
          <h3>No events found</h3>
          <p style="color:var(--text-muted); font-size:14px;">Be the first to host a tournament, trial, or esports scrim!</p>
        </div>
      `;
      return;
    }

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'grid-column:1/-1; text-align:center; padding:32px 20px; background:var(--bg-card); border-radius:16px; border:1px solid var(--border-color);';
      empty.innerHTML = `
        <i class="fa-solid fa-calendar-xmark" style="font-size:30px; color:#10b981; margin-bottom:10px;"></i>
        <h3>No community events found</h3>
        <p style="color:var(--text-muted); font-size:14px;">Be the first to host a tournament, trial, or esports scrim!</p>
      `;
      eventsGrid.appendChild(empty);
    }

    filtered.forEach(ev => {
      const card = document.createElement('div');
      card.className = 'event-card';
      const isOwner = ev.organizerEmail === sessionEmail;
      const capText = ev.maxParticipants > 0 ? `${ev.attendeeCount}/${ev.maxParticipants}` : `${ev.attendeeCount}`;

      // Official link
      const officialLink = ev.eventUrl ? `<a href="${esc(ev.eventUrl)}" target="_blank" rel="noopener noreferrer" style="color:var(--green-primary); text-decoration:underline;">Official Link</a>` : '';

      card.innerHTML = `
        <div>
          <div class="event-top-badges">
            <span class="event-type-pill">${esc(ev.eventType)}</span>
            <span class="event-sport-pill">${esc(ev.sport)}</span>
          </div>
          <h3>${esc(ev.title)}</h3>
          <div class="event-meta">
            <span><i class="fa-regular fa-calendar"></i> ${esc(ev.eventDate)}</span>
            <span><i class="fa-solid fa-location-dot"></i> ${esc(ev.location)}</span>
            <span><i class="fa-regular fa-user"></i> Hosted by ${esc(ev.organizerName)}</span>
          </div>
          ${ev.description ? `<p class="event-desc">${esc(ev.description)}</p>` : ''}
          ${officialLink}
        </div>
        <div class="event-footer">
          <span class="event-attendees"><i class="fa-solid fa-users"></i> ${esc(capText)} joined</span>
          <div style="display:flex; gap:8px;">
            ${isOwner ? `<button class="btn-outline btn-del-ev" style="padding:6px 12px; font-size:12px; color:#ef4444; border-color:rgba(239,68,68,0.4);">Delete</button>` : ''}
            <button class="${ev.isRegistered ? 'btn-outline' : 'btn-primary'} btn-reg-ev" style="padding:7px 14px; font-size:13px;">
              ${ev.isRegistered ? '✓ Registered' : 'Register'}
            </button>
          </div>
        </div>
      `;

      const regBtn = card.querySelector('.btn-reg-ev');
      regBtn.onclick = async () => {
        if (!sessionEmail) { window.location.href = 'signin.html'; return; }
        try {
          await window.AthletIQ_API.toggleEventRegister(ev.id, sessionEmail, currentUser.name || sessionEmail);
          loadEvents();
        } catch (err) {
          alert(err.message || 'Could not update registration.');
        }
      };

      const delBtn = card.querySelector('.btn-del-ev');
      if (delBtn) {
        delBtn.onclick = async () => {
          if (!confirm('Delete this event?')) return;
          await window.AthletIQ_API.deleteEvent(ev.id, sessionEmail);
          loadEvents();
        };
      }

      eventsGrid.appendChild(card);
    });

    if (showExternal) {
      const head = document.createElement('div');
      head.className = 'events-section-title';
      head.innerHTML = '<i class="fa-solid fa-satellite-dish"></i> Live fixtures in India' +
        '<span class="events-section-sub">Free data from TheSportsDB, next 7 days, refreshed hourly</span>';
      eventsGrid.appendChild(head);

      if (externals.length === 0) {
        const note = document.createElement('div');
        note.className = 'events-note';
        note.textContent = externalMessage();
        eventsGrid.appendChild(note);
      }

      externals.forEach(ev => {
        const card = document.createElement('div');
        card.className = 'event-card event-card-ext';
        card.innerHTML = `
          <div>
            <div class="event-top-badges">
              <span class="event-type-pill event-ext-pill">Fixture</span>
              <span class="event-sport-pill">${esc(ev.sport)}</span>
            </div>
            <h3>${esc(ev.title)}</h3>
            <div class="event-meta">
              <span><i class="fa-regular fa-calendar"></i> ${esc(formatStart(ev.startsAt))}</span>
              <span><i class="fa-solid fa-location-dot"></i> ${esc(ev.location)}</span>
              ${ev.league ? `<span><i class="fa-solid fa-trophy"></i> ${esc(ev.league)}</span>` : ''}
            </div>
          </div>
          <div class="event-footer">
            <span class="event-attendees"><i class="fa-solid fa-satellite-dish"></i> Official fixture</span>
          </div>
        `;
        eventsGrid.appendChild(card);
      });
    }
  }

  hostForm.onsubmit = async (e) => {
    e.preventDefault();
    try {
      await window.AthletIQ_API.createEvent({
        title: document.getElementById('evTitle').value,
        sport: document.getElementById('evSport').value,
        eventType: document.getElementById('evType').value,
        eventDate: document.getElementById('evDate').value,
        location: document.getElementById('evLocation').value || 'India',
        maxParticipants: document.getElementById('evMax').value,
        description: document.getElementById('evDesc').value,
        organizerEmail: sessionEmail,
        organizerName: currentUser.name || sessionEmail
      });
      hostForm.reset();
      document.getElementById('evLocation').value = 'India';
      hostModal.hidden = true;
      loadEvents();
    } catch (err) {
      alert(err.message || 'Failed to create event.');
    }
  };

  // Filters: sport / type reload from the server, text and date filters re-render instantly
  filterSport.onchange = () => { loadEvents(); scheduleExternal(); };
  filterType.onchange = () => { loadEvents(); };
  filterSearch.oninput = () => { renderEvents(); };
  filterEventCity.oninput = () => { renderEvents(); scheduleExternal(); };
  filterEventDateStart.onchange = () => { renderEvents(); scheduleExternal(); };
  filterEventDateEnd.onchange = () => { renderEvents(); scheduleExternal(); };

  loadEvents();
  loadExternal();
  setInterval(loadExternal, 10 * 60 * 1000);   // keep the live list fresh while the page is open
})();