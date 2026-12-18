import {
  fetchGuestbookEntries,
  submitGuestbookEntry,
  updateGuestbookStatus,
  deleteGuestbookEntry,
  clearAllGuestbookEntries,
  importGuestbookList
} from "./firebase-client.js";

const triggerDownload = (filename, content, mimeType) => {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const escapeCsvCell = (value) => {
  const text = String(value ?? "").replace(/\r?\n/g, " ");
  return `"${text.replace(/"/g, '""')}"`;
};

const exportCSV = (entries) => {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const header = ["No", "Tanggal", "Nama Lengkap", "Email / WhatsApp", "Keperluan", "Pesan", "Status"];
  const rows = entries.map((item, idx) => [
    idx + 1,
    item.dateLabel || "",
    item.nama,
    item.kontak,
    item.keperluan,
    item.pesan,
    item.status
  ].map(escapeCsvCell).join(","));
  const csv = `\uFEFF${[header.map(escapeCsvCell).join(","), ...rows].join("\r\n")}`;
  triggerDownload(`buku-tamu-smkn1patrol-${dateStamp}.csv`, csv, "text/csv;charset=utf-8;");
};

const exportJSON = (entries) => {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const payload = JSON.stringify({
    school: "SMK Negeri 1 Patrol",
    exportedAt: new Date().toISOString(),
    total: entries.length,
    entries
  }, null, 2);
  triggerDownload(`database-buku-tamu-smkn1patrol-${dateStamp}.json`, payload, "application/json;charset=utf-8;");
};

window.GuestbookDB = {
  addEntry: submitGuestbookEntry,
  getAllEntries: fetchGuestbookEntries,
  updateStatus: updateGuestbookStatus,
  deleteEntry: deleteGuestbookEntry,
  clearAll: clearAllGuestbookEntries,
  importEntries: importGuestbookList,
  exportCSV,
  exportJSON
};
