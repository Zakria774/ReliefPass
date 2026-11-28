// Keep recovery available even if the app module cannot finish loading.
const query = new URLSearchParams(location.search);
if (query.get('practice') === '1') {
  localStorage.setItem('reliefpass-mode', 'practice');
  history.replaceState(null, '', location.pathname + (location.hash || '#setup'));
}
const recovery = document.querySelector('#startup-help');
const timer = setTimeout(() => {
  if (recovery) recovery.hidden = false;
}, 12000);
import('./main.js').then(() => clearTimeout(timer)).catch(error => {
  clearTimeout(timer);
  const status = document.querySelector('#startup-status');
  if (status) status.textContent = 'ReliefPass could not start: ' + error.message;
  if (recovery) recovery.hidden = false;
});
