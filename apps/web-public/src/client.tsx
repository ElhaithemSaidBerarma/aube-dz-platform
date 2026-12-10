import './styles.css';

// Form islands are loaded only on pages that contain one (keeps public JS small, NFR-F1).
const mounts = document.querySelectorAll<HTMLElement>('[data-aube-form]');
if (mounts.length) {
  void import('./form/mount').then((m) => mounts.forEach((el) => m.mountForm(el)));
}
