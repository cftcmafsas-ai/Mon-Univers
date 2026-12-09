import { centralAuth, requireMonNuageUser } from './central-auth.js?v=8';

const labels = {
  admin: 'Administrateur',
  user: 'Accès complet',
  viewer: 'Consultation'
};

async function startAccessControl() {
  const user = await requireMonNuageUser();
  const { data, error } = await centralAuth
    .from('app_access')
    .select('access_level,managed_apps!inner(slug)')
    .eq('user_id', user.id)
    .eq('managed_apps.slug', 'mon-nuage')
    .maybeSingle();
  const status = document.getElementById('account-access-status');
  if (!status) return;
  if (error) {
    status.textContent = 'Vérification des droits indisponible : ' + error.message;
    return;
  }
  if (!data || !labels[data.access_level]) {
    status.textContent = 'Accès non autorisé. Consulte Mon Univers pour gérer les autorisations.';
    return;
  }
  status.textContent = 'Statut de ton compte : ' + labels[data.access_level] + '. Les autorisations sont gérées depuis Mon Univers.';
  const panel = document.getElementById('admin-access-panel');
  if (panel && data.access_level === 'admin') {
    panel.hidden = false;
    const link = document.createElement('a');
    link.className = 'btn primary';
    link.href = 'https://mon-univers.rodolphetorrestirado.com/autorisations.html';
    link.textContent = 'Gérer les accès dans Mon Univers';
    panel.replaceChildren(link);
  }
}

startAccessControl().catch(error => {
  const status = document.getElementById('account-access-status');
  if (status) status.textContent = 'Vérification du compte impossible : ' + error.message;
});
