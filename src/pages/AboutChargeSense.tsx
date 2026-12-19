import { Zap, Network } from 'lucide-react'

export function AboutChargeSense() {
  return (
    <div className="min-h-screen bg-white text-slate-900 pb-20">
      {/* Hero */}
      <div className="border-b border-slate-200 bg-slate-50 py-16 px-4">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold uppercase tracking-wider">
            <Zap className="w-3.5 h-3.5 text-emerald-600" />
            India’s Next-Gen EV Grid Intelligence Platform
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 tracking-tight font-space">
            Powering Sustainable EV Mobility with Deep AI & Grid Synergy
          </h1>
          <p className="text-slate-600 text-sm sm:text-base max-w-3xl mx-auto leading-relaxed">
            ChargeSense AI bridges the gap between electric vehicle drivers, charging point operators (CPOs), and power distribution utilities (MPPKVVCL) to enable zero-blackout smart EV growth in Madhya Pradesh.
          </p>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 space-y-16">
        {/* Core Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-8 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-6">
                <Zap className="w-6 h-6 text-emerald-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 font-space">AI Dynamic Scheduling</h3>
              <p className="text-slate-600 text-xs sm:text-sm mt-3 leading-relaxed">
                Physics-Informed Neural Networks (PINN) and Reinforcement Learning (SAC/DQN) algorithms forecast transformer strain and distribute charging loads away from peak hours.
              </p>
            </div>
            <span className="text-xs text-emerald-700 font-bold mt-6">45% Peak Load Reduction</span>
          </div>

          <div className="p-8 rounded-3xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center mb-6">
                <Network className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 font-space">GNN Station Placement</h3>
              <p className="text-slate-600 text-xs sm:text-sm mt-3 leading-relaxed">
                Graph Neural Networks optimize EV charging station locations across urban grid topologies, balancing high traffic catchment with transformer headroom safety.
              </p>
            </div>
            <span className="text-xs text-purple-700 font-bold mt-6">Zero Feeder Overloads</span>
          </div>
        </div>

        {/* Partnership Card */}
        <div className="p-8 sm:p-12 rounded-3xl bg-slate-900 text-white flex flex-col lg:flex-row items-center justify-between gap-8 shadow-xl">
          <div className="space-y-4 max-w-2xl">
            <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold uppercase tracking-wider">
              National Clean Energy & MP Smart Grid Initiative
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-space text-white">
              Deployed in Collaboration with MPPKVVCL & Indore Smart City
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              ChargeSense AI serves 18 public and semi-private charging hubs across Indore, Vijay Nagar, Palasia, Super Corridor, and the Indore-Bhopal Highway corridor.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 w-full lg:w-auto">
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-center">
              <div className="text-2xl font-bold text-emerald-400 font-mono">18+</div>
              <div className="text-xs text-slate-400 mt-1">Active Hubs</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-center">
              <div className="text-2xl font-bold text-cyan-400 font-mono">25k+</div>
              <div className="text-xs text-slate-400 mt-1">EV Drivers</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-center">
              <div className="text-2xl font-bold text-amber-400 font-mono">3.8 MW</div>
              <div className="text-xs text-slate-400 mt-1">Peak Shifted</div>
            </div>
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-center">
              <div className="text-2xl font-bold text-teal-400 font-mono">99.8%</div>
              <div className="text-xs text-slate-400 mt-1">Grid Uptime</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
