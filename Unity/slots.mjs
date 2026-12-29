// Matches the runtime rig clip order. Exact file/take overrides in motions.json win.
export function slotFor(label){
  const name=label.toLowerCase().replace(/[^a-z0-9]+/g,' ')
  for(const [slot,pattern] of [
    [12,/dodge|evade|roll/],[11,/bash|shield strike/],[10,/dash|lunge|thrust/],
    [9,/heavy|smash|overhead/],[8,/combo|follow|backhand|attack 0?2/],
    [7,/slash|cut|attack|strike|swing/],[3,/block|guard|parry|defen/],
    [4,/consume|heal|drink/],[6,/death|dead|die/],[5,/hit|hurt|stagger/],
    [2,/sprint/],[1,/jog|walk|run|strafe/],[0,/idle|stand|ready/]
  ]) if(pattern.test(name)) return slot
  return -1
}
