import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const events=JSON.parse(fs.readFileSync(new URL('../events.json',import.meta.url))).flatMap(g=>g.events);
test('standard event pages include agenda, venue evidence and preserved RSVP',()=>{
  for(const e of events.filter(e=>e.standardDetails)){
    assert.ok(e.description?.length,e.id+' description');
    assert.ok(e.agenda?.length,e.id+' agenda');
    assert.ok(e.attendance && e.sessions?.length,e.id+' RSVP');
    if(e.type==='オンライン'){assert.ok(e.zoom,e.id+' Zoom');}
    else if(!e.venuePending){
      assert.ok(e.venueUrl && e.mapUrl && e.venueMapLink,e.id+' venue links');
      if(e.venueKind==='office'){assert.ok(e.presentationImage?.src,e.id+' event image');}
      else assert.ok(e.venuePhotos?.length,e.id+' venue photos');
      for(const p of e.venuePhotos || []){assert.ok(p.alt && p.width && p.height);if(p.src.startsWith('/'))assert.ok(fs.existsSync(new URL('..'+p.src,import.meta.url)));}
    }
  }
});
test('standard template keeps photos before agenda and attendance without cropping',()=>{
  const s=fs.readFileSync(new URL('../schedule.html',import.meta.url),'utf8');
  assert.ok(s.indexOf('{event.venuePhotos &&')<s.indexOf('{event.agenda &&'));
  assert.ok(s.indexOf('{event.agenda &&')<s.indexOf('id="event-answer-section"'));
  assert.match(s,/object-fit:contain/);
  assert.match(s,/href=\{p.src\}/);
});
