/**
 * SEMAKAN PENTAKSIRAN MURID — SEKOLAH MENENGAH AGAMA KUALA KLAWANG
 * Serasi dengan index.html: GET ?action=search&q=NO_KP
 * Nama PDF: NoKP_JenisPentaksiran_Tahun.pdf atau NoKP.pdf
 * Deploy sebagai Web app: Execute as Me; Who has access Anyone.
 */
const CONFIG = Object.freeze({
  FOLDER_ID: '1xtPSx6MZ-TBOOkZbbgn3Mmi3qPsNJ8BA',
  INCLUDE_SUBFOLDERS: true,
  TIME_ZONE: 'Asia/Kuala_Lumpur',
  VERSION: 'sma-kuala-klawang-1.0'
});

function doGet(e) {
  const params = (e && e.parameter) || {};
  const action = String(params.action || '').trim().toLowerCase();

  if (!action || action === 'ping') {
    return jsonResponse_({
      status: 'success',
      message: 'Web App Semakan Pentaksiran Murid SEKOLAH MENENGAH AGAMA KUALA KLAWANG aktif.',
      version: CONFIG.VERSION
    });
  }
  if (action !== 'search') {
    return jsonResponse_({status: 'error', message: 'Tindakan tidak sah.'});
  }

  const rawQuery = String(params.q || '').trim();
  const pupilId = normalizeId_(rawQuery);
  if (rawQuery.length > 64 || pupilId.length < 4 || pupilId.length > 32) {
    return jsonResponse_({
      status: 'error',
      message: 'Sila masukkan No. Kad Pengenalan atau ID murid yang lengkap.'
    });
  }

  try {
    const root = DriveApp.getFolderById(CONFIG.FOLDER_ID);
    const files = searchPupilFiles_(root, pupilId);
    if (!files.length) {
      return jsonResponse_({
        status: 'not_found',
        message: 'Tiada slip dijumpai. Sila semak No. Kad Pengenalan atau hubungi pihak sekolah.',
        files: []
      });
    }
    return jsonResponse_({status: 'success', files: files});
  } catch (error) {
    console.error('Carian Drive gagal: ' + String(error && error.message || error));
    return jsonResponse_({
      status: 'error',
      message: 'Carian Google Drive tidak dapat diselesaikan. Sila minta pentadbir menyemak ID folder, kebenaran Drive dan deployment Apps Script.'
    });
  }
}

function searchPupilFiles_(root, pupilId) {
  const pending = [root];
  const seenFolders = {};
  const seenFiles = {};
  const results = [];

  while (pending.length) {
    const folder = pending.pop();
    const folderId = folder.getId();
    if (seenFolders[folderId]) continue;
    seenFolders[folderId] = true;

    const iterator = folder.getFiles();
    while (iterator.hasNext()) {
      const file = iterator.next();
      const name = file.getName();
      if (!/\.pdf$/i.test(name)) continue;
      if (file.getMimeType() !== MimeType.PDF) continue;

      // Padanan tepat ID di hadapan nama fail, sehingga '_' pertama.
      // Elakkan ID pendek terpadan dengan ID murid lain yang lebih panjang.
      const stem = name.replace(/\.pdf$/i, '');
      const filePupilId = normalizeId_(stem.split('_')[0]);
      if (filePupilId !== pupilId) continue;

      const id = file.getId();
      if (seenFiles[id]) continue;
      seenFiles[id] = true;
      const encodedId = encodeURIComponent(id);
      const resourceKey = file.getResourceKey();
      const keyParam = resourceKey ? 'resourcekey=' + encodeURIComponent(resourceKey) : '';
      const baseUrl = 'https://drive.google.com/file/d/' + encodedId;

      results.push({
        id: id,
        name: name,
        size: formatSize_(file.getSize()),
        lastUpdated: Utilities.formatDate(file.getLastUpdated(), CONFIG.TIME_ZONE, 'dd/MM/yyyy HH:mm'),
        viewUrl: baseUrl + '/view' + (keyParam ? '?' + keyParam : ''),
        previewUrl: baseUrl + '/preview' + (keyParam ? '?' + keyParam : ''),
        downloadUrl: 'https://drive.google.com/uc?export=download&id=' + encodedId + (keyParam ? '&' + keyParam : '')
      });
    }

    if (CONFIG.INCLUDE_SUBFOLDERS) {
      const children = folder.getFolders();
      while (children.hasNext()) pending.push(children.next());
    }
  }

  results.sort(function(a, b) { return a.name.localeCompare(b.name); });
  return results;
}

function normalizeId_(value) {
  // Kekalkan sifar di hadapan; sokong ID berhuruf, ruang, sengkang dan titik.
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function formatSize_(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

function jsonResponse_(data) {
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/** Jalankan sekali di editor Apps Script untuk memberi kebenaran akses Drive. */
function semakKonfigurasi() {
  const folder = DriveApp.getFolderById(CONFIG.FOLDER_ID);
  console.log('Akses folder berjaya: ' + folder.getName());
  console.log('Versi backend: ' + CONFIG.VERSION);
}
