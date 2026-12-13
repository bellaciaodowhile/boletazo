import React, { useEffect } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Database,
  FileText,
  FileUp,
  GraduationCap,
  History,
  LayoutGrid,
  LayoutTemplate,
  ListChecks,
  Lock,
  LogOut,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  ConfiguracionPlantel,
  NumeroLapso,
  UserSession,
  WorkspaceSection,
  getLapsoLabel,
  getSessionGrados,
  hasAdminAccess,
  isInicialNivel,
  isSuperAdminSession,
} from '../types/school';
import type { WorkspaceTab } from './HeaderBar';

interface AppSidebarProps {
  session: UserSession;
  plantel: ConfiguracionPlantel;
  studentsCount: number;
  activeTab: WorkspaceTab;
  schoolSection: WorkspaceSection;
  activeLapso?: NumeroLapso;
  isActiveLapsoClosed?: boolean;
  showBoletaHeaderEditor: boolean;
  showTeacherProfileEditor: boolean;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onToggleDesktopOpen: () => void;
  onCloseMobile: () => void;
  onChangeTab: (tab: WorkspaceTab) => void;
  onSelectSchoolSection: (section: WorkspaceSection) => void;
  onOpenBoletaHeaderPanel: () => void;
  onOpenTeacherProfilePanel: () => void;
  onLogout: () => void;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const AppSidebar: React.FC<AppSidebarProps> = ({
  session,
  plantel,
  studentsCount,
  activeTab,
  schoolSection,
  activeLapso = 1,
  isActiveLapsoClosed = false,
  showBoletaHeaderEditor,
  showTeacherProfileEditor,
  desktopOpen,
  mobileOpen,
  onToggleDesktopOpen,
  onCloseMobile,
  onChangeTab,
  onSelectSchoolSection,
  onOpenBoletaHeaderPanel,
  onOpenTeacherProfilePanel,
  onLogout,
}) => {
  const isAdmin = hasAdminAccess(session);
  const isSuperAdmin = isSuperAdminSession(session);
  const isSupervisor = session.role === 'supervisor';
  const isExtra = session.role === 'extraacademica';
  const adminRoleLabel = isSuperAdmin ? 'Superadministrador' : 'Administrador';
  const sessionGrados = getSessionGrados(session);
  const isSharedInicialTeacher =
    !isAdmin &&
    !isSupervisor &&
    !isExtra &&
    sessionGrados.length > 1 &&
    sessionGrados.every((g) => isInicialNivel(g));
  const teacherScopeLabel = isExtra
    ? `${session.materiaExtraacademica ?? 'Extraacadémica'} · Todos los grados`
    : isSupervisor
      ? 'Supervisión · Todos los grados y áreas'
      : isSharedInicialTeacher
        ? 'Educación Inicial (1er-3er Nivel)'
        : session.grado ?? 'Sin grado asignado';

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mobileOpen, onCloseMobile]);

  const handleAction = (fn: () => void, isMobileDrawer: boolean) => {
    fn();
    if (isMobileDrawer) {
      onCloseMobile();
    }
  };

  const renderNavButton = (
    label: string,
    icon: React.ReactNode,
    active: boolean,
    onClick: () => void,
    collapsedDesktop: boolean
  ) => (
    <button
      type="button"
      onClick={onClick}
      title={collapsedDesktop ? label : undefined}
      aria-label={label}
      className={`flex items-center rounded-lg transition-colors cursor-pointer ${
        collapsedDesktop
          ? 'w-10 h-10 mx-auto justify-center'
          : 'w-full gap-2.5 px-3 py-2 text-xs font-medium text-left'
      } ${
        active
          ? 'bg-blue-50 text-blue-800 font-semibold border border-blue-300 shadow-2xs'
          : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 border border-transparent'
      }`}
    >
      <span className={active ? 'text-blue-700 shrink-0' : 'text-slate-500 shrink-0'}>
        {icon}
      </span>
      {!collapsedDesktop && <span className="truncate">{label}</span>}
    </button>
  );

  const renderSidebarBody = (isMobileDrawer: boolean) => {
    const collapsedDesktop = !isMobileDrawer && !desktopOpen;
    const userBadgeClass = isAdmin
      ? 'bg-blue-700 text-white'
      : isSupervisor
        ? 'bg-amber-600 text-white'
        : isExtra
          ? 'bg-indigo-700 text-white'
          : 'bg-emerald-700 text-white';

    return (
      <>
        {isMobileDrawer && (
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <span className="text-base font-bold tracking-tight text-slate-900">
              Boletazo
            </span>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Cerrar menú lateral"
              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Información del usuario actual arriba del menú + botón colorido para expandir/retraer */}
        {collapsedDesktop ? (
          <div className="py-3 px-2 bg-slate-50/90 border-b border-slate-200 flex flex-col items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleDesktopOpen}
              title="Expandir menú lateral"
              aria-label="Expandir menú lateral"
              className="w-10 h-8 rounded-lg bg-blue-700 hover:bg-blue-800 text-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4 stroke-[2.75]" />
            </button>

            <div
              title={`${isAdmin ? adminRoleLabel : isSupervisor ? 'Supervisor' : isExtra ? 'Extraacadémica' : 'Maestra'}: ${session.displayName} (@${session.usuario})${!isAdmin ? ` · ${teacherScopeLabel}` : ''}`}
              className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 shadow-2xs ${userBadgeClass}`}
            >
              {getInitials(session.displayName)}
            </div>
          </div>
        ) : (
          <div className="p-3.5 bg-slate-50/90 border-b border-slate-200 space-y-2.5 shrink-0">
            <div className="flex items-start gap-2.5">
              <div
                aria-hidden="true"
                className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${userBadgeClass}`}
              >
                {getInitials(session.displayName)}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isAdmin ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                    ) : isSupervisor ? (
                      <ShieldCheck className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    ) : isExtra ? (
                      <ListChecks className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                    ) : (
                      <GraduationCap className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    )}
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-600 truncate">
                      {isAdmin
                        ? adminRoleLabel
                        : isSupervisor
                          ? 'Supervisor'
                          : isExtra
                            ? 'Extraacadémica'
                            : 'Maestra'}
                    </span>
                  </div>

                  {!isMobileDrawer && (
                    <button
                      type="button"
                      onClick={onToggleDesktopOpen}
                      title="Retraer menú lateral"
                      aria-label="Retraer menú lateral"
                      className="inline-flex items-center gap-0.5 px-2 py-1 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-md shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 stroke-[2.75]" />
                      <span>Retraer</span>
                    </button>
                  )}
                </div>

                <div
                  className="text-xs font-bold text-slate-900 truncate mt-0.5"
                  title={session.displayName}
                >
                  {session.displayName}
                </div>
                <div className="text-[11px] font-mono-code text-slate-500 truncate">
                  @{session.usuario}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-200/80 space-y-1 text-[11px] text-slate-600">
              {!isAdmin && (
                <div
                  className="font-semibold text-blue-900 truncate"
                  title={teacherScopeLabel}
                >
                  {teacherScopeLabel}
                </div>
              )}
              <div className="truncate" title={plantel.nombrePlantel}>
                {plantel.nombrePlantel}
              </div>
              <div className="text-slate-500 truncate">
                {plantel.cargoDirectora}: {plantel.nombreDirectora}
              </div>
              <div className="font-medium text-slate-700 tabular-nums">
                {studentsCount} alumno{studentsCount === 1 ? '' : 's'} visible
                {studentsCount === 1 ? '' : 's'}
              </div>
              <div
                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-bold ${
                  isActiveLapsoClosed
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-blue-50 text-blue-800 border-blue-200'
                }`}
              >
                {isActiveLapsoClosed && <Lock className="w-2.5 h-2.5 shrink-0" />}
                <span>{getLapsoLabel(activeLapso)}</span>
                <span>{isActiveLapsoClosed ? '· Cerrado' : '· Abierto'}</span>
              </div>
            </div>
          </div>
        )}

        {/* Opciones del menú lateral */}
        <nav
          aria-label="Menú principal"
          className={`flex-1 min-h-0 overflow-y-auto ${
            collapsedDesktop ? 'px-2 py-3 space-y-2' : 'px-3 py-3 space-y-5'
          }`}
        >
          {isExtra ? (
            <div className={collapsedDesktop ? 'space-y-1.5' : 'space-y-1'}>
              {!collapsedDesktop && (
                <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Evaluación extraacadémica
                </div>
              )}

              {renderNavButton(
                'Evaluar estudiantes',
                <Users className="w-4 h-4" />,
                schoolSection === 'extraacademica_evaluar',
                () =>
                  handleAction(() => {
                    onSelectSchoolSection('extraacademica_evaluar');
                  }, isMobileDrawer),
                collapsedDesktop
              )}

              {renderNavButton(
                'Indicadores por grado',
                <ListChecks className="w-4 h-4" />,
                schoolSection === 'extraacademica_indicadores',
                () =>
                  handleAction(() => {
                    onSelectSchoolSection('extraacademica_indicadores');
                  }, isMobileDrawer),
                collapsedDesktop
              )}

              {renderNavButton(
                'Historial escolar',
                <Archive className="w-4 h-4" />,
                activeTab === 'boletas' && schoolSection === 'lapsos_historial',
                () =>
                  handleAction(() => {
                    onSelectSchoolSection('lapsos_historial');
                  }, isMobileDrawer),
                collapsedDesktop
              )}
            </div>
          ) : (
            <>
              <div className={collapsedDesktop ? 'space-y-1.5' : 'space-y-1'}>
                {!collapsedDesktop && (
                  <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Gestión escolar
                  </div>
                )}

                {renderNavButton(
                  'Estudiantes y Boletas',
                  <Users className="w-4 h-4" />,
                  activeTab === 'boletas' &&
                    schoolSection === 'boletas' &&
                    !showBoletaHeaderEditor &&
                    !showTeacherProfileEditor,
                  () =>
                    handleAction(() => {
                      onSelectSchoolSection('boletas');
                    }, isMobileDrawer),
                  collapsedDesktop
                )}

                {renderNavButton(
                  'Todas las boletas',
                  <LayoutGrid className="w-4 h-4" />,
                  activeTab === 'boletas' && schoolSection === 'todas_boletas',
                  () =>
                    handleAction(() => {
                      onSelectSchoolSection('todas_boletas');
                    }, isMobileDrawer),
                  collapsedDesktop
                )}

                {renderNavButton(
                  isAdmin || isSupervisor ? 'Indicadores por grado' : 'Indicadores del grado',
                  <ListChecks className="w-4 h-4" />,
                  activeTab === 'boletas' && schoolSection === 'indicadores',
                  () =>
                    handleAction(() => {
                      onSelectSchoolSection('indicadores');
                    }, isMobileDrawer),
                  collapsedDesktop
                )}

                {(isAdmin || isSupervisor) &&
                  renderNavButton(
                    'Revisión de indicadores',
                    <ClipboardCheck className="w-4 h-4" />,
                    activeTab === 'boletas' && schoolSection === 'revision_indicadores',
                    () =>
                      handleAction(() => {
                        onSelectSchoolSection('revision_indicadores');
                      }, isMobileDrawer),
                    collapsedDesktop
                  )}

                {renderNavButton(
                  isAdmin || isSupervisor ? 'Lapsos e Historial' : 'Historial escolar',
                  <Archive className="w-4 h-4" />,
                  activeTab === 'boletas' && schoolSection === 'lapsos_historial',
                  () =>
                    handleAction(() => {
                      onSelectSchoolSection('lapsos_historial');
                    }, isMobileDrawer),
                  collapsedDesktop
                )}

                {isAdmin && (
                  <>
                    {renderNavButton(
                      'Perfiles',
                      <UserCog className="w-4 h-4" />,
                      activeTab === 'boletas' && schoolSection === 'plantel_maestras',
                      () =>
                        handleAction(() => {
                          onSelectSchoolSection('plantel_maestras');
                        }, isMobileDrawer),
                      collapsedDesktop
                    )}

                    {renderNavButton(
                      'Importar PDFs (Nóminas)',
                      <FileUp className="w-4 h-4" />,
                      activeTab === 'boletas' && schoolSection === 'importar_pdfs',
                      () =>
                        handleAction(() => {
                          onSelectSchoolSection('importar_pdfs');
                        }, isMobileDrawer),
                      collapsedDesktop
                    )}

                    {isSuperAdmin &&
                      renderNavButton(
                        'Instrumentos (Beta)',
                        <ClipboardList className="w-4 h-4" />,
                        activeTab === 'boletas' && schoolSection === 'instrumentos_beta',
                        () =>
                          handleAction(() => {
                            onSelectSchoolSection('instrumentos_beta');
                          }, isMobileDrawer),
                        collapsedDesktop
                      )}
                  </>
                )}
              </div>

              {collapsedDesktop && <div className="h-px bg-slate-200 mx-1" />}

              <div className={collapsedDesktop ? 'space-y-1.5' : 'space-y-1'}>
                {!collapsedDesktop && (
                  <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Configuración de boletas
                  </div>
                )}

                {renderNavButton(
                  'Encabezado y proyecto',
                  <FileText className="w-4 h-4" />,
                  activeTab === 'boletas' && showBoletaHeaderEditor,
                  () =>
                    handleAction(() => {
                      onOpenBoletaHeaderPanel();
                    }, isMobileDrawer),
                  collapsedDesktop
                )}

                {!isAdmin &&
                  !isSupervisor &&
                  renderNavButton(
                    'Mis datos de maestra',
                    <UserCog className="w-4 h-4" />,
                    activeTab === 'boletas' && showTeacherProfileEditor,
                    () =>
                      handleAction(() => {
                        onOpenTeacherProfilePanel();
                      }, isMobileDrawer),
                    collapsedDesktop
                  )}
              </div>

              {isAdmin && (
                <>
                  {collapsedDesktop && <div className="h-px bg-slate-200 mx-1" />}
                  <div className={collapsedDesktop ? 'space-y-1.5' : 'space-y-1'}>
                    {!collapsedDesktop && (
                      <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Plantilla y sistema
                      </div>
                    )}

                    {renderNavButton(
                      'Editar Plantilla',
                      <LayoutTemplate className="w-4 h-4" />,
                      activeTab === 'editor',
                      () => handleAction(() => onChangeTab('editor'), isMobileDrawer),
                      collapsedDesktop
                    )}

                    {isSuperAdmin &&
                      renderNavButton(
                        'Supabase',
                        <Database className="w-4 h-4" />,
                        activeTab === 'supabase',
                        () => handleAction(() => onChangeTab('supabase'), isMobileDrawer),
                        collapsedDesktop
                      )}

                    {renderNavButton(
                      'Changelog',
                      <History className="w-4 h-4" />,
                      activeTab === 'changelog',
                      () => handleAction(() => onChangeTab('changelog'), isMobileDrawer),
                      collapsedDesktop
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </nav>

        {/* Pie del Sidebar */}
        <div
          className={`${
            collapsedDesktop
              ? 'p-2 flex justify-center'
              : isMobileDrawer
                ? 'p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
                : 'p-3'
          } border-t border-slate-200 shrink-0 bg-white`}
        >
          <button
            type="button"
            onClick={() => handleAction(onLogout, isMobileDrawer)}
            title={collapsedDesktop ? 'Cerrar sesión' : undefined}
            aria-label="Cerrar sesión"
            className={`flex items-center justify-center text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer ${
              collapsedDesktop ? 'w-10 h-10' : 'w-full gap-2 px-3 py-2'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsedDesktop && <span>Cerrar sesión</span>}
          </button>
        </div>
      </>
    );
  };

  return (
    <>
      {/* Menú lateral persistente en escritorio (lg+): retraído con iconos o expandido */}
      <aside
        aria-label="Menú lateral"
        className={`hidden lg:flex ${
          desktopOpen ? 'w-60 xl:w-64' : 'w-16'
        } bg-white border-r border-slate-200 flex-col shrink-0 h-full overflow-hidden transition-[width] duration-200`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Menú lateral deslizable en móvil y tablet (< lg) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menú principal"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-72 max-w-[84vw] h-full max-h-dvh overflow-hidden bg-white border-r border-slate-200 shadow-2xl flex flex-col z-10">
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}
    </>
  );
};
