import { Navigate, Route, Routes } from 'react-router-dom'
import { AuditPage, RolesPage, UsersPage } from './AccessPages'
import { AdminLayout } from './AdminLayout'
import { AdminAuthProvider } from './auth'
import { CollectionPage } from './CollectionPage'
import { PlanMapPage } from './PlanMapPage'
import { DashboardPage } from './DashboardPage'
import { LoginPage } from './LoginPage'
import { RecordEditorPage } from './RecordEditorPage'

export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="plan" element={<PlanMapPage />} />
          <Route path="audit" element={<AuditPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="roles" element={<RolesPage />} />
          <Route path=":collection" element={<CollectionPage />} />
          <Route path=":collection/:id" element={<RecordEditorPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </AdminAuthProvider>
  )
}
