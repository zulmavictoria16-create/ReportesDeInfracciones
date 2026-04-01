export interface TrafficViolation {
  ID_REGISTRO: string;
  ACTA: string;
  FECHA: string;
  HORA_INFRACCION: string;
  ID_PERSONA_DNI: string;
  D_INFRACCION: string;
  UBIGEO: string;
  DEPARTAMENTO: string;
  COD_PROVINCIA: string;
  PROVINCIA: string;
  COD_DISTRITO: string;
  DISTRITO: string;
  ALTITUD: string;
  LATITUD: string;
  LONGITUD: string;
  FECHA_CORTE: string;
}

export interface DashboardStats {
  totalViolations: number;
  uniqueInfractors: number;
  mostCommonInfraction: string;
  topProvince: string;
  temporalData: { date: string; count: number }[];
  spatialData: { lat: number; lng: number; district: string; count: number }[];
  infractionTypes: { name: string; value: number }[];
  provinceData: { name: string; value: number }[];
}
