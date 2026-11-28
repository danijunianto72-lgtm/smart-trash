// Ambil IP tersimpan dari localStorage atau gunakan default
let currentIP = localStorage.getItem('esp32_ip') || '192.168.1.100';
document.getElementById('ipInput').value = currentIP;

let pollingInterval = null;

// Fungsi mengubah status visual koneksi (Hijau / Kuning / Merah)
function setConnectionUI(state) {
  const badge = document.getElementById('connBadge');
  const text = document.getElementById('connText');
  const signal = document.getElementById('wifiSignalIcon');

  badge.className = 'conn-badge';
  signal.className = 'signal-circle';

  if (state === 'connected') {
    badge.classList.add('status-connected');
    text.innerText = 'Terhubung';
    signal.classList.add('signal-connected');
    signal.innerHTML = '<i class="bi bi-wifi"></i>';
  } else if (state === 'connecting') {
    badge.classList.add('status-connecting');
    text.innerText = 'Menghubungkan...';
    signal.classList.add('signal-connecting');
    signal.innerHTML = '<i class="bi bi-wifi-2"></i>';
  } else {
    badge.classList.add('status-disconnected');
    text.innerText = 'Terputus';
    signal.classList.add('signal-disconnected');
    signal.innerHTML = '<i class="bi bi-wifi-off"></i>';
  }
}

// Tombol Connect diklik
function hubungkanESP() {
  const inputVal = document.getElementById('ipInput').value.trim();
  if (!inputVal) return;

  // Bersihkan awalan http:// jika user mengetiknya
  currentIP = inputVal.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  document.getElementById('ipInput').value = currentIP;
  localStorage.setItem('esp32_ip', currentIP);

  setConnectionUI('connecting');
  updateData();
}

// Kirim perintah buka/tutup ke ESP32
function kontrolServo(aksi) {
  fetch(`http://${currentIP}/servo?aksi=${aksi}`)
    .then(res => res.text())
    .then(() => {
      updateData();
    })
    .catch(err => {
      setConnectionUI('disconnected');
      console.error('Gagal mengontrol servo:', err);
    });
}

// Handler untuk tombol toggle switch
function handleToggleSwitch(checkbox) {
  if (checkbox.checked) {
    kontrolServo('buka');
  } else {
    kontrolServo('tutup');
  }
}

// Format jam lokal WIB (HH:MM WIB)
function getFormattedTime() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  return `Update: ${hours}:${minutes} WIB`;
}

// Ambil data sensor terbaru dari ESP32
function updateData() {
  fetch(`http://${currentIP}/data`)
    .then(response => {
      if (!response.ok) throw new Error('HTTP Error');
      return response.json();
    })
    .then(data => {
      setConnectionUI('connected');
      document.getElementById('lastUpdateText').innerText = getFormattedTime();

      const kapasitas = data.kapasitas;
      const persenEl = document.getElementById('persenValue');
      const needleEl = document.getElementById('gaugeNeedle');

      // Elemen Pill di bawah Gauge
      const pillEl = document.getElementById('gaugeStatusPill');
      const pillIcon = document.getElementById('gaugeStatusIcon');
      const pillText = document.getElementById('gaugeStatusText');

      // Elemen Kartu Status Kapasitas (Kanan Bawah)
      const statusCard = document.getElementById('statusCard');
      const statusBigIcon = document.getElementById('statusBigIcon');
      const statusLevel = document.getElementById('statusLevelText');
      const statusRange = document.getElementById('statusRangeText');

    if (kapasitas < 0) {
        persenEl.innerText = 'Err';
        pillText.innerText = 'Sensor Error';
        needleEl.style.transform = 'rotate(-90deg)';
      } else {
        // Kunci nilai antara 0 sampai 100 agar jarum tidak pernah lewat batas 180 derajat
        const clamped = Math.min(100, Math.max(0, kapasitas));
        persenEl.innerText = `${clamped}%`;

        // Hitung sudut jarum: 0% = -90deg (kiri), 50% = 0deg (atas), 100% = +90deg (kanan)
        const angle = -90 + (clamped / 100) * 180;
        needleEl.style.transform = `rotate(${angle}deg)`;
        
        // Reset class warna
        persenEl.className = 'persen-value';
        pillEl.className = 'status-pill';
        statusCard.className = 'card status-card';
        statusBigIcon.className = 'status-big-icon';
        statusLevel.className = 'status-level';

        if (kapasitas < 25) {
          persenEl.classList.add('text-green');
          pillEl.classList.add('pill-green');
          pillIcon.className = 'bi bi-check-circle-fill';
          pillText.innerText = 'Kosong / Aman';

          statusCard.classList.add('card-tint-green');
          statusBigIcon.classList.add('icon-green');
          statusBigIcon.innerHTML = '<i class="bi bi-shield-fill-check"></i>';
          statusLevel.classList.add('text-green');
          statusLevel.innerText = 'Aman';
          statusRange.innerText = '< 25%';
        } else if (kapasitas < 50) {
          persenEl.classList.add('text-yellow');
          pillEl.classList.add('pill-yellow');
          pillIcon.className = 'bi bi-info-circle-fill';
          pillText.innerText = 'Terisi Sebagian';

          statusCard.classList.add('card-tint-yellow');
          statusBigIcon.classList.add('icon-yellow');
          statusBigIcon.innerHTML = '<i class="bi bi-exclamation-circle-fill"></i>';
          statusLevel.classList.add('text-yellow');
          statusLevel.innerText = 'Normal';
          statusRange.innerText = '25% - 49%';
        } else if (kapasitas < 75) {
          persenEl.classList.add('text-orange');
          pillEl.classList.add('pill-orange');
          pillIcon.className = 'bi bi-exclamation-circle-fill';
          pillText.innerText = 'Setengah Penuh';

          statusCard.classList.add('card-tint-orange');
          statusBigIcon.classList.add('icon-orange');
          statusBigIcon.innerHTML = '<i class="bi bi-exclamation-triangle-fill"></i>';
          statusLevel.classList.add('text-orange');
          statusLevel.innerText = 'Warning';
          statusRange.innerText = '50% - 74%';
        } else {
          persenEl.classList.add('text-red');
          pillEl.classList.add('pill-red');
          pillIcon.className = 'bi bi-exclamation-triangle-fill';
          pillText.innerText = 'Hampir Penuh';

          statusCard.classList.add('card-tint-red');
          statusBigIcon.classList.add('icon-red');
          statusBigIcon.innerHTML = '<i class="bi bi-exclamation-triangle-fill"></i>';
          statusLevel.classList.add('text-red');
          statusLevel.innerText = 'Danger';
          statusRange.innerText = kapasitas >= 90 ? '> 90%' : '75% - 89%';
        }
      }

      // Update Jarak Sampah
      document.getElementById('jarakValue').innerText =
        data.jarak >= 0 ? `${data.jarak.toFixed(1)} cm` : '-- cm';

      // Update Posisi Tutup & Sinkronkan Toggle Switch
      const toggleEl = document.getElementById('toggleTutup');
      const lidBox = document.getElementById('lidIconBox');
      const lidIcon = document.getElementById('lidStatusIcon');
      const posisiText = document.getElementById('posisiTutupText');

      toggleEl.checked = data.tutupTerbuka;

      if (data.tutupTerbuka) {
        lidBox.className = 'lid-icon-box lid-open';
        lidIcon.className = 'bi bi-box-arrow-up';
        posisiText.className = 'position-status text-open';
        posisiText.innerText = 'TERBUKA';
      } else {
        lidBox.className = 'lid-icon-box lid-closed';
        lidIcon.className = 'bi bi-trash3-fill';
        posisiText.className = 'position-status text-closed';
        posisiText.innerText = 'TERTUTUP';
      }

      // Update Alert Banner (Kapasitas >= 90%)
      const alertBanner = document.getElementById('alertBanner');
      if (data.alarmAktif) {
        document.getElementById('alertPersenText').innerText = `${kapasitas}%`;
        alertBanner.classList.remove('hidden');
      } else {
        alertBanner.classList.add('hidden');
      }
    })
    .catch(() => {
      setConnectionUI('disconnected');
    });
}

// Jalankan koneksi awal saat halaman dibuka
setConnectionUI('connecting');
updateData();
pollingInterval = setInterval(updateData, 1000);