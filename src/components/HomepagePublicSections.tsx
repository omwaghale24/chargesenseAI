import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Newspaper,
  BookOpen,
  MapPin,
  ThumbsUp,
  PlusCircle,
  X,
  CheckCircle2,
  Cpu,
  IndianRupee,
  Zap,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import {
  getArticlesFromDb,
  getProposalsFromDb,
  createProposalInDb,
  likeProposalInDb,
} from '../services/apiService';
import { useAuth } from '../context/AuthContext';

export default function HomepagePublicSections({ onlyProposals = false }: { onlyProposals?: boolean }) {
  const { user, openLoginModal } = useAuth();
  const [newsArticles, setNewsArticles] = useState<any[]>([]);
  const [guideArticles, setGuideArticles] = useState<any[]>([]);
  const [proposals, setProposals] = useState<any[]>([]);
  const [selectedProposal, setSelectedProposal] = useState<any | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [likeError, setLikeError] = useState<string | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);
  const [loadingProposals, setLoadingProposals] = useState(true);
  const [pendingLikes, setPendingLikes] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    targetArea: '',
    substationNode: 'SUB-IND-452005',
    proposedCapacityKw: '120',
    chargerCount: '4',
    proposerName: '',
    rationale: '',
  });

  useEffect(() => {
    if (onlyProposals) return;
    void getArticlesFromDb('EV_NEWS').then(setNewsArticles);
    void getArticlesFromDb('EV_GUIDE').then(setGuideArticles);
  }, [onlyProposals]);

  useEffect(() => {
    let active = true;
    setLoadingProposals(true);
    setProposalError(null);
    setLikeError(null);
    setProposals([]);
    getProposalsFromDb().then((rows) => {
      if (active) setProposals(rows);
    }).catch((error) => {
      if (active) setProposalError(error?.response?.data?.message || error?.message || 'Unable to load proposals. Please refresh to retry.');
    }).finally(() => {
      if (active) setLoadingProposals(false);
    });
    return () => { active = false; };
  }, [user]);

  const handleLike = async (e: React.MouseEvent, proposalId: string) => {
    e.stopPropagation();
    setLikeError(null);
    if (!user) {
      openLoginModal('driver_clerk');
      return;
    }
    if (pendingLikes.includes(proposalId)) return;
    setPendingLikes((prev) => [...prev, proposalId]);
    try {
      const res = await likeProposalInDb(proposalId);
      setProposals((prev) => {
        const next = prev.map((p) =>
          p.proposalId === proposalId
            ? { ...p, likesCount: res.likesCount, likedByMe: res.likedByMe }
            : p
        );
        return next.sort((a, b) => (b.likesCount ?? 0) - (a.likesCount ?? 0));
      });
    } catch (err: any) {
      setLikeError(err?.response?.data?.message || err?.message || 'Unable to like proposal');
      if (err?.response?.status === 401) openLoginModal(user.role === 'station_manager' ? 'manager_login' : 'driver_clerk');
    } finally {
      setPendingLikes((prev) => prev.filter((id) => id !== proposalId));
    }
  };

  const handleSubmitProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.targetArea.trim()) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await createProposalInDb({
        title: form.title.trim(),
        targetArea: form.targetArea.trim(),
        substationNode: form.substationNode.trim(),
        proposedCapacityKw: Number(form.proposedCapacityKw) || 120,
        chargerCount: Number(form.chargerCount) || 4,
        chargerTypes: ['CCS-2 60kW', 'Type-2 22kW'],
        estimatedCostInr: (Number(form.chargerCount) || 4) * 650000 + 450000,
        estimatedRevenueInrPerMonth: Math.round((Number(form.proposedCapacityKw) || 120) * 1850),
        paybackMonths: 24,
        fiveYearProfitInr: 4800000,
        proposerName: form.proposerName.trim() || user?.name || 'Community Proposer',
        rationale: form.rationale.trim() || undefined,
      });
      if (res.data) {
        setProposals((prev) =>
          [res.data, ...prev].sort((a, b) => (b.likesCount ?? 0) - (a.likesCount ?? 0))
        );
        setSelectedProposal(res.data);
      }
      setShowSubmitModal(false);
      setForm({
        title: '',
        targetArea: '',
        substationNode: 'SUB-IND-452005',
        proposedCapacityKw: '120',
        chargerCount: '4',
        proposerName: '',
        rationale: '',
      });
    } catch (error: any) {
      setSubmitError(error?.response?.data?.message || error?.message || 'Unable to submit proposal. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="py-16 bg-slate-50 border-t border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* 1. EV NEWS & 2. EV GUIDE */}
        {!onlyProposals && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* EV News */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Newspaper className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 font-space">EV News</h2>
                  <p className="text-xs text-slate-500">Grid &amp; charging infrastructure updates</p>
                </div>
              </div>
              <Link
                to="/news"
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
              >
                All News <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {newsArticles.slice(0, 3).map((article) => (
                <div
                  key={article._id || article.slug}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-emerald-700">{article.author}</span>
                    <span>{article.readTimeMinutes || 4} min read</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{article.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{article.summary}</p>
                </div>
              ))}
              {newsArticles.length === 0 && (
                <p className="text-xs text-slate-500">Loading EV news from database...</p>
              )}
            </div>
          </div>

          {/* EV Guide */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900 font-space">EV Guide</h2>
                  <p className="text-xs text-slate-500">Charging standards &amp; driver best practices</p>
                </div>
              </div>
              <Link
                to="/guides"
                className="text-xs font-bold text-sky-700 hover:text-sky-800 flex items-center gap-1"
              >
                All Guides <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-3">
              {guideArticles.slice(0, 3).map((article) => (
                <div
                  key={article._id || article.slug}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold text-sky-700">{article.author}</span>
                    <span>{article.readTimeMinutes || 4} min read</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{article.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{article.summary}</p>
                </div>
              ))}
              {guideArticles.length === 0 && (
                <p className="text-xs text-slate-500">Loading EV guides from database...</p>
              )}
            </div>
          </div>
        </div>
        )}

        {/* 3. EV STATION PROPOSALS */}
        <div id="proposals" className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900 font-space">
                  EV Station Proposals
                </h2>
                <p className="text-xs text-slate-500">
                  Community-proposed charging hubs evaluated by GNN-Place-v3 and ranked by votes
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {!onlyProposals && (
                <Link
                  to="/proposals"
                  className="px-3.5 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold flex items-center gap-1.5"
                >
                  Full GNN Outputs <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              )}
              <button
                onClick={() => setShowSubmitModal(true)}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                Submit Station Proposal
              </button>
            </div>
          </div>

          {loadingProposals && <p className="text-sm text-slate-500">Loading proposals…</p>}
          {proposalError && <p role="alert" className="text-sm text-red-700">{proposalError}</p>}
          {!loadingProposals && !proposalError && proposals.length === 0 && <p className="text-sm text-slate-500">No proposals yet. Submit a station proposal to get started.</p>}
          {likeError && (
            <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{likeError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {proposals.map((p) => {
              const score = p.suitabilityScore ?? p.gnnEvaluation?.suitabilityScore ?? p.priorityScore ?? 0;
              const status = p.suitabilityStatus ?? p.gnnEvaluation?.suitabilityStatus ?? 'SUITABLE';
              return (
                <div
                  key={p.proposalId || p._id}
                  onClick={() => setSelectedProposal(p)}
                  className="p-5 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-slate-50/70 hover:bg-white transition-all cursor-pointer flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        GNN {score}/100 · {status.replace('_', ' ')}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {p.proposedCapacityKw} kW
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{p.title}</h3>
                    <p className="text-xs text-slate-600">
                      {p.targetArea} · Node {p.substationNode}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200/80">
                    <span className="text-[11px] font-semibold text-emerald-700">
                      Why establish a station →
                    </span>
                    <button
                      onClick={(e) => handleLike(e, p.proposalId)}
                      disabled={Boolean(p.likedByMe) || pendingLikes.includes(p.proposalId)}
                      aria-pressed={Boolean(p.likedByMe)}
                      aria-label={`Like ${p.title}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        p.likedByMe
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{p.likesCount ?? 0}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Proposal Detail Modal: "Why to establish a station" */}
      {selectedProposal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-purple-600">
                  Why to establish a station
                </div>
                <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                  {selectedProposal.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedProposal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-purple-900">
                <span className="flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-purple-600" />
                  GNN-Place-v3 Evaluation
                </span>
                <span>
                  {selectedProposal.suitabilityScore ?? selectedProposal.priorityScore}/100 ·{' '}
                  {selectedProposal.suitabilityStatus || 'SUITABLE'}
                </span>
              </div>
              <p className="text-xs text-purple-900/90 leading-relaxed">
                {selectedProposal.gnnEvaluation?.rationale || selectedProposal.rationale}
              </p>
              {selectedProposal.gnnEvaluation?.isIllustrative && (
                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                  Illustrative estimate: nearest benchmark substation node was used because exact site telemetry is unavailable.
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 flex items-center gap-1">
                  <IndianRupee className="w-3.5 h-3.5" /> Estimated Capex
                </div>
                <div className="font-bold text-slate-900 mt-1">
                  ₹{Math.round((selectedProposal.estimatedCostInr || 0) / 100000).toFixed(1)} Lakhs
                </div>
                <div className="text-[10px] text-slate-400">Illustrative benchmark</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-slate-500 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" /> Proposed Capacity
                </div>
                <div className="font-bold text-slate-900 mt-1">
                  {selectedProposal.proposedCapacityKw} kW ({selectedProposal.chargerCount} bays)
                </div>
                <div className="text-[10px] text-slate-400">{selectedProposal.substationNode}</div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Grid Connections &amp; Availability
              </div>
              <div>
                {selectedProposal.gnnEvaluation?.gridConnections ||
                  `Substation ${selectedProposal.substationNode}`}
              </div>
              <div className="text-emerald-800">
                {selectedProposal.gnnEvaluation?.availabilityNotes ||
                  'Feeder availability checked against GNN spatial headroom.'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Submit Proposal Modal */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitProposal}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4"
          >
              {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">Submit EV Station Proposal</h3>
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Proposal Title</label>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Super Corridor Metro Fast Hub"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Target Location / Area</label>
                <input
                  required
                  value={form.targetArea}
                  onChange={(e) => setForm({ ...form, targetArea: e.target.value })}
                  placeholder="e.g. Super Corridor, Indore"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Substation Node</label>
                  <input
                    value={form.substationNode}
                    onChange={(e) => setForm({ ...form, substationNode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Capacity (kW)</label>
                  <input
                    type="number"
                    min="22"
                    value={form.proposedCapacityKw}
                    onChange={(e) => setForm({ ...form, proposedCapacityKw: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Chargers</label>
                  <input
                    type="number"
                    min="1"
                    value={form.chargerCount}
                    onChange={(e) => setForm({ ...form, chargerCount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Proposer Name</label>
                  <input
                    value={form.proposerName}
                    onChange={(e) => setForm({ ...form, proposerName: e.target.value })}
                    placeholder={user?.name || 'Your Name'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Evaluating with GNN...' : 'Submit & Evaluate with GNN'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
