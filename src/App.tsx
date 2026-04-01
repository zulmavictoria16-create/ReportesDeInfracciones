import React, { useState, useMemo, useCallback } from 'react';
import Papa from 'papaparse';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, Legend 
} from 'recharts';
import { 
  MapContainer, TileLayer, Marker, Popup, CircleMarker 
} from 'react-leaflet';
import { 
  Upload, FileText, MapPin, Calendar, Users, AlertTriangle, 
  ChevronRight, Filter, Download, Trash2, LayoutDashboard,
  BarChart3, Map as MapIcon, Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, parse, isValid } from 'date-fns';
import { cn } from '@/src/lib/utils';
import { TrafficViolation, DashboardStats } from './types';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

export default function App() {
  const [data, setData] = useState<TrafficViolation[]>([]);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'all' | 'overview' | 'spatial' | 'stats' | 'table'>('all');

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsParsing(true);
    setError(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedData = results.data as TrafficViolation[];
        if (parsedData.length === 0) {
          setError('El archivo CSV está vacío o no tiene el formato correcto.');
          setIsParsing(false);
          return;
        }
        
        // Basic validation of required fields
        const requiredFields = ['ID_REGISTRO', 'FECHA', 'PROVINCIA', 'D_INFRACCION'];
        const hasRequiredFields = requiredFields.every(field => field in parsedData[0]);
        
        if (!hasRequiredFields) {
          setError('El archivo CSV no contiene las columnas requeridas (ID_REGISTRO, FECHA, PROVINCIA, D_INFRACCION).');
          setIsParsing(false);
          return;
        }

        setData(parsedData);
        setIsParsing(false);
      },
      error: (err) => {
        setError(`Error al procesar el archivo: ${err.message}`);
        setIsParsing(false);
      }
    });
  };

  const stats = useMemo((): DashboardStats | null => {
    if (data.length === 0) return null;

    const totalViolations = data.length;
    const uniqueInfractors = new Set(data.map(v => v.ID_PERSONA_DNI)).size;

    // Infraction types
    const infractionCounts: Record<string, number> = {};
    data.forEach(v => {
      infractionCounts[v.D_INFRACCION] = (infractionCounts[v.D_INFRACCION] || 0) + 1;
    });
    const mostCommonInfraction = Object.entries(infractionCounts)
      .sort((a, b) => b[1] - a[1])[0][0];

    // Province data
    const provinceCounts: Record<string, number> = {};
    data.forEach(v => {
      provinceCounts[v.PROVINCIA] = (provinceCounts[v.PROVINCIA] || 0) + 1;
    });
    const topProvince = Object.entries(provinceCounts)
      .sort((a, b) => b[1] - a[1])[0][0];

    // Temporal data
    const temporalMap: Record<string, number> = {};
    data.forEach(v => {
      try {
        const date = v.FECHA.split(' ')[0]; // Handle potential time in date string
        temporalMap[date] = (temporalMap[date] || 0) + 1;
      } catch (e) { /* skip invalid dates */ }
    });
    const temporalData = Object.entries(temporalMap)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Spatial data (grouped by district for performance/visualization)
    const spatialMap: Record<string, { lat: number; lng: number; count: number; district: string }> = {};
    data.forEach(v => {
      const lat = parseFloat(v.LATITUD);
      const lng = parseFloat(v.LONGITUD);
      if (!isNaN(lat) && !isNaN(lng)) {
        const key = `${v.DISTRITO}`;
        if (!spatialMap[key]) {
          spatialMap[key] = { lat, lng, count: 0, district: v.DISTRITO };
        }
        spatialMap[key].count += 1;
      }
    });
    const spatialData = Object.values(spatialMap);

    const infractionTypes = Object.entries(infractionCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);

    const provinceData = Object.entries(provinceCounts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    return {
      totalViolations,
      uniqueInfractors,
      mostCommonInfraction,
      topProvince,
      temporalData,
      spatialData,
      infractionTypes,
      provinceData
    };
  }, [data]);

  const resetData = () => {
    setData([]);
    setError(null);
  };

  if (data.length === 0) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-slate-50">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-xl w-full bg-white rounded-2xl shadow-xl p-8 border border-slate-200"
        >
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4">
              <Upload size={32} />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mb-2">Dashboard de Infracciones San Martín</h1>
            <p className="text-slate-500">Sube tu archivo CSV para generar un análisis interactivo de las infracciones de tránsito.</p>
          </div>

          <label className="group relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-50 hover:border-blue-400 transition-all">
            <div className="flex flex-col items-center justify-center pt-5 pb-6">
              <FileText className="w-12 h-12 text-slate-400 group-hover:text-blue-500 mb-4 transition-colors" />
              <p className="mb-2 text-sm text-slate-700">
                <span className="font-semibold">Haz clic para subir</span> o arrastra y suelta
              </p>
              <p className="text-xs text-slate-500 uppercase tracking-wider">CSV (Máx. 50MB)</p>
            </div>
            <input type="file" className="hidden" accept=".csv" onChange={handleFileUpload} disabled={isParsing} />
            {isParsing && (
              <div className="absolute inset-0 bg-white/80 flex items-center justify-center rounded-xl">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              </div>
            )}
          </label>

          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3"
            >
              <AlertTriangle className="text-red-500 shrink-0" size={20} />
              <p className="text-sm text-red-700">{error}</p>
            </motion.div>
          )}

          <div className="mt-8 pt-6 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
              <Info size={16} className="text-blue-500" />
              Columnas Requeridas
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {['ID_REGISTRO', 'FECHA', 'PROVINCIA', 'D_INFRACCION', 'LATITUD', 'LONGITUD'].map(col => (
                <div key={col} className="text-xs bg-slate-100 text-slate-600 px-2 py-1 rounded border border-slate-200">
                  {col}
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 text-white rounded-lg flex items-center justify-center">
              <LayoutDashboard size={24} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900 leading-tight">San Martín Tránsito</h1>
              <p className="text-xs text-slate-500 font-medium uppercase tracking-wider">Dashboard de Infracciones</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={resetData}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 size={18} />
              <span>Limpiar Datos</span>
            </button>
            <div className="h-8 w-px bg-slate-200"></div>
            <div className="flex items-center gap-2 bg-slate-100 px-3 py-1.5 rounded-full">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-xs font-bold text-slate-700">{data.length.toLocaleString()} Registros</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 flex flex-col gap-6">
        {/* Navigation Tabs */}
        <nav className="flex flex-wrap gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-sm w-fit">
          {[
            { id: 'all', label: 'Vista Completa', icon: LayoutDashboard },
            { id: 'overview', label: 'Resumen', icon: Info },
            { id: 'spatial', label: 'Mapa Regional', icon: MapIcon },
            { id: 'stats', label: 'Estadísticas', icon: BarChart3 },
            { id: 'table', label: 'Registros', icon: FileText },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={cn(
                "flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all",
                activeTab === tab.id 
                  ? "bg-blue-600 text-white shadow-md" 
                  : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <tab.icon size={18} />
              {tab.label}
            </button>
          ))}
        </nav>

        {/* Dashboard Content */}
        <div className="flex-1 space-y-8">
          <AnimatePresence mode="wait">
            {(activeTab === 'all' || activeTab === 'overview') && (
              <motion.div 
                key="overview-section"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <StatCard 
                    title="Total Infracciones" 
                    value={stats?.totalViolations.toLocaleString() || '0'} 
                    icon={<AlertTriangle className="text-blue-600" />}
                    description="Registros procesados"
                  />
                  <StatCard 
                    title="Infractores Únicos" 
                    value={stats?.uniqueInfractors.toLocaleString() || '0'} 
                    icon={<Users className="text-emerald-600" />}
                    description="DNI/Personas distintas"
                  />
                  <StatCard 
                    title="Provincia Crítica" 
                    value={stats?.topProvince || '-'} 
                    icon={<MapPin className="text-amber-600" />}
                    description="Mayor incidencia"
                  />
                  <StatCard 
                    title="Infracción Común" 
                    value={stats?.mostCommonInfraction.split(' ')[0] + '...' || '-'} 
                    icon={<FileText className="text-purple-600" />}
                    description={stats?.mostCommonInfraction}
                  />
                </div>

                {activeTab === 'all' && (
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
                        <Calendar size={20} className="text-blue-500" />
                        Tendencia Temporal
                      </h3>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={stats?.temporalData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis dataKey="date" hide />
                            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                            <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                            <Line type="monotone" dataKey="count" stroke="#3b82f6" strokeWidth={3} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <h3 className="text-lg font-bold text-slate-900 mb-6">Provincias</h3>
                      <div className="h-[300px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie data={stats?.provinceData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                              {stats?.provinceData.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {(activeTab === 'all' || activeTab === 'spatial') && (
              <motion.div 
                key="spatial-section"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm h-[600px] flex flex-col"
              >
                <div className="p-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Distribución Geográfica</h2>
                    <p className="text-sm text-slate-500">Incidentes por distrito en San Martín.</p>
                  </div>
                </div>
                <div className="flex-1 relative rounded-xl overflow-hidden border border-slate-100">
                  <MapContainer center={[-6.485, -76.375]} zoom={8} scrollWheelZoom={true}>
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                    {stats?.spatialData.map((point, idx) => (
                      <CircleMarker key={idx} center={[point.lat, point.lng]} radius={Math.max(5, Math.min(20, point.count / 2))} fillColor="#3b82f6" color="#1d4ed8" weight={1} fillOpacity={0.6}>
                        <Popup>
                          <div className="p-1">
                            <h4 className="font-bold text-slate-900">{point.district}</h4>
                            <p className="text-sm text-slate-600">{point.count} Infracciones</p>
                          </div>
                        </Popup>
                      </CircleMarker>
                    ))}
                  </MapContainer>
                </div>
              </motion.div>
            )}

            {(activeTab === 'all' || activeTab === 'stats') && (
              <motion.div 
                key="stats-section"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-6"
              >
                <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-slate-900">Top 10 Tipos de Infracción</h3>
                    <div className="px-3 py-1 bg-purple-50 text-purple-600 text-xs font-bold rounded-full uppercase tracking-wider">Ranking</div>
                  </div>
                  <div className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart 
                        layout="vertical" 
                        data={stats?.infractionTypes}
                        margin={{ left: 20, right: 40 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                        <XAxis type="number" hide />
                        <YAxis 
                          dataKey="name" 
                          type="category" 
                          axisLine={false} 
                          tickLine={false} 
                          width={120} 
                          tick={(props) => {
                            const { x, y, payload } = props;
                            return (
                              <g transform={`translate(${x},${y})`}>
                                <text x={-10} y={0} dy={4} textAnchor="end" fill="#64748b" fontSize={10} fontWeight={500}>
                                  {payload.value.length > 20 ? `${payload.value.substring(0, 20)}...` : payload.value}
                                </text>
                              </g>
                            );
                          }}
                        />
                        <Tooltip 
                          cursor={{ fill: '#f8fafc' }}
                          contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                        />
                        <Bar 
                          dataKey="value" 
                          radius={[0, 10, 10, 0]} 
                          barSize={20}
                        >
                          {stats?.infractionTypes.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white p-8 rounded-2xl border border-slate-200 shadow-sm">
                  <h3 className="text-xl font-bold text-slate-900 mb-6">Infracciones por Provincia</h3>
                  <div className="h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats?.provinceData}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                        <Tooltip contentStyle={{ borderRadius: '12px', border: 'none' }} />
                        <Bar dataKey="value" fill="#10b981" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </motion.div>
            )}

            {(activeTab === 'all' || activeTab === 'table') && (
              <motion.div 
                key="table-section"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
              >
                <div className="p-6 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900">Registros de Infracciones</h2>
                    <p className="text-sm text-slate-500">Mostrando los primeros 100 registros.</p>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-100">
                        <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-widest">ID</th>
                        <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Acta</th>
                        <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Fecha/Hora</th>
                        <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Provincia</th>
                        <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Distrito</th>
                        <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-widest">Infracción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.slice(0, 100).map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                          <td className="p-4 text-sm font-medium text-slate-900">{row.ID_REGISTRO}</td>
                          <td className="p-4 text-sm text-slate-600 font-mono">{row.ACTA}</td>
                          <td className="p-4 text-sm text-slate-600">
                            <div className="flex flex-col">
                              <span>{row.FECHA}</span>
                              <span className="text-xs text-slate-400">{row.HORA_INFRACCION}</span>
                            </div>
                          </td>
                          <td className="p-4 text-sm text-slate-600">{row.PROVINCIA}</td>
                          <td className="p-4 text-sm text-slate-600">{row.DISTRITO}</td>
                          <td className="p-4 text-sm text-slate-600 max-w-xs truncate" title={row.D_INFRACCION}>
                            {row.D_INFRACCION}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 p-6 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-slate-500">
            &copy; 2026 Sistema de Análisis de Tránsito - Región San Martín
          </p>
          <div className="flex items-center gap-6">
            <a href="#" className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-colors uppercase tracking-widest">Documentación</a>
            <a href="#" className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-colors uppercase tracking-widest">Privacidad</a>
            <a href="#" className="text-xs font-bold text-slate-400 hover:text-blue-600 transition-colors uppercase tracking-widest">Soporte</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function StatCard({ title, value, icon, description }: { title: string, value: string, icon: React.ReactNode, description?: string }) {
  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
          {icon}
        </div>
        <ChevronRight size={16} className="text-slate-300" />
      </div>
      <h4 className="text-sm font-semibold text-slate-500 mb-1">{title}</h4>
      <div className="text-2xl font-black text-slate-900 tracking-tight mb-1">{value}</div>
      {description && <p className="text-xs text-slate-400 font-medium truncate">{description}</p>}
    </div>
  );
}
