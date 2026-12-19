import { useState, useEffect } from 'react';
import {
  Building2,
  CheckCircle2,
  Cpu,
  MapPin,
  PlusCircle,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  getGnnRecommendations,
  getStations,
  registerStationInDb,
} from '../services/apiService';
import { useAuth } from '../context/AuthContext';

export default function ManagerAddStation() {
  const { user, role, openLoginModal } = useAuth();
  const [mode, setMode] = useState<'existing' | 'new'>('existing');
  const [searchQ, setSearchQ] = useState('');
  const [importedStations, setImportedStations] = useState<any[]>([]);
  const [selectedExisting, setSelectedExisting] = useState<any | null>(null);

  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [selectedRec, setSelectedRec] = useState<any | null>(null);

  const [form, setForm] = useState({
    name: '',
    operator: 'MPPKVVCL Partner Hub',
    state: 'Madhya Pradesh',
    city: 'Indore',
    address: '',
    latitude: '22.7533',
    longitude: '75.8937',
    powerKw: '60',
    totalChargers: '4',
    minPricePerKwh: '10',
    openingTime: '06:00',
    closingTime: '23:00',
    imageUrl: '',
    connectorType: 'CCS2',
    stationUsername: '',
    stationPassword: '',
  });

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    getStations({ isRegistered: false, q: searchQ.trim() || undefined, limit: 40 }).then((rows) => {
      if (Array.isArray(rows)) setImportedStations(rows);
    });
  }, [searchQ]);

  useEffect(() => {
    getGnnRecommendations().then((recs) => {
      if (Array.isArray(recs)) setRecommendations(recs);
    });
  }, []);

  const handleSelectExisting = (st: any) => {
    setSelectedExisting(st);
    setForm((prev) => ({
      ...prev,
      name: st.name || prev.name,
      state: st.state || prev.state,
      city: st.city || prev.city,
      address: st.address || prev.address,
      latitude: st.latitude != null ? String(st.latitude) : prev.latitude,
      longitude: st.longitude != null ? String(st.longitude) : prev.longitude,
    }));
  };

  const handleApplyRecommendation = (rec: any) => {
    setForm((prev) => ({
      ...prev,
      name: `${rec.locationName} Smart Hub`,
      city: 'Indore',
      state: 'Madhya Pradesh',
      address: `${rec.ward} · ${rec.substationNode}`,
      latitude: String(rec.latitude),
      longitude: String(rec.longitude),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isManager = user && role === 'station_manager';
    if (!isManager && (!form.stationPassword || form.stationPassword.length < 6)) {
      setStatusMsg({
        type: 'err',
        text: 'Please enter a Station Login Password (minimum 6 characters).',
      });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const payload = {
        ...(mode === 'existing' && selectedExisting ? { existingStationId: selectedExisting.id } : {}),
        name: form.name,
        operator: form.operator,
        state: form.state,
        city: form.city,
        address: form.address,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        powerKw: Number(form.powerKw),
        totalChargers: Number(form.totalChargers),
        minPricePerKwh: Number(form.minPricePerKwh),
        openingTime: form.openingTime,
        closingTime: form.closingTime,
        imageUrl: form.imageUrl || undefined,
        connectorType: form.connectorType,
        stationUsername: form.stationUsername.trim() || undefined,
        stationPassword: form.stationPassword || undefined,
      };
      const saved = await registerStationInDb(payload);
      setStatusMsg({
        type: 'ok',
        text: `Station "${saved.name}" registered (${saved.totalChargers} chargers @ ${saved.powerKw} kW, min ₹${saved.minPricePerKwh}/kWh). Login username: ${saved.stationUsername || saved.id}`,
      });
      if (mode === 'existing') {
        setImportedStations((prev) => prev.filter((s) => s.id !== saved.id));
        setSelectedExisting(null);
      }
    } catch (err: any) {
      setStatusMsg({
        type: 'err',
        text: err?.response?.data?.message || 'Failed to register station. Verify manager authentication.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-space flex items-center gap-2">
          <Building2 className="w-6 h-6 text-purple-600" />
          Add or Register Charging Station
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Claim and configure an existing imported station without duplicating records, or establish a new site using GNN recommendations.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setMode('existing')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
            mode === 'existing'
              ? 'bg-purple-600 text-white border-purple-600'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          Register Existing Imported Station
        </button>
        <button
          type="button"
          onClick={() => setMode('new')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5 ${
            mode === 'new'
              ? 'bg-purple-600 text-white border-purple-600'
              : 'bg-white text-slate-700 border-slate-200'
          }`}
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Add a New Station (with GNN Sites)
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left column: Existing stations OR GNN recommendations */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          {mode === 'existing' ? (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Unregistered Directory Stations</h2>
                <span className="text-[11px] text-slate-500">{importedStations.length} shown</span>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search city, name, or state..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300"
                />
              </div>
              <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                {importedStations.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => handleSelectExisting(st)}
                    className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                      selectedExisting?.id === st.id
                        ? 'border-purple-500 bg-purple-50/70'
                        : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                    }`}
                  >
                    <div className="text-xs font-bold text-slate-900">{st.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {st.city}, {st.state}
                    </div>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" />
                  GNN Candidate Locations
                </h2>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Select a location to view “Why to establish a station” or pre-fill coordinates.
                </p>
              </div>
              <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
                {recommendations.map((rec) => (
                  <div
                    key={rec.recommendationId}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">{rec.locationName}</span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                        {rec.suitabilityScore}/100
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {rec.substationNode} · {rec.ward}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedRec(rec)}
                        className="text-[11px] font-bold text-purple-700 hover:underline cursor-pointer"
                      >
                        Why to establish a station
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApplyRecommendation(rec)}
                        className="ml-auto px-2.5 py-1 rounded-lg bg-purple-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Use Location
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Right column: Registration / Creation Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 text-xs"
        >
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600" />
            {mode === 'existing'
              ? selectedExisting
                ? `Registering: ${selectedExisting.name}`
                : 'Select an Imported Station on the Left'
              : 'New Station Configuration'}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="font-bold text-slate-700 block mb-1">Station Name</label>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Operator</label>
              <input
                value={form.operator}
                onChange={(e) => setForm({ ...form, operator: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">City</label>
              <input
                required
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">State</label>
              <input
                required
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Address</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Latitude</label>
              <input
                type="number"
                step="any"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Longitude</label>
              <input
                type="number"
                step="any"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Charger Power (kW)</label>
              <input
                type="number"
                min="3.3"
                step="0.1"
                required
                value={form.powerKw}
                onChange={(e) => setForm({ ...form, powerKw: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Charger Quantity</label>
              <input
                type="number"
                min="1"
                max="32"
                required
                value={form.totalChargers}
                onChange={(e) => setForm({ ...form, totalChargers: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Minimum Price (₹/kWh)</label>
              <input
                type="number"
                min="4"
                step="0.5"
                required
                value={form.minPricePerKwh}
                onChange={(e) => setForm({ ...form, minPricePerKwh: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Connector Type</label>
              <select
                value={form.connectorType}
                onChange={(e) => setForm({ ...form, connectorType: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
              >
                <option value="CCS2">CCS-2</option>
                <option value="Type-2">Type-2</option>
                <option value="Bharat DC-001">Bharat DC-001</option>
              </select>
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Opening Time</label>
              <input
                type="time"
                value={form.openingTime}
                onChange={(e) => setForm({ ...form, openingTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Closing Time</label>
              <input
                type="time"
                value={form.closingTime}
                onChange={(e) => setForm({ ...form, closingTime: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-bold text-slate-700 block mb-1">Station Image URL</label>
              <input
                value={form.imageUrl}
                onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Station Login Username</label>
              <input
                value={form.stationUsername}
                onChange={(e) => setForm({ ...form, stationUsername: e.target.value })}
                placeholder="e.g. vijaynagar_hub"
                required={!user || role !== 'station_manager'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div>
              <label className="font-bold text-slate-700 block mb-1">Station Login Password</label>
              <input
                type="password"
                minLength={6}
                value={form.stationPassword}
                onChange={(e) => setForm({ ...form, stationPassword: e.target.value })}
                placeholder="Minimum 6 characters"
                required={!user || role !== 'station_manager'}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          {statusMsg && (
            <div
              className={`p-3 rounded-xl border font-semibold ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || (mode === 'existing' && !selectedExisting)}
            className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold cursor-pointer disabled:opacity-50"
          >
            {saving
              ? 'Saving Station & Chargers...'
              : mode === 'existing'
                ? 'Register Selected Station'
                : 'Create & Register New Station'}
          </button>
        </form>
      </div>

      {/* GNN "Why to establish a station" Modal */}
      {selectedRec && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase text-purple-600">
                  Why to establish a station
                </div>
                <h3 className="text-lg font-bold text-slate-900">{selectedRec.locationName}</h3>
              </div>
              <button
                onClick={() => setSelectedRec(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 text-xs space-y-1.5">
              <div className="font-bold text-purple-900 flex items-center gap-1.5">
                <Cpu className="w-4 h-4" /> {selectedRec.modelVersion} · Score {selectedRec.suitabilityScore}/100 ({selectedRec.suitabilityStatus})
              </div>
              <p className="text-purple-900/90">{selectedRec.rationale}</p>
            </div>

            <div className="text-xs space-y-2 text-slate-700">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold">Estimated Cost:</span> ₹
                {Math.round(selectedRec.estimatedCostInr / 100000).toFixed(1)} Lakhs
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="font-bold">Grid Connections:</span> {selectedRec.gridConnections}
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{selectedRec.availabilityNotes}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
