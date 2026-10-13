import { Outlet, Link, useLocation } from 'react-router-dom'
import {
  LogOut,
  Bus,
  Users,
  Building2,
  IdCard,
  FileBadge,
  Car,
  Tags,
  Boxes,
  MapPin,
  Shapes,
  ClipboardList,
  FileCheck,
  Tag,
  Timer,
  Ban,
  ShieldCheck,
  Receipt,
  type LucideIcon,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu'
import { NewsDialog } from '@/features/news/NewsDialog'
import { useAuth } from '@/lib/auth'
import { cn } from '@/lib/utils'

interface SubItem {
  to: string
  label: string
  desc: string
  icon: LucideIcon
  exact?: boolean
}

// Cada sección (Personas / Vehículos) discrimina su d_type por la URL.
const SECTIONS: { label: string; prefix: string; items: SubItem[] }[] = [
  {
    label: 'Personas',
    prefix: '/personas',
    items: [
      { to: '/personas', label: 'Personas', desc: 'Listado de personas', icon: Users, exact: true },
      { to: '/personas/empresas', label: 'Empresas', desc: 'Empresas del personal', icon: Building2 },
      { to: '/personas/perfiles', label: 'Perfiles', desc: 'Perfiles (roles)', icon: IdCard },
      { to: '/personas/documentos', label: 'Documentos', desc: 'Documentación requerida', icon: FileBadge },
      { to: '/personas/asignar-perfiles', label: 'Asignar perfiles', desc: 'Perfiles por persona', icon: ClipboardList },
      { to: '/personas/asignar-documentos', label: 'Asignar documentos', desc: 'Documentación por persona', icon: FileCheck },
      { to: '/personas/motivos', label: 'Motivos de alta/baja', desc: 'Motivos para dar de alta y baja personas', icon: Ban },
    ],
  },
  {
    label: 'Vehículos',
    prefix: '/vehiculos',
    items: [
      { to: '/vehiculos', label: 'Vehículos', desc: 'Listado de vehículos', icon: Car, exact: true },
      { to: '/vehiculos/empresas', label: 'Empresas', desc: 'Empresas de la flota', icon: Building2 },
      { to: '/vehiculos/perfiles', label: 'Perfiles', desc: 'Perfiles (roles)', icon: IdCard },
      { to: '/vehiculos/documentos', label: 'Documentos', desc: 'Documentación requerida', icon: FileBadge },
      { to: '/vehiculos/asignar-perfiles', label: 'Asignar perfiles', desc: 'Perfiles por vehículo', icon: ClipboardList },
      { to: '/vehiculos/asignar-documentos', label: 'Asignar documentos', desc: 'Documentación por vehículo', icon: FileCheck },
      { to: '/vehiculos/patente', label: 'Patente', desc: 'Cargar el pago y aplicarlo a varios vehículos', icon: Receipt },
      { to: '/vehiculos/tipos', label: 'Tipos', desc: 'Tipos de vehículo', icon: Shapes },
      { to: '/vehiculos/marcas', label: 'Marcas', desc: 'Marcas', icon: Tags },
      { to: '/vehiculos/modelos', label: 'Modelos', desc: 'Modelos por marca', icon: Boxes },
      { to: '/vehiculos/ubicaciones', label: 'Ubicaciones', desc: 'Lugares de patentamiento', icon: MapPin },
      { to: '/vehiculos/motivos', label: 'Motivos de alta/baja', desc: 'Motivos para dar de alta y baja vehículos', icon: Ban },
      { to: '/aseguradoras', label: 'Aseguradoras', desc: 'Seguros de flota y carga de pólizas', icon: ShieldCheck },
    ],
  },
  {
    label: 'Vencimientos',
    prefix: '/vencimientos',
    items: [
      { to: '/vencimientos/personas', label: 'Personas', desc: 'Vencimientos por persona', icon: Users },
      { to: '/vencimientos/vehiculos', label: 'Vehículos', desc: 'Vencimientos por vehículo', icon: Car },
    ],
  },
  {
    label: 'Configuración',
    prefix: '/catalogos',
    items: [
      { to: '/catalogos/categorias', label: 'Categorías de documento', desc: 'Catálogo de categorías', icon: Tag },
      { to: '/catalogos/tipos-vencimiento', label: 'Tipos de vencimiento', desc: 'Períodos de vencimiento', icon: Timer },
    ],
  },
]

export function AppLayout() {
  const { user, logout } = useAuth()
  const location = useLocation()
  const isAdmin = user?.role === 'admin'
  const path = location.pathname

  const isActive = (prefix: string) => path.startsWith(prefix)

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="container mx-auto flex h-14 items-center justify-between px-4">
          <Link to="/calendario" className="flex items-center gap-2 font-semibold">
            <Bus className="size-5 text-primary" />
            <span>Etap</span>
          </Link>

          <NavigationMenu>
            <NavigationMenuList>
              {SECTIONS.map((section) => (
                <NavigationMenuItem key={section.prefix}>
                  <NavigationMenuTrigger data-active={isActive(section.prefix) || undefined}>
                    {section.label}
                  </NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <ul className="grid w-[320px] gap-1 p-2">
                      {section.items.map(({ to, label, desc, icon: Icon, exact }) => {
                        const active = exact ? path === to : isActive(to)
                        return (
                          <li key={to}>
                            <NavigationMenuLink asChild>
                              <Link
                                to={to}
                                className="flex items-start gap-3 rounded-md p-3 hover:bg-accent"
                                data-active={active || undefined}
                              >
                                <Icon className="mt-0.5 size-4 text-primary" />
                                <div>
                                  <div className="text-sm font-medium">{label}</div>
                                  <div className="text-xs text-muted-foreground">{desc}</div>
                                </div>
                              </Link>
                            </NavigationMenuLink>
                          </li>
                        )
                      })}
                    </ul>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              ))}

              <NavigationMenuItem>
                <NavigationMenuLink asChild active={isActive('/calendario')}>
                  <Link
                    to="/calendario"
                    className={cn(navigationMenuTriggerStyle())}
                    data-active={isActive('/calendario') || undefined}
                  >
                    Calendario
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild active={isActive('/reportes')}>
                  <Link
                    to="/reportes"
                    className={cn(navigationMenuTriggerStyle())}
                    data-active={isActive('/reportes') || undefined}
                  >
                    Reportes
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              <NavigationMenuItem>
                <NavigationMenuLink asChild active={isActive('/movil')}>
                  <Link
                    to="/movil"
                    className={cn(navigationMenuTriggerStyle())}
                    data-active={isActive('/movil') || undefined}
                  >
                    Código de acceso
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>

              {isAdmin && (
                <NavigationMenuItem>
                  <NavigationMenuLink asChild active={isActive('/usuarios')}>
                    <Link
                      to="/usuarios"
                      className={cn(navigationMenuTriggerStyle())}
                      data-active={isActive('/usuarios') || undefined}
                    >
                      Usuarios
                    </Link>
                  </NavigationMenuLink>
                </NavigationMenuItem>
              )}
              {/* Nav de Eventos oculto a pedido; la ruta /eventos sigue accesible por URL. */}
            </NavigationMenuList>
          </NavigationMenu>

          <div className="flex items-center gap-3 border-l pl-4">
            <div className="text-right text-sm">
              <div className="font-medium">{user?.name}</div>
              <div className="text-xs text-muted-foreground">
                @{user?.username} · <span className="capitalize">{user?.role}</span>
              </div>
            </div>
            <Button size="icon" variant="ghost" onClick={() => logout()} title="Salir">
              <LogOut className="size-4" />
            </Button>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-4 py-6">
        <Outlet />
      </main>

      {/* Novedades: documentos vencidos, una vez por sesión. */}
      <NewsDialog />
    </div>
  )
}
