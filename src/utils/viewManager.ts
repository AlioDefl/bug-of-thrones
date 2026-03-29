export function showView(viewId: string): void {
	const views = document.querySelectorAll('main section');

	views.forEach((view) => {
		view.classList.add('hidden');
	});

	const activeView = document.querySelector<HTMLElement>(`#${viewId}`);
	activeView?.classList.remove('hidden');
}
