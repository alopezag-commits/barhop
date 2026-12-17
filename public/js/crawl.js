let map;
let markers = [];
let routeLine = null;
let bars = [];
let crawl = JSON.parse(localStorage.getItem('crawl')) || [];
crawl = crawl.filter((stop) => stop.latitude && stop.longitude);
let selectedBar = null;
let currentCity = '';

// Set up the Leaflet map centered on the US
function createMap() {
  map = L.map('map').setView([39.5, -98.35], 4);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  }).addTo(map);
}

// Search for bars in a city
async function searchBars(event) {
  event.preventDefault();

  const city = document.getElementById('city').value.trim();
  const category = document.getElementById('category').value;
  const message = document.getElementById('message');

  if (city === '') {
    message.textContent = 'Please enter a city.';
    return;
  }

  message.textContent = 'Searching...';

  try {
    const response = await fetch(`/api/bars?city=${encodeURIComponent(city)}&category=${encodeURIComponent(category)}`);
    const data = await response.json();

    if (!response.ok) {
      message.textContent = data.error;
      return;
    }

    bars = data;
    message.textContent = `Found ${bars.length} places.`;

    if (bars.length > 0 && bars[0].city) {
      currentCity = bars[0].city;
    } else {
      currentCity = city;
    }

    showResults();
    showMarkers();
    loadCheckins();
  } catch (error) {
    console.log(error);
    message.textContent = 'Something went wrong. Please try again.';
  }
}

function showMarkers() {
  markers.forEach((marker) => map.removeLayer(marker));
  markers = [];

  bars.forEach((bar) => {
    const popup = document.createElement('div');
    popup.textContent = bar.name;

    const marker = L.marker([bar.latitude, bar.longitude]).addTo(map).bindPopup(popup);
    markers.push(marker);
  });

  if (markers.length > 0) {
    const group = L.featureGroup(markers);
    map.fitBounds(group.getBounds());
  }
}

function showResults() {
  const results = document.getElementById('results');
  results.innerHTML = '';

  if (bars.length === 0) {
    results.innerHTML = '<p class="muted">No bars found. Try another city.</p>';
    return;
  }

  bars.forEach((bar) => {
    const card = document.createElement('div');
    card.className = 'card bar-card';

    const name = document.createElement('h3');
    name.textContent = bar.name;

    const address = document.createElement('p');
    address.className = 'muted';
    address.textContent = bar.address;

    card.appendChild(name);
    card.appendChild(address);

    if (bar.website && bar.website.startsWith('http')) {
      const link = document.createElement('a');
      link.href = bar.website;
      link.target = '_blank';
      link.textContent = 'Website';
      card.appendChild(link);
      card.appendChild(document.createElement('br'));
    }

    const addButton = document.createElement('button');
    addButton.className = 'small';
    addButton.addEventListener('click', () => addToCrawl(bar));

    if (crawl.some((stop) => stop.id === bar.id)) {
      addButton.textContent = 'In your crawl';
      addButton.disabled = true;
    } else {
      addButton.textContent = 'Add to crawl';
    }

    const checkinButton = document.createElement('button');
    checkinButton.className = 'small secondary';
    checkinButton.textContent = 'Check in';
    checkinButton.addEventListener('click', () => openCheckin(bar));

    card.appendChild(addButton);
    card.appendChild(checkinButton);
    results.appendChild(card);
  });
}

// Crawl list (saved in localStorage)
function saveCrawl() {
  localStorage.setItem('crawl', JSON.stringify(crawl));
  showCrawl();
  if (bars.length > 0) {
    showResults();
  }
}

function addToCrawl(bar) {
  crawl.push(bar);
  saveCrawl();
}

function removeStop(index) {
  crawl.splice(index, 1);
  saveCrawl();
}

function moveStop(index, direction) {
  const newIndex = index + direction;
  if (newIndex < 0 || newIndex >= crawl.length) {
    return;
  }
  const stop = crawl[index];
  crawl[index] = crawl[newIndex];
  crawl[newIndex] = stop;
  saveCrawl();
}

function showCrawl() {
  const list = document.getElementById('crawlList');
  list.innerHTML = '';

  crawl.forEach((stop, index) => {
    const item = document.createElement('li');
    item.textContent = stop.name;

    const upButton = document.createElement('button');
    upButton.className = 'small secondary';
    upButton.textContent = '↑';
    upButton.addEventListener('click', () => moveStop(index, -1));

    const downButton = document.createElement('button');
    downButton.className = 'small secondary';
    downButton.textContent = '↓';
    downButton.addEventListener('click', () => moveStop(index, 1));

    const removeButton = document.createElement('button');
    removeButton.className = 'small secondary';
    removeButton.textContent = 'Remove';
    removeButton.addEventListener('click', () => removeStop(index));

    item.appendChild(upButton);
    item.appendChild(downButton);
    item.appendChild(removeButton);
    list.appendChild(item);
  });

  // Draw the route and add up the distance between stops
  if (routeLine) {
    map.removeLayer(routeLine);
  }

  const points = crawl.map((stop) => [stop.latitude, stop.longitude]);
  routeLine = L.polyline(points, { color: '#f5a524', weight: 4 }).addTo(map);

  let meters = 0;
  for (let i = 1; i < points.length; i++) {
    meters += map.distance(points[i - 1], points[i]);
  }
  const miles = (meters / 1609.34).toFixed(2);

  document.getElementById('crawlDistance').textContent = `${crawl.length} ${crawl.length === 1 ? 'stop' : 'stops'} · ${miles} miles`;
}

function clearCrawl() {
  crawl = [];
  saveCrawl();
}

// Check-in form
function openCheckin(bar) {
  selectedBar = bar;
  document.getElementById('checkinBarName').textContent = bar.name;
  document.getElementById('checkinMessage').textContent = '';
  document.getElementById('checkinSection').style.display = 'block';
  document.getElementById('checkinSection').scrollIntoView();
}

function closeCheckin() {
  selectedBar = null;
  document.getElementById('checkinForm').reset();
  document.getElementById('checkinSection').style.display = 'none';
}

// Save a check-in
async function submitCheckin(event) {
  event.preventDefault();

  const message = document.getElementById('checkinMessage');

  const checkin = {
    bar_id: selectedBar.id,
    bar_name: selectedBar.name,
    city: selectedBar.city || currentCity,
    visitor_name: document.getElementById('visitorName').value.trim(),
    rating: document.getElementById('rating').value,
    comment: document.getElementById('comment').value.trim(),
  };

  if (checkin.visitor_name === '') {
    message.textContent = 'Please enter your name.';
    return;
  }

  try {
    const response = await fetch('/api/checkins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(checkin),
    });
    const data = await response.json();

    if (!response.ok) {
      message.textContent = data.error;
      return;
    }

    message.textContent = `Checked in at ${checkin.bar_name}!`;
    document.getElementById('checkinForm').reset();
    loadCheckins();
  } catch (error) {
    console.log(error);
    message.textContent = 'Could not save your check-in.';
  }
}

// Load check-ins for the current city
async function loadCheckins() {
  const container = document.getElementById('cityCheckins');

  try {
    const response = await fetch(`/api/checkins?city=${encodeURIComponent(currentCity)}`);
    const checkins = await response.json();

    if (!response.ok) {
      container.innerHTML = '<p class="muted">Could not load check-ins.</p>';
      return;
    }

    container.innerHTML = '';

    if (checkins.length === 0) {
      container.innerHTML = '<p class="muted">No check-ins in this city yet.</p>';
      return;
    }

    checkins.forEach((checkin) => {
      const div = document.createElement('div');
      div.className = 'checkin';

      const title = document.createElement('strong');
      title.textContent = checkin.bar_name + ' ';

      const stars = document.createElement('span');
      stars.className = 'stars';
      stars.textContent = '★'.repeat(checkin.rating);

      const info = document.createElement('p');
      info.className = 'muted';
      info.textContent = `${checkin.visitor_name} · ${new Date(checkin.created_at).toLocaleDateString()}`;

      div.appendChild(title);
      div.appendChild(stars);
      div.appendChild(info);

      if (checkin.comment) {
        const comment = document.createElement('p');
        comment.textContent = checkin.comment;
        div.appendChild(comment);
      }

      container.appendChild(div);
    });
  } catch (error) {
    console.log(error);
    container.innerHTML = '<p class="muted">Could not load check-ins.</p>';
  }
}

window.onload = () => {
  document.getElementById('searchForm').addEventListener('submit', searchBars);
  document.getElementById('checkinForm').addEventListener('submit', submitCheckin);
  document.getElementById('cancelCheckin').addEventListener('click', closeCheckin);
  document.getElementById('clearCrawl').addEventListener('click', clearCrawl);

  createMap();
  showCrawl();
};
