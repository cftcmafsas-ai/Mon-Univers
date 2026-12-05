import { centralAuth } from './central-auth.js?v=7';
const msg = document.getElementById('message');
const login = document.getElementById('login-form');
const signup = document.getElementById('signup-form');

if (login) login.addEventListener('submit', async event => {
  event.preventDefault();
  const button = login.querySelector('button[type="submit"]');
  button.disabled = true;
  msg.textContent = 'Connexion à Mon Univers…';
  try {
    const { error } = await centralAuth.auth.signInWithPassword({
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value
    });
    if (error) throw error;
    const requested = new URLSearchParams(location.search).get('next') || 'home.html';
    const destination = /^(home|files|settings|contacts|duplicates|collections|collection|add|security|analysis)\.html(?:\?[^#]*)?(?:#.*)?$/.test(requested) ? requested : 'home.html';
    location.assign(destination);
  } catch (error) {
    msg.textContent = 'Connexion impossible : ' + (error.message || 'vérifie tes identifiants.');
    button.disabled = false;
  }
});

if (signup) signup.addEventListener('submit', event => {
  event.preventDefault();
  location.assign('https://mon-univers.rodolphetorrestirado.com/');
});
