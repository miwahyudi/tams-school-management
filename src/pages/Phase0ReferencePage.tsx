import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import {
  GovernanceViewer,
  type MarkdownDocItem,
} from '../components/GovernanceViewer';
import { PocWorkbench } from '../components/PocWorkbench';
import { ModuleHeader } from '../components/shared/ModuleHeader';
import { Button } from '../components/ui';
import {
  signInWithGoogleDrive,
  signOutUser,
  subscribeAuthState,
} from '../lib/firebase';
import { cn } from '../utils/cn';

import readmeMd from '../../README.md?raw';
import masterFrameworkMd from '../../docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md?raw';
import decisionLogMd from '../../docs/governance/TAMS_DECISION_LOG_v2.4.md?raw';
import changelogMd from '../../docs/governance/TAMS_CHANGELOG_v2.4.md?raw';
import phase0ReportMd from '../../docs/PHASE_0_POC_REPORT.md?raw';
import o13AnalysisMd from '../../docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md?raw';

type ReferenceTab = 'report' | 'governance' | 'poc';

const GOVERNANCE_DOCS: MarkdownDocItem[] = [
  {
    id: 'overview',
    navLabel: 'Overview',
    title: 'Repository Overview',
    path: 'README.md',
    category: 'Project Baseline',
    content: readmeMd,
  },
  {
    id: 'framework',
    navLabel: 'Master Framework',
    title: 'TAMS Master Framework v2.4',
    path: 'docs/governance/TAMS_MASTER_FRAMEWORK_v2.4.md',
    category: 'Governance Architecture',
    content: masterFrameworkMd,
  },
  {
    id: 'decisions',
    navLabel: 'Decision Log',
    title: 'TAMS Decision Log v2.4',
    path: 'docs/governance/TAMS_DECISION_LOG_v2.4.md',
    category: 'Architectural Decisions',
    content: decisionLogMd,
  },
  {
    id: 'changelog',
    navLabel: 'Changelog',
    title: 'TAMS Changelog v2.4',
    path: 'docs/governance/TAMS_CHANGELOG_v2.4.md',
    category: 'Revision History',
    content: changelogMd,
  },
];

const REPORT_DOCS: MarkdownDocItem[] = [
  {
    id: 'phase0-report',
    navLabel: 'Phase 0 PoC Report',
    title: 'TAMS Phase 0 — Audit Kelayakan & Proof of Concept',
    path: 'docs/PHASE_0_POC_REPORT.md',
    category: 'Technical Feasibility Audit',
    content: phase0ReportMd,
  },
  {
    id: 'o13-analysis',
    navLabel: 'O-13 Architecture Analysis',
    title: 'TAMS O-13 — Architecture Decision Validation (A vs B vs C)',
    path: 'docs/O13_ARCHITECTURE_DECISION_ANALYSIS.md',
    category: 'Architecture Decision Validation',
    content: o13AnalysisMd,
  },
];

export function Phase0ReferencePage() {
  const [activeTab, setActiveTab] = useState<ReferenceTab>('report');
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeAuthState((signedInUser) => {
      setUser(signedInUser);
    });
    return unsubscribe;
  }, []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await signInWithGoogleDrive();
      setUser(result.user);
    } catch {
      setAuthNotice(
        'Login dibatalkan atau pop-up diblokir browser. Izinkan pop-up lalu coba lagi.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setUser(null);
  };

  return (
    <div className="space-y-6">
      <ModuleHeader
        metaText="Referensi Teknis · Arsip Phase 0 & Dokumen Governance (Baca Saja)"
        title="Phase 0 PoC & Governance"
        description="Akses terpusat ke laporan audit kelayakan Phase 0, analisis keputusan arsitektur O-13, dokumen governance resmi, serta workbench uji Phase 0."
        primaryAction={
          activeTab === 'poc' ? (
            user ? (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOut}
                leftIcon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Keluar Sesi PoC
              </Button>
            ) : (
              <Button size="sm" onClick={handleSignIn} loading={isSigningIn}>
                Masuk Google (Khusus PoC)
              </Button>
            )
          ) : undefined
        }
      />

      <div
        role="tablist"
        aria-label="Sub-bagian referensi Phase 0"
        className="inline-flex items-center gap-1 p-1 rounded-md bg-slate-100 border border-slate-200"
      >
        {(
          [
            { id: 'report', label: 'Laporan Phase 0 & O-13' },
            { id: 'governance', label: 'Dokumen Governance' },
            { id: 'poc', label: 'Phase 0 PoC Workbench' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0',
              activeTab === tab.id
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'report' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <GovernanceViewer
            documents={REPORT_DOCS}
            initialDocId="phase0-report"
          />
        </div>
      )}

      {activeTab === 'governance' && (
        <div className="rounded-lg border border-slate-200 bg-white p-6">
          <GovernanceViewer
            documents={GOVERNANCE_DOCS}
            initialDocId="overview"
          />
        </div>
      )}

      {activeTab === 'poc' && (
        <PocWorkbench
          user={user}
          onSignIn={handleSignIn}
          isSigningIn={isSigningIn}
          authNotice={authNotice}
        />
      )}
    </div>
  );
}
