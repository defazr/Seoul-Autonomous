// Compare compact Owl Bus documents by Seoul's stable node ID. Output goes to review, never to data files.
function platforms(doc) {
  const index = new Map();
  for (const route of doc.routes) for (const [, arsId, nameKo, lat, lon, nodeId] of route.stops) {
    if (/[(（]\s*가상/.test(nameKo)) continue;
    const row = {nodeId, arsId, nameKo, lat, lon, snapshot: doc.meta.stopsSnapshot};
    const existing = index.get(nodeId);
    if (existing && JSON.stringify(existing) !== JSON.stringify(row)) throw Error('Conflicting visits for ' + nodeId);
    index.set(nodeId,row);
  }
  return index;
}

export function proposeNameHistory(before, after, checkedOn) {
  if (!(before.meta.stopsSnapshot < after.meta.stopsSnapshot && after.meta.stopsSnapshot <= checkedOn)) {
    throw Error('Check stop snapshot order');
  }
  const current = platforms(after), previous = platforms(before);
  const known = new Map((before.stopHistory ?? []).map(h => [h.nodeId,h]));
  const out = [];
  for (const [id, prior] of previous) {
    const next = current.get(id);
    const retained = known.get(id);
    if (!next) throw Error('Missing node requires manual review ' + id);
    if (next.arsId !== prior.arsId) throw Error('ARS changed for ' + id);
    const renamed = next.nameKo !== prior.nameKo;
    if (!renamed && !retained) continue;
    const history = [...(retained?.previous ?? [])];
    if (renamed) history.push({nameKo: prior.nameKo, lat: prior.lat, lon: prior.lon, snapshot: prior.snapshot});
    out.push({...next, checkedOn, previous: history});
  }
  return out.sort((a,b)=>a.nodeId.localeCompare(b.nodeId));
}
