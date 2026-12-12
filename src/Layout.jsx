import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import {
  describeRole,
  hasPageAccess,
  isAdminUser,
  isSuperAdmin,
} from '@/utils/accessControl';
import { useAuth } from '@/context/AuthContext.jsx';
import { useChurch, isModuloAtivo } from '@/context/ChurchContext.jsx';
import {
  LayoutDashboard,
  Users,
  Building2,
  GitBranch,
  FileText,
  CreditCard,
  Menu,
  Mail,
  Settings,
  LogOut,
  Archive,
  Shield,
  DollarSign,
  TrendingUp,
  BookOpen,
  ClipboardCheck,
  Wallet,
  BarChart3,
  School,
  CalendarCheck,
  Church,
  SlidersHorizontal,
  UserCog,
  ChevronDown,
  Award,
  HeartHandshake,
  Presentation,
  NotebookPen,
} from 'lucide-react';
import ChurchLogo from '@/components/ChurchLogo.jsx';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
  SidebarFooter,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar';

export default function Layout({ children }) {
  const location = useLocation();
  const { user, signOut } = useAuth();
  const { igrejas, igrejaAtiva, modulosAtivos, isSuperAdmin: superAdmin, setIgrejaAtivaId } = useChurch();

  const groups = [
    {
      label: 'Geral',
      modulo: null,
      items: [
        { title: 'Dashboard', url: createPageUrl('Dashboard'), icon: LayoutDashboard, page: 'Dashboard' },
      ],
    },
    {
      label: 'Secretaria',
      modulo: 'secretaria',
      items: [
        { title: 'Membros', url: createPageUrl('Membros'), icon: Users, page: 'Membros' },
        { title: 'Arquivo Morto', url: createPageUrl('ArquivoMorto'), icon: Archive, page: 'ArquivoMorto' },
        { title: 'Departamentos', url: createPageUrl('Departamentos'), icon: GitBranch, page: 'Departamentos' },
        { title: 'Congregações', url: createPageUrl('Congregacoes'), icon: Building2, page: 'Congregacoes' },
        { title: 'Relatórios', url: createPageUrl('Relatorios'), icon: FileText, page: 'Relatorios' },
        { title: 'Cartas', url: createPageUrl('Cartas'), icon: Mail, page: 'Cartas' },
        { title: 'Certificados', url: createPageUrl('Certificados'), icon: Award, page: 'Certificados' },
        { title: 'Cartões', url: createPageUrl('Cartoes'), icon: CreditCard, page: 'Cartoes' },
      ],
      subgroups: [
        {
          label: 'Cultos',
          icon: Church,
          items: [
            { title: 'Presença', url: createPageUrl('PresencaCultos'), icon: CalendarCheck, page: 'PresencaCultos' },
            { title: 'Relatórios', url: createPageUrl('CultosRelatorios'), icon: BarChart3, page: 'CultosRelatorios' },
          ],
        },
        {
          label: 'Reuniões',
          icon: Presentation,
          // Antigo módulo "Setores": aparece se Secretaria OU Setores estiver ativo.
          modulos: ['secretaria', 'setores'],
          items: [
            { title: 'ATA', url: createPageUrl('PresencaSetores'), icon: NotebookPen, page: 'PresencaSetores' },
            { title: 'Relatórios', url: createPageUrl('ReunioesRelatorios'), icon: FileText, page: 'ReunioesRelatorios' },
          ],
        },
      ],
    },
    {
      label: 'Tesouraria',
      modulo: 'tesouraria',
      items: [
        { title: 'Lançamentos', url: createPageUrl('TesourariaLancamentos'), icon: DollarSign, page: 'TesourariaLancamentos' },
        { title: 'Fluxo de Caixa', url: createPageUrl('TesourariaFluxoCaixa'), icon: Wallet, page: 'TesourariaFluxoCaixa' },
        { title: 'Relatórios', url: createPageUrl('TesourariaRelatorios'), icon: TrendingUp, page: 'TesourariaRelatorios' },
        { title: 'Carta ao dizimista', url: createPageUrl('TesourariaCartaDizimista'), icon: HeartHandshake, page: 'TesourariaCartaDizimista' },
      ],
    },
    {
      label: 'EBD',
      modulo: 'ebd',
      items: [
        { title: 'Classes', url: createPageUrl('EbdClasses'), icon: School, page: 'EbdClasses' },
        { title: 'Aulas & Presença', url: createPageUrl('EbdAulas'), icon: BookOpen, page: 'EbdAulas' },
        { title: 'Caixa EBD', url: createPageUrl('EbdCaixa'), icon: Wallet, page: 'EbdCaixa' },
        { title: 'Relatórios', url: createPageUrl('EbdRelatorios'), icon: BarChart3, page: 'EbdRelatorios' },
      ],
    },
    {
      label: 'Administração Geral',
      modulo: 'admin',
      superOnly: true,
      items: [
        { title: 'Igrejas', url: createPageUrl('AdminIgrejas'), icon: Church, page: 'AdminIgrejas' },
        { title: 'Módulos por Igreja', url: createPageUrl('AdminModulos'), icon: SlidersHorizontal, page: 'AdminModulos' },
        { title: 'Usuários', url: createPageUrl('Usuarios'), icon: UserCog, page: 'Usuarios' },
      ],
    },
    {
      label: 'Configurações',
      modulo: null,
      items: [
        { title: 'Configurações', url: createPageUrl('Configuracoes'), icon: Settings, page: 'Configuracoes' },
      ],
    },
  ];

  const admin = isAdminUser(user);

  const visibleGroups = groups
    .map((group) => {
      if (group.superOnly && !superAdmin) {
        return { ...group, items: [] };
      }
      // Quando o módulo não está ativo para a igreja (exceto super admin), esconde o grupo.
      const liberado = (modulo) => modulo === null || modulo === undefined || superAdmin || isModuloAtivo(modulosAtivos, modulo);
      const moduloLiberado = liberado(group.modulo);
      const items = moduloLiberado ? group.items.filter((item) => hasPageAccess(user, item.page)) : [];
      // Subgrupo pode declarar "modulos" próprios (qualquer um ativo libera); senão herda o do grupo.
      const subgroups = (group.subgroups || [])
        .filter((sub) => (sub.modulos ? sub.modulos.some(liberado) : moduloLiberado))
        .map((sub) => ({ ...sub, items: sub.items.filter((item) => hasPageAccess(user, item.page)) }))
        .filter((sub) => sub.items.length > 0);
      return { ...group, items, subgroups };
    })
    .filter((group) => group.items.length > 0 || (group.subgroups && group.subgroups.length > 0));

  const totalVisiblePages = visibleGroups.reduce(
    (sum, g) => sum + g.items.length + (g.subgroups || []).reduce((s, sub) => s + sub.items.length, 0),
    0
  );

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-gradient-to-br from-slate-50 to-blue-50">
        <Sidebar className="border-r border-slate-200 bg-white print:hidden">
          <SidebarHeader className="border-b border-slate-200 p-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shadow-md bg-white border border-sky-100 overflow-hidden">
                <ChurchLogo alt={igrejaAtiva?.nome ? `Logo ${igrejaAtiva.nome}` : 'Logo Igreja Digital'} className="w-8 h-8 object-contain" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display font-bold text-slate-900 text-[15px] leading-tight tracking-tight truncate max-w-[180px]">{igrejaAtiva?.nome || 'Igreja Digital'}</h2>
                <p className="text-[11px] text-slate-500">Sistema de Gestão</p>
              </div>
            </div>
          </SidebarHeader>

          <SidebarContent className="p-3">
            {/* Seletor de igreja para super admin */}
            {superAdmin && igrejas.length > 0 && (
              <SidebarGroup>
                <SidebarGroupLabel className="text-[10.5px] font-bold text-slate-500 uppercase tracking-[0.1em] px-3 py-2">
                  Igreja (Super Admin)
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <div className="px-3 py-2">
                    <select
                      value={igrejaAtiva?.id || ''}
                      onChange={(e) => setIgrejaAtivaId(e.target.value)}
                      className="w-full text-xs rounded-md border border-slate-200 px-2 py-1.5 bg-white"
                    >
                      {igrejas.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.nome}
                        </option>
                      ))}
                    </select>
                  </div>
                </SidebarGroupContent>
              </SidebarGroup>
            )}

            {visibleGroups.map((group) => (
              <SidebarGroup key={group.label}>
                <SidebarGroupLabel className="text-[10.5px] font-bold text-slate-500 uppercase tracking-[0.1em] px-3 py-2">
                  {group.label}
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {group.items.map((item) => (
                      <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                          asChild
                          className={`hover:bg-indigo-50 hover:text-indigo-700 transition-all duration-200 rounded-lg mb-1 ${
                            location.pathname === item.url
                              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:text-white hover:from-blue-500 hover:to-purple-600 shadow-indigo'
                              : ''
                          }`}
                        >
                          <Link to={item.url} className="flex items-center gap-3 px-3 py-2.5">
                            <item.icon className="w-5 h-5" />
                            <span className="font-medium">{item.title}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ))}
                  </SidebarMenu>

                  {(group.subgroups || []).map((sub) => (
                    <SubmenuSidebar key={sub.label} sub={sub} pathname={location.pathname} />
                  ))}
                </SidebarGroupContent>
              </SidebarGroup>
            ))}

            {igrejaAtiva && (
              <SidebarGroup>
                <SidebarGroupLabel className="text-[10.5px] font-bold text-slate-500 uppercase tracking-[0.1em] px-3 py-2">
                  Igreja Atual
                </SidebarGroupLabel>
                <SidebarGroupContent>
                  <div className="px-3 py-2 bg-slate-50 rounded-lg">
                    <div className="flex items-center gap-2 text-sm">
                      <Church className="w-4 h-4 text-slate-400" />
                      <span className="font-medium text-slate-700 truncate">{igrejaAtiva.nome}</span>
                    </div>
                  </div>
                </SidebarGroupContent>
              </SidebarGroup>
            )}
          </SidebarContent>

          <SidebarFooter className="border-t border-slate-200 p-4">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-400 to-purple-500 rounded-full flex items-center justify-center">
                  <span className="text-white font-semibold text-sm">
                    {user?.full_name?.charAt(0) || 'U'}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-900 text-sm truncate">
                    {user?.full_name || 'Usuário'}
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    {superAdmin ? 'Super Admin' : describeRole(user?.role)}
                    {user?.cargo ? ` · ${user.cargo}` : ''}
                  </p>
                </div>
              </div>
              <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2">
                <div className="flex items-center gap-1.5">
                  <Shield className="w-3 h-3 text-indigo-600" />
                  <span className="text-xs font-semibold text-indigo-700">
                    {superAdmin
                      ? 'Super Admin (acesso global)'
                      : admin
                      ? 'Acesso total (Administrador)'
                      : `${totalVisiblePages} página${totalVisiblePages !== 1 ? 's' : ''} liberada${totalVisiblePages !== 1 ? 's' : ''}`}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => signOut()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sair
              </button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <main className="flex-1 flex flex-col">
          <header className="bg-white border-b border-slate-200 px-6 py-4 lg:hidden print:hidden">
            <div className="flex items-center gap-4">
              <SidebarTrigger className="hover:bg-slate-100 p-2 rounded-lg transition-colors duration-200">
                <Menu className="w-5 h-5" />
              </SidebarTrigger>
              <div className="flex items-center gap-2">
                <ChurchLogo alt={igrejaAtiva?.nome ? `Logo ${igrejaAtiva.nome}` : 'Logo Igreja Digital'} className="w-6 h-6 object-contain" />
                <h1 className="text-lg font-bold text-slate-900 truncate max-w-[220px]">{igrejaAtiva?.nome || 'Igreja Digital'}</h1>
              </div>
            </div>
          </header>

          <div className="flex-1 overflow-auto">{children}</div>
        </main>
      </div>
    </SidebarProvider>
  );
}

/** Submenu recolhível (ex.: Secretaria › Cultos, Secretaria › Reuniões). */
function SubmenuSidebar({ sub, pathname }) {
  const ativo = sub.items.some((item) => item.url === pathname);
  const [aberto, setAberto] = useState(ativo);
  const aberto_ = aberto || ativo;
  const Icone = sub.icon;

  return (
    <div className="mt-1">
      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-expanded={aberto_}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors hover:bg-indigo-50 hover:text-indigo-700 ${
          ativo ? 'text-indigo-700 font-semibold' : 'text-slate-700'
        }`}
      >
        {Icone && <Icone className="w-5 h-5" />}
        <span className="font-medium flex-1 text-left">{sub.label}</span>
        <ChevronDown className={`w-4 h-4 transition-transform ${aberto_ ? 'rotate-180' : ''}`} />
      </button>
      {aberto_ && (
        <div className="ml-5 pl-2 border-l border-slate-200">
          <SidebarMenu>
            {sub.items.map((item) => (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  className={`hover:bg-indigo-50 hover:text-indigo-700 transition-all duration-200 rounded-lg mb-1 ${
                    pathname === item.url
                      ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white hover:text-white hover:from-blue-500 hover:to-purple-600 shadow-indigo'
                      : ''
                  }`}
                >
                  <Link to={item.url} className="flex items-center gap-3 px-3 py-2">
                    <item.icon className="w-4 h-4" />
                    <span className="font-medium text-sm">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </div>
      )}
    </div>
  );
}
