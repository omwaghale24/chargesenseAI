import { useState, useEffect } from 'react';
import { Car, CheckCircle2, Lock, Save, Search, User } from 'lucide-react';
import {
  EvModelRecord,
  getDriverProfile,
  searchEvModels,
  updateDriverProfile,
} from '../services/apiService';
import { useAuth } from '../context/AuthContext';

export default function DriverProfile() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [numberPlate, setNumberPlate] = useState('');
  const [chargerRequirement, setChargerRequirement] = useState('CCS2');
  const [ward, setWard] = useState('Old Palasia, Indore');
  const [selectedEvModelId, setSelectedEvModelId] = useState('');
  const [selectedEvLabel, setSelectedEvLabel] = useState(user?.vehicleModel || '');

  const [evSearch, setEvSearch] = useState('');
  const [evModels, setEvModels] = useState<EvModelRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    getDriverProfile()
      .then((profile) => {
        if (profile) {
          setName(profile.name || '');
          setEmail(profile.email || '');
          setNumberPlate(profile.numberPlate || '');
          setChargerRequirement(profile.chargerRequirement || 'CCS2');
          setWard(profile.ward || 'Old Palasia, Indore');
          setSelectedEvModelId(profile.selectedEvModelId || '');
          setSelectedEvLabel(profile.vehicleModel || '');
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    searchEvModels({ q: evSearch, limit: 30 }).then((res) => {
      setEvModels(res.items);
    });
  }, [evSearch]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const selectedModel = evModels.find(
        (m) => (m._id || m.brandModelKey) === selectedEvModelId
      );
      await updateDriverProfile({
        name,
        selectedEvModelId,
        vehicleBrand: selectedModel?.brand,
        vehicleModel: selectedModel
          ? `${selectedModel.brand} ${selectedModel.model}`
          : selectedEvLabel,
        numberPlate,
        chargerRequirement,
        ward,
      });
      setSavedMsg('Driver profile and vehicle preferences saved to MongoDB.');
    } catch {
      setSavedMsg('Unable to save profile right now. Please sign in and retry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 font-space flex items-center gap-2">
          <User className="w-6 h-6 text-emerald-600" />
          Account
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your account details, selected EV model, and charging preferences.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
              Email Address <Lock className="w-3 h-3 text-slate-400" />
              <span className="text-[10px] font-normal text-slate-400">(Immutable)</span>
            </label>
            <input
              value={email}
              disabled
              readOnly
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Vehicle Number Plate
            </label>
            <input
              value={numberPlate}
              onChange={(e) => setNumberPlate(e.target.value.toUpperCase())}
              placeholder="e.g. MP09EV1234"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 uppercase"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Charger Requirement
            </label>
            <select
              value={chargerRequirement}
              onChange={(e) => setChargerRequirement(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white"
            >
              <option value="CCS2">CCS-2 DC Fast</option>
              <option value="Type-2">Type-2 AC</option>
              <option value="Bharat DC-001">Bharat DC-001</option>
              <option value="Any">Any Compatible</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-bold text-slate-700 mb-1">Ward / Area</label>
            <input
              value={ward}
              onChange={(e) => setWard(e.target.value)}
              placeholder="e.g. Vijay Nagar / Scheme 54"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300"
            />
          </div>
        </div>

        {/* Database-backed EV Model Selector */}
        <div className="pt-4 border-t border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Car className="w-4 h-4 text-emerald-600" />
                Select Your EV Model (from MongoDB `ev_models`)
              </h2>
              {selectedEvLabel && (
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  Current selection: {selectedEvLabel}
                </p>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={evSearch}
                onChange={(e) => setEvSearch(e.target.value)}
                placeholder="Search brand or model..."
                className="pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 w-full sm:w-64"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 max-h-[128px] overflow-y-auto pr-1">
            {[...evModels]
              .sort((a, b) => {
                const aId = a._id || a.brandModelKey;
                const bId = b._id || b.brandModelKey;
                const aSel = selectedEvModelId === aId || selectedEvLabel === `${a.brand} ${a.model}`;
                const bSel = selectedEvModelId === bId || selectedEvLabel === `${b.brand} ${b.model}`;
                if (aSel && !bSel) return -1;
                if (!aSel && bSel) return 1;
                return 0;
              })
              .map((ev) => {
              const id = ev._id || ev.brandModelKey;
              const isSelected = selectedEvModelId === id || selectedEvLabel === `${ev.brand} ${ev.model}`;
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => {
                    setSelectedEvModelId(id);
                    setSelectedEvLabel(`${ev.brand} ${ev.model}`);
                  }}
                  className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/80 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      {ev.brand} {ev.model}
                    </span>
                    {isSelected && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1 space-y-0.5">
                    <div>
                      Battery: {ev.battery != null ? `${ev.battery} kWh` : 'N/A'} · Range:{' '}
                      {ev.range != null ? `${ev.range} km` : 'N/A'}
                    </div>
                    <div>
                      Power: {ev.power != null ? `${ev.power} bhp` : 'N/A'} · Price:{' '}
                      {ev.price != null ? `₹${ev.price}L` : 'N/A'}
                    </div>
                    <div className="text-[10px] text-amber-700">
                      Type/Connector: {ev.vehicleType || 'Not specified in source dataset'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {savedMsg && (
          <div className="text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-4 py-2.5 rounded-xl">
            {savedMsg}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Saving...' : 'Save Profile'}
        </button>
      </form>
    </div>
  );
}
