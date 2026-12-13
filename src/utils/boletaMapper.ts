import {
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
  ExtraacademicaEvaluacionesMap,
  ExtraacademicaIndicadoresBanco,
  GradoEscolar,
  IndicadorBase,
  IndicadorEvaluado,
  MATERIAS_EXTRAACADEMICAS,
  MateriaExtraacademica,
  doesIndicatorApplyToStudent,
  normalizeIndicadorVineta,
} from '../types/school';

const cleanSingleLine = (text?: string): string =>
  (text ?? '').replace(/[\r\n]+/g, ' ').trim();

export interface UnifiedGradeIndicatorItem {
  kind: 'grade' | 'extra';
  materia?: MateriaExtraacademica;
  indicator: IndicadorBase;
}

export function sortByIndicatorOrder<T>(
  items: T[],
  getId: (item: T) => string,
  customOrderIds?: string[]
): T[] {
  if (!customOrderIds || customOrderIds.length === 0 || items.length <= 1) {
    return items;
  }
  const indexMap = new Map<string, number>();
  customOrderIds.forEach((id, idx) => {
    if (!indexMap.has(id)) {
      indexMap.set(id, idx);
    }
  });
  return items
    .map((item, origIdx) => ({
      item,
      origIdx,
      orderIdx: indexMap.get(getId(item)) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((a, b) => {
      if (a.orderIdx !== b.orderIdx) return a.orderIdx - b.orderIdx;
      return a.origIdx - b.origIdx;
    })
    .map((entry) => entry.item);
}

export function buildUnifiedGradeIndicators(
  grado: GradoEscolar,
  gradeIndicators: IndicadorBase[],
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco,
  customOrderIds?: string[]
): UnifiedGradeIndicatorItem[] {
  const gradeItems: UnifiedGradeIndicatorItem[] = (Array.isArray(gradeIndicators) ? gradeIndicators : []).map(
    (indicator) => ({
      kind: 'grade',
      indicator,
    })
  );

  const extraItems: UnifiedGradeIndicatorItem[] = [];
  if (extraIndicadoresBanco) {
    for (const materia of MATERIAS_EXTRAACADEMICAS) {
      const list = extraIndicadoresBanco[materia]?.[grado] ?? [];
      for (const indicator of list) {
        extraItems.push({
          kind: 'extra',
          materia,
          indicator: {
            ...indicator,
            area: indicator.area?.trim() || materia,
          },
        });
      }
    }
  }

  return sortByIndicatorOrder(
    [...gradeItems, ...extraItems],
    (entry) => entry.indicator.id,
    customOrderIds
  );
}

export function getExtraacademicaIndicadoresForStudent(
  studentId: string,
  grado: GradoEscolar,
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco,
  extraEvaluaciones?: ExtraacademicaEvaluacionesMap
): IndicadorEvaluado[] {
  if (!extraIndicadoresBanco) return [];
  const studentEvals = extraEvaluaciones?.[studentId] ?? {};
  const result: IndicadorEvaluado[] = [];
  for (const materia of MATERIAS_EXTRAACADEMICAS) {
    const list = extraIndicadoresBanco[materia]?.[grado] ?? [];
    for (const ind of list) {
      if (!doesIndicatorApplyToStudent(ind, studentId)) continue;
      result.push({
        id: ind.id,
        area: ind.area?.trim() || materia,
        descripcion: ind.descripcion ?? '',
        nivel: studentEvals[ind.id] ?? '',
        vineta: normalizeIndicadorVineta(ind.vineta),
      });
    }
  }
  return result;
}

export function getEffectiveIndicatorOrderIds(
  grado: GradoEscolar,
  studentId: string,
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>,
  indicadoresOrdenPorEstudiante?: Record<string, string[]>
): string[] | undefined {
  const studentOrder = indicadoresOrdenPorEstudiante?.[studentId];
  const gradeOrder = indicadoresOrdenPorGrado?.[grado];
  if (studentOrder && studentOrder.length > 0) {
    if (!gradeOrder || gradeOrder.length === 0) {
      return studentOrder;
    }
    const seen = new Set(studentOrder);
    return [...studentOrder, ...gradeOrder.filter((id) => !seen.has(id))];
  }
  return gradeOrder;
}

export function buildBoletaWithExtraacademica(
  boleta: BoletaInforme,
  extraIndicadoresBanco?: ExtraacademicaIndicadoresBanco,
  extraEvaluaciones?: ExtraacademicaEvaluacionesMap,
  indicadoresOrdenPorGrado?: Partial<Record<GradoEscolar, string[]>>,
  indicadoresOrdenPorEstudiante?: Record<string, string[]>
): BoletaInforme {
  const safeIndicadores = Array.isArray(boleta?.indicadores) ? boleta.indicadores : [];
  const extraList = getExtraacademicaIndicadoresForStudent(
    boleta.estudianteId,
    boleta.grado,
    extraIndicadoresBanco,
    extraEvaluaciones
  );
  const existingIds = new Set(safeIndicadores.map((i) => i.id));
  const uniqueExtra = extraList.filter((i) => !existingIds.has(i.id));
  const merged =
    uniqueExtra.length > 0
      ? [...safeIndicadores, ...uniqueExtra]
      : safeIndicadores;
  const customOrderIds = getEffectiveIndicatorOrderIds(
    boleta.grado,
    boleta.estudianteId,
    indicadoresOrdenPorGrado,
    indicadoresOrdenPorEstudiante
  );
  const ordered = sortByIndicatorOrder(merged, (i) => i.id, customOrderIds);
  if (uniqueExtra.length === 0 && ordered === boleta.indicadores) {
    return boleta;
  }
  return {
    ...boleta,
    indicadores: ordered,
  };
}

export function buildBoletaSampleMap(
  plantel: ConfiguracionPlantel,
  estudiante: Estudiante,
  boleta: BoletaInforme
): Record<string, string> {
  const safeIndicadores = Array.isArray(boleta?.indicadores) ? boleta.indicadores : [];
  const ind1 = safeIndicadores[0];
  const ind2 = safeIndicadores[1];
  const ind3 = safeIndicadores[2];
  const ind4 = safeIndicadores[3];

  const nombreCompleto = `${estudiante.nombres ?? ''} ${estudiante.apellidos ?? ''}`.trim();
  const cleanSeccion = (estudiante.seccion ?? 'A').replace(/["“”]/g, '').trim() || 'A';
  const directoraCargoFirma = (plantel.cargoDirectora || 'DIRECTORA')
    .trim()
    .toUpperCase()
    .split('')
    .join(' ');

  const indicadoresResumen = safeIndicadores
    .map((ind, idx) => `${idx + 1}. [${ind?.area ?? ''}] ${cleanSingleLine(ind?.descripcion)} -> ${ind?.nivel || 'Pendiente'}`)
    .join('\n');

  const tipoCedula = estudiante.tipoCedula === 'C.I.' ? 'C.I.' : 'C.E.';
  const cedulaEtiqueta = tipoCedula === 'C.I.' ? 'C. I.:' : 'C. E.:';

  return {
    plantel_nombre: plantel.nombrePlantel ?? '',
    plantel_codigo: plantel.codigoPlantel ?? 'PD-00130705',
    anio_escolar: plantel.anioEscolar ?? '',
    directora_nombre: plantel.nombreDirectora ?? '',
    directora_cargo: plantel.cargoDirectora ?? 'DIRECTORA',
    directora_cargo_firma: directoraCargoFirma,
    docente_cargo_firma: 'M A E S T R A',
    boleta_titulo: cleanSingleLine(boleta.titulo),
    grado: estudiante.grado ?? '1er Grado',
    seccion: cleanSeccion,
    tipo_cedula: tipoCedula,
    cedula_etiqueta: cedulaEtiqueta,
    cedula_escolar: estudiante.cedulaEscolar ?? '',
    sexo: estudiante.sexo ?? '',
    edad: estudiante.edad !== undefined ? String(estudiante.edad) : '',
    estudiante_nombres: estudiante.nombres ?? '',
    estudiante_apellidos: estudiante.apellidos ?? '',
    estudiante_nombre_completo: nombreCompleto,
    lugar_nacimiento: estudiante.lugarNacimiento ?? '',
    fecha_nacimiento: estudiante.fechaNacimiento ?? '',
    representante: estudiante.representante ?? '',
    docente_nombre: boleta.docenteNombre ?? '',
    fecha_entrega: boleta.fechaEntrega ?? '',
    proyecto_aprendizaje: cleanSingleLine(boleta.proyectoAprendizaje),
    recomendaciones: cleanSingleLine(boleta.recomendaciones),
    indicador_1_area: ind1?.area ?? '',
    indicador_1_desc: cleanSingleLine(ind1?.descripcion ?? ''),
    indicador_1_nivel: ind1?.nivel ?? '',
    indicador_2_area: ind2?.area ?? '',
    indicador_2_desc: cleanSingleLine(ind2?.descripcion ?? ''),
    indicador_2_nivel: ind2?.nivel ?? '',
    indicador_3_area: ind3?.area ?? '',
    indicador_3_desc: cleanSingleLine(ind3?.descripcion ?? ''),
    indicador_3_nivel: ind3?.nivel ?? '',
    indicador_4_area: ind4?.area ?? '',
    indicador_4_desc: cleanSingleLine(ind4?.descripcion ?? ''),
    indicador_4_nivel: ind4?.nivel ?? '',
    indicadores_resumen: indicadoresResumen,
  };
}
