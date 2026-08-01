import React from 'react'
import ReactDOM from 'react-dom/client'
import AppRoot from './AppRoot.jsx'
import { CrmUIProvider } from './context/CrmUI.jsx'
import { RequestsProvider } from './context/Requests.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <CrmUIProvider>
      <RequestsProvider>
        <AppRoot />
      </RequestsProvider>
    </CrmUIProvider>
  </React.StrictMode>,
)
