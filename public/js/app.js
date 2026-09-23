/*
 * Front-end behaviour for the login page.
 * Every interactive element performs a real request to the backend and always
 * receives an "unauthorized" answer, so the page behaves like a live app whose
 * visitor simply isn't logged in. No credentials are kept anywhere.
 */
(function () {
	'use strict';

	var form = document.querySelector('.login-form');
	var box = document.querySelector('.login-box');
	var errorCard = document.querySelector('.login-error');
	var submit = document.getElementById('submit-form');
	var submitIcon = document.querySelector('.submit-icon');
	var spinner = document.querySelector('.submit-spinner');
	var userField = document.getElementById('user');
	var passField = document.getElementById('password');
	var toggle = document.querySelector('.toggle-password');
	var passkeyBtn = document.getElementById('login-passkey');

	function showError(message) {
		if (errorCard) {
			errorCard.querySelector('p').textContent = message;
			errorCard.hidden = false;
		}
		if (box) {
			box.classList.remove('shake');
			// reflow to restart the animation
			void box.offsetWidth;
			box.classList.add('shake');
		}
	}

	function setBusy(busy) {
		if (submit) {
			submit.disabled = busy;
		}
		if (submitIcon) {
			submitIcon.hidden = busy;
		}
		if (spinner) {
			spinner.hidden = !busy;
		}
	}

	if (form) {
		form.addEventListener('submit', function (event) {
			event.preventDefault();
			if (errorCard) {
				errorCard.hidden = true;
			}
			setBusy(true);

			var payload = new URLSearchParams();
			payload.set('user', userField ? userField.value : '');
			payload.set('password', passField ? passField.value : '');

			fetch('/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
				body: payload.toString()
			})
				.then(function (response) {
					return response.json().catch(function () { return {}; });
				})
				.then(function (data) {
					showError((data && data.message) || 'Wrong login or password.');
				})
				.catch(function () {
					showError('Wrong login or password.');
				})
				.finally(function () {
					setBusy(false);
					if (passField) {
						passField.value = '';
						passField.focus();
					}
				});
		});
	}

	if (toggle && passField) {
		toggle.addEventListener('click', function () {
			var toText = passField.type === 'password';
			passField.type = toText ? 'text' : 'password';
			toggle.title = toText ? 'Hide password' : 'Show password';
		});
	}

	if (passkeyBtn) {
		passkeyBtn.addEventListener('click', function () {
			passkeyBtn.disabled = true;
			fetch('/login/webauthn/start', { method: 'POST' })
				.then(function (r) { return r.json().catch(function () { return {}; }); })
				.then(function (data) {
					showError((data && data.message) || 'No devices are registered for this account.');
				})
				.catch(function () {
					showError('No devices are registered for this account.');
				})
				.finally(function () {
					passkeyBtn.disabled = false;
				});
		});
	}
}());
