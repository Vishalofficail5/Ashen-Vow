// Data contracts only. Run the EditMode tests for the actual combat code.
export function check(motions,weapon,combat){
  function verify(test,reason){if(!test) throw Error(reason)}
  const clips=['slash','slash_combo','heavy_slash_A','dash_slash','bash','Sprint_Loop',
    'Jog_Fwd_Loop','Hit_Chest','with_the_sword','right','with_a_shield','Consume']
  let count=0
  for(const name of clips){
    const track=motions[name]
    verify(track?.length>1,name)
    for(const frame of track){
      for(const i of [0,1,2,3,4,5,6,7,8,9,10]){
        const axis=frame[i]
        verify(axis?.length===3 && axis.every(Number.isFinite)&&Math.hypot(...axis)>.00001,name+' invalid direction '+i)
      }
      count++
    }
  }
  const tip=-Math.min(...weapon[3].flat().map(v=>v[2]))
  verify(Math.abs(tip-1.54)<.001,'Blade endpoint mismatch')
  const moves=[...combat.matchAll(/new Stroke\(([^)]+)\)/g)].map(m=>m[1].replaceAll('f','').split(',').map(Number))
  verify(moves.length===11,'Incomplete move list')
  for(const [clip,impact,end,cost,damage,shock,reach] of moves){
    verify(clip>=7&&clip<=11 && cost>0 && damage>0 && shock>0 && reach>0,'Move definition')
    verify(impact>.14 && end-impact>.19,'Invalid commitment or recovery')
    const frames=Math.round(impact*120)
    const time=frames/120
    const phase=time<impact?.43*time/impact:.43+.57*(time-impact)/(end-impact)
    verify(Math.abs(phase-.43)<.01,'Bad contact frame')
    let distance=0
    const span=Math.min(.315,impact+.04)
    for(let f=1;f<=end*120;f++){
      const k=Math.min(1,Math.max(0,1+(f/120-impact-.04)/span))
      distance+=6*k*(1-k)*reach/span/120
    }
    verify(Math.abs(distance-reach)<.004,'Lunge drift')
  }
  const chain=moves.slice(0,3).reduce((s,m)=>s+m[3],0)
  verify(chain<=100 && chain*2>100,'Unbounded full chain')
  return {clips:clips.length,frames:count,tip,moves:moves.length,chain}
}
