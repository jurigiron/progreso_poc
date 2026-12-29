// Etiquetas de interfaz en español. Los identificadores técnicos se mantienen en inglés.
export const OTHER = '__other__'
export const SEGMENT_LABEL: Record<string, string> = { comercio: 'Comercio', oficinas: 'Oficinas', vivienda: 'Vivienda', sin_dato: 'Sin dato', [OTHER]: 'Otros' }
export const STATUS_LABEL: Record<string, string> = { disponible: 'Disponible', reservada: 'Reservada', vendida: 'Vendida', entregada: 'Entregada' }
export const STAGE_LABEL: Record<string, string> = { nuevo: 'Nuevo', contactado: 'Contactado', visita: 'Visita', propuesta: 'Propuesta', reserva: 'Reserva', escritura: 'Escritura', perdido: 'Perdido', [OTHER]: 'Otros' }
export const PROJECT_STATUS_LABEL: Record<string, string> = { preventa: 'Preventa', 'construcción': 'Construcción', entrega: 'Entrega' }
export const FILTER_LABEL: Record<string, string> = { month: 'mes', zone: 'zona', segment: 'segmento', project: 'proyecto', competitor: 'competidor', channel: 'canal', channel_group: 'grupo de canal' }
export const segmentLabel = (k: string) => SEGMENT_LABEL[k] ?? k
export const otherLabel = (k: string) => (k === OTHER ? 'Otros' : k === 'sin_dato' ? 'Sin dato' : k)
