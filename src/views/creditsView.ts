import { showView } from '../utils/viewManager.ts';
import { mountHomeView } from './homeView.ts';

let creditsViewEventController: AbortController | null = null;

export function mountCreditsView() {
	const creditsView = document.querySelector<HTMLElement>('#credits-view');
	if (!creditsView) return;

	creditsViewEventController?.abort();
	creditsViewEventController = new AbortController();
	const { signal } = creditsViewEventController;

	const backButton = creditsView.querySelector<HTMLButtonElement>('#credits-back-button');
	backButton?.addEventListener(
		'click',
		() => {
			showView('home-view');
			mountHomeView();
		},
		{ signal }
	);
}
