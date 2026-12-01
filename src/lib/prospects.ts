import raw from "../../data/prospects.json";
import observedRaw from "../../data/missions-observed.json";

export interface TfChange { sha: string; date: string; subject: string; pr: number | null; tfFiles: string[]; patch: string }
export interface Prospect {
  id: string; company: string; website: string; segment: string; repo: string; repoUrl: string; repoKind: string; repoSummary: string; headSha: string; observedAt: string;
  tfFiles: number; tfDirs: [string, number][]; providers: Record<string, number>; awsFamilies: [string, number][]; workflows: number; workflowsTerraform: number;
  commits90d: number; authors90d: number; tfCommits90d: number; tfAuthors90d: number; recentTfChanges: TfChange[];
}
export interface Observed { workflows: { file: string; name: string; signals: string[]; triggers: string[] }[]; resources: { type: string; name: string; file: string }[]; resourceCounts: [string, number][]; modules: [string, number][] }
export const PROSPECTS = raw as unknown as Prospect[];
export const OBSERVED = observedRaw as unknown as Record<string, Observed>;
export const prospectById = (id: string) => PROSPECTS.find((p) => p.id === id);
