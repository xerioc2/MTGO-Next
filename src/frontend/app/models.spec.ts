import { describe, it, expect } from "vitest";
import { acceptSnapshot, decisionContext, Snapshot } from "./models";
describe("snapshot ordering", () => {
  const frame = { gameId: "a", sequence: 3 } as Snapshot;
  it("rejects duplicates and old snapshots", () => {
    expect(acceptSnapshot(frame, frame)).toBe(false);
    expect(acceptSnapshot(frame, { ...frame, sequence: 2 })).toBe(false);
  });
  it("accepts full recovery snapshots across gaps", () => {
    expect(acceptSnapshot(frame, { ...frame, sequence: 9 })).toBe(true);
  });
});
describe('engine decision context',()=>{
 const frame={gameId:'g',sequence:3,players:[{id:'me'}],engine:{protocolVersion:1,sessionId:'s',playerId:'me',decision:{id:'d',status:'open',revision:3}}} as Snapshot;
 it('binds only the offered session, player and decision',()=>expect(decisionContext(frame)).toEqual({protocolVersion:1,sessionId:'s',playerId:'me',decisionId:'d'}));
 it('rejects inactive, stale, wrong-player and unsupported contexts',()=>{
  for(const engine of [undefined,{...frame.engine!,protocolVersion:2},{...frame.engine!,playerId:'opponent'},{...frame.engine!,decision:{...frame.engine!.decision!,status:'submitted'}},{...frame.engine!,decision:{...frame.engine!.decision!,revision:2}}])expect(()=>decisionContext({...frame,engine})).toThrow();
 });
});
