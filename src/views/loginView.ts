import { showView } from '../utils/viewManager.ts';
import { hasSession, setSessionToken } from '../utils/session.ts';
import { mountHomeView } from './homeView.ts';

let loginViewEventController: AbortController | null = null;

export function mountLoginView() {
	const loginView = document.querySelector<HTMLElement>('#login-view');
	if (!loginView) return;

	if (hasSession()) {
		showView('home-view');
		mountHomeView();
		return;
	}

	loginViewEventController?.abort();
	loginViewEventController = new AbortController();
	const { signal } = loginViewEventController;

	const loginForm = loginView.querySelector<HTMLFormElement>('#login-form');
	const usernameInput = loginView.querySelector<HTMLInputElement>('#username-input');

	loginForm?.addEventListener(
		'submit',
		(event) => {
			event.preventDefault();

			const username = usernameInput?.value.trim() ?? '';
			if (!username) return;

			setSessionToken(username);
			showView('home-view');
			mountHomeView();
		},
		{ signal }
	);
}
