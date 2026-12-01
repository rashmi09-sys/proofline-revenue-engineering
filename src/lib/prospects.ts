import raw from "../../data/prospects.json";
import type { Prospect } from "./types";
import { scoreProspect } from "./scoring";

export const PROSPECTS = raw as unknown as Prospect[];
export const prospectById = (id: string) => PROSPECTS.find((p) => p.id === id);
export const RANKED = [...PROSPECTS]
  .map((p) => ({ p, score: scoreProspect(p).total }))
  .sort((a, b) => b.score - a.score);
