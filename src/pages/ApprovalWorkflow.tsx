import { useState } from 'react'
import { motion } from 'framer-motion'
import { MOCK_DB } from '../data/mock-db'
import { formatInr, categoryLabel } from '../lib/utils'
import { CheckCircle2, XCircle, Clock, Eye, ChevronRight, MessageSquare, Sparkles, Loader2 } from 'lucide-react'
import { askGemini } from '../lib/gemini'

const STAGES = ['AI-Generated', 'Engineer-Reviewed', 'Supervisor-Approved', 'Deployment-Scheduled'] as const

export default function ApprovalWorkflow() {
  const { proposals } = MOCK_DB

  const [workflowState, setWorkflowState] = useState(() =>
    proposals.map((p, i) => ({
      ...p,
      currentStage: i < 2 ? 3 : i < 4 ? 2 : i < 7 ? 1 : 0,
      reviewerNotes: i < 2 ? 'All parameters verified. Grid impact within limits.' : i < 4 ? 'Feeder headroom confirmed by field team.' : '',
      lastUpdated: new Date(Date.now() - Math.random() * 7 * 86400000),
    }))
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [noteInput, setNoteInput] = useState('')
  const selected = workflowState.find(w => w.id === selectedId)

  const [aiRationales, setAiRationales] = useState<Record<string, string>>({})
  const [loadingAi, setLoadingAi] = useState<Record<string, boolean>>({})

  async function generateAiRationale(proposal: any) {
    if (aiRationales[proposal.id]) return
    setLoadingAi(prev => ({ ...prev, [proposal.id]: true }))
    try {
      const prompt = `Write a professional 1-paragraph technical rationale for selecting the EV charging site at ${proposal.pincode.area} (pincode: ${proposal.pincode.pincode}), Indore. Composite Site Score: ${(proposal.siteScore * 100).toFixed(0)}%. V2G score: ${(proposal.v2gPotentialScore * 100).toFixed(0)}%. Payback period: ${proposal.paybackMonths} months. Keep it compact and suitable for an MPPKVVCL (Indore Discom) supervisor reviewing it.`
      const explanation = await askGemini(prompt)
      setAiRationales(prev => ({ ...prev, [proposal.id]: explanation }))
    } catch (e) {
      setAiRationales(prev => ({ ...prev, [proposal.id]: 'Failed to generate AI analysis.' }))
    } finally {
      setLoadingAi(prev => ({ ...prev, [proposal.id]: false }))
    }
  }

  function advanceStage(id: string) {
    setWorkflowState(prev => prev.map(w =>
      w.id === id && w.currentStage < 3 ? { ...w, currentStage: w.currentStage + 1, lastUpdated: new Date(), reviewerNotes: noteInput || w.reviewerNotes } : w
    ))
    setNoteInput('')
  }

  function rejectProposal(id: string) {
    setWorkflowState(prev => prev.map(w =>
      w.id === id ? { ...w, status: 'REJECTED', reviewerNotes: noteInput || 'Rejected by reviewer', lastUpdated: new Date() } : w
    ))
    setNoteInput('')
  }

  const stageCounts = [0, 0, 0, 0]
  workflowState.forEach(w => { if (w.status !== 'REJECTED') stageCounts[w.currentStage]++ })

  const container = { hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }
  const item = { hidden: { opacity: 0, y: 15 }, show: { opacity: 1, y: 0 } }

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="space-y-8 bg-white text-slate-900 pb-16">
      <motion.div variants={item} className="pb-6 border-b border-slate-200">
        <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold uppercase tracking-wider mb-2 inline-block">
          Discom Administrative Pipeline
        </span>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight font-space">Four-Stage Approval Workflow</h1>
        <p className="text-slate-600 text-sm mt-1">Track every proposal from AI generation to engineering sign-off and deployment</p>
      </motion.div>

      {/* Pipeline visualization */}
      <motion.div variants={item} className="rounded-3xl p-6 sm:p-8 bg-slate-50 border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between">
          {STAGES.map((stage, i) => (
            <div key={stage} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg font-extrabold border-2 font-space ${
                  i === 0 ? 'border-blue-300 bg-blue-50 text-blue-700' : 
                  i === 1 ? 'border-amber-300 bg-amber-50 text-amber-700' : 
                  i === 2 ? 'border-emerald-300 bg-emerald-50 text-emerald-700' : 
                  'border-purple-300 bg-purple-50 text-purple-700'
                }`}>
                  {stageCounts[i]}
                </div>
                <div className="text-xs text-slate-600 mt-2 text-center font-bold">{stage}</div>
              </div>
              {i < 3 && <ChevronRight size={18} className="text-slate-300 mx-1 shrink-0" />}
            </div>
          ))}
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Proposals list */}
        <motion.div variants={item} className="lg:col-span-2 space-y-3">
          {workflowState.map(w => (
            <div
              key={w.id}
              onClick={() => setSelectedId(w.id)}
              className={`p-5 rounded-3xl border transition-all cursor-pointer bg-white ${
                selectedId === w.id 
                  ? 'border-emerald-500 shadow-md ring-1 ring-emerald-500' 
                  : 'border-slate-200 hover:border-slate-300 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-1.5">
                    <h3 className="font-extrabold text-slate-900 text-sm truncate">{w.pincode.area}</h3>
                    <span className="text-xs text-slate-400 font-mono font-medium">{w.pincode.pincode}</span>
                    {w.status === 'REJECTED' ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-700 border border-red-200">Rejected</span>
                    ) : (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        w.currentStage === 3 ? 'bg-purple-50 text-purple-700 border border-purple-200' : 
                        w.currentStage === 2 ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 
                        w.currentStage === 1 ? 'bg-amber-50 text-amber-700 border border-amber-200' : 
                        'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}>
                        {STAGES[w.currentStage]}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 font-medium">
                    Score: <strong className="text-emerald-700">{(w.siteScore * 100).toFixed(0)}%</strong> · {categoryLabel(w.category)} · {formatInr(w.estimatedRevenueInrPerMonth)}/mo
                  </div>
                </div>
                <div className="flex items-center gap-1.5 ml-4">
                  {STAGES.map((_, si) => (
                    <div key={si} className={`w-2.5 h-2.5 rounded-full ${w.status === 'REJECTED' ? 'bg-red-400' : si <= w.currentStage ? 'bg-emerald-600' : 'bg-slate-200'}`} />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </motion.div>

        {/* Detail panel */}
        <motion.div variants={item} className="p-6 rounded-3xl bg-slate-50 border border-slate-200 shadow-sm sticky top-8 self-start space-y-5">
          {selected ? (
            <div className="space-y-5">
              <div>
                <h3 className="font-extrabold text-slate-900 text-lg">{selected.pincode.area}</h3>
                <span className="text-xs text-slate-500 font-mono">Pincode: {selected.pincode.pincode}</span>
              </div>

              <div className="space-y-2.5 text-xs bg-white p-4 rounded-2xl border border-slate-200 shadow-sm font-medium">
                <div className="flex justify-between"><span className="text-slate-500">Category</span><span className="text-slate-900 font-bold">{categoryLabel(selected.category)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Score</span><span className="text-emerald-700 font-extrabold">{(selected.siteScore * 100).toFixed(0)}%</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Monthly Revenue</span><span className="text-slate-900 font-bold">{formatInr(selected.estimatedRevenueInrPerMonth)}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Payback</span><span className="text-slate-900 font-bold">{selected.paybackMonths} months</span></div>
                <div className="flex justify-between"><span className="text-slate-500">V2G Revenue</span><span className="text-purple-700 font-bold">{formatInr(selected.annualV2gRevenueInr)}/yr</span></div>
              </div>

              {/* Stage progress */}
              <div className="space-y-2">
                <div className="text-xs text-slate-600 font-bold uppercase tracking-wider">Approval Progress</div>
                {STAGES.map((stage, i) => (
                  <div key={stage} className="flex items-center gap-3">
                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                      selected.status === 'REJECTED' ? 'bg-red-100 text-red-700' : 
                      i <= selected.currentStage ? 'bg-emerald-100 text-emerald-800 font-bold' : 
                      'bg-slate-200 text-slate-500'
                    }`}>
                      {i <= selected.currentStage ? '✓' : i + 1}
                    </div>
                    <span className={`text-xs ${i <= selected.currentStage ? 'text-slate-900 font-bold' : 'text-slate-500'}`}>{stage}</span>
                  </div>
                ))}
              </div>

              {/* AI Analysis for Approval Panel */}
              <div className="space-y-2">
                <button
                  onClick={() => generateAiRationale(selected)}
                  disabled={loadingAi[selected.id]}
                  className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold rounded-xl border border-emerald-200 transition-all flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Sparkles size={13} className="text-emerald-600" />
                  {loadingAi[selected.id] ? 'Generating...' : aiRationales[selected.id] ? 'AI Site Analysis Ready' : 'AI Site Analysis'}
                </button>

                {aiRationales[selected.id] && (
                  <div className="p-3.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-700 leading-relaxed shadow-sm">
                    {aiRationales[selected.id]}
                  </div>
                )}
              </div>

              {/* Reviewer Note */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">Reviewer Feedback</label>
                <textarea
                  value={noteInput}
                  onChange={e => setNoteInput(e.target.value)}
                  placeholder="Enter approval conditions or field notes..."
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-500 shadow-sm"
                  rows={2}
                />
              </div>

              {/* Actions */}
              {selected.status !== 'REJECTED' && selected.currentStage < 3 && (
                <div className="flex gap-2">
                  <button
                    onClick={() => advanceStage(selected.id)}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 size={14} /> Advance Stage
                  </button>
                  <button
                    onClick={() => rejectProposal(selected.id)}
                    className="py-2.5 px-3 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition-all"
                  >
                    <XCircle size={14} />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500 font-medium">
              Select a proposal on the left to view stage history and approve.
            </div>
          )}
        </motion.div>
      </div>
    </motion.div>
  )
}
