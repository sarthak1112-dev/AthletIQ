(function () {
  let sessionEmail = localStorage.getItem('athletiq:session') || '';
  if (sessionEmail === 'null' || sessionEmail === 'undefined') {
    localStorage.removeItem('athletiq:session');
    sessionEmail = '';
  }

  const rawAcc = sessionEmail ? localStorage.getItem('athletiq:' + sessionEmail) : null;
  const currentUser = rawAcc ? JSON.parse(rawAcc) : { name: sessionEmail ? sessionEmail.split('@')[0] : 'Guest', role: 'player' };

  const filterSport = document.getElementById('filterEventSport');
  const filterType = document.getElementById('filterEventType');
  const filterSearch = document.getElementById('filterEventSearch');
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

  async function loadEvents() {
    try {
      allEvents = await window.AthletIQ_API.getEvents(filterSport.value, filterType.value, sessionEmail);
      renderEvents();
    } catch (err) {
      eventsGrid.innerHTML = '<p style="color:#ef4444;">Failed to load events. Make sure the server is running.</p>';
    }
  }

  function renderEvents() {
    const q = (filterSearch.value || '').trim().toLowerCase();
    const filtered = allEvents.filter(ev => {
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.sport.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.organizerName.toLowerCase().includes(q)
      );
    });

    if (filtered.length === 0) {
      eventsGrid.innerHTML = `
        <div style="grid-column:1/-1; text-align:center; padding:48px 20px; background:var(--bg-card); border-radius:16px; border:1px solid var(--border-color);">
          <i class="fa-solid fa-calendar-xmark" style="font-size:36px; color:#10b981; margin-bottom:12px;"></i>
          <h3>No events found</h3>
          <p style="color:var(--text-muted); font-size:14px;">Be the first to host a tournament, trial, or esports scrim!</p>
        </div>
      `;
      return;
    }

    eventsGrid.innerHTML = '';
    filtered.forEach(ev => {
      const card = document.createElement('div');
      card.className = 'event-card';
      const isOwner = ev.organizerEmail === sessionEmail;
      const capText = ev.maxParticipants > 0 ? `${ev.attendeeCount}/${ev.maxParticipants}` : `${ev.attendeeCount}`;

      card.innerHTML = `
        <div>
          <div class="event-top-badges">
            <span class="event-type-pill">${ev.eventType}</span>
            <span class="event-sport-pill">${ev.sport}</span>
          </div>
          <h3>${ev.title}</h3>
          <div class="event-meta">
            <span><i class="fa-regular fa-calendar"></i> ${ev.eventDate}</span>
            <span><i class="fa-solid fa-location-dot"></i> ${ev.location}</span>
            <span><i class="fa-regular fa-user"></i> Hosted by ${ev.organizerName}</span>
          </div>
          ${ev.description ? `<p class="event-desc">${ev.description}</p>` : ''}
        </div>
        <div class="event-footer">
          <span class="event-attendees"><i class="fa-solid fa-users"></i> ${capText} joined</span>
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

  filterSport.onchange = loadEvents;
  filterType.onchange = loadEvents;
  filterSearch.oninput = renderEvents;

  loadEvents();
})();
