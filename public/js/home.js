// Draw a bar chart of the most checked-in bars
async function loadChart() {
  try {
    const response = await fetch('/api/stats');
    const stats = await response.json();

    if (!response.ok) {
      document.querySelector('.chart-box').innerHTML = '<p class="muted">Could not load the chart.</p>';
      return;
    }

    if (stats.length === 0) {
      document.querySelector('.chart-box').innerHTML = '<p class="muted">No check-ins yet.</p>';
      return;
    }

    Chart.defaults.color = '#b3aabd';

    new Chart(document.getElementById('popularChart'), {
      type: 'bar',
      data: {
        labels: stats.map((bar) => bar.bar_name),
        datasets: [
          {
            label: 'Check-ins',
            data: stats.map((bar) => bar.checkins),
            backgroundColor: '#f5a524',
          },
        ],
      },
      options: {
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
          },
        },
      },
    });
  } catch (error) {
    console.log(error);
    document.querySelector('.chart-box').innerHTML = '<p class="muted">Could not load the chart.</p>';
  }
}

async function loadRecentCheckins() {
  const container = document.getElementById('recentCheckins');

  try {
    const response = await fetch('/api/checkins');
    const checkins = await response.json();

    if (!response.ok) {
      container.innerHTML = '<p class="muted">Could not load check-ins.</p>';
      return;
    }

    container.innerHTML = '';

    if (checkins.length === 0) {
      container.innerHTML = '<p class="muted">No check-ins yet.</p>';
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
      info.textContent = `${checkin.visitor_name} · ${checkin.city || ''} · ${new Date(checkin.created_at).toLocaleDateString()}`;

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
  loadChart();
  loadRecentCheckins();
};
