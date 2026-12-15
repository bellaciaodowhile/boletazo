import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  Lock,
  MessageSquareWarning,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import {
  GradoEscolar,
  MateriaExtraacademica,
  UserRole,
} from '../types/school';

export interface TeacherRecommendationNotification {
  id: string;
  scope: 'grade' | 'extra';
  grado: GradoEscolar;
  materia?: MateriaExtraacademica;
  indicatorId: string;
  indicatorNumber: number;
  area: string;
  indicatorText: string;
  recommendationText: string;
  teacherName?: string;
  reviewerName?: string;
  reviewerRole?: UserRole;
  reviewedAt?: string;
}

export function getNotificationVersionKey(
  notif: Pick<TeacherRecommendationNotification, 'reviewedAt' | 'recommendationText'>
): string {
  return `${notif.reviewedAt ?? ''}|${notif.recommendationText}`;
}

function getReviewerRoleLabel(role?: UserRole): string {
  switch (role) {
    case 'superadmin':
      return 'Superadministrador';
    case 'admin':
      return 'Administrador';
    case 'supervisor':
      return 'Supervisor';
    default:
      return '';
  }
}

interface TeacherNotificationsBellProps {
  notifications: TeacherRecommendationNotification[];
  isReviewerMode?: boolean;
  canApplyCorrection?: boolean;
  isReadOnlyLapso?: boolean;
  seenVersions?: Record<string, string>;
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

function formatNotifDate(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return date.toLocaleString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export const TeacherNotificationsBell: React.FC<
  TeacherNotificationsBellProps
> = ({
  notifications,
  isReviewerMode = false,
  canApplyCorrection = true,
  isReadOnlyLapso = false,
  seenVersions = {},
  onMarkNotificationSeen,
  onMarkAllNotificationsSeen,
  onAcceptNotification,
  onApplyNotificationCorrection,
  onOpenNotificationGrade,
}) => {
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftCorrection, setDraftCorrection] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isNotifSeen = (notif: TeacherRecommendationNotification): boolean => {
    if (!isReviewerMode) return false;
    return seenVersions[notif.id] === getNotificationVersionKey(notif);
  };

  const orderedNotifications = useMemo(() => {
    if (!isReviewerMode) return notifications;
    return [...notifications].sort((a, b) => {
      const aSeen = seenVersions[a.id] === getNotificationVersionKey(a);
      const bSeen = seenVersions[b.id] === getNotificationVersionKey(b);
      if (aSeen !== bSeen) return aSeen ? 1 : -1;
      return 0;
    });
  }, [isReviewerMode, notifications, seenVersions]);

  const totalCount = notifications.length;
  const unreadCount = isReviewerMode
    ? notifications.filter((n) => !isNotifSeen(n)).length
    : totalCount;

  useEffect(() => {
    if (!open) {
      setEditingId(null);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [open]);

  const handleAccept = async (notif: TeacherRecommendationNotification) => {
    if (isReadOnlyLapso || busyId || !onAcceptNotification) return;
    setBusyId(notif.id);
    try {
      await Promise.resolve(onAcceptNotification(notif));
      if (editingId === notif.id) {
        setEditingId(null);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyCorrection = async (
    notif: TeacherRecommendationNotification
  ) => {
    if (
      isReadOnlyLapso ||
      busyId ||
      !canApplyCorrection ||
      !onApplyNotificationCorrection ||
      !draftCorrection.trim()
    ) {
      return;
    }
    setBusyId(notif.id);
    try {
      await Promise.resolve(
        onApplyNotificationCorrection(notif, draftCorrection.trim())
      );
      setEditingId(null);
    } finally {
      setBusyId(null);
    }
  };

  const badgeTitle = isReviewerMode
    ? unreadCount > 0
      ? `${unreadCount} recomendación${unreadCount === 1 ? '' : 'es'} nueva${unreadCount === 1 ? '' : 's'} (${totalCount} pendiente${totalCount === 1 ? '' : 's'})`
      : totalCount > 0
        ? `${totalCount} recomendación${totalCount === 1 ? '' : 'es'} pendiente${totalCount === 1 ? '' : 's'} (vistas)`
        : 'Sin recomendaciones pendientes'
    : unreadCount > 0
      ? `${unreadCount} recomendación${unreadCount === 1 ? '' : 'es'} de supervisión`
      : 'Sin notificaciones pendientes';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={badgeTitle}
        aria-expanded={open}
        title={badgeTitle}
        className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
          open
            ? 'bg-blue-50 border-blue-300 text-blue-800'
            : unreadCount > 0
              ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
              : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }`}
      >
        <Bell className="w-4 h-4 shrink-0" />
        {unreadCount > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-none flex items-center justify-center shadow-xs ring-2 ring-white tabular-nums">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Notificaciones de recomendaciones"
          className="fixed sm:absolute left-2 right-2 sm:left-auto sm:right-0 top-14 sm:top-full sm:mt-2 sm:w-[430px] max-h-[78dvh] bg-white border border-slate-200 rounded-xl shadow-2xl z-50 flex flex-col overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                  unreadCount > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-200 text-slate-600'
                }`}
              >
                <Bell className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-xs font-bold text-slate-900 truncate">
                  {isReviewerMode
                    ? 'Recomendaciones a maestras'
                    : 'Recomendaciones de supervisión'}
                </h2>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {totalCount === 0
                    ? 'Sin notificaciones pendientes'
                    : isReviewerMode
                      ? unreadCount > 0
                        ? `${unreadCount} sin revisar · ${totalCount} activa${totalCount === 1 ? '' : 's'}`
                        : `Todas vistas · ${totalCount} activa${totalCount === 1 ? '' : 's'}`
                      : `${totalCount} notificación${totalCount === 1 ? '' : 'es'} pendiente${totalCount === 1 ? '' : 's'}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isReviewerMode && unreadCount > 0 && onMarkAllNotificationsSeen && (
                <button
                  type="button"
                  onClick={onMarkAllNotificationsSeen}
                  title="Marcar todas como vistas"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[10px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer transition-colors"
                >
                  <CheckCheck className="w-3 h-3 shrink-0" />
                  <span>Marcar vistas</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Cerrar notificaciones"
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isReadOnlyLapso && totalCount > 0 && (
            <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 flex items-center gap-2 text-[11px] text-amber-950 shrink-0">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" />
              <span>
                Este lapso está cerrado en solo lectura; no se pueden modificar recomendaciones en períodos cerrados.
              </span>
            </div>
          )}

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200">
            {totalCount === 0 ? (
              <div className="p-8 text-center space-y-2">
                <span className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 inline-flex items-center justify-center mx-auto">
                  <Bell className="w-5 h-5" />
                </span>
                <p className="text-xs font-semibold text-slate-700">
                  No hay notificaciones pendientes
                </p>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {isReviewerMode
                    ? 'Cuando algún supervisor o administrador deje una recomendación en indicadores de maestras, aparecerá aquí.'
                    : 'Cuando Supervisión o Dirección dejen una recomendación en tus indicadores, aparecerá aquí.'}
                </p>
              </div>
            ) : (
              orderedNotifications.map((notif) => {
                const isEditingThis = editingId === notif.id;
                const isBusy = busyId === notif.id;
                const formattedDate = formatNotifDate(notif.reviewedAt);
                const seen = isNotifSeen(notif);
                const roleLabel = getReviewerRoleLabel(notif.reviewerRole);

                return (
                  <div
                    key={notif.id}
                    className={`p-3.5 space-y-2.5 transition-colors ${
                      seen
                        ? 'bg-slate-50/40 opacity-85 hover:opacity-100'
                        : 'hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="px-1.5 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200 rounded">
                          {notif.grado}
                        </span>
                        {notif.scope === 'extra' && notif.materia && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 rounded">
                            Extra · {notif.materia}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-slate-700 truncate">
                          {notif.area} · Indicador #{notif.indicatorNumber}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isReviewerMode && (
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${
                              seen
                                ? 'bg-slate-100 text-slate-500 border-slate-200'
                                : 'bg-amber-100 text-amber-900 border-amber-300'
                            }`}
                          >
                            {seen ? 'Vista' : 'Nueva'}
                          </span>
                        )}
                        {formattedDate && (
                          <span className="text-[10px] text-slate-400 tabular-nums">
                            {formattedDate}
                          </span>
                        )}
                      </div>
                    </div>

                    {isReviewerMode && notif.teacherName && (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                        <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          Para:{' '}
                          <strong className="font-semibold text-slate-800">
                            {notif.teacherName}
                          </strong>
                        </span>
                      </div>
                    )}

                    <p className="text-[11px] text-slate-600 leading-snug line-clamp-2 break-words">
                      <strong className="font-semibold text-slate-700">
                        Indicador:
                      </strong>{' '}
                      {notif.indicatorText}
                    </p>

                    <div
                      className={`p-2.5 rounded-lg border space-y-1 ${
                        seen
                          ? 'bg-slate-50 border-slate-200'
                          : 'bg-amber-50/80 border-amber-200'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-amber-900">
                        <MessageSquareWarning className="w-3.5 h-3.5 shrink-0" />
                        <span>Recomendación</span>
                        {notif.reviewerName && (
                          <span className="font-normal text-amber-800">
                            · {notif.reviewerName}
                            {roleLabel ? ` (${roleLabel})` : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-900 leading-snug break-words">
                        {notif.recommendationText}
                      </p>
                    </div>

                    {isEditingThis &&
                    canApplyCorrection &&
                    onApplyNotificationCorrection ? (
                      <div className="p-2.5 rounded-lg bg-blue-50/50 border border-blue-200 space-y-2">
                        <label className="block space-y-1">
                          <span className="block text-[11px] font-semibold text-blue-950">
                            Editar texto antes de aplicar al indicador:
                          </span>
                          <textarea
                            rows={2}
                            lang="es"
                            spellCheck
                            value={draftCorrection}
                            onChange={(e) => setDraftCorrection(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-blue-300 rounded-md focus:outline-none focus:border-blue-600"
                          />
                        </label>
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setEditingId(null)}
                            className="px-2.5 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || !draftCorrection.trim()}
                            onClick={() => void handleApplyCorrection(notif)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 rounded-md cursor-pointer"
                          >
                            <Check className="w-3 h-3" />
                            <span>Guardar en indicador</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {isReviewerMode ? (
                          !seen &&
                          onMarkNotificationSeen && (
                            <button
                              type="button"
                              onClick={() => onMarkNotificationSeen(notif)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer transition-colors"
                            >
                              <Check className="w-3 h-3 shrink-0" />
                              <span>Marcar como vista</span>
                            </button>
                          )
                        ) : (
                          !isReadOnlyLapso &&
                          onAcceptNotification && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleAccept(notif)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-md cursor-pointer transition-colors"
                            >
                              <Check className="w-3 h-3 shrink-0" />
                              <span>
                                {isBusy
                                  ? 'Aceptando...'
                                  : 'Aceptar recomendación'}
                              </span>
                            </button>
                          )
                        )}
                        {!isReadOnlyLapso &&
                          canApplyCorrection &&
                          onApplyNotificationCorrection && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => {
                                setEditingId(notif.id);
                                setDraftCorrection(notif.recommendationText);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-800 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer transition-colors"
                            >
                              <Sparkles className="w-3 h-3 shrink-0" />
                              <span>Usar como indicador</span>
                            </button>
                          )}
                        {onOpenNotificationGrade && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onOpenNotificationGrade(notif);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-slate-600 hover:text-blue-800 hover:underline cursor-pointer ml-auto"
                          >
                            <span>
                              {isReviewerMode ? 'Ir a revisión' : 'Ir al grado'}
                            </span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
