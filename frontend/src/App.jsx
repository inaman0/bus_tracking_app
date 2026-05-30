import React from "react";
import { Routes, Route, Navigate } from 'react-router-dom'
import TrackerPage from './pages/TrackerPage.jsx'
import ViewerPage from './pages/ViewerPage.jsx'

function App () {
  return (
    <Routes>
      <Route path='/' element={<Navigate to='/viewer' replace />} />

      <Route path='/tracker' element={<TrackerPage />} />

      <Route path='/viewer' element={<ViewerPage />} />
    </Routes>
  )
}

export default App
