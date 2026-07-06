import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { AuthProvider, useAuth } from '@/lib/auth'
import { LoginPage } from '@/pages/LoginPage'
import { CompaniesPage } from '@/pages/CompaniesPage'
import { PeoplePage } from '@/pages/PeoplePage'
import { ProfilesPage } from '@/pages/ProfilesPage'
import { DocumentsPage } from '@/pages/DocumentsPage'
import { UsuariosPage } from '@/pages/UsuariosPage'
import { EventsPage } from '@/pages/EventsPage'
import { VehiclesPage } from '@/pages/VehiclesPage'
import { VehicleTypesPage } from '@/pages/VehicleTypesPage'
import { VehicleBrandsPage } from '@/pages/VehicleBrandsPage'
import { VehicleModelsPage } from '@/pages/VehicleModelsPage'
import { VehicleLocationsPage } from '@/pages/VehicleLocationsPage'
import { AssignProfilesPage } from '@/pages/AssignProfilesPage'
import { AssignDocumentsPage } from '@/pages/AssignDocumentsPage'
import { VencimientosPage } from '@/pages/VencimientosPage'
import { CalendarPage } from '@/pages/CalendarPage'
import { ReportsPage } from '@/pages/ReportsPage'
import { DocumentCategoriesPage } from '@/pages/DocumentCategoriesPage'
import { ExpirationTypesPage } from '@/pages/ExpirationTypesPage'
import { ActivityReasonsPage } from '@/pages/ActivityReasonsPage'
import { AseguradorasPage } from '@/pages/AseguradorasPage'
import { AppLayout } from '@/components/layout/AppLayout'
import { Toaster } from '@/components/ui/sonner'

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return <div className="p-8 text-center text-muted-foreground">Cargando…</div>
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function AdminOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  if (user?.role !== 'admin') return <Navigate to="/personas" replace />
  return <>{children}</>
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/"
              element={
                <PrivateRoute>
                  <AppLayout />
                </PrivateRoute>
              }
            >
              <Route index element={<Navigate to="/calendario" replace />} />
              {/* Sección Personas (d_type=people): el d_type viaja por la URL */}
              <Route path="personas" element={<PeoplePage />} />
              <Route path="personas/empresas" element={<CompaniesPage dType="people" />} />
              <Route path="personas/perfiles" element={<ProfilesPage dType="people" />} />
              <Route path="personas/documentos" element={<DocumentsPage dType="people" />} />
              <Route path="personas/asignar-perfiles" element={<AssignProfilesPage assignatedType="Person" dType="people" />} />
              <Route path="personas/asignar-documentos" element={<AssignDocumentsPage assignatedType="Person" dType="people" />} />
              <Route path="personas/motivos" element={<ActivityReasonsPage dType="people" />} />
              {/* Sección Vehículos (d_type=vehicles) */}
              <Route path="vehiculos" element={<VehiclesPage />} />
              <Route path="vehiculos/empresas" element={<CompaniesPage dType="vehicles" />} />
              <Route path="vehiculos/perfiles" element={<ProfilesPage dType="vehicles" />} />
              <Route path="vehiculos/documentos" element={<DocumentsPage dType="vehicles" />} />
              <Route path="vehiculos/asignar-perfiles" element={<AssignProfilesPage assignatedType="Vehicle" dType="vehicles" />} />
              <Route path="vehiculos/asignar-documentos" element={<AssignDocumentsPage assignatedType="Vehicle" dType="vehicles" />} />
              <Route path="vehiculos/motivos" element={<ActivityReasonsPage dType="vehicles" />} />
              {/* Vencimientos (renovaciones de documentación) */}
              <Route path="vencimientos/personas" element={<VencimientosPage assignatedType="Person" />} />
              <Route path="vencimientos/vehiculos" element={<VencimientosPage assignatedType="Vehicle" />} />
              <Route path="calendario" element={<CalendarPage />} />
              <Route path="reportes" element={<ReportsPage />} />
              <Route path="catalogos/categorias" element={<DocumentCategoriesPage />} />
              <Route path="catalogos/tipos-vencimiento" element={<ExpirationTypesPage />} />
              <Route path="vehiculos/tipos" element={<VehicleTypesPage />} />
              <Route path="vehiculos/marcas" element={<VehicleBrandsPage />} />
              <Route path="vehiculos/modelos" element={<VehicleModelsPage />} />
              <Route path="vehiculos/ubicaciones" element={<VehicleLocationsPage />} />
              <Route path="aseguradoras" element={<AseguradorasPage />} />
              <Route
                path="usuarios"
                element={
                  <AdminOnly>
                    <UsuariosPage />
                  </AdminOnly>
                }
              />
              <Route
                path="eventos"
                element={
                  <AdminOnly>
                    <EventsPage />
                  </AdminOnly>
                }
              />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  )
}
