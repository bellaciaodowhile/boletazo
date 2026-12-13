import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  BoletaInforme,
  Estudiante,
  GRADOS_ESCOLARES,
  GradoEscolar,
  TipoCedula,
  compareEstudiantesByGradoAndName,
  normalizeSearchText,
} from '../types/school';

function slashDateToIso(value: string): string {
  const m = value.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return '';
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function isoDateToSlash(value: string): string {
  const m = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return value;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export interface StudentRegisterPayload {
  grado: GradoEscolar;
  seccion: string;
  tipoCedula: TipoCedula;
  cedulaEscolar: string;
  nombres: string;
  apellidos: string;
  sexo: 'M' | 'F' | '';
  edad?: number;
  lugarNacimiento: string;
  fechaNacimiento: string;
  representante: string;
}

interface StudentRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  availableGrados: GradoEscolar[];
  defaultGrado: GradoEscolar;
  existingStudents: Estudiante[];
  requireSupervisorConfirm?: boolean;
  onCreate: (payload: StudentRegisterPayload) => void;
}

export const StudentRegisterModal: React.FC<StudentRegisterModalProps> = ({
  isOpen,
  onClose,
  availableGrados,
  defaultGrado,
  existingStudents,
  requireSupervisorConfirm = false,
  onCreate,
}) => {
  const [grado, setGrado] = useState<GradoEscolar>(defaultGrado);
  const [seccion, setSeccion] = useState('A');
  const [tipoCedula, setTipoCedula] = useState<TipoCedula>('C.E.');
  const [cedulaEscolar, setCedulaEscolar] = useState('');
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [sexo, setSexo] = useState<'M' | 'F' | ''>('');
  const [edadText, setEdadText] = useState('');
  const [lugarNacimiento, setLugarNacimiento] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [representante, setRepresentante] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setGrado(
      availableGrados.includes(defaultGrado)
        ? defaultGrado
        : availableGrados[0] ?? '1er Grado'
    );
    setSeccion('A');
    setTipoCedula('C.E.');
    setCedulaEscolar('');
    setNombres('');
    setApellidos('');
    setSexo('');
    setEdadText('');
    setLugarNacimiento('');
    setFechaNacimiento('');
    setRepresentante('');
    setErrorMsg(null);
    setConfirmStep(false);
  }, [isOpen, defaultGrado, availableGrados]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const duplicateNotice = useMemo(() => {
    const cleanCedula = cedulaEscolar.replace(/\D/g, '');
    if (cleanCedula.length >= 4) {
      const matchCed = existingStudents.find(
        (s) => (s.cedulaEscolar ?? '').replace(/\D/g, '') === cleanCedula
      );
      if (matchCed) {
        return `Ya existe un alumno con la cédula ${matchCed.tipoCedula ?? 'C.E.'} ${matchCed.cedulaEscolar}: ${matchCed.nombres} ${matchCed.apellidos} (${matchCed.grado}).`;
      }
    }
    const normFull = normalizeSearchText(`${nombres} ${apellidos}`);
    if (normFull.length >= 5) {
      const matchName = existingStudents.find(
        (s) => normalizeSearchText(`${s.nombres} ${s.apellidos}`) === normFull
      );
      if (matchName) {
        return `Posible coincidencia por nombre: ${matchName.nombres} ${matchName.apellidos} ya figura en ${matchName.grado}.`;
      }
    }
    return null;
  }, [cedulaEscolar, nombres, apellidos, existingStudents]);

  if (!isOpen) return null;

  const parsedEdad = edadText.trim() ? Number.parseInt(edadText.trim(), 10) : undefined;
  const validEdad =
    parsedEdad !== undefined && Number.isFinite(parsedEdad) && parsedEdad > 0
      ? parsedEdad
      : undefined;

  const buildPayload = (): StudentRegisterPayload => ({
    grado,
    seccion: seccion.trim().toUpperCase() || 'A',
    tipoCedula,
    cedulaEscolar: cedulaEscolar.trim(),
    nombres: nombres.trim(),
    apellidos: apellidos.trim(),
    sexo,
    edad: validEdad,
    lugarNacimiento: lugarNacimiento.trim() || 'Por registrar',
    fechaNacimiento: fechaNacimiento.trim() || 'Por registrar',
    representante: representante.trim(),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombres.trim() || !apellidos.trim() || !representante.trim()) {
      setErrorMsg('Completa al menos Nombres, Apellidos y Representante.');
      return;
    }
    setErrorMsg(null);
    if (requireSupervisorConfirm && !confirmStep) {
      setConfirmStep(true);
      return;
    }
    onCreate(buildPayload());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92dvh] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Registrar nuevo estudiante
              </h2>
              <p className="text-[11px] text-slate-500">
                Registra todos los datos del alumno y crea automáticamente su boleta con los indicadores del grado.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar registro"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {confirmStep ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs text-amber-950">
                  <p className="font-bold">
                    Confirmar registro de estudiante (Modo Supervisión)
                  </p>
                  <p>
                    Se registrará a <strong>{nombres.trim()} {apellidos.trim()}</strong> en{' '}
                    <strong>{grado} · Sección “{seccion.trim().toUpperCase() || 'A'}”</strong> (Representante: {representante.trim()}).
                  </p>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-amber-200">
                <button
                  type="button"
                  onClick={() => setConfirmStep(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                >
                  Volver a editar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Confirmar y guardar</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Grado o Nivel *
                  </span>
                  <select
                    value={grado}
                    onChange={(e) => setGrado(e.target.value as GradoEscolar)}
                    disabled={availableGrados.length <= 1}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 disabled:bg-slate-50"
                  >
                    {availableGrados.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Sección
                  </span>
                  <input
                    type="text"
                    maxLength={4}
                    value={seccion}
                    onChange={(e) => setSeccion(e.target.value)}
                    placeholder="A"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600 uppercase"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Nombres *
                  </span>
                  <input
                    type="text"
                    required
                    value={nombres}
                    onChange={(e) => setNombres(e.target.value)}
                    placeholder="Ej. María Sofía"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Apellidos *
                  </span>
                  <input
                    type="text"
                    required
                    value={apellidos}
                    onChange={(e) => setApellidos(e.target.value)}
                    placeholder="Ej. Pérez Gómez"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    Documento de identidad (C.E. / C.I.)
                  </span>
                  <div className="flex gap-2">
                    <select
                      value={tipoCedula}
                      onChange={(e) => setTipoCedula(e.target.value as TipoCedula)}
                      aria-label="Tipo de cédula"
                      className="w-24 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      <option value="C.E.">C.E.</option>
                      <option value="C.I.">C.I.</option>
                    </select>
                    <input
                      type="text"
                      value={cedulaEscolar}
                      onChange={(e) => setCedulaEscolar(e.target.value)}
                      placeholder="Ej. 11536987228"
                      className="flex-1 px-3 py-2 text-xs font-mono-code bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Sexo
                    </span>
                    <select
                      value={sexo}
                      onChange={(e) => setSexo(e.target.value as 'M' | 'F' | '')}
                      className="w-full px-2 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      <option value="">—</option>
                      <option value="F">F</option>
                      <option value="M">M</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[11px] font-semibold text-slate-700">
                      Edad
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={edadText}
                      onChange={(e) => setEdadText(e.target.value)}
                      placeholder="Ej. 8"
                      className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700">
                    Lugar de nacimiento
                  </span>
                  <input
                    type="text"
                    value={lugarNacimiento}
                    onChange={(e) => setLugarNacimiento(e.target.value)}
                    placeholder="Ej. Caracas, Distrito Capital"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </label>

                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    Fecha de nacimiento
                  </span>
                  <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden focus-within:border-blue-600">
                    <input
                      type="text"
                      value={fechaNacimiento}
                      onChange={(e) => setFechaNacimiento(e.target.value)}
                      placeholder="DD/MM/AAAA"
                      className="flex-1 px-3 py-2 text-xs font-mono-code focus:outline-none"
                    />
                    <label
                      title="Elegir fecha"
                      className="relative px-2.5 py-2 text-slate-500 hover:text-blue-700 hover:bg-slate-50 border-l border-slate-200 cursor-pointer flex items-center"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <input
                        type="date"
                        value={slashDateToIso(fechaNacimiento)}
                        onChange={(e) => {
                          if (e.target.value) {
                            setFechaNacimiento(isoDateToSlash(e.target.value));
                          }
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        tabIndex={-1}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-700">
                  Nombre completo del Representante *
                </span>
                <input
                  type="text"
                  required
                  value={representante}
                  onChange={(e) => setRepresentante(e.target.value)}
                  placeholder="Ej. Ana María Gómez"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </label>

              {duplicateNotice && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2 text-[11px] text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>{duplicateNotice}</span>
                </div>
              )}

              {errorMsg && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {errorMsg}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 rounded-lg cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar estudiante</span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

export interface TransferStudentsConfig {
  studentIds: string[];
  targetGrado: GradoEscolar;
  targetSeccion?: string;
  conIndicadores: boolean;
}

interface TransferStudentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  estudiantes: Estudiante[];
  boletas: BoletaInforme[];
  initialStudent?: Estudiante | null;
  initialGradoFilter?: 'Todos' | GradoEscolar;
  onConfirmTransfer: (config: TransferStudentsConfig) => Promise<void> | void;
}

export const TransferStudentsModal: React.FC<TransferStudentsModalProps> = ({
  isOpen,
  onClose,
  estudiantes,
  boletas,
  initialStudent,
  initialGradoFilter = 'Todos',
  onConfirmTransfer,
}) => {
  const [sourceGradoFilter, setSourceGradoFilter] = useState<'Todos' | GradoEscolar>(
    'Todos'
  );
  const [searchText, setSearchText] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetGrado, setTargetGrado] = useState<GradoEscolar>('1er Grado');
  const [seccionMode, setSeccionMode] = useState<'keep' | 'custom'>('keep');
  const [customSeccion, setCustomSeccion] = useState('A');
  const [conIndicadores, setConIndicadores] = useState<boolean>(true);
  const [confirmStep, setConfirmStep] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setConfirmStep(false);
    setBusy(false);
    setSearchText('');
    setSeccionMode('keep');
    setCustomSeccion('A');
    setConIndicadores(true);

    if (initialStudent) {
      setSourceGradoFilter(initialStudent.grado);
      setSelectedIds([initialStudent.id]);
      const nextIdx = GRADOS_ESCOLARES.indexOf(initialStudent.grado) + 1;
      setTargetGrado(
        GRADOS_ESCOLARES[nextIdx] ??
          GRADOS_ESCOLARES.find((g) => g !== initialStudent.grado) ??
          '1er Grado'
      );
    } else {
      const startFilter = initialGradoFilter;
      setSourceGradoFilter(startFilter);
      setSelectedIds([]);
      if (startFilter !== 'Todos') {
        const nextIdx = GRADOS_ESCOLARES.indexOf(startFilter) + 1;
        setTargetGrado(
          GRADOS_ESCOLARES[nextIdx] ??
            GRADOS_ESCOLARES.find((g) => g !== startFilter) ??
            '1er Grado'
        );
      } else {
        setTargetGrado('1er Grado');
      }
    }
  }, [isOpen, initialStudent, initialGradoFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, busy, onClose]);

  const boletaByStudent = useMemo(
    () => new Map(boletas.map((b) => [b.estudianteId, b])),
    [boletas]
  );

  const visibleCandidates = useMemo(() => {
    const q = normalizeSearchText(searchText);
    return [...estudiantes]
      .filter((e) =>
        sourceGradoFilter === 'Todos' ? true : e.grado === sourceGradoFilter
      )
      .filter((e) => {
        if (!q) return true;
        const hay = normalizeSearchText(
          `${e.nombres} ${e.apellidos} ${e.grado} ${e.cedulaEscolar ?? ''} ${e.representante}`
        );
        return hay.includes(q);
      })
      .sort(compareEstudiantesByGradoAndName);
  }, [estudiantes, sourceGradoFilter, searchText]);

  const selectedStudents = useMemo(() => {
    const set = new Set(selectedIds);
    return estudiantes
      .filter((e) => set.has(e.id))
      .sort(compareEstudiantesByGradoAndName);
  }, [estudiantes, selectedIds]);

  const differentGradeCount = useMemo(
    () => selectedStudents.filter((e) => e.grado !== targetGrado).length,
    [selectedStudents, targetGrado]
  );

  if (!isOpen) return null;

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllVisible = () => {
    const visibleIds = visibleCandidates.map((s) => s.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
  };

  const clearSelection = () => setSelectedIds([]);

  const handleProceedConfirm = async () => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      await onConfirmTransfer({
        studentIds: selectedIds,
        targetGrado,
        targetSeccion:
          seccionMode === 'custom'
            ? customSeccion.trim().toUpperCase() || 'A'
            : undefined,
        conIndicadores,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-[1px] flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[92dvh] bg-white border border-slate-200 rounded-xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <Users className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Transferir estudiantes de grado
              </h2>
              <p className="text-[11px] text-slate-500">
                Elige los alumnos, el grado destino y si conservan o reinician sus indicadores del lapso actual.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Cerrar transferencia"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {confirmStep ? (
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-amber-950">
                    Confirmar transferencia de grado
                  </h3>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    Revisa el resumen antes de ejecutar el traslado. Los lapsos que ya estén cerrados no sufrirán alteraciones; el cambio aplica al lapso activo en curso.
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border border-slate-200 rounded-xl p-3.5 bg-slate-50/50 text-xs">
              <div>
                <span className="text-[11px] text-slate-500 block">
                  Estudiantes seleccionados
                </span>
                <strong className="text-sm text-slate-900 tabular-nums">
                  {selectedStudents.length} alumno
                  {selectedStudents.length === 1 ? '' : 's'}
                </strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block">
                  Grado destino
                </span>
                <strong className="text-sm text-blue-800">
                  {targetGrado}
                  {seccionMode === 'custom'
                    ? ` · Sec. “${customSeccion.trim().toUpperCase() || 'A'}”`
                    : ' · Misma sección'}
                </strong>
              </div>
              <div>
                <span className="text-[11px] text-slate-500 block">
                  Tratamiento de indicadores
                </span>
                <strong
                  className={`text-sm ${
                    conIndicadores ? 'text-emerald-800' : 'text-amber-800'
                  }`}
                >
                  {conIndicadores
                    ? 'Con indicadores (se conservan)'
                    : 'Sin indicadores (se reinician al nuevo grado)'}
                </strong>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                Detalle de alumnos a transferir
              </div>
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-100">
                {selectedStudents.map((est) => {
                  const bol = boletaByStudent.get(est.id);
                  return (
                    <div
                      key={est.id}
                      className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {est.nombres} {est.apellidos}
                        </span>
                        <span className="ml-2 text-[11px] text-slate-500">
                          ({bol?.indicadores.length ?? 0} indicadores actuales)
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-medium">
                        <span className="text-slate-600">{est.grado}</span>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span className="font-bold text-blue-800">
                          {targetGrado}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmStep(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Volver
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleProceedConfirm}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-700 hover:bg-green-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {busy
                    ? 'Transfiriendo...'
                    : `Confirmar transferencia (${selectedStudents.length})`}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Paso 1: Selección de estudiantes */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  1. Selecciona los estudiantes ({selectedIds.length} seleccionados)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                  >
                    Seleccionar visibles ({visibleCandidates.length})
                  </button>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={clearSelection}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <select
                  value={sourceGradoFilter}
                  onChange={(e) =>
                    setSourceGradoFilter(e.target.value as 'Todos' | GradoEscolar)
                  }
                  aria-label="Filtrar grado de origen"
                  className="sm:col-span-4 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  <option value="Todos">Todos los grados</option>
                  {GRADOS_ESCOLARES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <div className="sm:col-span-8 relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Buscar estudiante por nombre o cédula..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-xl max-h-52 overflow-y-auto divide-y divide-slate-100">
                {visibleCandidates.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500">
                    No hay estudiantes en este filtro.
                  </div>
                ) : (
                  visibleCandidates.map((est) => {
                    const checked = selectedIds.includes(est.id);
                    const bol = boletaByStudent.get(est.id);
                    return (
                      <label
                        key={est.id}
                        className={`px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStudent(est.id)}
                            className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {est.nombres} {est.apellidos}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {est.grado} · Sec. “{est.seccion ?? 'A'}” ·{' '}
                              {est.tipoCedula ?? 'C.E.'}{' '}
                              {est.cedulaEscolar || 'S/N'}
                            </div>
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                          {bol?.indicadores.length ?? 0} ind.
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            {/* Paso 2: Grado y sección destino */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-900 block">
                  2. Grado destino
                </span>
                <select
                  value={targetGrado}
                  onChange={(e) => setTargetGrado(e.target.value as GradoEscolar)}
                  className="w-full px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                >
                  {GRADOS_ESCOLARES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-900 block">
                  Sección en el grado destino
                </span>
                <div className="flex gap-2">
                  <select
                    value={seccionMode}
                    onChange={(e) =>
                      setSeccionMode(e.target.value as 'keep' | 'custom')
                    }
                    className="flex-1 px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    <option value="keep">Conservar sección actual</option>
                    <option value="custom">Asignar sección específica</option>
                  </select>
                  {seccionMode === 'custom' && (
                    <input
                      type="text"
                      maxLength={4}
                      value={customSeccion}
                      onChange={(e) => setCustomSeccion(e.target.value)}
                      placeholder="A"
                      className="w-16 px-2.5 py-2 text-xs uppercase text-center bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Paso 3: Con indicadores o Sin indicadores */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-900 block">
                3. ¿Cómo deseas transferir sus indicadores?
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setConIndicadores(true)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    conIndicadores
                      ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Con indicadores
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        conIndicadores
                          ? 'bg-emerald-700 border-emerald-700 text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {conIndicadores && <Check className="w-2.5 h-2.5" />}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                    Mantiene los indicadores y las evaluaciones que el alumno ya tiene registradas en este lapso.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setConIndicadores(false)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    !conIndicadores
                      ? 'bg-blue-50 border-blue-600 ring-1 ring-blue-600'
                      : 'bg-white border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      Sin indicadores
                    </span>
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center ${
                        !conIndicadores
                          ? 'bg-blue-700 border-blue-700 text-white'
                          : 'border-slate-300'
                      }`}
                    >
                      {!conIndicadores && <Check className="w-2.5 h-2.5" />}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-snug">
                    Limpia los indicadores del grado anterior y carga los indicadores base del grado destino en blanco.
                  </p>
                </button>
              </div>
            </div>

            {selectedIds.length > 0 && differentGradeCount === 0 && seccionMode === 'keep' && (
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Los alumnos seleccionados ya pertenecen a {targetGrado}. Elige otro grado o cambia la sección para transferirlos.
                </span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={
                  selectedIds.length === 0 ||
                  (differentGradeCount === 0 && seccionMode === 'keep')
                }
                onClick={() => setConfirmStep(true)}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-45 rounded-lg cursor-pointer"
              >
                <span>Revisar y confirmar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
