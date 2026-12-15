import React from 'react';
import { ChevronLeft, ChevronRight, Lock, LogOut, Menu } from 'lucide-react';
import {
  BoletaInforme,
  Estudiante,
  NumeroLapso,
  UserSession,
  WorkspaceSection,
  getLapsoLabel,
  getSessionGrados,
  hasAdminAccess,
  isInicialNivel,
} from '../types/school';
import { GlobalStudentSearch } from './GlobalStudentSearch';
import {
  TeacherNotificationsBell,
  TeacherRecommendationNotification,
} from './TeacherNotificationsBell';

export type WorkspaceTab = 'boletas' | 'editor' | 'supabase' | 'changelog';

interface HeaderBarProps {
  session: UserSession;
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  globalSearchQuery: string;
  onChangeGlobalSearchQuery: (q: string) => void;
  onSelectStudentFromGlobalSearch: (student: Estudiante) => void;
  activeTab: WorkspaceTab;
  schoolSection: WorkspaceSection;
  activeLapso?: NumeroLapso;
  isActiveLapsoClosed?: boolean;
  desktopSidebarOpen: boolean;
  onToggleDesktopSidebar: () => void;
  onOpenMobileSidebar: () => void;
  onLogout: () => void;
  notifications?: TeacherRecommendationNotification[];
  seenNotificationVersions?: Record<string, string>;
  onMarkNotificationSeen?: (notif: TeacherRecommendationNotification) => void;
  onMarkAllNotificationsSeen?: () => void;
  onAcceptNotification?: (
    notif: TeacherRecommendationNotification
  ) => Promise<void> | void;
  onApplyNotificationCorrection?: (
    notif: TeacherRecommendationNotification,
    correctedText: string
  ) => Promise<void> | void;
  onOpenNotificationGrade?: (
    notif: TeacherRecommendationNotification
  ) => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  session,
  estudiantes,
  boletas,
  globalSearchQuery,
  onChangeGlobalSearchQuery,
  onSelectStudentFromGlobalSearch,
  activeTab,
  schoolSection,
  activeLapso = 1,
  isActiveLapsoClosed = false,
  desktopSidebarOpen,
  onToggleDesktopSidebar,
  onOpenMobileSidebar,
  onLogout,
  notifications = [],
  seenNotificationVersions = {},
  onMarkNotificationSeen,
  onMarkAllNotificationsSeen,
  onAcceptNotification,
  onApplyNotificationCorrection,
  onOpenNotificationGrade,
}) => {
  const isAdmin = hasAdminAccess(session);
  const isSupervisor = session.role === 'supervisor';
  const isExtra = session.role === 'extraacademica';
  const sessionGrados = getSessionGrados(session);
  const isSharedInicialTeacher =
    !isAdmin &&
    !isSupervisor &&
    !isExtra &&
    sessionGrados.length > 1 &&
    sessionGrados.every((g) => isInicialNivel(g));
  const teacherShortBadge = isExtra
    ? `Extra · ${session.materiaExtraacademica ?? 'Área'}`
    : isSupervisor
      ? 'Supervisor'
      : isSharedInicialTeacher
        ? 'Ed. Inicial (1°-3° N)'
        : session.grado ?? '';

  const currentSectionLabel = (() => {
    if (activeTab === 'boletas' && schoolSection === 'lapsos_historial') {
      return isAdmin || isSupervisor ? 'Lapsos e Historial' : 'Historial escolar';
    }
    if (isExtra) {
      const area = session.materiaExtraacademica ?? 'Extraacadémica';
      return schoolSection === 'extraacademica_indicadores'
        ? `Indicadores · ${area}`
        : `Evaluación · ${area}`;
    }
    if (activeTab === 'editor') return 'Editar Plantilla';
    if (activeTab === 'supabase') return 'Supabase';
    if (activeTab === 'changelog') return 'Changelog';
    if (schoolSection === 'todas_boletas') return 'Todas las boletas';
    if (schoolSection === 'indicadores') {
      return isAdmin || isSupervisor ? 'Indicadores por grado' : 'Indicadores del grado';
    }
    if (schoolSection === 'revision_indicadores') {
      return 'Revisión de indicadores';
    }
    if (schoolSection === 'plantel_maestras') return 'Perfiles';
    if (schoolSection === 'importar_pdfs') return 'Importar PDFs';
    if (schoolSection === 'instrumentos_beta') return 'Instrumentos (Beta)';
    return 'Estudiantes y Boletas';
  })();

  return (
    <header className="relative w-full min-w-0 bg-white border-b border-slate-200 shrink-0 z-40">
      <div className="h-12 lg:h-14 px-2.5 sm:px-4 lg:px-5 flex items-center justify-between gap-2 lg:gap-4 min-w-0">
        {/* Zona 1: Control de menú lateral + Marca + Vista actual */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Abrir menú lateral"
            className="lg:hidden p-1.5 text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer shrink-0 shadow-xs"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={onToggleDesktopSidebar}
            title={desktopSidebarOpen ? 'Retraer menú lateral' : 'Expandir menú lateral'}
            aria-label={desktopSidebarOpen ? 'Retraer menú lateral' : 'Expandir menú lateral'}
            className="hidden lg:inline-flex items-center gap-1 px-2 py-1.5 -ml-1 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs cursor-pointer shrink-0 transition-colors"
          >
            {desktopSidebarOpen ? (
              <ChevronLeft className="w-4 h-4 stroke-[2.75]" />
            ) : (
              <ChevronRight className="w-4 h-4 stroke-[2.75]" />
            )}
          </button>

          <span className="text-sm sm:text-base lg:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Boletazo
          </span>

          <span className="text-[11px] sm:text-xs font-medium text-slate-500 truncate min-w-0 pl-1.5 sm:pl-2 border-l border-slate-200">
            {currentSectionLabel}
          </span>

          <span
            title={
              isActiveLapsoClosed
                ? `${getLapsoLabel(activeLapso)} cerrado (solo lectura excepto Administrador)`
                : `${getLapsoLabel(activeLapso)} activo`
            }
            className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded border whitespace-nowrap shrink-0 ${
              isActiveLapsoClosed
                ? 'bg-amber-50 text-amber-900 border-amber-300'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            {isActiveLapsoClosed && <Lock className="w-2.5 h-2.5 shrink-0" />}
            <span>{getLapsoLabel(activeLapso)}</span>
            {isActiveLapsoClosed && <span>· Cerrado</span>}
          </span>
        </div>

        {/* Zona central escritorio: Buscador fijo en tiempo real disponible en todas las vistas */}
        <div className="hidden lg:block flex-1 max-w-md min-w-[200px]">
          <GlobalStudentSearch
            session={session}
            estudiantes={estudiantes}
            boletas={boletas}
            query={globalSearchQuery}
            onChangeQuery={onChangeGlobalSearchQuery}
            onSelectStudent={onSelectStudentFromGlobalSearch}
          />
        </div>

        {/* Zona 3: Notificaciones de recomendaciones + Acción de sesión */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {(session.role === 'teacher' || isExtra || isSupervisor || isAdmin) && (
            <TeacherNotificationsBell
              notifications={notifications}
              isReviewerMode={isSupervisor || isAdmin}
              canApplyCorrection={!isSupervisor}
              isReadOnlyLapso={isActiveLapsoClosed}
              seenVersions={seenNotificationVersions}
              onMarkNotificationSeen={onMarkNotificationSeen}
              onMarkAllNotificationsSeen={onMarkAllNotificationsSeen}
              onAcceptNotification={onAcceptNotification}
              onApplyNotificationCorrection={onApplyNotificationCorrection}
              onOpenNotificationGrade={onOpenNotificationGrade}
            />
          )}
          {!isAdmin && teacherShortBadge && (
            <span
              title={teacherShortBadge}
              className="hidden sm:inline-flex lg:hidden max-w-[150px] truncate text-[11px] font-semibold text-blue-800 bg-blue-50 border border-blue-200 px-2 py-1 rounded-md whitespace-nowrap"
            >
              {teacherShortBadge}
            </span>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 lg:py-2 text-[11px] sm:text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>

      {/* Buscador fijo en tiempo real en dispositivos pequeños (< lg) */}
      <div className="lg:hidden px-3 pb-2 pt-0.5 bg-white border-t border-slate-100">
        <GlobalStudentSearch
          session={session}
          estudiantes={estudiantes}
          boletas={boletas}
          query={globalSearchQuery}
          onChangeQuery={onChangeGlobalSearchQuery}
          onSelectStudent={onSelectStudentFromGlobalSearch}
          compactMobile
        />
      </div>
    </header>
  );
};
