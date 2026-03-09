import './styles/main.css';
import { showView } from './utils/viewManager';
import { mountHomeView } from './views/homeView';

showView('home-view');
mountHomeView();