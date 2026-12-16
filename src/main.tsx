import { createRoot } from 'react-dom/client'
import App from './App'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import './base.css'
import './pages.css'
import './sheets.css'

createRoot(document.getElementById('root')!).render(<App />)
