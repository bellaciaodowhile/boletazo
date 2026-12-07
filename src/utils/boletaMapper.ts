import {
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
} from '../types/school';

const cleanSingleLine = (text: string): string =>
  text.replace(/[\r\n]+/g, ' ').trim();

export function buildBoletaSampleMap(
  plantel: ConfiguracionPlantel,
  estudiante: Estudiante,
  boleta: BoletaInforme
): Record<string, string> {
  const ind1 = boleta.indicadores[0];
  const ind2 = boleta.indicadores[1];
  const ind3 = boleta.indicadores[2];
  const ind4 = boleta.indicadores[3];

  const nombreCompleto = `${estudiante.nombres} ${estudiante.apellidos}`.trim();
  const cleanSeccion = (estudiante.seccion ?? 'A').replace(/["“”]/g, '').trim() || 'A';
  const directoraCargoFirma = (plantel.cargoDirectora || 'DIRECTORA')
    .trim()
    .toUpperCase()
    .split('')
    .join(' ');

  const indicadoresResumen = boleta.indicadores
    .map((ind, idx) => `${idx + 1}. [${ind.area}] ${cleanSingleLine(ind.descripcion)} -> ${ind.nivel || 'Pendiente'}`)
    .join('\n');

  const tipoCedula = estudiante.tipoCedula === 'C.I.' ? 'C.I.' : 'C.E.';
  const cedulaEtiqueta = tipoCedula === 'C.I.' ? 'C. I.:' : 'C. E.:';

  return {
    plantel_nombre: plantel.nombrePlantel,
    plantel_codigo: plantel.codigoPlantel ?? 'PD-00130705',
    anio_escolar: plantel.anioEscolar,
    directora_nombre: plantel.nombreDirectora,
    directora_cargo: plantel.cargoDirectora,
    directora_cargo_firma: directoraCargoFirma,
    docente_cargo_firma: 'M A E S T R A',
    boleta_titulo: cleanSingleLine(boleta.titulo),
    grado: estudiante.grado,
    seccion: cleanSeccion,
    tipo_cedula: tipoCedula,
    cedula_etiqueta: cedulaEtiqueta,
    cedula_escolar: estudiante.cedulaEscolar ?? '',
    sexo: estudiante.sexo ?? '',
    edad: estudiante.edad !== undefined ? String(estudiante.edad) : '',
    estudiante_nombres: estudiante.nombres,
    estudiante_apellidos: estudiante.apellidos,
    estudiante_nombre_completo: nombreCompleto,
    lugar_nacimiento: estudiante.lugarNacimiento,
    fecha_nacimiento: estudiante.fechaNacimiento,
    representante: estudiante.representante,
    docente_nombre: boleta.docenteNombre,
    fecha_entrega: boleta.fechaEntrega,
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
