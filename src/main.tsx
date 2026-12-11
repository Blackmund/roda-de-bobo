import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { installAiRoomHeader } from './utils/aiRoomAuth';
import { installStaleBuildReload } from './utils/staleBuild';
import { SeatNoticeBar } from './components/SeatNoticeBar';
import './index.css';
import './styles/rdb.css';
import './styles/rdb-limite.css';
import './styles/rdb-geo.css';

installAiRoomHeader();
installStaleBuildReload();

createRoot(document.getElementById('root')!).render(<><App /><SeatNoticeBar /></>);
