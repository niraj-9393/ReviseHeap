import { Route, Routes } from "react-router-dom"
import LandingPage from "./features/landing/Landingpage"
import Login from "./features/auth/Login"
import Signup from "./features/auth/Register"
import Dashboard from "./features/dashboard/Dashboard"
import CycleRevision from "./features/cycle-revision/CycleRevision"
import ImportConsent from "./features/imports/ImportConsent"
import ImportUpload from "./features/imports/ImportUpload"
import MigrateQuestions from "./features/imports/MigrateQuestions"
import RevisionHeap from "./features/revision-heap/RevisionHeap"

function App() {

  return (
    <>
    <Routes>
      <Route path="/" element={<LandingPage/>}/>
      <Route path="/login" element={<Login/>}/>
      <Route path="/signup" element={<Signup />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/dashboard/revision-heap" element={<RevisionHeap />} />
      <Route path="/dashboard/cycle-revision" element={<CycleRevision />} />
      <Route path="/dashboard/import" element={<ImportConsent />} />
      <Route path="/dashboard/import/upload" element={<ImportUpload />} />
      <Route path="/dashboard/migrations" element={<MigrateQuestions />} />
    </Routes>
    </>
  )
}

export default App