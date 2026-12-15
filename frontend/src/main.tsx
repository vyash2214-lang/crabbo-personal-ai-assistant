import { createRoot } from 'react-dom/client';
import { Gate } from './auth/Gate';
import './styles/index.css';
createRoot(document.getElementById('root')!).render(<Gate />);
