import {
  BoletaInforme,
  ConfiguracionPlantel,
  Estudiante,
  GradoEscolar,
  IndicadorBase,
  Maestra,
  SchoolDatabaseState,
} from '../types/school';
import { getStarterTemplates } from './starterTemplates';

export function createSeedSchoolState(): SchoolDatabaseState {
  const now = new Date().toISOString();
  const starterTemplates = getStarterTemplates();
  const boletaTemplate = starterTemplates[0];

  const configuracionPlantel: ConfiguracionPlantel = {
    id: 'plantel_principal',
    nombrePlantel: 'U. E. P. ADVENTISTA VENEZUELA',
    codigoPlantel: 'PD-00130705',
    nombreDirectora: 'Prof. Lcda. Lucibell Medina',
    cargoDirectora: 'Directora',
    anioEscolar: '1er LAPSO, AÑO ESCOLAR 2025-2026',
    usuarioAdmin: 'admin',
    updatedAt: now,
  };

  const maestras: Maestra[] = [
    {
      id: 'maestra_inicial',
      nombre: 'Ana Sofía Morales',
      grado: '1er Nivel',
      grados: ['1er Nivel', '2do Nivel', '3er Nivel'],
      usuario: 'inicial',
      activa: true,
      createdAt: now,
    },
    {
      id: 'maestra_1',
      nombre: 'María Pérez',
      grado: '1er Grado',
      usuario: 'grado1',
      activa: true,
      createdAt: now,
    },
    {
      id: 'maestra_2',
      nombre: 'Carla Rodríguez',
      grado: '2do Grado',
      usuario: 'grado2',
      activa: true,
      createdAt: now,
    },
    {
      id: 'maestra_3',
      nombre: 'Priscila Sarmiento',
      grado: '3er Grado',
      usuario: 'grado3',
      activa: true,
      createdAt: now,
    },
  ];

  const estudiantes: Estudiante[] = [
    // 1er Grado (2 estudiantes)
    {
      id: 'est_1_1',
      grado: '1er Grado',
      cedulaEscolar: '36987228',
      seccion: 'A',
      nombres: 'Mateo Alejandro',
      apellidos: 'Gómez Rivas',
      lugarNacimiento: 'Maturín',
      fechaNacimiento: '14/05/19',
      representante: 'Carolina Rivas de Gómez',
      createdAt: now,
    },
    {
      id: 'est_1_2',
      grado: '1er Grado',
      cedulaEscolar: '37104519',
      seccion: 'A',
      nombres: 'Valentina Sofía',
      apellidos: 'Castillo Mora',
      lugarNacimiento: 'Maturín',
      fechaNacimiento: '22/09/19',
      representante: 'José Luis Castillo',
      createdAt: now,
    },
    // 2do Grado (2 estudiantes)
    {
      id: 'est_2_1',
      grado: '2do Grado',
      cedulaEscolar: '35842190',
      seccion: 'A',
      nombres: 'Sebastián Andrés',
      apellidos: 'Mendoza López',
      lugarNacimiento: 'Maturín',
      fechaNacimiento: '03/03/18',
      representante: 'Mariana López',
      createdAt: now,
    },
    {
      id: 'est_2_2',
      grado: '2do Grado',
      cedulaEscolar: '35910234',
      seccion: 'A',
      nombres: 'Camila Victoria',
      apellidos: 'Herrera Díaz',
      lugarNacimiento: 'Maturín',
      fechaNacimiento: '19/11/18',
      representante: 'Roberto Herrera',
      createdAt: now,
    },
    // 3er Grado (2 estudiantes)
    {
      id: 'est_3_1',
      grado: '3er Grado',
      cedulaEscolar: '34651982',
      seccion: 'A',
      nombres: 'Diego Sebastián',
      apellidos: 'Navarro Torres',
      lugarNacimiento: 'Maturín',
      fechaNacimiento: '08/07/17',
      representante: 'Elena Torres de Navarro',
      createdAt: now,
    },
    {
      id: 'est_3_2',
      grado: '3er Grado',
      cedulaEscolar: '34789012',
      seccion: 'A',
      nombres: 'Lucía Gabriela',
      apellidos: 'Quintero Silva',
      lugarNacimiento: 'Maturín',
      fechaNacimiento: '27/01/17',
      representante: 'Andrés Quintero',
      createdAt: now,
    },
  ];

  const indicadoresBanco: Record<GradoEscolar, IndicadorBase[]> = {
    '1er Nivel': [],
    '2do Nivel': [],
    '3er Nivel': [],
    '1er Grado': [
      {
        id: 'ind_g1_1',
        area: 'Lenguaje',
        descripcion: 'Reconoce vocales y consonantes en lecturas cortas.',
      },
      {
        id: 'ind_g1_2',
        area: 'Matemática',
        descripcion: 'Resuelve sumas sencillas de una cifra con material concreto.',
      },
    ],
    '2do Grado': [
      {
        id: 'ind_g2_1',
        area: 'Lenguaje',
        descripcion: 'Redacta oraciones completas con uso adecuado de mayúsculas.',
      },
      {
        id: 'ind_g2_2',
        area: 'Matemática',
        descripcion: 'Ordena, compara y resuelve operaciones de hasta tres cifras.',
      },
    ],
    '3er Grado': [
      {
        id: 'ind_g3_1',
        area: 'Lenguaje',
        descripcion: 'Comprende textos narrativos e identifica la idea principal.',
      },
      {
        id: 'ind_g3_2',
        area: 'Matemática',
        descripcion: 'Aplica las tablas de multiplicar del 2 al 6 en ejercicios.',
      },
    ],
    '4to Grado': [],
    '5to Grado': [],
    '6to Grado': [],
  };

  const boletas: BoletaInforme[] = [
    {
      id: 'bol_1_1',
      estudianteId: 'est_1_1',
      grado: '1er Grado',
      titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
      docenteNombre: 'María Pérez',
      fechaEntrega: '15/12/2026',
      proyectoAprendizaje: 'Descubro las letras y los números en mi entorno',
      indicadores: [
        {
          ...indicadoresBanco['1er Grado'][0],
          nivel: 'Alcanzado',
        },
        {
          ...indicadoresBanco['1er Grado'][1],
          nivel: 'Destacado',
        },
      ],
      recomendaciones: 'Continuar practicando lectura diaria de cuentos cortos en casa.',
      updatedAt: now,
    },
    {
      id: 'bol_1_2',
      estudianteId: 'est_1_2',
      grado: '1er Grado',
      titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
      docenteNombre: 'María Pérez',
      fechaEntrega: '15/12/2026',
      proyectoAprendizaje: 'Descubro las letras y los números en mi entorno',
      indicadores: [
        {
          ...indicadoresBanco['1er Grado'][0],
          nivel: 'En proceso',
        },
        {
          ...indicadoresBanco['1er Grado'][1],
          nivel: 'Alcanzado',
        },
      ],
      recomendaciones: 'Reforzar el trazo guiado de palabras bisílabas 10 minutos al día.',
      updatedAt: now,
    },
    {
      id: 'bol_2_1',
      estudianteId: 'est_2_1',
      grado: '2do Grado',
      titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
      docenteNombre: 'Carla Rodríguez',
      fechaEntrega: '15/12/2026',
      proyectoAprendizaje: 'Cuidamos el agua y las plantas de nuestra escuela',
      indicadores: [
        {
          ...indicadoresBanco['2do Grado'][0],
          nivel: 'Alcanzado',
        },
        {
          ...indicadoresBanco['2do Grado'][1],
          nivel: 'En proceso',
        },
      ],
      recomendaciones: 'Practicar dictados cortos y conteo regresivo de dos en dos.',
      updatedAt: now,
    },
    {
      id: 'bol_2_2',
      estudianteId: 'est_2_2',
      grado: '2do Grado',
      titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
      docenteNombre: 'Carla Rodríguez',
      fechaEntrega: '15/12/2026',
      proyectoAprendizaje: 'Cuidamos el agua y las plantas de nuestra escuela',
      indicadores: [
        {
          ...indicadoresBanco['2do Grado'][0],
          nivel: 'Destacado',
        },
        {
          ...indicadoresBanco['2do Grado'][1],
          nivel: 'Alcanzado',
        },
      ],
      recomendaciones: 'Felicitaciones por su entusiasmo y responsabilidad en cada actividad.',
      updatedAt: now,
    },
    {
      id: 'bol_3_1',
      estudianteId: 'est_3_1',
      grado: '3er Grado',
      titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
      docenteNombre: 'Priscila Sarmiento',
      fechaEntrega: '15/12/2026',
      proyectoAprendizaje: 'Viajamos por las regiones y tradiciones de nuestro país',
      indicadores: [
        {
          ...indicadoresBanco['3er Grado'][0],
          nivel: 'Destacado',
        },
        {
          ...indicadoresBanco['3er Grado'][1],
          nivel: 'En proceso',
        },
      ],
      recomendaciones: 'Repasar las tablas del 7 al 9 mediante juegos de cálculo mental.',
      updatedAt: now,
    },
    {
      id: 'bol_3_2',
      estudianteId: 'est_3_2',
      grado: '3er Grado',
      titulo: 'INFORME PEDAGÓGICO – EDUCACIÓN PRIMARIA',
      docenteNombre: 'Priscila Sarmiento',
      fechaEntrega: '15/12/2026',
      proyectoAprendizaje: 'Viajamos por las regiones y tradiciones de nuestro país',
      indicadores: [
        {
          ...indicadoresBanco['3er Grado'][0],
          nivel: 'Alcanzado',
        },
        {
          ...indicadoresBanco['3er Grado'][1],
          nivel: 'Iniciado',
        },
      ],
      recomendaciones: 'Motivar la lectura en voz alta en familia para fortalecer la fluidez.',
      updatedAt: now,
    },
  ];

  return {
    configuracionPlantel,
    maestras,
    estudiantes,
    boletas,
    indicadoresBanco,
    plantillaActiva: boletaTemplate,
  };
}
